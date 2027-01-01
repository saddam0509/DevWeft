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

#### Scenario: Process adapter refuses an out-of-range agent CLI before starting
- **WHEN** the `process` adapter's version probe finds the agent CLI outside the definition's tested range
- **THEN** start refuses with the found version and no worker process starts

#### Scenario: Start with a stale fencing token starts nothing
- **WHEN** `ExecutionBackend.start` is called with a lease token that is not the current lease token
- **THEN** the start is refused and no worker process starts and no checkout file is written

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

#### Scenario: Overlay secretEnv variables reach the worker
- **WHEN** an overlay entry carries a `secretEnv` map and the referenced vault keys exist
- **THEN** the resolved secrets are present in the worker environment under the declared variable names, via a synthetic account linked to the overlay entry

#### Scenario: Missing vault key is silently skipped
- **WHEN** an overlay entry's `secretEnv` references a vault key ID that does not exist
- **THEN** that variable is absent from the worker environment and the worker starts without it

#### Scenario: Overlay provider config injected into OPENCODE_CONFIG_CONTENT
- **WHEN** an overlay entry carries `secretEnv` and its provider is registered
- **THEN** the provider's baseURL and resolved API key are injected into `OPENCODE_CONFIG_CONTENT.provider` so per-worker OpenCode processes can reach the provider without the shared daemon

#### Scenario: Windows system variables pass the allowlist
- **WHEN** the parent environment contains `SystemRoot` and `SystemDrive` on Windows
- **THEN** both are present in the worker environment (required for TLS/DNS)

#### Scenario: Worker stdin receives EOF after spawn
- **WHEN** the process adapter starts a worker
- **THEN** the worker's stdin pipe is closed immediately so the agent CLI does not block on an open fd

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

#### Scenario: Process adapter registers the MCP server in the task checkout
- **WHEN** the `process` adapter starts a worker with an MCP server path
- **THEN** it writes `opencode.json` into the task checkout registering the `devweft` server with the attempt's task id, owner and fencing token, and never writes the global OpenCode config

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

#### Scenario: Non-zero exit maps to crashed
- **WHEN** the worker process exits non-zero without a stop request
- **THEN** the handle exit reason is `crashed` and the checkout is kept

#### Scenario: Killed exits carry the stop reason
- **WHEN** stop is requested with a reason and the handle exits
- **THEN** the exit reason is `killed` and it carries that stop reason

### Requirement: Exit transitions are fenced and silent exits are worker loss
The controller SHALL fence each exit transition by the attempt's lease token (a task already moved for that token, or a stale token, transitions nothing). A `completed` exit with no applied completion SHALL be worker loss (`running→retryable`, reason `exited-without-report`, checkout kept, retry budget counted), with the lease released at exit, so silent exits end in `failed`, never a relaunch loop. (ADR-014; PRD DW-009; PRD DW-010)

#### Scenario: Clean exit without completion report is worker loss
- **WHEN** the worker exits with reason `completed` under a lease token that never called `task_complete` or saved a checkpoint for this attempt
- **THEN** the controller applies task-lifecycle's `running→retryable` transition with reason `exited-without-report`, the lease is released, exactly one `attempt-launched` exists per attempt, and repeated silent exits exhaust the retry budget into `failed` with no relaunch under the same token

### Requirement: Sandbox-unavailable releases the lease and offers L0
The system SHALL, when the requested sandbox level cannot start so no worker process starts, release the lease (`leased→ready`), record an event naming the unavailable level and reason, and offer L0 with its "reduced isolation" label; the task SHALL NOT be marked completed. `SandboxBackend` reports it as handle exit reason `sandbox-unavailable` with the reason in its detail. (ADR-022; ADR-023; DW-002; DW-009)

#### Scenario: Sandbox unavailable releases the lease and offers L0
- **WHEN** the requested sandbox level cannot start and no worker process starts
- **THEN** the handle exits with reason `sandbox-unavailable`, the lease is released (`leased→ready`), an event records the unavailable level and reason, L0 is offered with its "reduced isolation" label, and the task is not marked completed

#### Scenario: Unavailable level handle carries the reason and no process
- **WHEN** `SandboxBackend.run` is called for an unavailable level
- **THEN** the handle's exit resolves `sandbox-unavailable` with the probe reason in its detail and no worker process was started

#### Scenario: Process adapter surfaces sandbox-unavailable without starting a process
- **WHEN** the requested sandbox level cannot start for a worker start
- **THEN** the execution handle exits `sandbox-unavailable` with the level and reason in its detail and no worker process was started

