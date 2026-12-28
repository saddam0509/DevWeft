# Tasks

Small tasks, each with its proof. Implemented in one session on the chat
branch; the owner's Windows and macOS run stays open.

## 1. Research and owner decisions

- [x] 1.1 Confirm what already exists: device probe each tick, `recommendWorkers` (RAM reserve 2048 MB, 2048 MB per worker, `cpus - 1`, load cap with hysteresis), controller lease cap, per-task worktrees, stall stop, watchdog memory policy
- [x] 1.2 Record the owner decision: GPU bounds local-model choice only, not the worker count
- [x] 1.3 Record the correction: the architect plans and requests stops; the controller launches and stops (single writer, ADR-017)

## 2. Scope parsing (`src/workers/scope.ts`)

- [x] 2.1 `parseFileScope` reads paths and globs from the in-scope text; prose is ignored; proof `workers/workers.test.ts`
- [x] 2.2 Windows separators, `./` and a trailing `/` are normalised; proof same test
- [x] 2.3 `scopePathsOverlap`: equal path, directory prefix, `*`/`**` glob, bare file name; proof overlap test
- [x] 2.4 `findScopeConflicts` and `admitScopeClaims` are deterministic, first claim wins; proof order test
- [x] 2.5 A task with no claim never blocks and is never blocked; proof no-scope test

## 3. Controller guard (`src/controller/controller.ts`)

- [x] 3.1 Phase 4 checks the scope guard before `leaseTask`
- [x] 3.2 The holder is read from the live task row, so a task leased in the same tick holds its claim; proof `controller/scope-guard.test.ts`
- [x] 3.3 A wait records one `scope-conflict` event with holder and both paths; a repeat tick records nothing; proof same test
- [x] 3.4 The waiting task stays `ready` and leases after the holder completes; proof same test
- [x] 3.5 Two tasks with no declared scope still run in parallel; proof same test

## 4. Worker state (`src/workers/states.ts`)

- [x] 4.1 `classifyWorkerOutput`: working, needs-input, provider-stop, unknown
- [x] 4.2 A provider limit wins over a question (disguised prompt is a stop); proof worker-state test
- [x] 4.3 `serve` records one `worker-needs-input` event per attempt; no event for a limit or plain output; proof typecheck plus the state test (no serve-level assertion yet)

## 5. Documents

- [x] 5.1 `docs/operations/PARALLEL-WORKERS.md`: resource limit, scope claims, states, safe stop, architect/controller/watchdog split, GPU rule
- [x] 5.2 README row
- [x] 5.3 `PROJECT-STATUS.md` and `SESSION-HANDOVER.md`

## 6. Verification

- [x] 6.1 `npm run typecheck` exit 0
- [x] 6.2 `workers/workers.test.ts` and `controller/scope-guard.test.ts` pass (7 tests)
- [x] 6.3 The full controller suite 132/132 and the serve dispatch/lifecycle/device/recovery suites 15/15 pass
- [x] 6.4 `oxlint --deny-warnings` clean: 0 warnings, 0 errors on 826 files
- [x] 6.5 `openspec validate parallel-worker-guard --strict` valid; `--all --strict` 68/68
- [x] 6.6 Windows run (2026-12-28, Windows 11): workers, controller, serve dispatch/lifecycle/device/recovery suites 160 pass / 0 fail / 5 skip; live: two real OpenCode workers ran in parallel on one project
- [ ] 6.6b macOS run (owner)

## Follow-ups (out of scope here)

- Show scope waits and questions in the Web/TUI supervision views.
- A separate architect agent that plans from the queue and writes task briefs.
- Stop-on-memory-pressure policy that checkpoints first (watchdog already has
  the memory thresholds; the safe-stop decision is not automated yet).
- VRAM-aware admission for local-model workers (the fit check exists; the
  admission rule does not).
