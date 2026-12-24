## ADDED Requirements

### Requirement: Drafted tasks run in build order
Tasks synced from a model-drafted OpenSpec change SHALL each depend on the previous task in `tasks.md` order, so they launch one after another. (DW-009, DW-022; ADR-014)

#### Scenario: Second drafted task waits for the first
- **WHEN** a model draft with tasks 1.1 and 1.2 is synced
- **THEN** the task for 1.2 depends on the task for 1.1 and does not launch while 1.1 is unreviewed

### Requirement: A new task branch includes its reviewed dependencies
When a new task branch is created, the system SHALL merge each reviewed but not yet integrated dependency's task branch into it before the worker starts; a conflicting merge SHALL be aborted, recorded as an event, and the task SHALL start from its clean base. (DW-010, DW-014; ADR-022)

#### Scenario: Dependant sees the reviewed work
- **WHEN** task B depends on task A, A is `reviewed` and not integrated, and B is leased
- **THEN** B's new branch contains A's commits

#### Scenario: Conflicting dependency merge is abandoned safely
- **WHEN** merging A's branch into B's new branch conflicts
- **THEN** the merge is aborted, an event names A and the conflict, and B starts from its clean base
