## MODIFIED Requirements

### Requirement: Unreported work goes to review only for this attempt's commits
A clean exit without `task_complete` SHALL go to `awaiting-review` with a `completed-without-report` event only when this attempt added commits; otherwise it is worker loss. If it added none but left changes, DevWeft SHALL first commit them (hooks off, DevWeft identity, unsigned, without its own skill copies, honouring the user's global `core.excludesFile`; never when checkout config defines a filter driver) and then apply this rule. The leak scan still applies. (DW-010; ADR-014, ADR-028)

#### Scenario: Earlier partial commit, idle retry
- **WHEN** an attempt adds no commit on a checkout holding an earlier attempt's commit
- **THEN** the task becomes `retryable`

#### Scenario: Uncommitted finished work goes to review
- **WHEN** a worker exits cleanly without `task_complete`, adds no commit, and leaves a new or modified file in its checkout
- **THEN** DevWeft commits the change with a message naming the task, and the task becomes `awaiting-review` with a `completed-without-report` event

#### Scenario: A clean checkout is still worker loss
- **WHEN** a worker exits cleanly without `task_complete`, adds no commit and leaves no change
- **THEN** no commit is made and the task becomes `retryable`

#### Scenario: A checkout-defined filter driver is never run
- **WHEN** a worker exits cleanly without `task_complete`, adds no commit, leaves changes, and checkout config defines `filter.<name>.clean`
- **THEN** DevWeft does not stage or commit, the filter command does not run, and the task becomes `retryable`

#### Scenario: Activated skill copies are not committed
- **WHEN** the only uncommitted changes are the skill copies DevWeft activated for the attempt
- **THEN** no commit is made and the task becomes `retryable`

#### Scenario: A file the user ignores globally is not committed
- **WHEN** the host user's global `core.excludesFile` lists `secret.env` and a worker leaves `secret.env` and `work.txt` uncommitted
- **THEN** the leftover commit contains `work.txt` and not `secret.env`
