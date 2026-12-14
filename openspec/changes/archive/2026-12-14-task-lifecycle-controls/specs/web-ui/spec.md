# web-ui delta

## ADDED Requirements

### Requirement: Task lifecycle actions in the UI
The Tasks view and task sheet SHALL offer exactly the owner commands valid for the task's status, ALL derived from one pure `taskActions(status, scope)` helper; without `local` scope every action is disabled with the reason "Needs local access". (DW-024; ADR-019; task-lifecycle-controls)

#### Scenario: Actions match the status
- **WHEN** a `running` task's sheet opens with a local session
- **THEN** the actions bar offers pause and cancel, and cancel requires a confirm step explaining the worker is stopped and its branch and checkout are kept

#### Scenario: Read-only session sees disabled actions
- **WHEN** a session without local scope opens a task sheet
- **THEN** every valid action renders disabled with the reason "Needs local access"

### Requirement: Approvals request-changes
The Approvals view SHALL offer "Request changes" next to Pass/Fail; it requires a note, its confirm names the follow-up task that will be created, and the created follow-up id is shown after the command succeeds. (DW-009, DW-024; ADR-019; task-lifecycle-controls)

#### Scenario: Note is required before confirming
- **WHEN** the owner opens request-changes and leaves the note empty
- **THEN** the confirm action stays disabled and names the follow-up task id that will be created once a note exists

#### Scenario: Confirm sends one command
- **WHEN** the owner confirms request-changes with a note
- **THEN** exactly one `request-changes` command is sent and the follow-up task id from the response is shown
