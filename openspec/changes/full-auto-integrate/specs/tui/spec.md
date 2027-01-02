# Spec Delta

## ADDED Requirements

### Requirement: TUI integration mode and status
The workspace TUI SHALL offer the three integration modes in both project forms and in Settings › Setup, show a task's automatic review state and fallback reason, offer a listed key for the per-task opt-out, and mark automatically reviewed tasks in the merge confirmation. (DW-003, DW-014, DW-024; ADR-020)

#### Scenario: Choose full
- **WHEN** a person selects Fully automatic in the New project form and submits
- **THEN** the project is created in `full` mode

#### Scenario: Refused
- **WHEN** the controller refuses `full`
- **THEN** the form shows the reason and keeps its values

#### Scenario: Fallback
- **WHEN** a task that fell back is selected
- **THEN** the TUI shows the reason
