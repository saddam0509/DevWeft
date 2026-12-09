# worker-execution Specification

## Purpose
Starts and stops worker agent processes for leased tasks behind the DevWeft-owned `ExecutionBackend` (`process` and `agent-manager` adapters, ADR-038), with the environment, output capture, MCP task-tool hosting and whole-tree stop that the task lifecycle assumes. (ADR-014; PRD DW-009)

## Requirements

### Requirement: Worker start is adapter-owned and leased-only
The system SHALL start workers only through the DevWeft-owned `ExecutionBackend` port, only for a task with a current lease, candidate, checkout and skills list. The default `process` adapter SHALL start the agent CLI's headless mode through `SandboxBackend`; the opt-in `agent-manager` adapter SHALL call only the `agent-manager` CLI with `--json`. (ADR-038; ADR-014; PRD DW-009)

#### Scenario: Leased task starts with the shared inputs
- **WHEN** the controller calls `ExecutionBackend.start` with a leased task, its lease, the eligible candidate, the per-task checkout and the task's skills list
- **THEN** one worker process starts inside the checkout and a handle emitting `output` and `exit` is returned

#### Scenario: No lease, no worker
- **WHEN** a start is requested for a task without a current lease or with an ineligible candidate
- **THEN** no worker process starts

#### Scenario: Version is exact-pinned behind the port
- **WHEN** an adapter depends on an external program or package (an agent CLI, `agent-manager`, or `@ordewell/core` if it is ever added)
- **THEN** only that adapter module calls it, and a package dependency is exact-pinned with no range

#### Scenario: Agent CLI version outside the tested range
- **WHEN** the installed agent CLI or `agent-manager` version is outside the adapter's tested range
- **THEN** `doctor` reports the adapter unavailable with the found version and no worker starts through it

#### Scenario: agent-manager adapter is labelled and refused where L1 is required
- **WHEN** a task runs through the `agent-manager` adapter
- **THEN** its isolation is recorded as `runner-native`, never L0 or L1, and a task whose policy requires L1 is refused by that adapter

### Requirement: Environment is cleared to an allowlist plus selected-account variables
The system SHALL clear the environment of a worker started by the `process` adapter to a fixed allowlist plus variables of the selected account (ADR-021) only; unlisted variables, including foreign credentials, are absent inside the worker. An `agent-manager` worker's environment is not cleared and its task record SHALL say so. (ADR-038; ADR-022; ADR-021; PRD DW-023)

#### Scenario: Unlisted variable is absent
- **WHEN** the parent environment contains an unlisted variable or a foreign API key
- **THEN** the worker environment does not contain it

#### Scenario: Account variables present only for the selected account
- **WHEN** a worker starts for account A while account B also exists
- **THEN** A's account variables are present and none of B's are

#### Scenario: Stale account variables are not carried across tasks
- **WHEN** the next task starts under account B after a task under account A
- **THEN** account A's variables are absent from the new worker's environment

#### Scenario: agent-manager worker environment is reported
- **WHEN** a worker starts through the `agent-manager` adapter
- **THEN** the task record states that the environment was not cleared by DevWeft

### Requirement: MCP task tools are DevWeft-hosted and fencing-checked
The system SHALL host the MCP task tools `task_complete` and `checkpoint` (ADR-014) through the DevWeft-hosted MCP server, apply task-lifecycle's state semantics through those tools only, and refuse a call whose fencing token is stale per controller-recovery's stale-writer rule. (ADR-014; ADR-018; PRD DW-009)

#### Scenario: task_complete passes with the current token
- **WHEN** the worker calls `task_complete` carrying the current fencing token
- **THEN** the call passes the fencing check before any state change

#### Scenario: Stale fencing token MCP call is refused
- **WHEN** the worker calls `task_complete` or `checkpoint` with a superseded fencing token
- **THEN** the call is refused with no state change (controller-recovery stale-writer refusal)

#### Scenario: checkpoint during work keeps the task running
- **WHEN** the worker calls `checkpoint` with the current fencing token and continues working
- **THEN** a checkpoint is saved and the task keeps running (task-lifecycle checkpoint semantics)

### Requirement: Worker output goes to the per-attempt log through the redactor
The system SHALL write worker stdout and stderr to the per-attempt log through the shared redactor before disk or any client stream, and a logging failure SHALL never stop the task. (ADR-033; PRD DW-023)

#### Scenario: Output lines are captured per attempt
- **WHEN** the worker writes a stdout line and a stderr line
- **THEN** both lines appear in the worker log for that attempt, each with its stream recorded

#### Scenario: Secret-shaped output is redacted before it leaves
- **WHEN** the worker prints a held secret value or a known token shape
- **THEN** the log and any streamed copy show the redacted form, not the value

#### Scenario: Log write failure does not kill the task
- **WHEN** writing to the worker log fails mid-run
- **THEN** the worker keeps running and the failure is reported once through `doctor`

### Requirement: Stop and crash kill the whole process tree
The system SHALL, on stop or crash, kill the whole worker process tree — the process group on Linux and macOS, the job object on Windows — and SHALL keep the checkout and checkpoints. (ADR-022; PRD DW-009)

#### Scenario: Stop kills children and grandchildren
- **WHEN** the controller stops a running worker that has spawned child and grandchild processes
- **THEN** the whole tree is gone and no descendant process remains

#### Scenario: Crash keeps checkout and checkpoints
- **WHEN** the worker process dies unexpectedly after a checkpoint
- **THEN** every descendant is gone and the checkout and saved checkpoints are kept for resume

#### Scenario: Stop is idempotent
- **WHEN** stop is requested for a worker that already exited
- **THEN** no error is raised and no process is started again

### Requirement: Exit reasons map to task-lifecycle events
The system SHALL map every worker exit to exactly one reason — `completed`, `crashed`, `killed`, `limit` or `sandbox-unavailable` — and surface it to the controller, which applies exactly one matching task-lifecycle transition by name. A `killed` exit SHALL map by the stop reason passed to `stop(handle, reason)`. (ADR-014; ADR-022; PRD DW-009; PRD DW-010)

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

### Requirement: Sandbox-unavailable releases the lease and offers L0
The system SHALL, when the requested sandbox level cannot start so no worker process starts, release the lease (`leased→ready`), record an event naming the unavailable level and reason, and offer L0 with its "reduced isolation" label; the task SHALL NOT be marked completed. `SandboxBackend` reports it as handle exit reason `sandbox-unavailable` with the reason in its detail. (ADR-022; ADR-023; DW-002; DW-009)

#### Scenario: Sandbox unavailable releases the lease and offers L0
- **WHEN** the requested sandbox level cannot start and no worker process starts
- **THEN** the handle exits with reason `sandbox-unavailable`, the lease is released (`leased→ready`), an event records the unavailable level and reason, L0 is offered with its "reduced isolation" label, and the task is not marked completed

#### Scenario: Unavailable level handle carries the reason and no process
- **WHEN** `SandboxBackend.run` is called for an unavailable level
- **THEN** the handle's exit resolves `sandbox-unavailable` with the probe reason in its detail and no worker process was started
