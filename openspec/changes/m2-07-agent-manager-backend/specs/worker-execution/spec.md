# Spec Delta

## ADDED Requirements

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
