## MODIFIED Requirements

### Requirement: All processes start only through SandboxBackend
The system SHALL start every process it spawns itself through `SandboxBackend.run(spec, level)`, where `spec` lists the command, writable paths, read-only paths, network on or off and the environment; no other module SHALL spawn processes. The only exception is the `agent-manager` adapter, whose sessions Agent Manager starts and which are labelled `runner-native`. (ADR-038; ADR-022; PRD DW-022)

#### Scenario: Worker start goes through the backend
- **WHEN** the controller starts a worker
- **THEN** the process is created by `SandboxBackend.run` with the declared mounts, network setting and environment

#### Scenario: Direct spawn outside the backend is refused by the design
- **WHEN** any module other than `SandboxBackend` or the `agent-manager` adapter's CLI call attempts to spawn a process
- **THEN** the change's design states no such path exists and the lint/CI check flags it
