## MODIFIED Requirements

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
