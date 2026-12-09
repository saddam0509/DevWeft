# Design

## Context

See proposal.md for motivation. This change adds two new capabilities, `git-remote` and `project-onboarding`, and modifies none. `task-lifecycle` already owns checkouts, branch naming (`task/<id>-<slug>`, `ai/integration`) and the human `approve-merge` gate; `provider-accounts` owns the keychain secret reference; `knowledge-index` owns `KnowledgeIndex.sync`; `client-api` owns `admit()` and the `local` scope. ADR-028 (verified at `docs/decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md` L43-L47) fixes the branch policy: `main` changes only by pull request with required checks, no force push, no deletion, bypass by the owner only and never an agent identity; agent credentials are limited to pushing `task/*` and `ai/*` and cannot change settings or merge to `main`. DW-014 makes Git/GitHub optional with user-approved connection and mutation scopes; DW-015 makes onboarding optional; DW-023 forbids credential leakage.

## Goals / Non-Goals

**Goals:**

- Specify an optional, explicit remote connection whose only stored credential material is a reference, with push gated by `checkPush` before any network call.
- Specify onboarding choices whose imports land as idempotent `draft` tasks, never `ready`.

**Non-Goals:**

- Hosting providers other than GitHub (a generic Git remote still works), CI configuration of user projects, automatic backlog generation by a model, and applying ADR-028's ruleset to DevWeft's own repository (proposal, Out of scope).
- No code, dependency or repository-settings change in M0 (documentation only).

## Decisions

### Shared contracts (owned here, verbatim from proposal.md)

- The remote record: `{ projectId, remote: url, auth: gh|credential-helper|keychain-token, scopes: (push-task|push-ai|open-pr|read-issues|comment-issues)[] }`. Credentials are stored by reference only, never in the store or config files.
- `checkPush(projectId, ref) -> { allowed: true } | { allowed: false, reason: no-remote|scope-missing|protected-branch|force }`.
- Import result: `{ source: openspec|markdown|github-issue, sourceRef, taskId }` per imported item, with tasks created in `draft`.

Consumed contracts (referenced by name, not restated): task states, checkout and branch naming, and `approve-merge` (`task-lifecycle`); the keychain secret reference (`provider-accounts`); `KnowledgeIndex.sync` (`knowledge-index`, DW-013; ADR-025); `admit()` with the `local` scope (`client-api`, ADR-018); `redact()` and `log()`.

### Remote record and the `remotes` table

One `remotes` row per project holds exactly the remote-record fields above. `auth` is the method name (`gh`, `credential-helper`, `keychain-token`); for `keychain-token` the row holds the keychain reference from `provider-accounts`, never the token value (DW-023; ADR-021). Scopes are stored verbatim as approved; adding a scope later is a new `local`-scope-admitted change, never inferred from existing scopes or from imported content.

### checkPush is a pure pre-flight gate

`checkPush(projectId, ref)` is evaluated before every push and every `gh` mutation, with no network or model call. Evaluation order: no remote record → `no-remote`; ref is the default branch or a protected branch → `protected-branch`; the push is non-fast-forward or forced → `force`; the ref pattern needs a scope that is absent (`task/*`→`push-task`, `ai/*`→`push-ai`, pull request→`open-pr`, issue read→`read-issues`, issue comment→`comment-issues`) → `scope-missing`; otherwise allowed. Protected-branch and force refusals apply even when all scopes are approved, so no scope combination can authorise them (ADR-028). A refusal writes one event and leaves local refs untouched; the caller never retries automatically.

### Push execution and failure behaviour

An allowed push runs the user's own installed `git` (and `gh` for GitHub operations) against the recorded remote. Auth failure (credential helper or `gh` auth refused) and network failure (remote unreachable) are indistinguishable at this layer and handled identically: local commits stay, one event records the failed attempt, and the next attempt happens only on user request or the next integration — never in a loop (DW-014). Using the user's own tools means no new dependency and no credential handling in DevWeft beyond the keychain reference.

### Scope-to-operation mapping

