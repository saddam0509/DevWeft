## ADDED Requirements

### Requirement: OpenCode runs inside the sandbox it is given
The OpenCode launch SHALL pass `--standalone`, so the run never goes to a background service outside the sandbox. At L1/L2, each home file a definition masks (OpenCode: its service file) that exists SHALL be covered by an empty read-only file. If the file exists but cannot be masked, the start SHALL be refused. (ADR-022, ADR-042; R-M06)

#### Scenario: Background service stays out of reach
- **WHEN** an L1 attempt starts and the user's OpenCode service file exists
- **THEN** the command includes `--standalone`, the agent cannot read the service file, the state folder stays writable, and the host file is unchanged
