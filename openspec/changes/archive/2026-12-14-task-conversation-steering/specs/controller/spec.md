# Spec Delta: controller

## ADDED Requirements

### Requirement: Worker pulls owner notes through task.notes

The attempt MCP surface SHALL expose `task.notes`, returning only undelivered owner notes of the attempt's own task (never a caller-supplied task id), recording `operator-note-delivered` for each, and `checkpoint` results SHALL report `pendingNotes`. (R-H13; ADR-017)

#### Scenario: Other task's notes unreachable
- **WHEN** a worker calls `task.notes` with another task's id
- **THEN** only its own task's undelivered notes are returned
