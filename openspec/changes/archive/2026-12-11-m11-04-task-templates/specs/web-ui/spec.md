## ADDED Requirements

### Requirement: New task flow with templates

The Tasks view SHALL offer a New-task control that opens a dialog to pick a bundled template (or blank), edit title/objective/acceptance/id, and create a draft via `POST /v1/tasks` under local scope. (DW-003, DW-021, DW-024; ADR-041, ADR-019, ADR-018).

#### Scenario: Template pick pre-fills the form

- **WHEN** the user opens New task and selects the `bugfix` template
- **THEN** objective and acceptance fields show that template’s scaffolds and remain editable

#### Scenario: Successful create closes and lists the draft

- **WHEN** the user submits a complete New-task form and the controller returns the created draft
- **THEN** the dialog closes, the Tasks list includes the new task, and no second create is sent

#### Scenario: Create refusal keeps the draft edits

- **WHEN** `POST /v1/tasks` returns an error envelope
- **THEN** the message is shown and the user’s edited fields remain in the dialog

### Requirement: New task dialog accessibility

The New-task dialog SHALL meet the Accessibility baseline: labelled fields, Escape closes, focus trap while open, and visible focus. (DW-021; ADR-041, ADR-019).

#### Scenario: Escape closes without creating

- **WHEN** the New-task dialog is open and the user presses Escape
- **THEN** the dialog closes and no `POST /v1/tasks` is sent
