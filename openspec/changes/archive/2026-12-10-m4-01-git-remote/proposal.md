# Proposal

## Why

The approved living spec `git-remote` (DW-014, DW-023; ADR-028) defines an optional Git remote — explicit connection, credentials by reference only, approved mutation scopes, a `checkPush` gate, and push-failure behaviour — but no code implements it: there is no `remotes` table, no remote module, and no way to connect, push or run scoped GitHub operations. M4-01 implements that spec so a project can optionally publish task/integration branches without ever weakening the no-remote local flow, the protected-branch rule, or the single-writer boundary.

## What Changes

- New `remote/` module with the `git-remote` requirements: connect/scope changes gated on the admitted `local` scope; three auth methods recorded by name/reference only (`gh`, `credential-helper`, `keychain-token`); `checkPush` before every push (never `main`/target without approval, only `task/<id>-<slug>` with `push-task` or `ai/integration` with `push-ai`, ADR-028); other branch shapes refused; non-fast-forward and explicit force refused; repository settings never changed; auth/network failure keeps local commits with exactly one recorded attempt, no retry loop; GitHub operations (`open-pr`, `read-issues`, `comment-issues`) each require their scope checked before any `gh` call.
- Store migration 9: `remotes` table (project id, remote URL, granted scopes, auth method name + keychain reference, timestamps) plus accessors. Migrations 7 and 8 ship as marked no-op placeholders (`SELECT 1;` naming M3-03 and M3-06): they are reserved by parallel tasks and the architect replaces them at integration.
- `GitRunner` reuse from `checkout/` (execFile argument arrays, no shell) for all git invocations; git is fetched through the injected runner so tests use local bare repositories only, never a network remote.
- New `devweft remote` CLI (`cli/remote.ts`): a loopback client of the running controller (`devweft serve`, ADR-017 single writer) — `connect`, `scopes`, `status`, `push`, `open-pr`, `issues`, `comment`, plus a refused `settings` verb. All surface goes through `serve` (`api/api.ts` routes + `ServeHandler`); the CLI never opens the store and refuses credential-shaped flags by construction.
- No requirement text changes: the living spec is already approved and every scenario is implemented as written. This change therefore declares `skip_specs: true`; the mechanics it settles are recorded in `design.md`.

## Capabilities

### New Capabilities

None. The `git-remote` capability already exists as an approved living spec.

### Modified Capabilities

None — no requirement is added, modified or removed. Implementation only; see `design.md` for the settled mechanics and the one deferred scenario named there.

## Impact

- Affected code: new `packages/devweft/src/remote/`; store migration 9 + placeholders 7–8 and accessors in `packages/devweft/src/store/`; remote routes in `packages/devweft/src/api/api.ts`; handler methods in `packages/devweft/src/cli/serve.ts`; `devweft remote` CLI in `packages/devweft/src/cli/remote.ts` with registration lines in `packages/devweft/src/cli/index.ts`; `GitRunner` reuse via `packages/devweft/src/checkout/index.ts` (no behaviour change there).
- No new dependencies (Node 24 built-ins only), no network calls in tests, no credentials read or stored, no changes to OmniRoute, DSH or global OpenCode config, no paid calls.
- Known integration follow-ups (owned by the architect, outside this task's files): replace the no-op migration 7 (M3-03) and 8 (M3-06) placeholders at integration.
- EXECUTION.md scenarios affected: none named for the remote suite; traced via the living spec PRD/ADR ids instead.

## Traceability

- PRD ids (as cited in the living spec `openspec/specs/git-remote/spec.md`): DW-014, DW-023.
- ADRs: ADR-028 (branch policy, checkPush, scopes, no settings changes), ADR-022 (worker isolation; no credentials in worker-reachable state), ADR-017 (single writer — only `devweft serve` opens the store), ADR-018 (loopback admission; `local` scope), ADR-021 (credentials known only by reference/name, never stored).
- GitHub issue: #43.
- Owner approval required: none. No new dependency, ADR change, spend, install or GitHub setting; M3/M4 release 0.3 work was opened by the architect under the integration-first strategy (ADR-038).
