## Why

Acceptance F07 (`checkpoint-race-e2e.test.ts`) found a P0 bug: after an agent prints a provider limit line, serve records the account pause, but the worker scheduler relaunches the same paused account at once and the stopped attempt consumes a retry (`exited-without-report`). The living specs say a limit pause consumes no retry and the paused account waits for its reset (PRD DW-006, DW-010; ADR-021).

## What Changes

- The controller accepts a candidates accessor; serve passes one that joins live account state (`architectCandidates`), so a pause recorded at run time reaches `eligible()` on the next lease attempt.
- An attempt whose output paused an account exits as `limit` (task back to `ready`, no retry consumed) instead of `exited-without-report`.
- Recovery leasing: with no different-provider candidate, the failed account itself leases again once its recorded pause has passed (never another same-provider account), so single-provider setups resume after the reset.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `controller-recovery`: run-time limit pauses are respected; pause expiry resumes on the paused account.

## Impact

`packages/devweft/src/controller/{controller,types,harness}.ts`, `packages/devweft/src/cli/serve.ts`, one unit test, and the F07 acceptance test un-skipped. No new dependency.
