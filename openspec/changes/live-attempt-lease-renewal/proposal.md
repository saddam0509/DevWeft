## Why

The first real end-to-end run (OpenCode on the owner-authorised free route `omniroute/coding-free-fallback`, scratch install, 2026-12-13) exposed a lease defect. Task leases were never renewed: `store.renewLease()` had no caller. After the fixed 60 s lifetime the scheduler marked the running task `retryable` with reason `lease-expiry` and launched a second attempt while the first agent was still working in the same checkout. Fake runners finish instantly, so tests had never shown it.

## What Changes

- On every dispatcher tick, before the scheduler's expiry sweep, `serve` renews the task lease of every live, unstalled attempt it launched. The renewal uses the lease's own lifetime and the attempt's fencing token.
- A worker that exits, or is stopped as stalled, stops renewing, so its lease expires exactly as before.

## Impact

- `packages/devweft/src/cli/serve.ts` (dispatcher), plus a test in `supervision-dispatch.test.ts`. No schema, API or dependency change.
- Register R-C01; Gate C; MM-18; DW-014 (fenced single-writer leases).
