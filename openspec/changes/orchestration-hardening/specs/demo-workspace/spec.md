## ADDED Requirements

### Requirement: Demo tasks have one real branch and checkout
Each demo task SHALL use the branch `task/<id>-<slug>` in the recorded task, the demo repository and its checkout under `<data>/checkouts`, so diff and integrate act on real commits. (DW-024; ADR-022)

#### Scenario: Completed demo task
- **WHEN** the demo is seeded
- **THEN** a completed task's diff is non-empty
