# store Specification

## Purpose
The durable store behind the DevWeft Store port (ADR-017): one `node:sqlite` WAL file, forward-only migrations, the orchestration tables, an append-only events log, fenced leases and checkpoints.

## Requirements

### Requirement: Open a WAL single-writer store
The store SHALL open a database file at a caller-supplied path in WAL mode with `synchronous=FULL`, foreign keys on and a busy timeout, as the single writer, creating the file with mode 0600. (ADR-017; PRD DW-009, DW-024)

#### Scenario: Open creates a WAL database with restricted permissions
- **WHEN** the store opens a new file path
- **THEN** `PRAGMA journal_mode` is `wal`, `synchronous` is FULL, foreign keys are on, and the database file mode is 0600 on POSIX

#### Scenario: Reopening keeps committed rows
- **WHEN** the store closes and reopens the same file
- **THEN** previously committed rows are still present

#### Scenario: Explicit transaction rollback discards writes
- **WHEN** a `withTransaction` callback throws
- **THEN** every write in the transaction is rolled back and the error propagates

#### Scenario: Nested transaction is refused
- **WHEN** `withTransaction` is called while a transaction is already open on the same store
- **THEN** it throws and no write is made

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

### Requirement: Append-only events with never-reused ids
The store SHALL keep an append-only `events` table whose AUTOINCREMENT id strictly increases and is never reused, even after deletion or restart; each event carries `project_id`, optional `task_id`, `kind`, `actor`, payload and timestamp. (ADR-017; ADR-018)

#### Scenario: Event ids increase monotonically
- **WHEN** events are appended one after another
- **THEN** each returned id is strictly greater than the previous

#### Scenario: Event ids are never reused after deletion
- **WHEN** the latest event row is deleted and a new event is appended
- **THEN** the new id is greater than the deleted id

#### Scenario: Events after a given id replay in order
- **WHEN** events are queried with `afterId`
- **THEN** exactly the events with id greater than `afterId` are returned, in id order

### Requirement: Fenced leases and stale-writer refusal
Lease acquisition SHALL be compare-and-set with a per-task token that strictly increases and is never reused; renewal with the current token extends expiry; any fenced write carrying a stale, released or expired token SHALL be refused, counted, and recorded as an events row. (ADR-017; ADR-018; PRD DW-010)

#### Scenario: Acquire is compare-and-set
- **WHEN** a second owner tries to acquire a task whose lease is still valid
- **THEN** acquisition returns no lease and the current token is unchanged

#### Scenario: Tokens strictly increase across leases
- **WHEN** a task is leased, released (or expired) and leased again
- **THEN** the new token is strictly greater than every earlier token for that task

#### Scenario: Renewal extends expiry and keeps the token
- **WHEN** the owner renews before expiry with the current token
- **THEN** expiry moves later and the token is unchanged

#### Scenario: Stale token write is refused and recorded
- **WHEN** a checkpoint (or other fenced write) carries a token older than the task's current token
- **THEN** the write is refused, the refusal counter increases by one, and the events log gains a stale-writer row

#### Scenario: Released or expired lease cannot write
- **WHEN** a fenced write carries a token whose lease was released or has expired
- **THEN** the write is refused even though the token was once current

#### Scenario: Foreign-key violations are refused
- **WHEN** a row references a non-existent task
- **THEN** the insert is refused by the foreign key

### Requirement: Checkpoints save without changing status
The store SHALL persist checkpoint rows (task, project, attempt, state, progress, evidence reference, timestamp) under the fenced guard, and saving a checkpoint SHALL NOT change the task's status. (PRD DW-010)

#### Scenario: Checkpoint during work keeps the task status
- **WHEN** a checkpoint is saved with the current token for a running task
- **THEN** a checkpoints row exists and the task status is unchanged

#### Scenario: Latest checkpoint is returned for resume
- **WHEN** checkpoints were saved for several attempts
- **THEN** the latest checkpoint for the task is the newest row by insertion order

### Requirement: Crash safety under SIGKILL
A writer killed by SIGKILL mid-transaction SHALL leave only whole committed transactions visible on reopen, with integrity ok. (ADR-017; PRD DW-010)

#### Scenario: No partial transaction survives SIGKILL
- **WHEN** a child process writing batches in BEGIN IMMEDIATE transactions is killed with SIGKILL and the database is reopened
- **THEN** `PRAGMA integrity_check` is ok and every batch present is complete (no partial batch)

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

### Requirement: Leadership tables in the store

The store SHALL keep one leadership lease row and one leadership configuration row per project, with `project_id` NOT NULL on both, created by migration 6. (ADR-017; DW-007, DW-010)

#### Scenario: Migration 6 creates the leadership tables

- **WHEN** the store opens a fresh database
- **THEN** `schema_version` reports 6 and `leadership_leases` and `leadership_configs` exist

#### Scenario: Leadership rows require project_id

- **WHEN** a leadership lease or configuration row is inserted without `project_id`
- **THEN** the insert fails

### Requirement: Fenced leadership lease accessors

Leadership acquisition SHALL be compare-and-set with a per-project token that strictly increases and is never reused; renewal with the current token extends expiry; a stale, released or expired leadership token SHALL be refused, counted, and recorded as a `stale-writer` event. (ADR-017; DW-010)

#### Scenario: Leadership acquire is compare-and-set

- **WHEN** a second candidate tries to acquire leadership while a live lease exists
- **THEN** acquisition returns no lease and the current token is unchanged

#### Scenario: Leadership tokens strictly increase

- **WHEN** leadership is acquired, transferred, and acquired again
- **THEN** each new token is strictly greater than every earlier token for that project

#### Scenario: Leadership renewal keeps the token

