## ADDED Requirements

### Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
The system SHALL, at L1 only, expose inside the sandbox the agent definition's declared home folders (read-only config, writable sign-in/data folders that exist), the resolved agent executable's directory, the MCP launch runtime directory and the DevWeft program tree read-only, and nothing else under home. (ADR-022; PRD DW-016; PRD DW-022)

#### Scenario: Agent installed under home starts at L1
- **WHEN** an L1 worker on Linux starts with the agent executable, node runtime and DevWeft program tree installed under the user's home directory
- **THEN** the agent process starts, reads its config folder, writes its data folder, cannot write its config folder, and cannot read a sibling secret file under home

#### Scenario: Agent writable set is the declared folders only
- **WHEN** an L1 worker attempts a write inside the writable declared folder and a write just outside it under home
- **THEN** the declared-folder write succeeds and the outside write is refused with no file created

#### Scenario: L2 never exposes agent folders
- **WHEN** a run is requested at L2 with agent folders declared
- **THEN** no home folder is readable and the declared folders are never granted
