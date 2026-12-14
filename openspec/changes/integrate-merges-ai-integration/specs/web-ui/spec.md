## ADDED Requirements

### Requirement: Integration activity shows the merge commit
The Web UI activity feed SHALL render `integration-recorded` events with the merge commit short SHA, target branch and task in the detail text. (PRD DW-022; ADR-019)

#### Scenario: Integrated task shows its merge SHA
- **WHEN** the activity feed lists an `integration-recorded` event
- **THEN** the detail names the short merge SHA, `ai/integration` and the task branch
