## MODIFIED Requirements

### Requirement: Owner-command transitions
The system SHALL allow owner-command edges: draft/ready/blocked/checkpointed/retryable/leased/running→cancelled, ready→blocked with `owner-hold: <reason>` (released by blocked→ready), running→checkpointed (owner pause), and draft→blocked on a cancelled dependency. A `draft` task SHALL carry a `draft-held` marker event (no status change) blocking promotion until `mark-ready` clears it; distinct from `owner-hold`, and `hold-draft`/`mark-ready` outside `draft` SHALL be refused.

#### Scenario: Cancelled is terminal and never satisfies a dependency
- **WHEN** a task with dependents is cancelled
- **THEN** the task is `cancelled`, satisfies no dependency, and its `draft`/`ready` dependents become `blocked` with reason `dependency cancelled: <id>`

#### Scenario: Owner pause checkpoints a running task
- **WHEN** the owner pauses a `running` task
- **THEN** the live attempt is stopped with reason `owner-pause`, the lease is released, the task is `checkpointed` with its checkout kept, and the next attempt's prompt carries "Resumed after owner pause" plus any owner notes

#### Scenario: Held draft is never promoted
- **WHEN** a complete draft carries the `draft-held` marker and the scheduler ticks
- **THEN** the task stays `draft`, no lease is created, and a deduplicated `owner-only` blocker with reason `draft-held` is recorded (F6)

#### Scenario: Mark ready clears the hold
- **WHEN** the owner issues `mark-ready` on a held draft
- **THEN** the marker clears, the task stays `draft` until the next tick's unchanged promotion phase, and an incomplete draft records `missing-decomposition` instead of promoting (F6)

#### Scenario: Hold-draft outside draft is refused
- **WHEN** `hold-draft` or `mark-ready` targets a non-`draft` task
- **THEN** the command is refused with the status unchanged and the refusal recorded (F6)
