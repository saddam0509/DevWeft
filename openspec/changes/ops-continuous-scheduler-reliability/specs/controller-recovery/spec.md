# Spec Delta

## ADDED Requirements

### Requirement: Recovery leasing uses different-provider candidates

When a task returns to a leasable state after its provider/account was limit-paused or failed,
the scheduler SHALL lease it only to an eligible different-provider candidate. If none exists,
the task SHALL stay `ready` with wait reasons recorded and no model call, until a pause expires
or a different-provider candidate becomes eligible. (DW-006, DW-010, DW-011; ADR-021)

#### Scenario: Limit pause recovers on another provider

- **WHEN** a task's account is limit-paused and a different-provider candidate is eligible
- **THEN** the task returns to `ready` with a new fencing token and leases to the different-provider candidate; same-provider accounts are never chosen

#### Scenario: No recovery candidate waits honestly

- **WHEN** a task is limit-paused and no different-provider candidate is eligible
- **THEN** the task stays `ready` with no lease, an event records the wait, no model call is made, and the empty-queue classification is `quota`

#### Scenario: Pause expiry resumes leasing automatically

- **WHEN** the paused account's `pausedUntil` passes (or a different-provider candidate becomes eligible)
- **THEN** the waiting task leases on a subsequent tick without manual intervention

### Requirement: Restart reconciliation re-derives scheduler state

Controller restart reconciliation SHALL return interrupted attempts (confirmed-gone owner) to
`ready` with checkpoint/checkout retained, leave ambiguous-identity attempts blocked with no
parallel launch, and re-derive every in-memory scheduler datum (per-task eligibility context,
blocked-state signatures, exit holds) from store rows. Reconciliation SHALL be atomic and
idempotent: a second restart over the same rows SHALL NOT duplicate interruption events or leases.
(DW-010; ADR-017)

#### Scenario: Restart recovers interrupted work once

- **WHEN** the controller restarts and finds an open lease whose owner is confirmed gone
- **THEN** the lease is released, the task returns to `ready` for a new fencing token, and exactly one interruption event exists after repeated restarts

#### Scenario: Ambiguous identity never launches in parallel

- **WHEN** restart reconciliation cannot prove whether the old worker is still active
- **THEN** the task stays blocked with checkpoint/checkout retained and no second worker starts in that checkout

#### Scenario: Post-restart tick matches pre-restart behaviour

- **WHEN** a restarted controller ticks over ready, retryable, checkpointed and blocked tasks
- **THEN** promotion, leasing, retry and no-eligible reporting match what the pre-restart controller would have produced from the same store rows