| Scope | Operation allowed | checkPush / gate result when absent |
|---|---|---|
| `push-task` | Fast-forward push to `task/*` branches | `scope-missing` |
| `push-ai` | Fast-forward push to `ai/integration` | `scope-missing` |
| `open-pr` | Open a pull request via `gh` | `scope-missing` (refused before any `gh` call) |
| `read-issues` | Read/list issues via `gh`; import GitHub issues | `scope-missing` (refused before any `gh` call) |
| `comment-issues` | Post issue comments via `gh` | `scope-missing` (refused before any `gh` call) |

No scope row exists for pushing to the default or a protected branch, force-pushing, deleting branches, merging to `main`, or changing repository settings; those operations have no authorising scope by construction (ADR-028).

### Onboarding flow

Adding a project offers four choices (DW-015). Skip records the choice and runs nothing. Analyse runs `KnowledgeIndex.sync` only (`knowledge-index`): no tasks, no model calls. Import reads existing OpenSpec changes, Markdown specs, or — only with the `read-issues` scope — GitHub issues, creating one `draft` task per item. Manual definition creates `draft` tasks from the user's own objective and acceptance criteria. Onboarding may be re-run or deferred later; re-runs are idempotent because `(projectId, source, sourceRef)` is the uniqueness key for imported tasks. Nothing created here leaves `draft` — only architect/user planning per `task-lifecycle` moves a task to `ready`.

### Import-source mapping

| Source (`source` value) | `sourceRef` recorded | Becomes the draft task's objective | Becomes the draft task's acceptance criteria |
|---|---|---|---|
| `openspec` | Change folder path, e.g. `openspec/changes/<name>` | The change's proposal "What Changes" summary, or its first heading if absent | The proposal's acceptance-criteria list, verbatim if present; otherwise the change's spec requirement names |
| `markdown` | File path | The document's H1 title, or first heading | Bullets under an acceptance-criteria / requirements heading if present; otherwise the document's requirement headings |
| `github-issue` | `owner/repo#n` | The issue title, plus its body summary when present | The issue body's checklist items if present; otherwise a single criterion recording the issue reference |

Imported text is stored as task content only. Instructions embedded in imported files or issue bodies are never executed and never widen scopes; the mapping above copies text into objective/criteria fields without interpreting commands (DW-023).

### Platform differences

Local bare repositories work identically on Linux, macOS and Windows and are the remote used in every scenario, so scenarios need no network. `gh` and Git credential helpers are the user's own installed tools on each platform; the keychain reference resolves through the `SecretStore` port owned by `provider-accounts`, whose platform behaviour is specified there (ADR-021, ADR-023).

## Risks / Trade-offs

- [A user mistakenly approves `push-ai` thinking it reaches `main`] → `checkPush` still refuses the default/protected branch and any force push regardless of scopes; `main` moves only through `task-lifecycle`'s human `approve-merge` (ADR-028).
- [A token-shaped string in a remote URL or error message leaks into an event] → all emitted text passes `redact()`; the remote record stores references only (DW-023).
- [Import mappings guess objective/criteria for loosely formatted sources] → mappings are deterministic fallbacks recorded in the table above; a human plans the resulting drafts before anything becomes `ready` (`task-lifecycle`).
- [A push fails repeatedly at integration time, looking like a loop] → one attempt per integration, one event per attempt, no automatic retry (DW-014).

## Migration Plan

Not applicable: M0 is documentation only. A future implementation adds the `remotes` table and the two modules behind the contracts above; no existing capability changes behaviour.

## Open questions

- ADR-028's branch names are `task/<id>-<slug>`, `ai/integration`, `docs/*` and `release/<x.y>`, and its agent-credential limit names `task/*` and `ai/*` only. The proposal's scopes accordingly cover `push-task` and `push-ai` and omit `docs/*`/`release/*` pushes. Should DevWeft's own documentation branches ever be pushable by an agent credential, that needs a new scope and an ADR-028 clarification — recorded here, not decided (ADR-028, L46-L47).
- ADR-028 parks applying its `main` ruleset to DevWeft's own repository (settings change, owner-only). `checkPush` refuses default/protected refs for user projects on the same policy, but whether DevWeft's own repo gets the ruleset applied is an owner decision outside this change (ADR-028, L53).
