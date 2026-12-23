## ADDED Requirements

### Requirement: A worker that reported is stopped and ends normally
A worker still running 10 seconds after a successful `task_complete` SHALL be stopped, and that exit SHALL count as completed, not crashed. (DW-010; ADR-014)

#### Scenario: Lingering after report
- **WHEN** a worker reports complete and keeps running
- **THEN** it is stopped after the grace period and the task stays `awaiting-review`

### Requirement: Unreported work goes to review only for this attempt's commits
A clean exit without `task_complete` SHALL go to `awaiting-review` with a `completed-without-report` event only when this attempt added commits; otherwise it is worker loss. The leak scan still applies. (DW-010; ADR-014)

#### Scenario: Earlier partial commit, idle retry
- **WHEN** an attempt adds no commit on a checkout holding an earlier attempt's commit
- **THEN** the task becomes `retryable`

### Requirement: Finished checkouts are pruned without losing work
An integrated task's clone SHALL be removed only after its diff is saved. A cancelled or rejected clone SHALL be kept 7 days from the cancel or reject event, and kept when that time is unknown. Live attempts and other statuses are never touched. (DW-010; ADR-022, ADR-028)

#### Scenario: Diff after pruning
- **WHEN** an integrated task's clone has been pruned
- **THEN** the task diff is still non-empty

#### Scenario: Recently cancelled old clone
- **WHEN** a clone created weeks ago belongs to a task cancelled just now
- **THEN** it is kept
