# Spec Delta

## ADDED Requirements

### Requirement: TUI auto-integrate setting
The workspace TUI SHALL offer an unchecked "Integrate automatically after a passed review" field in the New project and Register repository forms, and SHALL show the setting in Settings › Setup with a listed key that changes it after confirmation. (DW-003, DW-014; ADR-020)

#### Scenario: Create with it on
- **WHEN** a person checks the field and submits either form
- **THEN** the project is registered with auto-integrate on

#### Scenario: Change later
- **WHEN** a person presses the key in Settings › Setup and confirms
- **THEN** the setting changes and the row shows the new value

#### Scenario: Change refused
- **WHEN** the controller refuses the change
- **THEN** the TUI shows the refusal and the row keeps the old value

### Requirement: TUI approval shows automatic integration
When auto-integrate is on, the workspace TUI approval confirmation SHALL say the task will also be integrated into `ai/integration`, and the result SHALL show the merge SHA or the refusal reason. (DW-003, DW-024; ADR-020, ADR-028)

#### Scenario: Confirmation and success
- **WHEN** a person approves a task in a project with auto-integrate on and the merge is clean
- **THEN** the confirmation named `ai/integration` and the result shows the short merge SHA

#### Scenario: Refusal
- **WHEN** the automatic attempt is refused
- **THEN** the result says the approval was recorded and gives the refusal reason

#### Scenario: Setting cannot be read
- **WHEN** the TUI cannot read the setting before confirming
- **THEN** the confirmation says the task may also be integrated if the setting is on
