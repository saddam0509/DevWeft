# worker-sandbox Specification

## ADDED Requirements

### Requirement: L0 runs on Linux with cleared env, group kill and reported limits
The system SHALL run L0 on Linux through `SandboxBackend.run(spec, level)` with the
environment cleared to the spec map, the worker in its own process group, and limits
caller-supplied in `spec.limits` applied via `prlimit` or cgroup v2
(`systemd-run --user --scope`) where available without root (ADR-022; PRD DW-009).

#### Scenario: L0 environment is cleared to the spec map
- **WHEN** an L0 worker runs on Linux with the parent environment containing an unlisted variable and the spec environment listing only `PATH` and one account variable
- **THEN** the worker environment contains the listed variables and not the unlisted one

#### Scenario: Stop kills children and grandchildren at L0
- **WHEN** `stop()` is called on a running L0 worker that spawned a child process
- **THEN** the worker and its child are gone and a second `stop()` is a no-op

#### Scenario: Unenforced limits are reported, never silent
- **WHEN** limits are requested on a host where neither cgroup nor `prlimit` enforcement is available
- **THEN** the handle detail reports the limits as unenforced

### Requirement: L1 runs on Linux confined by bubblewrap
The system SHALL run L1 on Linux through bubblewrap with a read-only root, home hidden,
only listed paths writable, `--die-with-parent`, and network per spec; handles SHALL
expose an idempotent `stop()` that kills the whole tree (ADR-022; ADR-023; PRD DW-002;
PRD DW-009; PRD DW-022).

#### Scenario: L1 worker is confined to listed writable paths
- **WHEN** an L1 worker on Linux writes inside a listed writable path and attempts a write outside it and into the real home
- **THEN** the listed write succeeds, the outside write is refused, and the real home is not visible

#### Scenario: L1 sandbox dies with its parent
- **WHEN** the launching process is killed while the L1 worker sleeps
- **THEN** the sandboxed worker dies with it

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

### Requirement: Unsupported platforms report every level unavailable in this task
The system SHALL, in this task, report all levels unavailable with a platform reason on
Windows and macOS; Seatbelt, job objects and WSL2 arrive in later tasks (ADR-023 Tier 2/3;
PRD DW-002).

#### Scenario: Windows and macOS report unavailable with a platform reason
- **WHEN** level detection runs with an injected platform of `win32` or `darwin`
- **THEN** L0, L1 and L2 are each reported unavailable with a reason naming the platform and no process starts at any level
