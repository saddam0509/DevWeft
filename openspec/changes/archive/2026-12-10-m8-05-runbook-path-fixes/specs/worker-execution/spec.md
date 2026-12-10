# worker-execution Specification

## MODIFIED Requirements

### Requirement: Exit reasons map to task-lifecycle events
The system SHALL map every worker exit to exactly one reason — `completed`, `crashed`, `killed`, `limit` or `sandbox-unavailable` — and surface it to the controller, which applies exactly one matching task-lifecycle transition by name. A `killed` exit SHALL map by the stop reason passed to `stop(handle, reason)`. The controller applies the exit transition fenced by the attempt's lease token: a task that already left `running` for this token (for example `task_complete` applied `awaiting-review`, or a checkpoint applied `checkpointed`) is a no-op apart from the `attempt-exited` evidence, and a stale token never transitions anything. A `completed` exit whose completion the controller never applied is worker loss — `running→retryable` with reason `exited-without-report`, the checkout kept and counted against the retry budget — so repeated silent exits end in the terminal `failed` state, never a relaunch loop under one lease. The lease is released at exit so a later tick can grant a new lease (new attempt, new token). (ADR-014; ADR-022; PRD DW-009; PRD DW-010)

#### Scenario: Clean task_complete exit queues review
- **WHEN** the worker exits with reason `completed` after `task_complete` with the current token
- **THEN** the controller applies task-lifecycle's `running→awaiting-review` transition

#### Scenario: Checkpointed stop exits cleanly
- **WHEN** the worker exits with reason `completed` after saving a checkpoint and stopping work
- **THEN** the controller applies task-lifecycle's `running→checkpointed` transition

#### Scenario: Unexpected crash is worker loss
- **WHEN** the worker exits with reason `crashed` while the lease is open
- **THEN** the controller applies task-lifecycle's `running→retryable` transition and keeps the checkout and checkpoints

#### Scenario: Killed on lease expiry is worker loss
- **WHEN** the controller stops the worker with stop reason `lease-expired` and the handle exits with reason `killed`
- **THEN** the controller applies task-lifecycle's `running→retryable` transition and keeps the checkout and checkpoints

#### Scenario: Killed by operator stop is worker loss
- **WHEN** the controller stops the worker with stop reason `operator-stop` and the handle exits with reason `killed`
- **THEN** the controller applies task-lifecycle's `running→retryable` transition and keeps the checkout and checkpoints

#### Scenario: Killed with limit-pause stop reason frees the lease without consuming a retry
- **WHEN** the controller stops the worker with stop reason `limit-pause` and the handle exits with reason `killed`
- **THEN** the controller applies task-lifecycle's `running→ready` transition without consuming a retry

#### Scenario: Killed on controller shutdown reconciles on restart
- **WHEN** the controller stops the worker with stop reason `controller-shutdown` and the handle exits with reason `killed`
- **THEN** no transition is applied now; on restart the controller applies `leased/running→ready` crash reconciliation (controller-recovery) and keeps the checkout and checkpoints

#### Scenario: Limit signal frees the lease without consuming a retry
- **WHEN** the worker exits with reason `limit` because its account is limit-paused
- **THEN** the controller applies task-lifecycle's `running→ready` transition without consuming a retry

#### Scenario: Non-zero exit maps to crashed
- **WHEN** the worker process exits non-zero without a stop request
- **THEN** the handle exit reason is `crashed` and the checkout is kept

#### Scenario: Killed exits carry the stop reason
- **WHEN** stop is requested with a reason and the handle exits
- **THEN** the exit reason is `killed` and it carries that stop reason

#### Scenario: Clean exit without completion report is worker loss
- **WHEN** the worker exits with reason `completed` under a lease token that never called `task_complete` or saved a checkpoint for this attempt
- **THEN** the controller applies task-lifecycle's `running→retryable` transition with reason `exited-without-report`, the lease is released, exactly one `attempt-launched` exists per attempt, and repeated silent exits exhaust the retry budget into `failed` with no relaunch under the same token
