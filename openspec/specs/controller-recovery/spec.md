# controller-recovery Specification

## Purpose
Defines the DevWeft controller's crash restart reconciliation, stale-writer refusal, limit-pause recovery and no-eligible-model handling so that tasks can be reliably resumed after failures or account limits without paid model calls.

## Requirements

### Requirement: Controller crash restart reconciliation
On controller start the scheduler SHALL read open leases and the event log, mark workers whose process is gone as interrupted, keep their checkouts and checkpoints, return tasks to `ready` with a new fencing token, and keep the checkout and checkpoints intact for resume. (ADR-017; EXECUTION scenario 9; PRD DW-010)

#### Scenario: Crash reconciliation
- **WHEN** the controller restarts and finds an open lease whose owner process is gone
- **THEN** the lease is released, the task returns to `ready` with a new fencing token, and the checkout and checkpoints are kept for resume

### Requirement: Stale-writer refusal
The system SHALL refuse, as a stale writer, any store write or MCP call whose fencing token is not the task's current live lease token, count the refusal and append a `stale-writer` event; lease acquisition is compare-and-set, and MCP calls reuse the store's guard. (ADR-017; ADR-018)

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