- **WHEN** the holder renews before expiry with the current token
- **THEN** expiry moves later and the token is unchanged

#### Scenario: Stale leadership token write is refused

- **WHEN** a leadership-guarded write carries an older token
- **THEN** the write is refused, the refusal counter increases by one, and a `stale-writer` event is recorded

### Requirement: Project registry rows are stored
The store SHALL keep a `projects` table (id, absolute `repository_path`, `target_branch`, `created_at`) created by the next forward-only migration after version 12, with add/list/get/remove accessors; adding a duplicate id SHALL be refused. (ADR-017; DW-009)

#### Scenario: Project row is added and read back
- **WHEN** a project is added with an id, absolute repository path and target branch
- **THEN** `getProject` returns the row and `listProjects` includes it, in id order

#### Scenario: Duplicate project id is refused
- **WHEN** a project with an existing id is added again
- **THEN** the add is refused and the stored row is unchanged

#### Scenario: Removed project is gone
- **WHEN** a project is removed and the store is reopened
- **THEN** `getProject` returns null and `listProjects` omits it

### Requirement: Registered providers and agents are metadata-only store rows

The system SHALL persist provider and agent records in append-only `providers` and `agents` tables holding metadata only (id, kind, display name, base URL, command argv, sandbox level, enabled flag, timestamps); no column SHALL hold a credential or secret. (UF-07, UF-08; DW-005, DW-006, DW-023; ADR-017, ADR-021, ADR-041)

#### Scenario: Record round-trips through the store

- **WHEN** a custom provider with a base URL and an enabled flag is upserted and re-read
- **THEN** every field returns unchanged, and the schema contains no secret-bearing column

#### Scenario: Migration adds tables without touching existing rows

- **WHEN** the store migrates to the new schema version on an existing database
- **THEN** all prior tables and rows are unchanged and the two new tables exist and are empty

### Requirement: Event history indexes

Schema migration 25 SHALL add indexes on `events` for the history access paths: `(project_id, id)`, `(task_id, id)`, `(project_id, kind, created_at)` and `(created_at)`. The migration SHALL be additive and SHALL NOT rewrite or delete existing rows. (ADR-017; F11)

#### Scenario: Fresh and upgraded stores carry the indexes

- **WHEN** a store opens on migration 25
- **THEN** all four indexes exist on `events` and existing event rows are unchanged

#### Scenario: History and prune queries use the indexes

- **WHEN** SQLite plans `SELECT ... FROM events WHERE project_id = ? AND kind = 'transition' AND created_at >= ?` and `DELETE FROM events WHERE created_at < ?`
- **THEN** the query plans name `events_project_kind_created_idx` and `events_created_at_idx` respectively

### Requirement: Event retention prune

The store SHALL provide `pruneEvents(before)` that deletes only events with `created_at < before` in one transaction and appends one `events-pruned` audit event carrying the cutoff and deleted count when anything was deleted. A non-positive or non-finite cutoff SHALL be refused. Deleting nothing SHALL add no audit event. The default policy SHALL be keep-forever; pruning is an explicit operator action. (ADR-017; F11)

#### Scenario: Only old events are deleted

- **WHEN** `pruneEvents(cutoff)` runs with one event before the cutoff and one after
- **THEN** the old event is gone, the newer event remains, and exactly one `events-pruned` event is appended

#### Scenario: Empty prune adds no audit event

- **WHEN** `pruneEvents(cutoff)` deletes zero rows
- **THEN** the method returns 0 and the event count is unchanged

### Requirement: Pre-migration snapshot before a forward upgrade

When opening an existing file store whose recorded schema version is lower than
the latest known migration, the store SHALL write a verified snapshot of that file
before the first pending migration runs, at `<store>.pre-migration-v<N>.db` with a
`<snapshot>.sha256` sidecar, where `N` is the version being left. If the snapshot
cannot be written or verified, opening SHALL fail with a `StoreError` and no
migration SHALL run. (ADR-017, ADR-032; PRD DW-009, DW-024)

#### Scenario: Upgrade writes a snapshot before migrating

- **WHEN** an older store at version N is opened and pending migrations exist
- **THEN** `<store>.pre-migration-v<N>.db` and its `.sha256` sidecar exist before
  any migration runs, the snapshot reports schema version N, and the store then
  reaches the latest version

#### Scenario: Snapshot restores the pre-upgrade data

- **WHEN** the snapshot is restored into a fresh home with the restore command
- **THEN** the task, event and evidence counts match the pre-upgrade store and
  the restored schema version is N

#### Scenario: Failed snapshot refuses the upgrade

- **WHEN** the snapshot cannot be written or fails its integrity check
- **THEN** opening throws a `StoreError` naming the store and the expected
  snapshot path, no migration runs, and the store keeps version N

### Requirement: One snapshot per source version, file stores only

One snapshot SHALL exist per source schema version. An existing snapshot for that
version SHALL be reused when its checksum verifies and replaced when it does not.
No snapshot SHALL be written for a fresh store at version 0 or for an in-memory
store, and `preMigrationSnapshot: false` SHALL be the only way to skip it. The
change SHALL add no dependency and SHALL reuse the existing backup code. (ADR-017,
ADR-032, ADR-028; PRD DW-009)

#### Scenario: Reopening reuses one snapshot per version

- **WHEN** a store without pending migrations is opened again, or an upgraded
  store later crosses the next version
- **THEN** an intact snapshot for the version being left is reused, and a
  damaged snapshot is replaced, so exactly one snapshot file exists per version

#### Scenario: Fresh store and opted-out open write no snapshot

- **WHEN** a new empty file store is created, or an existing store is opened with
  `preMigrationSnapshot: false`, or an in-memory store is opened
- **THEN** no `.pre-migration-*` file is written beside any store path
