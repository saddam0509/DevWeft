# web-ui delta — task ↔ OpenSpec synchronisation

## MODIFIED Requirements

### Requirement: Task views over the existing contract
The UI SHALL list tasks for a project and show one task's status and events, using only existing `client-api` endpoints, and SHALL show the change link (`changeName`, `specItemId`) with a `tasks.md#<specItemId>` anchor and a clearly visible warning on any migration-era task that has no link. (DW-003, DW-024, DW-004; ADR-019, ADR-036)

#### Scenario: Task list renders endpoint data
- **WHEN** an admitted user opens the task list
- **THEN** it renders the tasks returned by the endpoint, or an explicit empty state

#### Scenario: Task detail shows status and events
- **WHEN** a user opens a task
- **THEN** the detail view shows its status and its events, or an explicit error state

#### Scenario: Linked task shows its change link
- **WHEN** a task has `changeName` and `specItemId`
- **THEN** the list and detail show the change name with a `tasks.md#<specItemId>` anchor to its line

#### Scenario: Standalone task shows a clearly visible warning
- **WHEN** a task has no change link
- **THEN** the list and detail show one clearly visible warning that it belongs to no OpenSpec change

## ADDED Requirements

### Requirement: Change picker with New change creates a stub
The task-create dialog and the TUI `:new-task` flow SHALL offer a change picker (existing changes from the metadata endpoint, plus "New change") with identical behaviour in both (UF-14); choosing "New change" creates the change (proposal stub plus `tasks.md`) and links the task, and the picker is keyboard operable. (DW-004, DW-003; ADR-019, ADR-020)

#### Scenario: New change in the picker creates a stub and links
- **WHEN** a user creates a task choosing "New change" with a title
- **THEN** the change folder, proposal stub and `tasks.md` exist, the task's line is appended, and the task shows the link

#### Scenario: Picker is keyboard operable
- **WHEN** a keyboard user opens the task-create dialog
- **THEN** the change picker and "New change" are reachable and operable by keyboard, with focus returned on close

#### Scenario: TUI picker matches the Web UI
- **WHEN** a user creates a task through the TUI `:new-task` picker
- **THEN** the same choices produce the same stub, the same line and the same recorded link as the Web dialog
