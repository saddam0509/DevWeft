## ADDED Requirements

### Requirement: Resume after failed checks in the TUI
The TUI SHALL offer a resume action for a task blocked with `checks-failed` wherever it lists that task's lifecycle actions (DW-024, ADR-020).

#### Scenario: Resume from the terminal
- **WHEN** a person selects a task blocked with `checks-failed` and confirms the resume action
- **THEN** the TUI sends the `resume` command and shows the task as ready

#### Scenario: Resume refused in the terminal
- **WHEN** the server refuses the resume
- **THEN** the TUI shows the server's message
