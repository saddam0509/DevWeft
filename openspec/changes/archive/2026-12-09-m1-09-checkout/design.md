# Design: Per-task checkout with `git clone --shared` (M1-09)

## Inputs and authority

- Living specs: `openspec/specs/task-lifecycle/spec.md` (requirement "Per-task checkout") and `openspec/specs/worker-sandbox/spec.md` (requirement "Checkout cloning never exposes main").
- Archived designs: `openspec/changes/archive/2026-12-09-task-lifecycle-controller/design.md` ("Per-task checkout (ADR-022)") and `openspec/changes/archive/2026-12-09-worker-execution-sandbox/design.md` (isolation backends; worktree model rejected, shared-clone model chosen, gate lines 119–130).
- Gate evidence: `docs/research/evidence/sandbox_gate.mjs` — shared clone at lines 34–36, main objects bound read-only at lines 52–53, clone-commit/main-untouched and controller-fetch checks at lines 124–130.
- Task: M1-09 / GitHub #25. PRD DW-009, DW-014. ADRs ADR-022, ADR-028, ADR-038, ADR-039.

## Contract implemented

```
CheckoutProvider.create({ repositoryPath, checkoutsRoot, projectId, taskId, slug, baseRef? })
  -> Checkout { path, branch, repositoryPath, objectsPath, readOnlyPaths, writablePaths }
CheckoutProvider.remove(checkout) -> void        // idempotent
objectsPathFor(repositoryPath) -> string          // <repo>/.git/objects (bare: <repo>/objects)
```

Types live in `packages/devweft/src/checkout/index.ts` (the module port), following neighbouring module conventions (single-file module like `sandbox`/`models`; `createCheckoutProvider(options?)` factory with an injectable git runner and `gitPath` for tests).

- `Checkout.path` is `<checkoutsRoot>/<projectId>/<taskId>`. The living spec's `<data>/checkouts/<project>/<task>` shape is produced by the caller passing `<data>/checkouts` as `checkoutsRoot` (M1-11 wiring); this module never computes the data root itself (platform module owns that, ADR-032, out of scope here).
- `Checkout.branch` is `task/<taskId>-<slug>`. `slug` is validated (`/^[A-Za-z0-9][A-Za-z0-9._-]*$/`, no `..`, no trailing `.`/`/`); `taskId` and `projectId` must be single path segments (no separators, no `..`). Invalid input fails before any git invocation.
- `Checkout.readOnlyPaths` is `[objectsPath]`, `Checkout.writablePaths` is `[path]`: exactly the mount pair the sandbox `SandboxSpec` needs (`writablePaths`/`readOnlyPaths`), so M1-10/M1-11 wiring is a direct pass-through.
- `remove(checkout)` deletes `checkout.path` recursively and never runs git in the main repository. Removing an already-removed checkout is a no-op success.

## How `create` works

