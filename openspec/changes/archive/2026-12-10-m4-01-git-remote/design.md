# Design: Git remote (M4-01)

Implements the approved living spec `openspec/specs/git-remote/spec.md` (DW-014, DW-023; ADR-028, ADR-022, ADR-017, ADR-018, ADR-021; GitHub #43). No requirement text changes (`skip_specs: true`); this design settles the mechanics. Every scenario of the living spec has a named test below, except one named deferral (§Deferred).

## Context

Today a project has no remote concept: checkout creates local `task/<id>-<slug>` clones, integration is local-only, and no push surface exists. The store has migrations 1–6; versions 7 and 8 are reserved by parallel release-0.3 tasks (M3-03, M3-06). Admission (`client-api` `admit()`, ADR-018) already distinguishes admitted principals by scope (`read`/`approve`/`local`); the `local` scope covers every scope and a remote principal never receives it. The `checkout` module exposes an injectable `GitRunner` (`execFile` argument arrays, no shell) and the `log` module exposes one shared `redact()` (ADR-033). Only `devweft serve` opens the store (ADR-017): every write goes through the loopback API with the admitted `Principal` checked server-side.

## Goals / Non-Goals

Goals: one `remote/` module owning connect/scopes, `checkPush`, push, and scoped GitHub operations; a `remotes`-only store addition (migration 9); loopback-routed CLI/API surface; local-bare-only tests.

Non-goals: no credential-helper/SSH-agent provisioning or keychain access code (referenced, never read); no fetch/pull/merge of remote work; no repository settings, ruleset or branch-protection calls of any kind; no scheduler auto-push (push is an explicit user request); no changes outside the task's allowed files.

## Decisions

### D1. Module shape (`packages/devweft/src/remote/`)

`index.ts` is the port; `remote.ts` holds the implementation. Other modules import only `index.ts` (ADR-029 boundary check).

- `RemoteError` — validation/refusal error with a stable machine `code` (`no-remote`, `scope-missing`, `protected-branch`, `force`, `settings-change-refused`, `github-scope-missing`, `unknown-branch`, `unknown-scope`, `unknown-auth-method`, `unknown-command`, `bad-request`, `push-failed`, `auth-failed`, `network-failed`). The `checkPush` codes are the living spec's exact reason strings.
- Types: `RemoteScope` (`push-task`, `push-ai`, `open-pr`, `read-issues`, `comment-issues`), `RemoteAuthMethod` (`gh`, `credential-helper`, `ssh-agent`, `keychain-token`), `StoredRemote` (project id, URL, scopes, auth method, keychain reference, timestamps), `CheckPushInput`/`CheckPushResult` (`{allowed:true}` | `{allowed:false, reason}`), `PushInput`/`PushOutcome`, `GithubOp` inputs.
- `RemoteService` (created by `createRemoteService(options)`): the injected-dependency surface below. Functions on the service take a `Store` from options rather than opening one — the running controller owns the store (ADR-017).

### D2. Injected ports (no shell, no network in tests)

- `GitRunner` is imported from `checkout/index.ts` (the existing injectable runner; `execFile`, argument arrays, no shell). Every git call goes through it. A default from `checkout.createCheckoutProvider`'s default is *not* reused (it is not exported); the factory accepts an injected runner and builds the same `execFileSync` default locally — identical semantics, no shell either way.
- `GhRunner` — same shape, for the `gh` CLI: `(args: string[]) => GhRunResult`. Consulted only after the scope check passes.
- `Redactor` from `log/index.ts`: every emitted event payload and every error string passes `redact()`; a known credential token (when the caller supplies one for redaction purposes only) is registered on the redactor and never persisted.
- `Store` from `store/index.ts` for the `remotes` accessors and `appendEvent`.

### D3. Store: migration 9 plus placeholders 7–8

New `remotes` table (STRICT): `project_id TEXT PRIMARY KEY`, `url TEXT NOT NULL`, `scopes_json TEXT NOT NULL`, `auth TEXT NOT NULL`, `keychain_ref TEXT`, `created_at INTEGER NOT NULL`, `updated_at INTEGER NOT NULL`. There is deliberately **no credential column** of any kind. Versions 7 and 8 ship as marked no-op placeholders (`SELECT 1;` with a comment naming M3-03 and M3-06 respectively); the architect replaces them at integration. Accessors on the `Store` port: `getRemote(projectId)`, `upsertRemote(input)`, `listRemotes()`, `deleteRemote(projectId)`. Scope values are validated against the known set at the port boundary; unknown scopes are refused and never stored.

### D4. Admission: connect and scope changes need `local`

- API routes (ADR-018): `POST /v1/remotes` (connect) declares `local`; `POST /v1/remotes/:projectId/commands` (scope change, disconnect) declares `local`; `GET /v1/remotes` and `GET /v1/remotes/:projectId` declare `read`; `POST /v1/projects/:projectId/push` declares `local`; `POST /v1/projects/:projectId/github` declares `local`. Admitted principals without `local` are refused by `admit()` before any handler runs.
- Defence in depth: the `ServeHandler` remote/github/push command paths additionally call `requireLocalScope(principal)` (a `remote`-module helper mirroring the accounts human-principal gate) before any write, so a directly-invoked handler with a non-local principal is also refused with no row change. Scenario "Agent without local scope cannot connect or widen scopes" is tested at both layers.
- `checkPush` itself is a pure gate over the stored record (no admission), because it also guards future internal callers; admission guards the HTTP/command surface.

### D5. Auth methods recorded by name only

Allowed method names: `gh`, `credential-helper`, `ssh-agent`, `keychain-token`. The stored row keeps only the name; for `keychain-token` it also keeps the keychain *reference* (a name like `devweft/github-…`), never a token value. Unknown methods are refused (`unknown-auth-method`). Credential-shaped request keys (`token`, `password`, `apiKey`, `secret`, …) are never read — the handler extracts only the named fields (`url`, `scopes`, `authMethod`, `keychainRef`), so a credential value in the body cannot reach the store, logs or events (mirrors the accounts "credential-shaped body fields" test). The actual authentication is performed by git's own credential helper or the SSH agent at push/fake-network time; DevWeft never reads a credential helper's output. Scenario "Credential absent from store and config" searches the store file bytes for a known token value and finds nothing.

### D6. `checkPush` gate (order is normative)

`checkPush(projectId, ref, options?: { force?: boolean })` (pure, synchronous, no git call):

1. No `remotes` row → `{allowed:false, reason:'no-remote'}`.
2. Ref is a protected/default branch (`main`, or any ref under `refs/heads/main`) → `protected-branch`. Checked before scope so `main` is refused even with every scope approved (ADR-028: never `main`/target without owner approval; no approval mechanism exists in this change — see Deferred).
3. `force: true` → `force`. (Non-fast-forward is decided at push time against the remote ref; it maps to the same `force` reason — D7.)
4. Branch classification: `task/<id>-<slug>` (valid segment shapes, matching the checkout validation regexes) requires scope `push-task`; exactly `ai/integration` requires `push-ai`; any other branch shape → `unknown-branch`. Missing required scope → `scope-missing`.
5. Otherwise `{allowed:true}`.

The living spec's success scenarios additionally require a fast-forward push; fast-forwardness is verified in `push` (D7) before the git push runs, and a non-fast-forward outcome is reported with reason `force`. The FORCE scenario in the spec ("non-fast-forward or requested with force") is covered by both paths.

### D7. Push mechanics and failure behaviour

`push(input: { projectId, repositoryPath, ref, force?, credential? })`:

1. Run `checkPush`. On refusal: append exactly one event (`remote.push-refused`, payload `{ref, reason}` — redacted) and return `{ok:false, reason, attempts:0}`. The local repo and the remote ref are untouched; no git push runs.
2. If allowed, verify fast-forward: read the local commit (`git -C <repo> rev-parse <ref>`) and the remote commit (`git ls-remote <url> <ref>` through the runner). A remote ref that does not exist is a new branch (fast-forward by definition). If the remote commit is not an ancestor (`git merge-base --is-ancestor <remote> <local>` exits non-zero) → refusal path with reason `force`, one event, no push.
3. Run `git -C <repo> push <url> <ref>:<ref>` (never `--force`, never a refspec that could widen the target). On success: update nothing in the store, append `remote.push` (one attempt), return `{ok:true,...}`.
4. On failure: classify auth vs network from the runner result (`status !== 0` and stderr/stdout matching auth markers — `authentication failed`, `Permission denied`, `could not read Username`, `401`/`403` — versus anything else, including a missing remote path). Append exactly one event (`remote.push-failed`, payload `{ref, kind: 'auth'|'network', detail}` with `detail` passed through `redact()`, the known credential registered first when supplied). Local refs are never written by `push` (it only ever pushes *from* the local repo), so local commits stay intact by construction. Return `{ok:false, kind, attempts:1}`. **No retry loop**: `push` makes exactly one git push attempt; a second attempt happens only on a new user request (each new request is a new single attempt). Auth failure with a stubbed credential helper exiting non-zero surfaces the same way (the helper is git's own; the test stubs the runner to exit non-zero with an auth message).

`checkPush`'s event-on-refusal requirement: `pushRefused` (used by `push` and by the API command path) appends `remote.push-refused` with `{ref, reason}`; the spec's "an event records the refusal" is asserted in store tests via `listEvents`.

### D8. Repository settings are never changed

There is no settings code path. The `settings` verb at every surface (CLI `devweft remote settings …`, API command `settings`, module guard `assertSettingsChangeAllowed()` invoked by the CLI and the handler before anything else) is refused with `settings-change-refused` *before* any git/`gh` call; a recording fake runner asserts zero invocations and the bare repository is unchanged. No `gh api`, ruleset or branch-protection invocation exists anywhere in the module (grep-verifiable).

### D9. GitHub operations require their scope

`githubOp(input: { projectId, op: 'open-pr'|'read-issues'|'comment-issues', … })`: the scope is checked against the stored `remotes` row **before** any `gh` invocation; a missing scope (or no remote) appends `remote.github-refused` and returns `scope-missing`/`no-remote` with zero `gh` calls. On success path: `open-pr` → `gh pr create --head <branch> --base ai/integration` (never targeting `main`); `read-issues` → `gh issue list --json …` (parsed and returned); `comment-issues` → `gh issue comment <n> --body <text>`. Exactly one `gh` invocation per accepted operation; the stub in tests records calls and returns fixed JSON. The `gh` binary path is injected (`ghPath`/`ghRunner`), async (tests stub it; production uses `execFile`).

### D10. CLI and API surface (single writer, ADR-017)

- API routes in `api/api.ts` (route table + store-served reads, delegated writes — the established pattern):
  - `GET /v1/remotes` (`read`), `GET /v1/remotes/:projectId` (`read`) — served from the store, serialized shape `{projectId, url, scopes, auth, keychainRef, createdAt, updatedAt}` (never a credential field).
  - `POST /v1/remotes` (`local`) → connect/upsert.
  - `POST /v1/remotes/:projectId/commands` (`local`) → `connect` (with url/scopes/auth), `scopes` (replace scopes), `disconnect` (delete row), `settings` (always refused).
  - `POST /v1/projects/:projectId/push` (`local`) → `checkPush` gate then `push` (repository path from the request body; the controller runs git).
  - `POST /v1/projects/:projectId/github` (`local`) → scoped GitHub op.
- `ServeHandler` gains `handleRemoteCommand` / push / github methods following the accounts pattern (human/`local` gate first, named-body-field extraction only, envelope errors).
- `devweft remote` CLI (`cli/remote.ts`, registered in `cli/index.ts`): `connect --project <id> --url <url> --auth <method> [--scopes a,b] [--keychain-ref <ref>]`, `scopes --project <id> --scopes a,b`, `status --project <id>`, `list`, `push --project <id> --ref <branch> [--repo <path>]`, `open-pr --project <id> --branch <b>`, `issues --project <id>`, `comment --project <id> --issue <n> --body <text>`, `disconnect --project <id>`, `settings …` (usage: always refused server-side; the CLI prints the refusal, exit 3/1 per envelope). The CLI is a loopback client only — it never opens the store; credential-shaped flags (`--token`, `--password`, …) are usage errors by construction (the parser accepts only the named flags). With no live controller it fails "controller unreachable" (exit 4).

### D11. Events

All remote events use kinds `remote.connected`, `remote.scopes-changed`, `remote.push-refused`, `remote.push`, `remote.push-failed`, `remote.github-refused`, `remote.settings-refused`, actor = the admitted principal id (or `remote` for internal calls). Payloads carry only `{projectId, ref?, reason?, kind?}` — never URLs with embedded credentials (URLs are redacted before any emission), never credential values. Every payload string passes `redact()` before `appendEvent`.

## Scenario → test map

All scenarios of `openspec/specs/git-remote/spec.md`, with the named test that proves each (run strings in `tasks.md`):

| Living-spec scenario | Test (file) |
|---|---|
| No-remote project completes locally | `remote/remote.test.ts` — local task/integration flow with no remote row: commits exist, no push runner call, no `remotes` row created |
| Human connects with approved scopes | `remote/remote.test.ts` + `cli/serve-remote.test.ts` (HTTP 201, row stores exactly `[push-task]`) |
| Agent without local scope cannot connect or widen scopes | `cli/serve-remote.test.ts` (admission 401/403 + handler-level refusal with non-local principal; row unchanged) |
| Connect with gh auth | `remote/remote.test.ts` — row stores `auth: gh`, no credential value |
| Connect with credential helper | `remote/remote.test.ts` — `auth: credential-helper` |
| Connect with keychain token | `remote/remote.test.ts` — method + keychain ref stored, token absent from row |
| Credential absent from store and config | `remote/remote.test.ts` — store-file byte search for the known token finds nothing |
| Credential redacted from events and logs | `remote/remote.test.ts` — event/log payload contains `[REDACTED:…]`, raw value nowhere (stubbed push output carries the token) |
| Allowed task branch push | `remote/remote.test.ts` — `push-task` scope, FF, local bare: bare ref equals local commit |
| Allowed ai integration push | `remote/remote.test.ts` — `push-ai`, FF, local bare: bare ref equals local commit |
| Push refused with no remote | `remote/remote.test.ts` — `{allowed:false, reason:no-remote}`, local intact, refusal event, zero push calls |
| Push refused for missing scope | `remote/remote.test.ts` — `scope-missing`, remote ref unchanged, local intact, refusal event |
| Push to the default branch refused as protected | `remote/remote.test.ts` — `protected-branch` even with all scopes, remote unchanged, refusal event |
| Force push refused | `remote/remote.test.ts` — `force: true` refused; non-FF (diverged remote) refused with reason `force`; remote unchanged, local intact, refusal event |
| Settings change refused before any remote call | `remote/remote.test.ts` + `cli/remote.test.ts` — refused, recording runner zero calls, bare repo unchanged |
| Auth failure keeps commits and does not retry | `remote/remote.test.ts` — stubbed credential-helper failure path: exactly one attempt + event, local refs unchanged, no second attempt |
| Network failure keeps commits and does not retry | `remote/remote.test.ts` — nonexistent remote path: one attempt + event, local unchanged, no retry |
| Missing open-pr scope refuses before any gh call | `remote/remote.test.ts` — stub records zero invocations, refusal event |
| Read issues with read-issues scope via stubbed gh | `remote/remote.test.ts` — fixed list returned, exactly one invocation |
| Comment with comment-issues scope via stubbed gh | `remote/remote.test.ts` — posted through stub, exactly one invocation |

Store-level tests (`store/remotes.test.ts`): migration 9 creates `remotes` (no credential columns), placeholders 7–8 recorded, upsert/get/list/delete round-trip, unknown scope refused.

## Deferred

- **Push to the default branch with owner approval** (requirement "Every push passes checkPush": "default and protected refs … are refused even when a matching scope is approved" and ADR-028's owner-approval path): the *allowed-with-approval* half is deferred. There is no trustworthy human-approval mechanism in this change (the M1 protected-approval pattern refuses all of them with 501, ADR-028), so `main`/protected pushes are refused unconditionally here; owner approval for protected pushes lands with the human-bound approval mechanism. Deferred to: the protected-approval owner task (M1 follow-up; not this task's files).

## Platform differences (Linux / macOS / Windows)

- **Process spawning**: production `git`/`gh` run via `execFile` argument arrays (`node:child_process`) — no shell on any platform, so paths with spaces and shell metacharacters are single argv elements everywhere. On Windows, `git`/`gh` resolved through `PATH` work the same; no `cmd.exe` wrapping is used.
- **Path separators**: branch/ref strings are opaque (`task/<id>-<slug>`); repository/remote paths use `node:path` semantics per platform. Local bare-repository fixtures use `mkdtemp` under the OS temp dir.
- **SSH agent / credential helpers**: macOS Keychain, Linux libsecret/`ssh-agent`, Windows Credential Manager/`ssh-agent` all remain external to DevWeft (selected by the user's git config); DevWeft records only the method name, so nothing platform-specific is implemented or stored. `keychain-token` means "the token lives in the OS keychain under this reference" on every platform.
- **Line endings / permissions**: store file permissions already handled by the store port (0600 on POSIX, skipped on Windows); remote URLs in tests are filesystem paths, so CRLF checkout settings do not affect the fixtures. Windows test runs use the same temp-dir bare repositories; `git` availability is probed the same way the checkout tests do (no sandbox dependency here — the multipart assertions that need bwrap skip on non-Linux, none of these tests do).

## Open questions settled

- Does connect *validate* the remote (probe `--dry-run`)? No — validation would add a network/FF step on a possibly-absent remote; the spec's failure behaviour is specified for push, and connect stores the user's approved record as stated.
- Is `ssh-agent` in scope? The living spec names three methods; the task adds "git's own credential helper or SSH agent does the work". `ssh-agent` is accepted as a recorded method name (still name-only); the three spec'd methods each have their scenario test.
- Does `checkPush` need the store clock? No — it is pure over the stored record; fast-forwardness is decided in `push` (D7).

- Architect review: `connect` accepts only https://, ssh://, user@host:path, file:// or absolute local paths (no leading `-`, no `<transport>::`, no control characters), and git receives the URL after `--` in `ls-remote` and `push`. This closes option injection such as `--upload-pack=<cmd>` (tests: URL refusal, `--` precedes URL).