### Requirement: Agent CLI definitions are small and version-gated
The system SHALL describe each agent CLI by a definition holding its command, argument builder, version probe and tested version range, and SHALL refuse to start a worker through a CLI outside that range. (ADR-038; ADR-014; PRD DW-005)

#### Scenario: OpenCode definition builds the headless run invocation
- **WHEN** the shipped OpenCode definition builds arguments for a task
- **THEN** the arguments are exactly `run --format json --model <provider/model> --title <task> <prompt>` with no `--worktree` and no `--auto`

#### Scenario: Version probe parses the reported version
- **WHEN** the version probe runs against a CLI reporting `opencode v2.4.4`
- **THEN** the found version is `2.4.4` and it is in the tested range `>=2.4.0 <2.5.0`

### Requirement: The process adapter owns per-attempt logs and never kills work
The system SHALL write each worker's output to that attempt's log through the shared redactor and SHALL keep the worker running when a log write fails. (ADR-033; ADR-022; PRD DW-023)

#### Scenario: Attempt number comes from the lease count
- **WHEN** a worker starts for a task's second lease
- **THEN** its output is written to the second attempt's log file

#### Scenario: Secret account variable values are redacted from output
- **WHEN** the worker prints a value the account definition marks secret (and it is at least 8 characters)
- **THEN** the log and the streamed copy show the redacted form, not the value

#### Scenario: Ordinary account variables are never registered as secrets
- **WHEN** the worker prints an ordinary (unmarked) account variable value, or a marked secret shorter than 8 characters
- **THEN** the value is not redacted and ordinary output text is not corrupted

### Requirement: Controller owns worker task-tool mutations
The process backend SHALL forward worker task-tool calls to the controller through task- and attempt-scoped local admission. Only the controller process SHALL mutate the durable store. Worker processes SHALL receive neither direct database access nor general CLI credentials. (ADR-017, ADR-018, ADR-022, ADR-038)

#### Scenario: Authorized worker checkpoint stays behind the controller
- **WHEN** a live worker calls `checkpoint` with authority for its current attempt
- **THEN** the controller records the checkpoint while the worker and MCP frontend have no database access

#### Scenario: Tool authority cannot be reused by a later attempt
- **WHEN** an interrupted worker submits a tool call after its task has been re-leased
- **THEN** the controller refuses the call without changing task state or checkpoint contents and records the refusal

### Requirement: Serve supervises the process adapter
`devweft serve` SHALL always build its dispatcher in the real path (seeded from the stored project registry, updated live on project add/remove), dispatch eligible leased work through the process backend after restart reconciliation, use the strongest available sandbox level (L1, else L0) labelled honestly, and record launch and exit outcomes against the matching attempt while preserving the checkout and latest checkpoint on interruption. (DW-009, DW-010, DW-023; ADR-017, ADR-021, ADR-038)

#### Scenario: Eligible process backend run reaches independent review
- **WHEN** the controller dispatches an eligible leased task and its worker reports completion
- **THEN** the task reaches independent review with its checkout and attempt evidence available

#### Scenario: Ineligible candidate never launches
- **WHEN** the configured candidate is unpriced or otherwise fails the approved eligibility policy
- **THEN** its task stays unleased and no worker is started

#### Scenario: Real serve launches work end to end
- **WHEN** an eligible task is planned against a registered project while real `devweft serve` runs
- **THEN** an attempt launches on the task branch without any test-injected dispatcher, and the target branch is unchanged

#### Scenario: Project added after startup dispatches without restart
- **WHEN** a project is registered while real `devweft serve` is already running and an eligible task is planned for it
- **THEN** the task launches using the newly registered repository, with no serve restart

### Requirement: Agent-manager adapter starts visible sessions through the CLI
The system SHALL start each leased attempt through the `agent-manager` adapter by calling only the `agent-manager` CLI with `--json` (`spawn --tool`, `--model`, `--directory`, `--name`, `--prompt`), and SHALL return a handle labelled `runner-native` that emits `exit`. (ADR-038; ADR-014; PRD DW-009)

#### Scenario: Leased task starts as a visible session
- **WHEN** the controller calls `ExecutionBackend.start` on the `agent-manager` adapter with a leased task, candidate, checkout and skills
- **THEN** the adapter spawns one session named `devweft-<task>-<attempt>` in the checkout directory and the handle label is `runner-native`

