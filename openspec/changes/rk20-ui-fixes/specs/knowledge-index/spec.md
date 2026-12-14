## MODIFIED Requirements

### Requirement: Sync triggers and counts
Sync SHALL run on project registration, on task completion, and on demand, and SHALL report `{ added, updated, removed, skipped }` counts; each sync SHALL record a durable last-sync marker in the index file so `synced`/`documentCount` can be reported honestly. Registration and completion syncs run in the controller process and are best-effort: a sync failure is recorded (`knowledge.sync-failed`) and never fails registration or completion. (DW-013; ADR-025)

#### Scenario: Manual sync returns counts
- **WHEN** a manual sync is requested after one addition, one edit, one deletion, and one oversize file
- **THEN** the result counts are `added: 1, updated: 1, removed: 1, skipped: 1`

#### Scenario: Registration indexes the project
- **WHEN** a project is registered with serve (add or startup seed) and its README/code contain a word
- **THEN** a search for that word returns the file without any manual sync, and the index reports synced with a positive document count (F5)

#### Scenario: Task completion triggers sync
- **WHEN** a task completes in a project
- **THEN** that project's index is synced with reason `task-completed` before the task is reported complete, and newly committed words become searchable (F5)

#### Scenario: Sync failure never breaks registration
- **WHEN** the registration sync throws (unreadable tree, index error)
- **THEN** the project is still registered, a `knowledge.sync-failed` event is recorded, and search fails safe to empty (F5)
