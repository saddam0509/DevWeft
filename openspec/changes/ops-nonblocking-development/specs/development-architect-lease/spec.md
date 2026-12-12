## ADDED Requirements

### Requirement: Independent development remains eligible

The watchdog SHALL surface independent ready tasks and reviews while workers or the architect wait. It SHALL preserve Agent Manager claim and dependency semantics and alert only the acknowledged lease holder. Queue emptiness SHALL prompt a roadmap check without implying completion (ADR-039, ADR-040).

#### Scenario: One or more workers are blocked

- **WHEN** workers await clarification or approval and unrelated tasks or reviews are ready
- **THEN** the architect receives both the actionable blocker and eligible work without unlocking any dependant task

#### Scenario: Architect is idle or waiting

- **WHEN** verified activity shows the holder is idle or waiting and ready work or completed implementation exists
- **THEN** the watchdog reports actionable work with task identity

#### Scenario: Empty and fully blocked queues

- **WHEN** a queue is empty or every task has unresolved dependencies
- **THEN** the assessment distinguishes a roadmap check from a consolidated blocker report

### Requirement: Durable notification and blocker recovery

The watchdog SHALL track delivery and acknowledgement durably, deduplicate unchanged findings, and preserve blockers and task ownership across restart and leadership transfer. It SHALL use supported Agent Manager interfaces without answering approvals (ADR-039, ADR-040).

#### Scenario: Duplicate or undelivered notification

- **WHEN** a finding repeats or its wake-up is queued, held or undelivered
- **THEN** the watchdog reconciles message status with bounded retries and does not resend an acknowledged unchanged finding

#### Scenario: Leadership transfer or context restart

- **WHEN** supervision restarts or another architect acknowledges the lease
- **THEN** blocker context and dependencies remain intact and only the current holder receives actionable alerts

#### Scenario: Owner resolves an action

- **WHEN** authorisation is recorded with the affected task and saved work context
- **THEN** the architect can resume that worker while the original dependency remains in force until review and integration

### Requirement: Worker cleanup requires completion evidence

The watchdog SHALL flag running workers with architect-verified integration or preserved audit evidence for cleanup. Finished status alone SHALL NOT authorise termination. Cleanup SHALL preserve claims, worktrees and conversation history (ADR-039, ADR-040).

#### Scenario: Integrated worker remains running

- **WHEN** a running worker has matching architect-recorded completion evidence and no outstanding work claim
- **THEN** the watchdog alerts the holder to verify and stop then archive the worker

#### Scenario: Finished worker still has pending work

- **WHEN** a worker is finished but awaiting review or has no matching completion evidence
- **THEN** the watchdog preserves it for review or supported recovery