#### Scenario: Spawn failure refuses the start
- **WHEN** the `agent-manager spawn` call exits non-zero or returns unparsable output
- **THEN** start refuses with the CLI detail and no session is addressed afterwards

### Requirement: Agent-manager adapter refuses L1 and missing CLI starts
The system SHALL refuse an `L1` or `L2` start through the `agent-manager` adapter, and SHALL refuse any start with a clear unavailable reason when the `agent-manager` CLI is absent or outside its tested range. (ADR-038; ADR-022; PRD DW-009)

#### Scenario: L1 start is refused
- **WHEN** a start through the `agent-manager` adapter requests isolation level `L1`
- **THEN** the start refuses before any CLI call and the reason names `runner-native`

#### Scenario: Absent CLI is unavailable, never a crash
- **WHEN** the `agent-manager` CLI is not found or reports a version outside the adapter's tested range
- **THEN** `versionCheck` reports unavailable with the found version and start refuses with that reason

### Requirement: Agent-manager exit reasons map session state to lifecycle reasons
The system SHALL map a finished session to `completed`, a dead or vanished session to `crashed`, and a stopped session to `killed` carrying the stop reason passed to `stop(handle, reason)`. (ADR-014; ADR-022; PRD DW-010)

#### Scenario: Finished session completes
- **WHEN** the spawned session reaches status `finished` with no stop requested
- **THEN** the handle exit reason is `completed` and the checkout is kept

#### Scenario: Dead session crashes
- **WHEN** the spawned session reaches status `dead` or disappears from the session list with no stop requested
- **THEN** the handle exit reason is `crashed` and the checkout is kept

#### Scenario: Stopped session is killed with its reason
- **WHEN** `stop(handle, reason)` is called on a live `agent-manager` handle
- **THEN** the handle exits `killed` carrying that stop reason

### Requirement: Agent-manager stop kills and archives only its own session
The system SHALL stop a worker by calling `agent-manager kill` then `agent-manager archive` on the session id returned by that adapter's own spawn, and SHALL treat stop of an already-exited session as a no-op. (ADR-038; ADR-022; PRD DW-009)

#### Scenario: Stop addresses only the created session
- **WHEN** stop is requested for a live `agent-manager` worker
- **THEN** kill then archive run against exactly the session id the adapter created, and no other session is touched

#### Scenario: Stop after exit is idempotent
- **WHEN** stop is requested for a session that already finished
- **THEN** no error is raised and no other session is addressed

### Requirement: Agent-manager worker environment is reported uncleared
The system SHALL register the selected account's secret values with the shared redactor and SHALL record in the handle detail and log that the `agent-manager` worker environment was not cleared by DevWeft. (ADR-038; ADR-022; PRD DW-023)

#### Scenario: Uncleared environment is recorded
- **WHEN** a worker starts through the `agent-manager` adapter
- **THEN** the task record states that the environment was not cleared by DevWeft

### Requirement: Execution backend is selected by config with process as default
The system SHALL select the execution backend from config key `executionBackend` (`process` default, `agent-manager` opt-in), and absent that key serve SHALL use the `process` backend. (ADR-038; PRD DW-009)

#### Scenario: Default backend is process
- **WHEN** no `executionBackend` key is configured
- **THEN** serve constructs the `process` backend and no `agent-manager` call is made

#### Scenario: Configured agent-manager backend is opt-in
- **WHEN** `executionBackend` is `agent-manager`
- **THEN** serve constructs the `agent-manager` backend and dispatch starts visible sessions through it

### Requirement: Agent definitions declare home sign-in folders, resolved at launch
The system SHALL have each agent-CLI definition declare its home-relative read-only config folder and writable sign-in/data folders, honouring absolute XDG base variables from the parent environment when set, mounting only folders that exist and never creating them in the real home. (ADR-022; PRD DW-016; PRD DW-022)

#### Scenario: OpenCode definition declares its folders
- **WHEN** the shipped OpenCode definition is inspected
- **THEN** it declares `.config/opencode` read-only and `.local/share/opencode`, `.local/state/opencode` and `.cache/opencode` writable, and an absolute `XDG_CONFIG_HOME` replaces the config base

#### Scenario: Missing folders are skipped, never created
- **WHEN** a declared folder does not exist under the resolved home
- **THEN** it is not mounted and the start does not create it in the real home

### Requirement: The dispatcher chooses the worker model from the coder role chain
When the coder role configures an enabled non-empty chain, serve SHALL launch the preview's active coder candidate for each leased task; when the chain has no eligible member the launch SHALL be refused naming the role; with an empty chain serve SHALL resolve the launch candidate exactly as today. (ADR-041 decision 6; ADR-021; DW-023)

