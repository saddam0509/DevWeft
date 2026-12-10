## MODIFIED Requirements

### Requirement: Level detection is probed with reasons, never a false L1
The system SHALL report `levels()` by probing: L1 available only when `bwrap` exists at an
absolute system path and a trial sandbox starts; otherwise unavailable with the reason.
A run requested at an unavailable level SHALL exit `sandbox-unavailable` with the reason
and SHALL NOT start a process or fall back silently (ADR-022; ADR-023; PRD DW-002).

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

## ADDED Requirements

### Requirement: L0 runs on macOS with cleared env and group kill
The system SHALL run L0 on macOS through `SandboxBackend.run(spec, level)` with the
environment cleared to the spec map, the worker in its own process group, and limits
reported unenforced in the handle detail (ADR-022; ADR-023; PRD DW-002; PRD DW-009).

#### Scenario: macOS L0 environment is cleared to the spec map
- **WHEN** an L0 worker runs on macOS with the parent environment containing an unlisted variable and the spec environment listing only `PATH` and one account variable
- **THEN** the worker environment contains the listed variables and not the unlisted one

#### Scenario: Stop kills children at macOS L0
- **WHEN** `stop()` is called on a running L0 worker on macOS that spawned a child process
- **THEN** the worker and its child are gone and a second `stop()` is a no-op

### Requirement: L1 runs on macOS confined by Seatbelt
The system SHALL run L1 on macOS through `/usr/bin/sandbox-exec` with a generated
deny-default profile: writes only in listed writable paths, network denied unless
`spec.network`; children inherit the confinement (ADR-022; ADR-023; PRD DW-002; PRD DW-022).

#### Scenario: L1 macOS worker is confined to listed writable paths
- **WHEN** an L1 worker on macOS writes inside a listed writable path and attempts a write outside it
- **THEN** the listed write succeeds and the outside write is refused

#### Scenario: L1 macOS network follows the spec
- **WHEN** an L1 worker on macOS connects to a loopback service with `network` false
- **THEN** the connection is blocked

### Requirement: L0 runs on Windows labelled reduced isolation
The system SHALL run L0 on native Windows through `SandboxBackend.run(spec, level)` with
the environment cleared to the spec map, whole-tree kill via `taskkill /T`, labelled
`reduced isolation`, with limits reported unenforced (ADR-022; ADR-023; PRD DW-002).

#### Scenario: Windows L0 environment is cleared to the spec map
- **WHEN** an L0 worker runs on native Windows with the parent environment containing an unlisted variable and the spec environment listing only `PATH` and one account variable
- **THEN** the worker environment contains the listed variables and not the unlisted one

#### Scenario: Stop kills the tree at Windows L0
- **WHEN** `stop()` is called on a running L0 worker on native Windows that spawned a child process
- **THEN** the worker and its child are gone and a second `stop()` is a no-op

### Requirement: Unsupported platforms report every level unavailable
The system SHALL report every level unavailable with a reason naming the platform on
unsupported platforms (Windows below 10, macOS below 13.5, 32-bit or legacy arch per
ADR-023); no worker SHALL start (ADR-022; ADR-023; PRD DW-002).

#### Scenario: Unsupported Windows version reports every level unavailable
- **WHEN** level detection runs with an injected platform of `win32` and a release below Windows 10
- **THEN** L0, L1 and L2 are each reported unavailable with a reason naming the platform and no process starts at any level

#### Scenario: Unsupported macOS version reports every level unavailable
- **WHEN** level detection runs with an injected platform of `darwin` and a release below macOS 13.5
- **THEN** L0, L1 and L2 are each reported unavailable with a reason naming the platform and no process starts at any level

#### Scenario: Doctor refuses an unsupported platform
- **WHEN** `doctor` runs on an unsupported platform (32-bit, Windows <10, macOS <13.5)
- **THEN** it refuses with a clear message naming the unsupported platform

#### Scenario: Doctor names the tier and level reached
- **WHEN** the user runs `doctor` on a supported macOS or Windows host
- **THEN** the output names the platform tier and the isolation level actually reached, including any missing prerequisite

## REMOVED Requirements

### Requirement: Unsupported platforms report every level unavailable in this task
**Reason**: Superseded by M6-05: macOS and Windows now report real L0/L1 levels; only
unsupported versions report every level unavailable, under the ADDED requirement above.
**Migration**: Read `levels()` per platform; Windows reports L0 only (reduced
isolation), macOS reports probed L0/L1/L2. No caller change: `run` at an unavailable
level still exits `sandbox-unavailable` with the reason.
