## ADDED Requirements

### Requirement: A conflicted task can be redone on the latest integration branch
After an integration of a task is refused for a conflict, a local principal SHALL be able to send the task back with "Redo on latest": the old branch is kept as a backup ref, the task branch and checkout are recreated at the current `ai/integration` tip, and the task returns to `ready` with an owner note naming the conflicting paths and the backup branch. (DW-009, DW-010, DW-014; ADR-014, ADR-022)

#### Scenario: Redo keeps the old work and starts fresh
- **WHEN** a reviewed task's integration was refused for conflicts and the person confirms Redo on latest
- **THEN** a backup branch holds the old tip, the task branch points at the `ai/integration` tip, and the task is `ready` with a note naming the paths and the backup

#### Scenario: Redo needs a recorded conflict
- **WHEN** Redo on latest is requested for a task with no refused integration
- **THEN** it is refused with 409 and nothing changes

### Requirement: A conflicted reviewed task can be rejected
After an integration of a reviewed task is refused for a conflict, a local principal SHALL be able to reject it with `conflict-reject`; the task branch is left untouched. A fail review or other command SHALL NOT take the reviewed → rejected edge. (DW-010; ADR-014)

#### Scenario: Reject a conflicted task
- **WHEN** a reviewed task's integration was refused for conflicts and the person confirms Reject
- **THEN** the task is rejected with reason `conflict-reject` and its branch is unchanged
