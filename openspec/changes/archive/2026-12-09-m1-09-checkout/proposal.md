## Why

M1 has no checkout module yet: the controller (M1-06) owns task state but creates no working tree for a worker, and the sandbox (M1-05) can confine a process but has no per-task clone to mount. The `task-lifecycle` and `worker-sandbox` living specs already require one `git clone --shared` checkout per task on branch `task/<id>-<slug>`, with the main object store mounted read-only and the clone writable, and cleanup that never runs `git gc --prune` on the main repository (ADR-022; proven by `docs/research/evidence/sandbox_gate.mjs`, Point 1). This change implements that port as the `checkout` module (M1-09, GitHub #25), so the controller wiring (M1-11) and worker runs (M1-10) have a tested checkout to lease and mount.

## What Changes

- New `checkout` module (`packages/devweft/src/checkout/`): a `CheckoutProvider` port with `create({ repositoryPath, checkoutsRoot, projectId, taskId, slug, baseRef? })` and `remove(checkout)`. index.ts is the port; the git CLI is the only external dependency and is invoked through `node:child_process` with argument arrays (no shell), inheriting no caller environment beyond git's identity/config minimums.
- `create` runs one `git clone --shared --branch task/<id>-<slug>` per task under `<checkoutsRoot>/<projectId>/<taskId>` (the caller supplies the root, e.g. `<data>/checkouts`), creating the branch in the main repository when it does not exist so the clone always checks out the task branch. It returns the paths the sandbox must mount: the clone (writable) and the main object store `.git/objects` (read-only, with the caveat in design.md for bare repositories).
- `remove` deletes the checkout directory (and with it the clone's `objects/info/alternates` file that points at the main object store) without touching the main repository: no `git gc --prune`, no ref edits. Removal is idempotent.
- MODIFIED delta for `task-lifecycle` "Per-task checkout" and `worker-sandbox` "Checkout cloning never exposes main": requirement statements stay identical where they already describe this module; scenarios are copied verbatim, plus added scenarios for the provider contract (branch creation, mount paths, cleanup isolation, no shell).
- Tests-first with `node:test`: throwaway real git repositories in a temp folder prove a commit in the clone does not move `main`, the alternates file points at the main object store, cleanup removes the clone and leaves `main` untouched, and (where bubblewrap is available) an L1 sandbox worker with the returned mounts can commit in the clone but cannot write the main repository.

## Impact

- PRD: DW-009, DW-014.
- ADR-022 (worker isolation; shared-clone model), ADR-028 (protected branches; task branch namespace), ADR-038 (integration-first), ADR-039 (development operations). No ADR conflicts.
- GitHub #25.
- EXECUTION.md: line 19 (one isolated task checkout and branch per task, `git clone --shared` with the main object store read-only).

## Out of scope

- `ai/integration` merge mechanics and review integration (later task): fetching the task branch back for review is the architect's/controller's later step; this module only creates, describes and removes checkouts.
- Push to a remote (M3); the `devweft task checkout` CLI rendering (M1-11); controller wiring that calls `create`/`remove` on lease/terminal transitions (M1-11).

## Owner approval required

None. No new dependency (the `git` CLI is an external tool already required by DevWeft, invoked via `node:child_process`), no ADR change, no spend, no install, no GitHub settings change. Note: this module spawns `git` directly; the "all processes through SandboxBackend" rule in `worker-sandbox` names the same exception class as the `agent-manager` adapter (DevWeft's own infrastructure, not worker processes) — recorded as an open question in design.md for the lead architect, not decided silently.
