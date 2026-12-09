## MODIFIED Requirements

### Requirement: Store schema
The system SHALL keep tables tasks, task_deps, leases, checkpoints, reviews, integrations, events and ui_sessions with columns and keys as designed, `project_id` on every project-scoped row, and an append-only events table whose AUTOINCREMENT id is the SSE id and is never reused. (ADR-017)

#### Scenario: Every row carries project_id
- **WHEN** any project-scoped row is inserted into tasks, task_deps, leases, checkpoints, reviews or integrations
- **THEN** the row has a non-null `project_id` matching its project

#### Scenario: Events ids are append-only and never reused
- **WHEN** events are written after a controller restart
- **THEN** each new event id continues the AUTOINCREMENT sequence and no earlier id is reused

#### Scenario: Migrations are forward-only and recorded
- **WHEN** the store opens a fresh database file
- **THEN** a `schema_version` row records version 2 and opening a database recorded at a higher version is refused

#### Scenario: Insert without project_id is refused
- **WHEN** a project-scoped row is inserted without `project_id`
- **THEN** the schema refuses the insert
