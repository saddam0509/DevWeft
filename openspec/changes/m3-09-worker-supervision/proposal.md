## Why

The owner asked (2026-12-10) for a product feature like the development watchdog: monitor workers, notice when one has failed, crashed or hung, and review it. The controller already maps a crash exit to `retryable` and reconciles after its own restart, but a hung worker that produces nothing holds its lease until expiry, nothing escalates a task that keeps failing, and there is no supervision view.

Traceability: owner request 2026-12-10; DW-005, DW-010; ADR-017, ADR-022, ADR-039 (development watchdog as precedent); living specs `controller-recovery`, `worker-execution`.

## What Changes

- Stall detection: an attempt with no activity (output, checkpoint or MCP call) for `stallMinutes` (default 15) is stopped (whole process tree) and recorded as `attempt-stalled`. The task becomes retryable, using one attempt.
- Escalation: a task that ends `failed` after its attempt budget records `supervision.escalated` with the last reasons, for the owner or architect to review.
- Supervision view: `GET /v1/supervision` (read scope) and `devweft supervise`. It lists running attempts with last-activity age, and recent crashes, stalls and escalations with reasons.

## Capabilities

### Modified Capabilities
- `controller-recovery`: stall detection, escalation and the supervision view (ADDED).
- `configuration`: `stallMinutes` key (ADDED).

## Impact

The dispatcher in `cli/serve.ts` (activity tracking and a periodic stall check), the controller for escalation, `api/api.ts`, `cli/index.ts`, a new `cli/supervise.ts`, config schema. No migration, no dependency.
