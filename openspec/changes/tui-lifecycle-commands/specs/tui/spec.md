# tui delta

## ADDED Requirements

### Requirement: TUI lifecycle commands mark-ready, hold-draft, edit, delete
The TUI lifecycle action surface SHALL include `mark-ready`, `hold-draft`, `edit` and `delete` in addition to `cancel`, `hold`, `release-hold`, `pause`, `resume`, `retry`, `request-changes`. Each posts `{ command: <cmd>, ... }` to `POST /v1/tasks/:id/commands` through `runLifecycleCommand`. `delete` requires a confirm step before the POST; `edit` opens an inline field form. Refusals print a message and exit non-zero. (DW-003, DW-021, DW-024; ADR-018, ADR-020; tui-lifecycle-commands)

#### Scenario: mark-ready sends mark-ready command
- **WHEN** a user selects `mark-ready` for a `draft` task in the TUI
- **THEN** `runLifecycleCommand` POSTs `{ command: 'mark-ready' }` to `POST /v1/tasks/<id>/commands` and prints the resulting status

#### Scenario: hold-draft sends hold-draft command
- **WHEN** a user selects `hold-draft` for a `draft` task in the TUI
- **THEN** `runLifecycleCommand` POSTs `{ command: 'hold-draft' }` and prints the resulting status

#### Scenario: edit sends edit patch
- **WHEN** a user submits the edit form for a `draft`/`ready`/`blocked` task with title, objective, acceptance, depends-on and role
- **THEN** `runLifecycleCommand` POSTs `{ command: 'edit', title, objective, acceptance, dependsOn, role }` and prints the resulting task

#### Scenario: delete requires confirm then posts delete
- **WHEN** a user selects `delete` for a `draft`/`cancelled` task with attempt 0
- **THEN** a confirm step is shown ("This cannot be undone."); after confirm, `runLifecycleCommand` POSTs `{ command: 'delete' }` and prints `{ taskId, deleted: true }`

#### Scenario: inapplicable command refused 409
- **WHEN** `delete` is attempted on a `running` task or `edit` on a `running` task
- **THEN** the response is the 409 `illegal-transition` envelope naming the current state, no status changes, and the TUI prints the message
