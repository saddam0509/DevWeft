# Spec Delta

## MODIFIED Requirements

### Requirement: Review queue recording and human approval gate
The controller SHALL queue `task_complete` work for review in a store `reviews` row, record pass/fail verdicts on that row (including a pass by the `full` integration mode), integrate `reviewed` work, and refuse `approveMerge` for any non-human actor; failed and rejected work stays traceable. (PRD DW-009; ADR-014, ADR-017, ADR-028)

#### Scenario: Running to awaiting-review on completion
- **WHEN** the worker calls `task_complete` with a valid current fencing token and the checkout contains committed changes on `task/<id>-<slug>`
- **THEN** the tasks row status becomes `awaiting-review` and a reviews row is created in the review queue

#### Scenario: Review pass integrates to ai/integration
- **WHEN** the architect marks an `awaiting-review` task as passed
- **THEN** the task becomes `reviewed` and may be integrated into `ai/integration`

#### Scenario: Review fail sets rejected
- **WHEN** the architect marks an `awaiting-review` task as failed
- **THEN** the task becomes `rejected` and remains readable with its review events

#### Scenario: Agent or architect cannot approve-merge
- **WHEN** an agent or the architect attempts `task approve-merge`
- **THEN** the command is refused and the task status is unchanged

#### Scenario: Policy pass is recorded
- **WHEN** the `full` integration mode passes a task
- **THEN** the reviews row holds verdict `pass` and reviewer `auto-review`
