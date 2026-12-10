## Decisions

1. **Module.** `packages/devweft/src/device/` with `detectDeviceProfile(probe)` over an injectable probe (Node `os` and `fs.statfs` by default; fixtures in tests). Every reading is `{ value, source, confidence }` or `unknown`.
2. **Recommendation.** `recommendWorkers({ maxWorkers, freeRamMb, cpus, load1, running, reserveMb, perWorkerMb })`. Defaults: reserve 2048 MB for the system and controller, 2048 MB per worker (matching the living spec's scenarios: 16384 MB free with cap 4 gives 4; 6144 MB free gives 2). CPU bound: at most `cpus - 1`, minimum 1. If `load1 / cpus >= 0.9`, the result is capped at `running`. Unknown RAM falls back to 1 worker, with a reason. Reasons name each binding constraint.
3. **Live use.** The controller tick takes an optional `capacity()` function; serve passes one that probes live and calls `recommendWorkers`. The tick leases while `runningAttempts < capacity`. An event `concurrency-changed { from, to, reasons }` is recorded only when the value changes.
4. **Sizing knobs.** `reserveMb` and `perWorkerMb` are constants in the module now. A config key can follow if owners need it.
5. **Surface.** `GET /v1/device` (read scope) and `devweft device` print the profile and the current recommendation.
6. **Out of scope.** Install offers and the GPU/VRAM fields (local-models task).

## Architect review (2026-12-10)

Accepted as written. Capacity = min(maxWorkers, RAM after reserve / per-worker, cpus-1, load cap), at least 1; unknown RAM falls back to 1; a shrink only withholds new leases; `concurrency-changed` only on change; maxWorkers is max-number trust (a repository file may only lower it).