#### Scenario: Coder chain primary is launched
- **WHEN** the coder chain's primary is eligible and a task is leased
- **THEN** the dispatcher launches that model and the lease owner is unchanged

#### Scenario: Blocked coder chain refuses the launch
- **WHEN** every coder chain member is ineligible
- **THEN** the attempt is refused with reason `no-eligible-candidate` naming role `coder`, and no worker starts

#### Scenario: Empty coder chain keeps today's resolution
- **WHEN** the coder role has an empty chain (the default)
- **THEN** the launch candidate resolves from the lease owner exactly as before this change

### Requirement: Live attempts keep their task lease
While an attempt's worker process is live and not stalled, the dispatcher SHALL renew that task's lease, with the attempt's fencing token and the lease's lifetime, before each scheduler expiry sweep. A worker that has exited or been stopped as stalled SHALL NOT be renewed, so expiry and retry behave as before. (DW-014; R-C01)

#### Scenario: Live attempt renews its lease
- **WHEN** a worker keeps producing output for twice the lease lifetime
- **THEN** the task stays `running` under its first lease, no `lease-expiry` transition is recorded, and no second worker is launched

### Requirement: OpenCode runs inside the sandbox it is given
The OpenCode launch SHALL pass `--standalone`, so the run never goes to a background service outside the sandbox. At L1/L2, each home file a definition masks (OpenCode: its service file) that exists SHALL be covered by an empty read-only file. If the file exists but cannot be masked, the start SHALL be refused. (ADR-022, ADR-042; R-M06)

#### Scenario: Background service stays out of reach
- **WHEN** an L1 attempt starts and the user's OpenCode service file exists
- **THEN** the command includes `--standalone`, the agent cannot read the service file, the state folder stays writable, and the host file is unchanged

### Requirement: Task attempts commit under a fixed worker identity
The worker environment of a task attempt SHALL set the git author and committer to `DevWeft Worker <worker@devweft.invalid>`, so commits work inside a sandbox that hides the user's git configuration. An account's configured environment MAY override these values. (R-L04)

#### Scenario: Commit without home git configuration
- **WHEN** an agent commits inside L1, where `~/.gitconfig` is hidden
- **THEN** the commit succeeds with author `DevWeft Worker <worker@devweft.invalid>`

### Requirement: Each attempt's prompt is its task contract
The prompt passed to an attempt SHALL contain the task id and branch, and its non-empty title, objective, acceptance criteria, scope in and out, expected tests and source requirement. It SHALL end with the completion step (commit on the branch, then call `task_complete`). A prompt over 64 KiB SHALL be truncated with a marker. (R-C02)

#### Scenario: Agent learns its objective
- **WHEN** a task with an objective and acceptance criteria is dispatched
- **THEN** the worker's prompt contains both, together with the `task_complete` instruction

### Requirement: Custom CLI agents start only through the leased sandbox path

A `custom-cli` agent SHALL start only via the existing `ExecutionBackend` for a current lease, with its argv template as an argv array (never a shell string, `shell: false`), the executable at an absolute owner-owned, not group/world-writable path (no PATH lookup), the sandbox environment allowlist with no vault/token variables, and a level no weaker than the configured floor; no other start path SHALL exist. (UF-08; DW-009; ADR-038, ADR-022)

#### Scenario: Leased custom agent starts with its argv template

- **WHEN** the controller leases a task to a custom-cli agent record and calls `ExecutionBackend.start`
- **THEN** the process starts inside the per-task checkout at the recorded sandbox level with the stored argv and the allowlisted environment only

#### Scenario: Template with shell syntax is refused at save

- **WHEN** an agent create carries a command string with shell operators instead of an argv array
- **THEN** validation refuses it naming the field, and no record is stored

#### Scenario: Relative or writable executable is refused at save

- **WHEN** an agent create names a relative binary or an absolute path that is group/world-writable
- **THEN** validation refuses it naming the field, and no record is stored

#### Scenario: Weaker-than-floor level is refused

- **WHEN** an agent create records a sandbox level below the configured floor
- **THEN** validation refuses it naming the floor, and no record is stored

### Requirement: Disabled agents are never leased or started

A disabled agent record SHALL receive no new lease and `ExecutionBackend.start` SHALL refuse it with an `attempt-refused` event (`reason: agent-disabled`); disabling SHALL NOT kill a process already running. (UF-08; DW-009, DW-010; ADR-038)

