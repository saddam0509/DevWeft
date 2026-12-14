# client-api delta

## ADDED Requirements

### Requirement: Task lifecycle commands
`POST /v1/tasks/:id/commands` (scope `local`) SHALL accept `cancel`, `hold`, `release-hold`, `pause`, `retry`, `request-changes`, `edit` and `delete`, returning the single error envelope: 200 with the updated (or follow-up) task, 409 naming the current state when the command does not apply, 403 for read-only/remote-viewer principals. (DW-022, DW-024; ADR-018; task-lifecycle-controls)

#### Scenario: Lifecycle command succeeds with an audit event
- **WHEN** a local principal holds a `ready` task
- **THEN** the response is 200 with the task `blocked`, and a `task-command` event records actor, command, from→to and reason

#### Scenario: Inapplicable command is refused 409
- **WHEN** a local principal pauses a `draft` task
- **THEN** the response is the 409 `illegal-transition` envelope naming the current state, and no status changes

### Requirement: Request-changes note is required and preserved
`request-changes` SHALL require a non-empty note (cleaned via `cleanNoteText`), move the task `awaiting-review → rejected`, and append `Reviewer requested: <note>` to the follow-up task's acceptance criteria. (DW-009, DW-024; ADR-018; task-lifecycle-controls)

#### Scenario: Missing note is refused
- **WHEN** `request-changes` is sent with an empty or absent note
- **THEN** the response is the 400 `bad-request` envelope and no task changes

#### Scenario: Note lands on the follow-up
- **WHEN** `request-changes` succeeds
- **THEN** the follow-up task's acceptance criteria end with `Reviewer requested: <note>` and the response names the follow-up id