1. Validate inputs (above). Resolve `repositoryPath` and `checkoutsRoot` to absolute paths.
2. Determine the branch start point: `baseRef` if given, else the repository's current `HEAD` (symbolic ref target resolved to a commit). If `refs/heads/task/<id>-<slug>` does not exist in the main repository, create it at the start point (`git update-ref`). This is the one deliberate write to the main repository, and it is to the task's own branch namespace only (ADR-028) — never to `main` or any protected branch. An existing task branch is reused as-is (resume after checkpoint/retry keeps the checkout's history; a fresh clone of an existing branch resumes from its tip).
3. `git clone --shared --branch <branch> -- <repositoryPath> <path>`. `--shared` writes `objects/info/alternates` in the clone pointing at the main object store; the clone's own object store stays empty for borrowed objects, so worker commits land only in the clone and can never move main refs (gate lines 124–126).
4. Verify the alternates file exists and names the main object store; return the `Checkout` with mount paths.

Git is invoked with an argument array via `node:child_process` (`execFile`/`spawnSync` with `shell: false`, the default), never through a shell string: repository paths and slugs cannot inject commands. The child environment is the caller's environment minus nothing git needs, with `GIT_CONFIG_NOSYSTEM` unset and no network: `--shared` local clones do no network I/O. If the `git` binary is missing or a git command exits non-zero, `create` rejects with an error naming the command and stderr tail; no partial checkout is left counted as success (the destination directory git created is left for `remove` to clean, or removed immediately — see below).

Concurrency: two `create` calls for the same task would race on the shared clone; the controller owns one lease per task at a time (scheduler, M1-06), so this module relies on that single-writer invariant rather than locking. Recorded here, not enforced.

## How `remove` works

`rm -rf` of the clone directory only. The alternates file lives inside the clone, so it dies with the directory. The main repository is never written: no `git gc --prune` (which would prune objects the clone borrows — ADR-022 consequence, TECHNICAL-ARCHITECTURE §3), no ref deletion (the task branch stays in main for review/fetch-back; review integration is a later task). Read-only files inside the clone (the sandbox may have created them) are handled by forcing removal.

## Open questions from the archived designs, and how this change settles them

1. **Task-slug allocation when two tasks share a slug** (task-lifecycle design OQ2) — the branch is `task/<id>-<slug>`: the id makes it unique, so no allocator is needed in this module. Settled: the provider only validates the slug shape; allocation of ids/slugs stays with the architect/controller.
2. **macOS/Windows checkout mechanics** (worker-execution design: Seatbelt/WSL2 unverified) — `git clone --shared` and argument-array spawning are cross-platform Node/git behaviour; no OS branch exists in this module. The sandbox mount semantics differ per OS (M1-05/M6), but the returned paths are plain absolute paths. Settled: no platform differences here; L1-mount proof in tests is Linux-only and skipped elsewhere, matching the sandbox module's convention.
3. **Bare repositories** — the living spec speaks of "the project repository"; a bare repo has its objects at `<repo>/objects`, a working repo at `<repo>/.git/objects`. Settled: `objectsPathFor` returns `<repo>/objects` when `<repo>/HEAD` and `<repo>/objects` exist and `<repo>/.git` does not; otherwise `<repo>/.git/objects`. Tested with a bare source repository.
4. **Resume vs recreate** (implicit in checkpoint/retry scenarios: "the checkpoint and checkout are kept") — settled: `create` is idempotent per task. If the clone directory already exists on the task branch, `create` returns it without re-cloning (verify branch + alternates); retry/resume after `blocked`/`retryable`/`checkpointed` therefore keeps worker commits. A caller that wants a fresh clone removes first.
5. **`git gc --prune` on main** — settled by both living specs: never run by this module. Cleanup is directory removal only.
6. **Direct `git` spawn vs SandboxBackend** (worker-sandbox requirement "All processes start only through SandboxBackend", whose exception names only the `agent-manager` adapter) — `git clone` is DevWeft infrastructure run by the controller host with the user's own privileges, not a worker process; routing it through the sandbox would hide the main repository from the very clone meant to borrow it. This matches the task body's explicit instruction ("Use the git CLI through node:child_process"). **Flagged for the lead architect:** the living spec's exception list does not yet name the checkout module; the architect may want a spec amendment listing it alongside the `agent-manager` adapter. This change's delta scenarios pin the behaviour; it does not amend that requirement.

## Deferred to later tasks (named in the delta spec, not implemented here)

- Controller wiring: call `create` when a task is leased, `remove` at terminal states (`failed`, `rejected`, `approved-merge`) — M1-11. This module exposes the port only.
- Fetch-back of the task branch for review and `ai/integration` integration — later task (Out of scope in the queue task).
- Push to a remote — M3.
- The `devweft task checkout` CLI rendering — M1-11.

## Platform differences

None in this module: `git clone --shared`, alternates files and argument-array process spawning behave identically on Linux, macOS and Windows. The tests that need bubblewrap (L1 mount proof) skip on non-Linux, as in the sandbox module.

## References

- ADR-022 — Worker isolation (shared-clone model); ADR-028 — Branch/release policy (`task/<id>-<slug>` namespace); ADR-038, ADR-039.
- PRD: DW-009, DW-014. EXECUTION.md line 19.
- Gate evidence: `docs/research/evidence/sandbox_gate.mjs` lines 34–36, 52–53, 124–130.
