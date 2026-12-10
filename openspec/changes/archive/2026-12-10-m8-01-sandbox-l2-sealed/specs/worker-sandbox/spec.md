## MODIFIED Requirements

### Requirement: L2 sealed runs are offline and read-only
The system SHALL run L2 sealed with no network, the workspace read-only and no home; `skill-intake` consumes L2 runs under this capability. (ADR-022; PRD DW-022)

#### Scenario: L2 network is blocked
- **WHEN** an L2 run connects to a loopback service
- **THEN** the connection is blocked

#### Scenario: L2 workspace cannot be written
- **WHEN** an L2 run writes into its workspace checkout
- **THEN** the write is refused and no file is created

#### Scenario: L2 is the default for quarantined skills
- **WHEN** `skill-intake` runs an untrusted skill under inspection
- **THEN** it runs at L2 sealed, never at L1 or L0

#### Scenario: L2 home contents are not readable
- **WHEN** an L2 run reads a file under the user's real home directory
- **THEN** the contents are not readable

#### Scenario: L2 ignores network and writable requests
- **WHEN** an L2 run is requested with network allowed or writable paths listed
- **THEN** no network is reachable and the listed paths stay read-only

### Requirement: Level detection is probed with reasons, never a false L1
The system SHALL report `levels()` by probing: L1 available only when `bwrap` exists at an absolute system path and a trial sandbox starts; otherwise unavailable with the reason. L2 is available only when the same platform's L1 trial passes; otherwise unavailable with the same reason. A run requested at an unavailable level SHALL exit `sandbox-unavailable` with the reason and SHALL NOT start a process or fall back silently (ADR-022; ADR-023; PRD DW-002).

#### Scenario: Missing bwrap is reported with its reason
- **WHEN** level detection runs with an injected probe reporting no `bwrap` binary
- **THEN** L1 is reported unavailable with a reason naming the missing binary and L0 is labelled `reduced isolation`

#### Scenario: Blocked user namespaces are reported with their reason
- **WHEN** level detection runs with an injected probe whose trial sandbox fails to start
- **THEN** L1 is reported unavailable with a reason and no worker runs under an L1 label

#### Scenario: Unavailable level starts no process
- **WHEN** `run` is called for L1 on a host where the probe reports L1 unavailable
- **THEN** the handle exits `sandbox-unavailable` with the reason and no worker process starts

#### Scenario: Missing Seatbelt is reported with its reason
- **WHEN** level detection runs on macOS with an injected probe reporting no `sandbox-exec` binary
- **THEN** L1 is reported unavailable with a reason naming the missing binary and L0 is labelled `reduced isolation`

#### Scenario: Windows L0 requires taskkill
- **WHEN** level detection runs on Windows with an injected probe reporting no `taskkill` binary
- **THEN** L0 is reported unavailable with a reason naming the missing binary

#### Scenario: L2 follows the L1 trial on Linux
- **WHEN** level detection runs on Linux with an injected probe whose bwrap trial passes
- **THEN** L2 is reported available as sealed; when the trial fails or `bwrap` is missing, L2 is reported unavailable with the same reason as L1

#### Scenario: L2 follows the L1 trial on macOS
- **WHEN** level detection runs on macOS with an injected probe whose Seatbelt trial passes
- **THEN** L2 is reported available as sealed; when the trial fails or `sandbox-exec` is missing, L2 is reported unavailable with the same reason as L1

#### Scenario: Windows L2 stays unavailable
- **WHEN** level detection runs on native Windows
- **THEN** L2 is reported unavailable with a reason naming that native Windows offers L0 only

### Requirement: Windows offers L0 only, labelled reduced isolation
The system SHALL offer only L0 on native Windows, labelled "reduced isolation" in the UI and docs, with opt-in, disclosed WSL2 providing L1. (ADR-022; ADR-023; PRD DW-002)

#### Scenario: Native Windows reports reduced isolation
- **WHEN** isolation levels are listed on native Windows
- **THEN** only L0 is available and it is labelled "reduced isolation"

#### Scenario: WSL2 opt-in restores L1
- **WHEN** the user opts in to the disclosed WSL2 setup on Windows
- **THEN** L1 is reported available for runs inside WSL2

#### Scenario: Unsupported Windows version is refused
- **WHEN** the OS is Windows below 10
- **THEN** the level list reports the platform unsupported and no worker starts

#### Scenario: Windows L2 is unavailable
- **WHEN** isolation levels are listed on native Windows
- **THEN** L2 is reported unavailable with a reason naming that native Windows offers L0 only

## ADDED Requirements

### Requirement: L2 runs on Linux sealed by bubblewrap
The system SHALL run L2 on Linux through bubblewrap with no network namespace reachable, every listed path read-only, home hidden behind an empty tmpfs, a private tmpfs `/tmp`, cleared environment, and the same limits and whole-tree kill as L1 (ADR-022; PRD DW-022).

#### Scenario: L2 Linux loopback is blocked
- **WHEN** an L2 worker on Linux connects to a loopback service it listens on
- **THEN** the connection is blocked

#### Scenario: L2 Linux workspace write is refused
- **WHEN** an L2 worker on Linux writes into a listed workspace path
- **THEN** the write is refused and no file is created

#### Scenario: L2 Linux home is hidden
- **WHEN** an L2 worker on Linux reads a file under the real home directory
- **THEN** the contents are not readable

### Requirement: L2 runs on macOS sealed by Seatbelt
The system SHALL run L2 on macOS through the generated deny-default Seatbelt profile with no file-write allowance except `/dev/null`, no network allowance, and home never readable; children inherit the confinement (ADR-022; PRD DW-022).

#### Scenario: L2 macOS workspace write is refused
- **WHEN** an L2 worker on macOS writes into its workspace checkout
- **THEN** the write is refused and no file is created

#### Scenario: L2 macOS network is blocked
- **WHEN** an L2 worker on macOS connects to a loopback service
- **THEN** the connection is blocked

#### Scenario: L2 macOS home is not readable
- **WHEN** an L2 worker on macOS reads a file under the real home directory
- **THEN** the contents are not readable
