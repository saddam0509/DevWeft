## ADDED Requirements

### Requirement: Task branch starts from the integration branch
A new task branch SHALL start at the `ai/integration` tip when the task has no explicit base and that branch exists, else at `HEAD`; an explicit base wins and an existing task branch is reused unchanged. (DW-014, DW-022; ADR-022)

#### Scenario: Spec on ai/integration is visible to the worker
- **WHEN** the drafted change is committed to `ai/integration` and a linked task is leased
- **THEN** its new task branch starts at the `ai/integration` tip and contains the change files

#### Scenario: No integration branch yet
- **WHEN** the repository has no `ai/integration` branch
- **THEN** the new task branch starts at `HEAD`

#### Scenario: Explicit base wins
- **WHEN** the task row names a base ref
- **THEN** the new task branch starts at that ref
