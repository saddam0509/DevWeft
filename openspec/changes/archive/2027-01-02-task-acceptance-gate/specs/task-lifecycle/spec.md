## ADDED Requirements

### Requirement: Acceptance gate before review
When a project has confirmed checks, the controller SHALL run them in the task sandbox after `task_complete` and before `awaiting-review`, return failures to the agent, and block the task with reason `checks-failed` after two failed retries (DW-022, ADR-041).

#### Scenario: Checks pass
- **WHEN** the agent completes a task and every confirmed check exits 0
- **THEN** the task moves to `awaiting-review` with a passing run record

#### Scenario: Checks fail and the agent fixes it
- **WHEN** a check fails on the first attempt and passes on the retry
- **THEN** the agent receives the failing output, and the task reaches review with two run records

#### Scenario: Checks keep failing
- **WHEN** checks fail on the first attempt and on two retries
- **THEN** the task is blocked with reason `checks-failed` and the last output tail

#### Scenario: No confirmed checks
- **WHEN** a project has no confirmed checks
- **THEN** completion behaves as before and the run record says no checks were configured

### Requirement: Run records
Each completion attempt SHALL store check names, exit codes, durations, a masked output tail of at most 8 KB, agent and model, readable through the API (DW-024, ADR-041).

#### Scenario: Secret in output
- **WHEN** check output contains a value matching the leak-guard patterns
- **THEN** the stored tail masks it
