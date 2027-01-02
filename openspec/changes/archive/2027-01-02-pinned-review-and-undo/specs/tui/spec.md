# Spec Delta

## ADDED Requirements

### Requirement: TUI pinning and undo
With auto-integrate on, the workspace TUI approval SHALL show the pinned diff and send its SHA. The merge confirmation SHALL send the previewed SHA. A listed key SHALL undo an `integrated` task after asking for a reason. (DW-003, DW-010, DW-022; ADR-020)

#### Scenario: Pinned approval
- **WHEN** a person approves a task
- **THEN** the command carries the SHA of the diff summarised in the confirmation

#### Scenario: Undo
- **WHEN** a person presses the undo key on an integrated task and gives a reason
- **THEN** the result shows the short revert SHA

#### Scenario: Refusal
- **WHEN** the controller refuses a stale approval or an undo
- **THEN** the TUI shows the refusal
