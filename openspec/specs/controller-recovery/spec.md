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