#### Scenario: Disabled agent is refused at start

- **WHEN** a start is attempted for a leased task whose agent record is disabled
- **THEN** no process starts, one `attempt-refused` event names `agent-disabled`, and the task stays schedulable elsewhere

#### Scenario: Disable leaves a running worker alone

- **WHEN** an agent is disabled while its worker process is running
- **THEN** the process continues to its normal exit and only new leases are withheld

### Requirement: Opencode testedRange extended to <2.7.0
`opencodeDefinition().testedRange` SHALL be `'>=2.4.0 <2.8.0'` (was `'>=2.4.0 <2.7.0'`), reflecting verified opencode 2.7.x compatibility through the 2.7 config file. (DW-024; ADR-020)

#### Scenario: testedRange accepts 2.6.x
- **WHEN** the opencode eligibility check reads `testedRange`
- **THEN** it reports opencode 2.6.6 as within the tested range

#### Scenario: testedRange accepts 2.5.x
- **WHEN** the opencode eligibility check reads `testedRange`
- **THEN** it reports opencode 2.5.x as within the tested range

#### Scenario: testedRange accepts 2.7.x and stops at 2.8.0
- **WHEN** the opencode eligibility check reads `testedRange`
- **THEN** it reports opencode 2.7.0 as within the tested range and 2.8.0 as outside it

### Requirement: Worker prompts include the default quality stack across providers (DW-008, DW-012, DW-013, DW-022; ADR-036, ADR-037)
`buildTaskPrompt` SHALL append concise OpenSpec, Graphify, minimal-change (Ponytail), and task-specific approved skill instructions based on detected project capabilities, without modifying global tool configs.

#### Scenario: Project with OpenSpec and Graphify injects both rules
- **WHEN** a task prompt is built for a project with `openspec/` and `graphify-out/graph.json`
- **THEN** the prompt includes both OpenSpec traceability and Graphify query-first rules under the bounded size cap

#### Scenario: Missing capabilities are omitted honestly
- **WHEN** a project lacks `graphify-out/graph.json`
- **THEN** the prompt does not command the worker to run unavailable Graphify queries

### Requirement: Project readiness checklist covers post-review run, test, and human-gated deploy (DW-009, DW-014, DW-022; ADR-028)
The controller SHALL expose a read-only readiness summary covering spec validation, task review counts, build/test status, and human-gated merge/deploy reminders without executing deploys automatically.

#### Scenario: Unreviewed tasks block ready-to-deploy status
- **WHEN** a project still has tasks in `running` or `awaiting-review`
- **THEN** readiness reports not-ready with exact pending counts and never triggers merge or deploy

### Requirement: Quality stack installed by default
DevWeft SHALL install OpenSpec as a dependency, initialise `openspec/` in a newly registered project unless the person opts out, write the credited Ponytail rules into the project's agent instruction files without installing hooks, and offer a one-click Graphify install that builds the graph locally without any model backend.

#### Scenario: New project gets OpenSpec and Ponytail
- **WHEN** a project without `openspec/` is registered
- **THEN** `openspec/` exists afterwards, the project's AGENTS.md contains the credited Ponytail block, and `GET /v1/projects/:id/quality` reports both installed

#### Scenario: Graphify not installed
- **WHEN** graphify is not on PATH
- **THEN** the quality route reports `graphify.installed: false`, worker prompts omit the Graphify rule, and Setup offers the install action

### Requirement: Ponytail level per project
Each project SHALL have a Ponytail level of off, lite, full or ultra (default full) that `PUT /v1/projects/:id/quality` changes and that worker prompts follow.

#### Scenario: Level off
- **WHEN** the level is set to off
- **THEN** new worker prompts contain no Ponytail rule and the quality route reports level off

### Requirement: A worker that reported is stopped and ends normally
A worker still running 10 seconds after a successful `task_complete` SHALL be stopped, and that exit SHALL count as completed, not crashed. (DW-010; ADR-014)

#### Scenario: Lingering after report
- **WHEN** a worker reports complete and keeps running
- **THEN** it is stopped after the grace period and the task stays `awaiting-review`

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

### Requirement: Finished checkouts are pruned without losing work
An integrated task's clone SHALL be removed only after its diff is saved. A cancelled or rejected clone SHALL be kept 7 days from the cancel or reject event, and kept when that time is unknown. Live attempts and other statuses are never touched. (DW-010; ADR-022, ADR-028)

#### Scenario: Diff after pruning
- **WHEN** an integrated task's clone has been pruned
- **THEN** the task diff is still non-empty

