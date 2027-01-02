## ADDED Requirements

### Requirement: Checks for unreported work
When a project has confirmed checks, work from a clean exit without `task_complete` SHALL pass those checks before `awaiting-review`, and a failure SHALL count toward the same limit (DW-022, ADR-041).

#### Scenario: Unreported work passes
- **WHEN** a worker exits cleanly with new commits and the checks pass
- **THEN** the task moves to `awaiting-review` with a passing run record

#### Scenario: Unreported work fails
- **WHEN** the checks fail and the limit is not reached
- **THEN** the task becomes `retryable` and the next attempt receives the failure report

#### Scenario: Limit reached
- **WHEN** that failure is the third
- **THEN** the task is blocked with `checks-failed` and its lease is released

#### Scenario: Checks cannot run
- **WHEN** running the checks throws an error
- **THEN** the task does not reach `awaiting-review`

#### Scenario: Long checks
- **WHEN** the checks take longer than the lease lifetime
- **THEN** the lease is kept and the result is still applied

#### Scenario: Cancelled during checks
- **WHEN** the task is cancelled while those checks run
- **THEN** the task stays cancelled

### Requirement: Run records name the agent and model used
Each run record SHALL store the agent and model that ran the attempt, and the model report SHALL group tasks by the model of their first run (DW-024, ADR-017).

#### Scenario: Scheduler-chosen model
- **WHEN** a task with no chosen model runs on a dispatched model
- **THEN** its run record and the model report name that model

#### Scenario: Model unknown
- **WHEN** no model is known for the run or the task
- **THEN** the report groups the task under `unknown`
