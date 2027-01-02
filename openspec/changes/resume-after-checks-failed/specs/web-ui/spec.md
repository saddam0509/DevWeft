## MODIFIED Requirements

### Requirement: Checks and run records in the web UI
The web UI SHALL let a person review and confirm detected checks per project, show each task's run records on its detail page, and show per-model first-try pass rate and average retries (DW-024, DW-017).

#### Scenario: Blocked by checks
- **WHEN** a task is blocked with `checks-failed`
- **THEN** its detail page shows the failing check and output tail with Resume task and Edit checks actions, and no Release hold action

#### Scenario: Edit checks
- **WHEN** the person chooses Edit checks on that task
- **THEN** Settings opens at the project's Automatic checks card

#### Scenario: Resume refused
- **WHEN** the server refuses the resume
- **THEN** the page shows the server's message and the task's current state

#### Scenario: Read-only session on a blocked task
- **WHEN** a read-only session opens a task blocked with `checks-failed`
- **THEN** no Resume task action is offered
