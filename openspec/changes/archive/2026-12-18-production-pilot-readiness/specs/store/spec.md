# store delta

## ADDED Requirements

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
