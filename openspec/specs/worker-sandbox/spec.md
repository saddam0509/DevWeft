# worker-sandbox Specification

## Purpose
Isolates each worker process with layered levels L0–L2 behind `SandboxBackend`, limits its resources, and labels the level honestly so a worker never appears more confined than it is. (ADR-022; ADR-023; PRD DW-009)

## Requirements

### Requirement: L0 is always available with clone, allowlist, group kill and limits
The system SHALL always provide L0: a per-task `git clone --shared` checkout, the environment allowlist (ADR-021), process-group kill on Linux and macOS and job objects on Windows, and cgroup v2 limits through `systemd-run --user --scope` (`TasksMax`, `MemoryMax`, `MemorySwapMax`) where available. (ADR-022; PRD DW-009)

#### Scenario: L0 components present on Linux and macOS
- **WHEN** a worker runs at L0 on Linux or macOS
- **THEN** its checkout is a per-task shared clone and stopping it kills its whole process group

#### Scenario: L0 components present on Windows
- **WHEN** a worker runs at L0 on native Windows
- **THEN** stopping it kills its whole job object

#### Scenario: Resource limits bound a runaway worker (Linux)
- **WHEN** an L0 Linux worker exceeds `TasksMax` or `MemoryMax` set through `systemd-run --user --scope`
- **THEN** the excess processes are stopped and the over-limit allocation is killed, not allowed to complete

### Requirement: L1 confines the whole worker process where available
The system SHALL run the whole worker process at L1 where available — bubblewrap on Linux, Seatbelt on macOS — with the root read-only, home and other projects hidden, the task clone and the selected account's sign-in folder writable, network allowed, and the sandbox dying with its parent. (ADR-022; PRD DW-009; PRD DW-022)

#### Scenario: L1 Linux worker is confined
- **WHEN** a worker runs at L1 on Linux
- **THEN** it can write only inside the task clone and the account sign-in folder, cannot read the real home or another project, and its children inherit the confinement

#### Scenario: L1 macOS worker is confined
- **WHEN** a worker runs at L1 on macOS
- **THEN** the same confinement as the Linux L1 scenario holds through Seatbelt

#### Scenario: L1 sandbox dies with its parent
- **WHEN** the launching process is killed while the L1 worker sleeps
- **THEN** the sandboxed worker dies with it

#### Scenario: L1 worker reaches the network
- **WHEN** an L1 worker connects to a loopback service
- **THEN** the connection succeeds (network is allowed at L1)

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

### Requirement: All processes start only through SandboxBackend
The system SHALL start every process it spawns itself through `SandboxBackend.run(spec, level)`, where `spec` lists the command, writable paths, read-only paths, network on or off and the environment; no other module SHALL spawn processes. The only exception is the `agent-manager` adapter, whose sessions Agent Manager starts and which are labelled `runner-native`. (ADR-038; ADR-022; PRD DW-022)

#### Scenario: Worker start goes through the backend
- **WHEN** the controller starts a worker
- **THEN** the process is created by `SandboxBackend.run` with the declared mounts, network setting and environment

#### Scenario: Direct spawn outside the backend is refused by the design
- **WHEN** any module other than `SandboxBackend` or the `agent-manager` adapter's CLI call attempts to spawn a process
- **THEN** the change's design states no such path exists and the lint/CI check flags it

### Requirement: Checkout cloning never exposes main
The system SHALL keep the main repository unmounted inside sandboxes: the per-task shared clone is mounted writable and the main object store read-only, and a worker committing in its clone SHALL NOT move the main branch. (ADR-022; PRD DW-009; PRD DW-014)

#### Scenario: Clone commit leaves main untouched
- **WHEN** an L1 worker commits in its shared clone and tries to move `main`
- **THEN** the commit succeeds in the clone and the main repository's `main` ref is unchanged

#### Scenario: Main refs and tree are never mounted
- **WHEN** a worker inspects its mounts at L1
- **THEN** no main-repository ref or working-tree path is writable
