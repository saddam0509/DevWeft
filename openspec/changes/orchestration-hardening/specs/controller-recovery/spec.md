## ADDED Requirements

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

## MODIFIED Requirements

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