#### Scenario: Recently cancelled old clone
- **WHEN** a clone created weeks ago belongs to a task cancelled just now
- **THEN** it is kept

### Requirement: Real headless adapters for every supported CLI

The system SHALL launch Claude, Codex, Cursor Agent, Antigravity, OpenCode, Gemini and Grok with their own headless argv, for example `claude -p --output-format stream-json --permission-mode acceptEdits` and `codex exec --json`. Each launch SHALL carry the task's model and bind the CLI's sign-in folders at L1. Claude and Codex SHALL get the DevWeft MCP server on the command line. (ADR-044, ADR-022; PRD DW-005, DW-011)

#### Scenario: A task on Claude Code

- **WHEN** a task with agent `claude-code` and model `opus` is dispatched
- **THEN** the claude executable runs with `-p`, `--output-format stream-json`, `--model opus` and `--mcp-config` naming the DevWeft MCP server with the task id

#### Scenario: The OpenCode route never reaches another CLI

- **WHEN** a Claude task runs without its own model
- **THEN** no `--model` is passed, and the candidate's `provider/model` route is not in the argv

### Requirement: Per-task agent and model selection

A task MAY name `agentId` and `model`. Both are validated so neither can be read as a flag. When `agentId` is set, dispatch SHALL launch that agent. When it names no known definition, dispatch SHALL refuse the attempt rather than swap agents. When neither is set, the existing selection SHALL apply. (ADR-044, ADR-021; PRD DW-005, DW-008, DW-023)

#### Scenario: Unknown agent

- **WHEN** a task names agent `ghost-cli`
- **THEN** the attempt is refused with `unknown agent-CLI definition: ghost-cli` and no CLI runs

#### Scenario: A flag-shaped model is refused

- **WHEN** a task is created with model `--dangerously-skip-permissions`
- **THEN** creation fails validation and no task is stored

#### Scenario: Default unchanged

- **WHEN** a task names neither agent nor model
- **THEN** it runs on the default OpenCode free route, as before

### Requirement: Agent commands are absolute paths

The registry SHALL store discovered agent commands as absolute paths. Rows stored as `~/...` SHALL be rewritten at serve start, and a remaining leading `~` SHALL be expanded before spawn, because spawns use no shell. (ADR-044; PRD DW-005)

#### Scenario: A legacy tilde row

- **WHEN** a discovered `claude-code` row holds `~/.local/bin/claude`
- **THEN** serve start rewrites it to `<home>/.local/bin/claude`, and owner-registered custom rows are untouched

### Requirement: An empty repository is not a Graphify build failure
When `graphify update .` reports that it found no code files, the background graph build SHALL count as successful with no graph and SHALL NOT record a `quality-warning`; any other non-zero exit SHALL still be recorded as a build failure. (DW-022, ADR-037)

#### Scenario: New project with no code files
- **WHEN** a project with only a README and `openspec/` is registered and graphify exits non-zero with "No code files found"
- **THEN** `buildGraph` returns ok and no `graphify build failed` warning is recorded

#### Scenario: A real build failure is still reported
- **WHEN** graphify exits non-zero with any other output
- **THEN** `buildGraph` returns not ok with that output and the warning is recorded

### Requirement: OpenCode 2.7 config is passed as a private file
For OpenCode 2.7.0 and later, the system SHALL write the per-run OpenCode config (DevWeft MCP server and any per-run providers) in the 2.7 layout to a private file outside the work tree, SHALL point `OPENCODE_CONFIG` at it, SHALL keep secrets out of the file as `{env:NAME}` references resolved from the worker environment, and SHALL remove the file when the attempt ends. Earlier versions keep `OPENCODE_CONFIG_CONTENT`. (DW-005, DW-024; ADR-014, ADR-020)

#### Scenario: OpenCode 2.7 worker gets the DevWeft tools
- **WHEN** a worker starts through OpenCode 2.7.0
- **THEN** `OPENCODE_CONFIG` names a file whose `mcp.servers.devweft` runs the DevWeft MCP server, and `OPENCODE_CONFIG_CONTENT` is not set

#### Scenario: No secret in the file
- **WHEN** the per-run config includes a provider with an API key
- **THEN** the file holds `{env:NAME}` for the key and the value is only in the worker environment

#### Scenario: Older OpenCode unchanged
- **WHEN** a worker starts through OpenCode 2.6.x
- **THEN** the config is passed in `OPENCODE_CONFIG_CONTENT` exactly as before
