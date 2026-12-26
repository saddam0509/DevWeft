## MODIFIED Requirements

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
