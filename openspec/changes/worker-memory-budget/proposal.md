# Proposal — worker-memory-budget

## Why

On a 16 GB Windows host with ~6 GB available, DevWeft never ran a second worker. Two causes in `device/recommend.ts`:

1. **Running workers are counted twice.** Free RAM is measured after running workers already hold their memory, yet the formula `floor((free − reserve) / perWorker)` treats the result as the *total* worker count. One running worker plus 6100 MB free gives 1, so the second slot never opens.
2. **The 2048 MB per-worker budget is ~3× the measured cost.** A live OpenCode worker tree on Windows (opencode, MCP server, PTY helper, shells) measured 538 MB working set / 765 MB committed (2026-12-28). Remote-model agents do not hold model weights; local model servers hold them once, outside the worker.

Near the threshold the count also flipped 1↔2 on every tick, writing a `concurrency-changed` event each time.

## What changes

- The RAM bound becomes `running + floor((free − reserve) / perWorker)`, minimum 1: free RAM is the room for *additional* workers, and a shortfall below the reserve lowers the count (no worker is stopped).
- Default per-worker budget 1024 MB (reserve stays 2048 MB).
- New config key `workerMemoryMb` (number, minimum 256, default 1024, user-only trust: a repository file cannot raise parallelism by lowering it) passed to both `recommendWorkers` call sites in `cli/serve.ts`.

## Out of scope

- Measuring per-worker memory live and adapting the budget; a configurable reserve; a separate RAM hysteresis tracker (the corrected formula removes the observed flapping; the load and pressure trackers are unchanged).

## Traceability

- PRD: DW-016, DW-021. ADR: ADR-023 (cross-platform), ADR-031 (parallel workers). GitHub issue: none yet. EXECUTION.md: parallel-worker scenarios.
- Evidence: Windows takeover check, PROJECT-STATUS 2026-12-28.

## Owner approval

None required (no dependency, spend or ADR change). The owner asked on 2026-12-28 whether 2 GB per worker is needed; lead architect approved under the continuous-development mandate.
