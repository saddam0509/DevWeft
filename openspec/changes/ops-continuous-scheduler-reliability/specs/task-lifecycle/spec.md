# Spec Delta

## ADDED Requirements

### Requirement: Classifiable blocker reasons

Every task that cannot currently be leased SHALL carry a durable, inspectable blocker reason
distinguishing unresolved-dependency, missing-decomposition, owner-only, quota, and
reviewer/architect vacancy. The reason SHALL be recorded in the store event stream (and the
supervision/task surfaces where present), never only in controller memory. (DW-009, DW-010, DW-024; ADR-017, ADR-021)

#### Scenario: Dependency-blocked task names its blockers

- **WHEN** a task cannot promote because a dependency is unfinished, missing, `failed` or `rejected`
- **THEN** the recorded reason names each blocking dependency id and its status, and independent tasks still lease

#### Scenario: Incomplete draft names what is missing

- **WHEN** a `draft` task lacks its objective or acceptance criteria
- **THEN** the recorded reason is `missing-decomposition` naming the absent fields, and the task stays unpromoted with no lease

#### Scenario: Owner-only block is explicit

- **WHEN** a task is `blocked` pending a human decision, an `approved-merge` human approval, or a secret-detected refusal
- **THEN** the recorded reason is `owner-only` with the action needed, and no agent or leader can clear it

### Requirement: Blocked and draft tasks never delay independent work

A `blocked`, incomplete `draft`, `awaiting-review`, quota-paused `ready` or `retryable`-exhausted
task SHALL NOT delay promotion or leasing of any independent runnable task in the same or any
later tick, across projects as well as within a project (subject only to the global/per-project
caps). (DW-004, DW-009; ADR-014, ADR-017)

#### Scenario: Blocked task beside runnable task

- **WHEN** task A is `blocked` and task B is runnable in the same project
- **THEN** B promotes and leases on the next tick without waiting for A's blocker

#### Scenario: Incomplete draft beside runnable task

- **WHEN** an incomplete draft and a complete runnable task coexist
- **THEN** the complete task leases; the draft stays unpromoted and unleased

#### Scenario: Blocker clearing resumes automatically

- **WHEN** a blocked task's recorded blocker clears (dependency reaches the satisfied set, decision recorded, missing fields supplied)
- **THEN** the task returns to `ready` and becomes leasable on a subsequent tick without manual rescheduling
