## MODIFIED Requirements

### Requirement: doctor reports available levels with reasons
The system SHALL report, through `doctor` checks, the isolation levels available on this host with the reason each unavailable level is unavailable, including the missing prerequisites. (ADR-023; PRD DW-002; PRD DW-022)

#### Scenario: doctor lists levels and reasons
- **WHEN** the user runs `doctor` on a host without bubblewrap
- **THEN** the output lists L0 available, L1 unavailable with its reason, and any missing prerequisite

#### Scenario: doctor reports the tier and level reached
- **WHEN** the user runs `doctor` on any supported OS
- **THEN** the output names the platform tier and the isolation level actually reached

#### Scenario: Unsupported platform is refused by doctor
- **WHEN** `doctor` runs on an unsupported platform (32-bit, Windows <10, macOS <13.5)
- **THEN** it refuses with a clear message naming the unsupported platform

### Requirement: Unavailable L1 is reported, L0 offered under its label, never silent
The system SHALL, when L1 cannot start (missing `bwrap` or blocked user namespaces), say so, offer L0 under the "reduced isolation" label or opt-in WSL2/containers, and never run silently at a lower level under an L1 label. (ADR-022; ADR-023; PRD DW-002)

#### Scenario: Missing bwrap is reported, not hidden
- **WHEN** L1 is requested on Linux without bubblewrap installed
- **THEN** the user is told L1 is unavailable and why, and is offered L0 labelled "reduced isolation" or opt-in WSL2/containers

#### Scenario: No worker runs under a false L1 label
- **WHEN** L1 cannot start for any reason
- **THEN** no worker runs while labelled L1; any worker that starts runs only at the labelled lower level

#### Scenario: Fallback never happens without the label
- **WHEN** a task configured for L1 falls back to L0
- **THEN** the fallback and its reason are recorded and shown with the level
