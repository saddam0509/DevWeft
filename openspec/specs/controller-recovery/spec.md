# controller-recovery Specification

## Purpose
Defines the DevWeft controller's crash restart reconciliation, stale-writer refusal, limit-pause recovery and no-eligible-model handling so that tasks can be reliably resumed after failures or account limits without paid model calls.

## Requirements

### Requirement: Controller crash restart reconciliation
Before dispatch, the scheduler SHALL reconcile persisted leases and attempts. It SHALL record confirmed worker loss, release the exact lease, retain checkout and checkpoint evidence, and return the task to `ready` for a new fencing token. Reconciliation SHALL be atomic and idempotent. (ADR-017; EXECUTION scenario 9; PRD DW-010)

#### Scenario: Crash reconciliation
- **WHEN** the controller restarts and finds an open lease whose owner process is gone
- **THEN** the lease is released, the task returns to `ready` with a new fencing token, and the checkout and checkpoints are kept for resume

#### Scenario: Reconciliation does not repeat after a second restart
- **WHEN** the controller restarts twice against the same reconciled interrupted attempt
- **THEN** the attempt has one interruption event and at most one current lease, with the preserved checkpoint available

#### Scenario: Ambiguous worker identity cannot trigger parallel execution
- **WHEN** the controller cannot safely establish whether the old worker is still active
- **THEN** the controller records the ambiguity, retains the checkpoint and checkout, and starts no second worker in that checkout

### Requirement: Stale-writer refusal

The controller SHALL check the current live lease and apply any fenced store mutation in one transaction, including worker MCP calls. It SHALL refuse any stale writer, count the refusal and record a `stale-writer` event. Lease acquisition SHALL use compare-and-set. (ADR-017; ADR-018)

#### Scenario: Stale token write refusal

- **WHEN** a store write or MCP call carries a fencing token older than the current lease token for the task
- **THEN** the write is refused and an events row records the refusal

#### Scenario: Refusal is counted

- **WHEN** a fenced write is refused for a stale, released or expired token
- **THEN** the store's refused-write counter increases by one and the write has no other effect

#### Scenario: Current token passes the guard

- **WHEN** a fenced write carries the task's current live lease token
- **THEN** the write proceeds and the refusal counter is unchanged

### Requirement: Limit-pause recovery
When an account hits its limit the scheduler SHALL use recoveryCandidates to find eligible candidates whose provider differs from the failed one, never another account of the same provider, return the task to `ready` with a new fencing token, and record the reason as an event. (ADR-021; EXECUTION scenario 2; PRD DW-006)

#### Scenario: Account limit pause recovery
- **WHEN** an account is limit-paused until its reset time
- **THEN** recoveryCandidates finds a provider with an eligible candidate, the task returns to `ready` with a new fencing token, and an events row records the recovery

#### Scenario: No recovery candidate waits for reset
- **WHEN** an account is limit-paused and recoveryCandidates returns an empty set
- **THEN** the task stays `ready` with no lease until an account's pausedUntil passes, no probe or model call is made, and an events row records the wait

### Requirement: No eligible model
If the scheduler finds no eligible candidate for a task, it SHALL leave the task in `ready` and record the reasons as an event, preserving state and reporting honestly. (DW-011; ADR-021)

#### Scenario: No eligible candidate
- **WHEN** the scheduler evaluates a task and finds no candidate with `eligible()` returning empty reasons
- **THEN** the task stays `ready`, an events row records the reasons, and no model call is made

### Requirement: Leadership stale refusal

The controller SHALL refuse a leadership write carrying a stale, released or expired leadership token, count the refusal and record a `stale-writer` event, changing no other state (DW-010; ADR-017).

#### Scenario: Former leader write is refused

- **WHEN** a former leader attempts a leadership-guarded write with its old token after handover
- **THEN** the write is refused, the refusal counter increases by one, a `stale-writer` event is recorded, and no state changes

#### Scenario: Current leader token passes

- **WHEN** a leadership-guarded write carries the project's current leadership token
- **THEN** the write proceeds and the refusal counter is unchanged

### Requirement: Stalled workers are stopped and retried within the budget
The controller SHALL track each running attempt's last activity (output, checkpoint or MCP call). An attempt with no activity for `stallMinutes` SHALL have its whole process tree stopped, be recorded as `attempt-stalled`, and its task SHALL become retryable, consuming one attempt. (DW-005; ADR-022)

