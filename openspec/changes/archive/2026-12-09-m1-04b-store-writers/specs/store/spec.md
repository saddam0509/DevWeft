## MODIFIED Requirements

### Requirement: Forward-only numbered migrations
Migrations SHALL be numbered and forward-only, recorded in a `schema_version` table and mirrored to `PRAGMA user_version`; opening a database newer than the code knows SHALL be refused. (ADR-017; PRD DW-009)

#### Scenario: Fresh database migrates to the latest version
- **WHEN** the store opens an empty file
- **THEN** `schema_version` and `user_version` both report version 2 and all tables exist

#### Scenario: Reopening an up-to-date database is a no-op
- **WHEN** the store reopens a database already at the latest version
- **THEN** the version is unchanged and no migration runs again

#### Scenario: Newer database is refused
- **WHEN** the store opens a database whose recorded version exceeds the latest known migration
- **THEN** opening is refused with an error and the version is unchanged

#### Scenario: A failed migration leaves the previous version
- **WHEN** a migration throws part-way through
- **THEN** its changes roll back and the recorded version stays at the previous number

### Requirement: Schema tables and project_id
The store SHALL create `tasks`, `task_deps`, `checkpoints`, `reviews`, `integrations` and `events` (plus `leases`, `schema_version` and `ui_sessions`) with `project_id` NOT NULL on every project-scoped row, and task rows SHALL carry the Task contract columns. (ADR-017; PRD DW-009, DW-024)

#### Scenario: Every project-scoped row carries project_id
- **WHEN** a task, lease, checkpoint, review or integration row is inserted
- **THEN** its `project_id` is non-null and matches its task

#### Scenario: Rows without project_id are refused by the schema
- **WHEN** any project-scoped table is inserted into without `project_id`
- **THEN** the insert fails

#### Scenario: Task-scoped queries filter by project
- **WHEN** tasks are listed for one project
- **THEN** only rows with that `project_id` are returned

## ADDED Requirements

### Requirement: Reviews rows are written and read by the store
The store SHALL insert, update and read `reviews` rows: a queued review carries a null verdict; a verdict stamp records reviewer, verdict and notes on the row. (ADR-017; PRD DW-009)

#### Scenario: Queued review row is created
- **WHEN** a queued review is inserted for a task
- **THEN** a `reviews` row exists with the task's `project_id`, a null verdict and no reviewer

#### Scenario: Verdict is stamped on the queued row
- **WHEN** a verdict is recorded on a queued review row
- **THEN** the row carries the reviewer, verdict and notes, and remains readable by id and by task

#### Scenario: Review without project_id is refused
- **WHEN** a review is inserted without `project_id` or for a missing task
- **THEN** the insert is refused

### Requirement: Persisted task attempt counter
The store SHALL keep `tasks.attempt` as the durable attempt counter, advanced only by an explicit increment when a lease is acquired. (ADR-017; PRD DW-010)

#### Scenario: Attempt increment persists
- **WHEN** a task's attempt is incremented and the store is reopened on the same file
- **THEN** the tasks row reports the incremented attempt

#### Scenario: Increment on a missing task is refused
- **WHEN** an attempt increment names a task that does not exist
- **THEN** the increment is refused with an error

### Requirement: Expired leases are readable from the store
The store SHALL return lease rows whose expiry is at or before the store clock, optionally filtered by project, including rows written before a restart. (ADR-017; PRD DW-010)

#### Scenario: Expired leases are returned after reopen
- **WHEN** a lease's expiry passes, the store is closed and reopened, and expired leases are listed
- **THEN** the expired lease row is returned and a still-live lease is not

#### Scenario: Expired-lease list filters by project
- **WHEN** expired leases are listed for one project
- **THEN** only rows with that `project_id` are returned

### Requirement: Hashed UI sessions in the store
The store SHALL keep `ui_sessions` rows keyed by the SHA-256 hash of a session id (64 hex chars) with a creation timestamp, and SHALL refuse any other key shape. (ADR-017, ADR-018; PRD DW-009)

#### Scenario: Hashed session is stored and found
- **WHEN** a hashed session id is added
- **THEN** the same hash is found and a different hash is not

#### Scenario: Non-hash session key is refused
- **WHEN** a session key that is not a 64-hex SHA-256 is added
- **THEN** the add is refused with an error and no row is stored

#### Scenario: UI session survives reopen
- **WHEN** a hashed session is added, the store is closed and reopened, and the hash is looked up
- **THEN** the session is still found
