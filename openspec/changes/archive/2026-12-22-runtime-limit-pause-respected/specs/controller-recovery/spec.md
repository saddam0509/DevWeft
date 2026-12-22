## ADDED Requirements

### Requirement: A limit pause recorded at run time is respected

When a worker's output records a provider stop that limit-pauses an account until a named reset, the attempt's exit SHALL return the task to `ready` without consuming a retry, and the scheduler SHALL NOT lease the paused account before its `pausedUntil` passes. (DW-006, DW-010; ADR-021; acceptance F07)

#### Scenario: No relaunch before the reset

- **WHEN** an agent prints a limit line naming a reset, the account is paused, and the agent exits
- **THEN** the task is `ready` with reason `limit-pause`, its retry budget is unchanged, and no attempt launches on that account before the reset

## MODIFIED Requirements

### Requirement: Recovery leasing uses different-provider candidates

When a task returns to a leasable state after its provider/account was limit-paused or failed,
the scheduler SHALL lease it only to an eligible different-provider candidate. If none exists,
the task SHALL stay `ready` with wait reasons recorded and no model call, until a pause expires
(then it leases on the paused account itself) or a different-provider candidate becomes eligible. (DW-006, DW-010, DW-011; ADR-021)

#### Scenario: Limit pause recovers on another provider

- **WHEN** a task's account is limit-paused and a different-provider candidate is eligible
- **THEN** the task returns to `ready` with a new fencing token and leases to the different-provider candidate; same-provider accounts are never chosen

#### Scenario: No recovery candidate waits honestly

- **WHEN** a task is limit-paused and no different-provider candidate is eligible
- **THEN** the task stays `ready` with no lease, an event records the wait, no model call is made, and the empty-queue classification is `quota`

#### Scenario: Pause expiry resumes leasing automatically

- **WHEN** the paused account's `pausedUntil` passes (or a different-provider candidate becomes eligible)
- **THEN** the waiting task leases on a subsequent tick without manual intervention, on the paused account itself when no different-provider candidate is eligible