#### Scenario: Silent worker is stopped
- **WHEN** a running attempt produces no activity for longer than `stallMinutes`
- **THEN** its process tree is stopped, `attempt-stalled` is recorded with the idle time, and the task is retryable

#### Scenario: Active worker is left alone
- **WHEN** a running attempt keeps producing output within `stallMinutes`
- **THEN** it is not stopped

### Requirement: Exhausted tasks are escalated for review
When a task becomes `failed` after its attempt budget, the controller SHALL record `supervision.escalated` with the reasons of its last attempts, once per failure. (DW-010)

#### Scenario: Repeated crashes escalate once
- **WHEN** a task's final allowed attempt crashes and the task becomes failed
- **THEN** one `supervision.escalated` event lists the crash reasons of its attempts

### Requirement: Supervision view is read-only
The system SHALL provide a read-scope supervision view listing running attempts with last-activity age, and recent stalls, crashes and escalations with reasons, without changing state. (DW-005; ADR-018)

#### Scenario: View lists a stalled attempt
- **WHEN** an attempt was stopped as stalled
- **THEN** the supervision view lists it with its task, idle time and reason

### Requirement: Recovery leasing uses different-provider candidates

When a task returns to a leasable state after its provider/account was limit-paused or failed,
the scheduler SHALL prefer an eligible different-provider candidate. If none exists, the task
SHALL wait with reasons recorded and no model call, until the pause expires and a bounded
backoff since the exit has passed; it then leases on the same route that failed, never on another
account of that provider. (DW-006, DW-010, DW-011; ADR-021)

#### Scenario: Limit pause recovers on another provider

- **WHEN** a task's account is limit-paused and a different-provider candidate is eligible
- **THEN** the task returns to `ready` with a new fencing token and leases to the different-provider candidate; same-provider accounts are never chosen

#### Scenario: No recovery candidate waits honestly

- **WHEN** a task is limit-paused and no different-provider candidate is eligible
- **THEN** the task stays `ready` with no lease, an event records the wait, no model call is made, and the empty-queue classification is `quota`

#### Scenario: Pause expiry resumes leasing automatically

- **WHEN** the paused account's `pausedUntil` passes (or a different-provider candidate becomes eligible)
- **THEN** the waiting task leases on a subsequent tick without manual intervention, on the paused account itself when no different-provider candidate is eligible

#### Scenario: Crash on the only route backs off

- **WHEN** a worker crashes and no different-provider candidate exists
- **THEN** the same route is leased again only after the backoff, including when the exit timestamp is in the future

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

### Requirement: A limit pause recorded at run time is respected

When a worker's output records a provider stop that limit-pauses an account until a named reset, the attempt's exit SHALL return the task to `ready` without consuming a retry, and the scheduler SHALL NOT lease the paused account before its `pausedUntil` passes. (DW-006, DW-010; ADR-021; acceptance F07)

#### Scenario: No relaunch before the reset

- **WHEN** an agent prints a limit line naming a reset, the account is paused, and the agent exits
- **THEN** the task is `ready` with reason `limit-pause`, its retry budget is unchanged, and no attempt launches on that account before the reset

### Requirement: A provider stop pauses the route that ran
A provider stop in worker output SHALL pause the lease owner (`provider/model[/account]`), never another account on the same route. Without a named reset the pause SHALL default to 15 minutes, doubling up to 4 hours for consecutive stops. A further hit while paused SHALL NOT grow the backoff or shorten the pause. (DW-006, DW-010; ADR-021)

#### Scenario: Another account stays eligible
- **WHEN** one account's route is paused and the same provider and model has another account
- **THEN** a ready task can lease the other account

#### Scenario: A named reset is not shortened
- **WHEN** a route is paused until a named reset and a stop without a reset arrives
- **THEN** the pause still ends at the named reset

### Requirement: Only provider envelopes pause in structured output
In structured agent output, only a provider error envelope SHALL be read as a stop; assistant text, tool results and tool metadata SHALL NOT pause any candidate. (DW-006; ADR-021)

#### Scenario: Quoted limit message
- **WHEN** a tool result or assistant message contains "You exceeded your current quota" or status 429
- **THEN** no pause is recorded
