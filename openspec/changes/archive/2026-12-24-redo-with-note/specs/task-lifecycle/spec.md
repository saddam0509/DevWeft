## ADDED Requirements

### Requirement: A reviewer can redo a task on the latest integration branch with a note
A local principal SHALL be able to send a task in `awaiting-review` or `reviewed` back with "Redo on latest" and a note of 1–2000 characters, even without a refused integration. The old tip is kept as a backup branch, the task branch is recreated at the `ai/integration` tip, and the task returns to `ready` with an owner note that carries the reviewer's note. (DW-009, DW-010; ADR-014, ADR-022)

#### Scenario: Redo with a reviewer note
- **WHEN** a reviewer confirms Redo on latest with a note for an awaiting-review task that never conflicted
- **THEN** a backup branch holds the old tip, the task branch is at the `ai/integration` tip, and the task is `ready` with an owner note containing the reviewer's note

#### Scenario: No conflict and no note
- **WHEN** Redo on latest is requested without a conflict and without a note
- **THEN** it is refused with 409 and nothing changes
