# Spec Delta

## MODIFIED Requirements

### Requirement: Leases with fencing tokens
The system SHALL keep leases rows: id, task_id, owner, token, expiry, acquired_at, renewed_at. Token is monotonic per task across all of the task's leases (never reused, strictly increasing); acquisition is compare-and-set; renewal with the current token extends expiry. Stale-writer refusal is specified in controller-recovery. (ADR-017; ADR-018)

#### Scenario: Lease renewal extends expiry
- **WHEN** the lease owner renews before expiry with the current token
- **THEN** expiry is moved later and the token is unchanged

#### Scenario: Tokens increase across a task's leases
- **WHEN** a task is leased, released, and leased again
- **THEN** the second lease's token is strictly greater than the first lease's token

#### Scenario: Acquire while leased is refused
- **WHEN** a second owner tries to acquire a task whose lease has not expired
- **THEN** no lease is granted and the current token is unchanged

#### Scenario: Renew with a stale token is refused
- **WHEN** a renewal carries a token older than the current lease token
- **THEN** the renewal is refused and expiry is unchanged

### Requirement: Checkpoints
The system SHALL persist checkpoints (worker state, progress, evidence reference) on worker MCP `checkpoint` calls; a checkpoint during work saves a row and keeps status `running`; `checkpointed` means the worker stopped after saving one. A resumed worker SHALL continue from the latest checkpoint without duplicating prior writes. (EXECUTION scenario 3; PRD DW-010, DW-013)

#### Scenario: Checkpoint during work keeps running
- **WHEN** a worker calls `checkpoint` with the current fencing token and keeps working
- **THEN** a checkpoints row is saved and the tasks row status stays `running`

#### Scenario: Resume from latest checkpoint
- **WHEN** a new worker takes a `checkpointed` or `retryable` task after rescheduling
- **THEN** it starts from the latest checkpoints row for the attempt and makes no store write that repeats an earlier checkpoint's content

#### Scenario: Checkpoint with a stale token is refused
- **WHEN** a worker calls `checkpoint` with a token older than the current lease token
- **THEN** no checkpoints row is saved

### Requirement: Store schema
The system SHALL keep tables tasks, task_deps, leases, checkpoints, reviews, integrations and events with columns and keys as designed, `project_id` on every project-scoped row, and an append-only events table whose AUTOINCREMENT id is the SSE id and is never reused. (ADR-017)

#### Scenario: Every row carries project_id
- **WHEN** any project-scoped row is inserted into tasks, task_deps, leases, checkpoints, reviews or integrations
- **THEN** the row has a non-null `project_id` matching its project

#### Scenario: Events ids are append-only and never reused
- **WHEN** events are written after a controller restart
- **THEN** each new event id continues the AUTOINCREMENT sequence and no earlier id is reused

#### Scenario: Migrations are forward-only and recorded
- **WHEN** the store opens a fresh database file
- **THEN** a `schema_version` row records version 1 and opening a database recorded at a higher version is refused

#### Scenario: Insert without project_id is refused
- **WHEN** a project-scoped row is inserted without `project_id`
- **THEN** the schema refuses the insert
