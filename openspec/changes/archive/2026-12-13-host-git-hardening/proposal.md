# Proposal

## Why

Host processes run `git` against agent-writable per-task checkouts outside the worker sandbox:

1. The checkout provider's resume path runs `git -C <checkout> rev-parse` on an existing checkout before any check (`checkout/index.ts:176-184`).
2. The leak guard runs `git -C <checkout> diff` on the task checkout before `running → awaiting-review` (`vault/leak-guard.ts:97`, wired in `cli/serve.ts:1666`).

A sandboxed agent (or a prompt-injected worker) can write inside its checkout, including `.git/config` and a `.git` pointer file. Git then executes agent-controlled programs during those host operations: `core.fsmonitor` hook programs (probed: fires on plain `git status`), `core.hooksPath` hooks (e.g. `reference-transaction`, `post-commit`), `diff.external` / textconv drivers on `git diff`, and a `core.sshCommand` / protocol `ext::` command on fetch/push. The fsmonitor probe confirms execution: a script named by `core.fsmonitor` in the checkout's config ran on a plain status call. This is F4 (MASTER-PROGRAMME R-M03, GitHub #114): agent-controlled code executes with host privileges, outside the sandbox, silently defeating ADR-022 isolation.

## What Changes

- One shared hardened-git helper in `checkout/` (no new dependency): every host git invocation prepends `-c core.fsmonitor=false -c core.hooksPath=<null-device> -c core.sshCommand=false -c diff.external= -c core.pager=cat` (with the `diff.external=` entry corrected to the `--no-ext-diff` flag per probe evidence — see design.md) and `--no-ext-diff`/`--no-textconv` where diff/log/show is used; env `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=null-device`, `GIT_TERMINAL_PROMPT=0`, `GIT_OPTIONAL_LOCKS=0`.
- Pointer validation before any host git on a task checkout: `.git` must be a directory DevWeft created or a `gitdir:` file whose target resolves inside the expected repository `worktrees/` area recorded at creation; otherwise fail closed with a clear error; use `lstat`, do not follow symlinks.
- Harden the two agent-writable-checkout call sites: checkout provider resume/create (checkout/index.ts) and the vault leak guard's branch diff (vault/leak-guard.ts). Both keep their argv-array, no-shell posture.
- Tests (`node:test`, `*.test.ts` next to code): a checkout with `.git` redirected to a directory whose config sets `core.fsmonitor=<script touching a marker>` — the host operation must refuse or not execute it, marker absent; also cover hooksPath and diff.external; a normal checkout still works (existing checkout tests pass).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `worker-sandbox`: add requirements that host git operations on agent-writable task checkouts are hardened (fsmonitor/hooks/external-diff/sshCommand/pager neutralized, system/global config ignored) and that a tampered `.git` pointer fails closed before any git runs.

## Impact

- Code: `packages/devweft/src/checkout/index.ts` (shared helper + pointer validation + resume/create wiring), `packages/devweft/src/vault/leak-guard.ts` (diff wiring), `packages/devweft/src/checkout/checkout.test.ts` + `packages/devweft/src/vault/leak-guard.test.ts` (new cases). No other module changes required.
- APIs, store schema, sandbox backend, execution adapters: unchanged. `packages/devweft/src/execution/index.ts` and `packages/devweft/src/sandbox/*` are owned by another worker and are **not** touched.
- The trusted project repository's own config is deliberately left alone: a user's own hooks still run for the user's own repo (checkout creation on the trusted repo, remote push, project registration probe). Only agent-writable checkouts are hardened; the boundary is documented in design.md.
- Dependencies: none new (ADR-028). No spend, no install, no GitHub settings change.

## Out of scope

- Hardening the trusted project repository's own git operations (checkout `update-ref`/`rev-parse` on the repository, remote push, `isGitWorkTree` registration probe, plugin clone pinning, EGM review-folder `git init`): those repos are user-owned or DevWeft-owned, never agent-writable.
- `.gitattributes` filter drivers, `.husky`/`package.json` scripts run by later npm/git commands inside a checkout, and any agent-writable content executed by the worker itself inside the sandbox: later commands the user or the worker runs are a separate boundary (see design.md §Not covered).
- Editing `execution/index.ts` or `sandbox/*`; any ADR text; PROJECT-STATUS / SESSION-HANDOVER / MASTER-PROGRAMME / ROADMAP / AGENTS.md edits (architect-owned).

## Owner approval required

None for this change (no new dependency, spend, install, protected GitHub setting, or ADR change). Lease holder may approve and apply under the continuous-development mandate (ADR-036). No commit, push, merge or archive is performed by this worker.

## Traceability

- PRD: DW-009 (independent execution), DW-014 (isolated task checkouts), DW-023 (cost/privacy, no unexpected host-side execution)
- ADRs: ADR-022 (per-task shared clones, isolation), ADR-023 (OS support matrix), ADR-028 (releases/gates, no new dependency), ADR-038 (integration-first; host git exception is documented in worker-sandbox spec)
- GitHub issue: #114 (Host git on worker worktrees can execute agent-controlled code via .git pointer / core.fsmonitor, F4)
- MASTER-PROGRAMME: R-M03 (Sandbox F4: host git on agent worktrees runs agent-controlled fsmonitor/hooks; P0)
- EXECUTION.md scenarios: §Git and review (one isolated task checkout per task; clone --shared with main object store read-only, ADR-022)
