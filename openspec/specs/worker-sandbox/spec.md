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

#### Scenario: L2 home contents are not readable
- **WHEN** an L2 run reads a file under the user's real home directory
- **THEN** the contents are not readable

#### Scenario: L2 ignores network and writable requests
- **WHEN** an L2 run is requested with network allowed or writable paths listed
- **THEN** no network is reachable and the listed paths stay read-only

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
The system SHALL start every process it spawns itself through `SandboxBackend.run(spec, level)`, where `spec` lists the command, writable paths, read-only paths, network on or off and the environment; no other module SHALL spawn processes. Exceptions: the `agent-manager` adapter (labelled `runner-native`) and the controller's own `git` calls on the user's repository for checkouts, run with argument arrays and no shell. (ADR-038; ADR-022; PRD DW-022)

#### Scenario: Worker start goes through the backend
- **WHEN** the controller starts a worker
- **THEN** the process is created by `SandboxBackend.run` with the declared mounts, network setting and environment

#### Scenario: Direct spawn outside the backend is refused by the design
- **WHEN** any module other than `SandboxBackend` or the `agent-manager` adapter's CLI call attempts to spawn a process
- **THEN** the change's design states no such path exists and the lint/CI check flags it

#### Scenario: Checkout git calls are host operations
- **WHEN** the checkout module creates or removes a task checkout
- **THEN** it runs `git` directly with an argument array and no shell, and never starts a worker process

### Requirement: Checkout cloning never exposes main
The system SHALL keep the main repository unmounted inside sandboxes: the per-task shared clone is mounted writable and the main object store read-only, and a worker committing in its clone SHALL NOT move the main branch. (ADR-022; PRD DW-009; PRD DW-014)

#### Scenario: Clone commit leaves main untouched
- **WHEN** an L1 worker commits in its shared clone and tries to move `main`
- **THEN** the commit succeeds in the clone and the main repository's `main` ref is unchanged

#### Scenario: Main refs and tree are never mounted
- **WHEN** a worker inspects its mounts at L1
- **THEN** no main-repository ref or working-tree path is writable

#### Scenario: L1 worker cannot write the main repository through the clone mounts
- **WHEN** an L1 worker with the provider's writable clone mount and read-only object-store mount tries to write into the main repository working tree or its `.git` directory
- **THEN** every such write is refused, no file appears in the main repository, and a commit inside the clone still succeeds

#### Scenario: Git is invoked without a shell
- **WHEN** the provider creates or removes a checkout
- **THEN** the `git` CLI is spawned with an argument array and no shell, so repository paths and slugs cannot be interpreted as shell syntax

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

#### Scenario: MCP binary under /tmp binds read-only after the mask (F1)
- **WHEN** an L1 attempt's MCP launch config points at a binary under `/tmp` and the `bubblewrapArgv` is built
- **THEN** the argv contains a `--ro-bind` of exactly that binary path after the `/tmp` tmpfs mask, never its parent directory, and the bind is read-only

### Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox
The system SHALL treat each agent definition's declared executable subpaths inside its writable home folders (e.g. OpenCode's cache `bin`) as protected: a sandbox worker SHALL NOT write, replace or delete them at L1 or L2, on any platform that confines, while the surrounding folder stays writable. (ADR-022; ADR-042; PRD DW-022)

#### Scenario: Protected executable folder refuses writes inside a writable parent (Linux L1)
- **WHEN** an L1 worker on Linux writes or overwrites a file inside a protected subfolder of its writable cache folder and writes a log file beside it
- **THEN** the protected write fails (EROFS/EACCES) with no file created or changed, the log write succeeds, and the protected binary stays readable and executable

#### Scenario: Protected subfolder underlies a writable Seatbelt grant (macOS L1)
- **WHEN** the Seatbelt profile is generated for an L1 run whose writable grants cover a home folder containing a protected subfolder
- **THEN** the profile grants read and exec on the protected subfolder and denies file writes there after the writable allowances

#### Scenario: Absent protected path is created by the host before launch
- **WHEN** a declared protected subfolder does not exist on the host at L1/L2 launch
- **THEN** the host creates it as a real owner-only directory before the worker starts and shields it, so the worker cannot create files inside it (M10-06 correction F1)

#### Scenario: Symlinked protected path refuses the launch fail-closed
- **WHEN** a declared protected subfolder is a symlink (or not a real directory owned by the user) at L1/L2 launch
- **THEN** the launch is refused before any worker starts and no bind, grant or deny rule follows the link (M10-06 correction F2)

#### Scenario: Every executable folder in a writable agent folder is protected
- **WHEN** a scratch home mirrors a real install with `bin` and `node_modules` folders inside an agent's writable folders
- **THEN** every such folder is unwritable in the computed launch spec and in the platform policy (bubblewrap argv or Seatbelt profile)

#### Scenario: Windows L0 names protected paths as advisory
- **WHEN** a run starts at L0 on native Windows with protected paths declared
- **THEN** the handle detail names them as advisory (no mount confinement at L0) and no confined level is claimed

### Requirement: doctor reports protected executable paths
The system SHALL report, through `doctor` (text and `--json`), the existing protected executable subpaths per agent definition that the sandbox will keep read-only. (ADR-022; PRD DW-022)

#### Scenario: doctor lists protected paths
- **WHEN** the user runs `doctor` on a host whose OpenCode cache `bin` folder exists
- **THEN** the output lists that path as protected for the opencode definition and it is also present in the `--json` report

#### Scenario: doctor names nothing when no protected folder exists
- **WHEN** `doctor` runs on a host with no declared protected folder present
- **THEN** no protected path is listed for any definition and the doctor exit code is unchanged

### Requirement: Host git on agent checkouts neutralizes agent programs
The system SHALL run every host git invocation on an agent-writable per-task checkout with `-c core.fsmonitor=false`, `-c core.hooksPath=<platform null device>`, `-c core.sshCommand=false` and `-c core.pager=cat` prepended before the subcommand. (ADR-022; PRD DW-009; PRD DW-014; PRD DW-023)

#### Scenario: Tampered fsmonitor config does not execute on the host
- **WHEN** a task checkout's `.git/config` sets `core.fsmonitor` to an agent script that creates a marker file
- **THEN** a host operation on that checkout (resume `rev-parse` or leak-guard `diff`) completes without the marker being created

#### Scenario: Tampered hooksPath does not execute on the host
- **WHEN** a task checkout sets `core.hooksPath` to a directory holding an agent hook
- **THEN** the host operation completes and the agent hook does not run

### Requirement: Host git on agent checkouts ignores external diff drivers
The system SHALL add `--no-ext-diff` and `--no-textconv` to host diff/log/show invocations on agent-writable checkouts, so `diff.external` and textconv drivers defined in the checkout never execute on the host and the internal diff text is still produced. (ADR-022; PRD DW-009; PRD DW-023)

#### Scenario: External diff script is bypassed, diff still produced
- **WHEN** a task checkout sets `diff.external` to an agent script that creates a marker file
- **THEN** the host leak-guard `diff` returns normal internal diff text and the marker is absent

### Requirement: Host git on agent checkouts ignores host git configuration
The system SHALL run host git on agent-writable checkouts with `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=<platform null device>`, `GIT_TERMINAL_PROMPT=0` and `GIT_OPTIONAL_LOCKS=0` in the child environment. (ADR-022; PRD DW-023)

#### Scenario: Global config cannot smuggle a program into host git
- **WHEN** the host user's global git config names an fsmonitor or ssh program
- **THEN** a host operation on a task checkout does not execute it

#### Scenario: Normal checkout operations still work
- **WHEN** the host creates and later resumes a per-task shared clone with no tampering
- **THEN** creation and resume succeed exactly as before, with the task branch and worker commits intact

### Requirement: A tampered .git pointer fails closed before host git runs
The system SHALL validate a task checkout's `.git` entry before any host git on it: a DevWeft-created directory (alternates pointing at the expected object store) passes; a `gitdir:` file passes only if its target resolves inside the repository `worktrees/` area. (ADR-022; PRD DW-009; PRD DW-014)

#### Scenario: Redirected .git pointer is refused
- **WHEN** a task checkout's `.git` is replaced by a pointer file to a directory outside the expected repository `worktrees/` area
- **THEN** the host operation refuses with a clear pointer-validation error and no git command runs on the checkout

#### Scenario: Genuine shared-clone directory is accepted
- **WHEN** a task checkout's `.git` is the directory DevWeft created at clone time, with an alternates file pointing at the main repository object store
- **THEN** validation passes and the host operation proceeds on the hardened argv form

### Requirement: .git validation never follows symlinks
The system SHALL inspect the checkout's `.git` entry with `lstat` and SHALL NOT follow symlinks: a symlinked `.git`, a missing or malformed entry, or a pointer escaping the expected area SHALL fail closed with a clear error. (ADR-022; PRD DW-009)

#### Scenario: Symlinked .git is refused
- **WHEN** a task checkout's `.git` is a symlink to any directory, including one inside the repository
- **THEN** validation refuses with a clear error and no git command runs on the checkout

### Requirement: The trusted project repository keeps its own configuration
The system SHALL NOT harden git invocations on the user's trusted project repository (checkout creation's branch/ref operations, remote push, project registration probe); the user's own hooks and configuration for their own repository SHALL still apply. (ADR-022; ADR-038; PRD DW-014; PRD DW-023)

#### Scenario: User hooks still run for the user's own repository
- **WHEN** the host creates a task branch in the user's project repository, which has a configured `core.hooksPath`
- **THEN** the repository's configured hooks apply exactly as a plain git invocation would, and no hardening override is prepended

### Requirement: Sandboxed agent never receives the host agent data folder writable
The system SHALL, at L1 and L2, give the sandboxed agent a private per-attempt data directory (owner-only, 0700) instead of the host agent data folder, redirecting it via the environment variable the installed agent honours so snapshot store, database, logs and repos resolve privately; auth state SHALL stay readable and never writable; the host data folder, including its snapshot git directories, SHALL NOT appear under any writable bind or grant. (ADR-022; ADR-042; PRD DW-022)

#### Scenario: Host snapshot path is outside every writable bind (Linux L1)
- **WHEN** an L1 launch spec is computed for a scratch home whose data folder contains a `snapshot/<project>/<worktree>/config`
- **THEN** no writable bind covers the host data folder or the snapshot config path, the worker env sets the honoured redirect variable to the private per-attempt base, and the private folder is the writable data mount

#### Scenario: Real sandbox refuses host snapshot writes while the private dir stays writable (Linux)
- **WHEN** an L1 worker inside real bubblewrap writes `<host data>/snapshot/x/config` and writes a file in its private data dir
- **THEN** the host snapshot write fails (EROFS/ENOENT) with no file created or changed on the host, the private write succeeds, and the host snapshot `config` stays byte-identical

#### Scenario: Host auth stays readable but never writable inside the sandbox
- **WHEN** a host `auth.json` exists in the real data folder and an L1 worker reads and tries to overwrite it inside the sandbox
- **THEN** the read succeeds, the overwrite fails (read-only bind / deny-write), and the host file is unchanged, while sibling files in the private data dir stay writable

#### Scenario: Private dir is created per attempt owner-only and removed on exit
- **WHEN** an attempt launches and then exits
- **THEN** the private data dir existed for the attempt with mode 0700 owned by the launching user, and is removed after exit; a failed removal retains it owner-only and never deletes any host path

#### Scenario: Private-dir creation failure refuses the launch fail-closed
- **WHEN** the private data dir cannot be created as a real owner-only directory (create failure, symlink, foreign owner)
- **THEN** the start is refused before any worker process spawns and no fallback to the host data folder writable occurs

#### Scenario: Definitions without a writable data folder are unchanged
- **WHEN** an agent definition declares no writable `data` home folder (e.g. read-only config only) or the run is L0
- **THEN** no private data dir is created, no redirect variable is set, and the launch spec is exactly as before

### Requirement: M10-06 protected executable subpaths are unaffected
The system SHALL keep each definition's declared protected executable subpaths (cache `bin`, `node_modules`) shielded at L1 and L2 exactly as specified by the protected-paths requirement; the private data dir substitution SHALL NOT change protected-path resolution, creation or shielding. (ADR-022; ADR-042; PRD DW-022)

#### Scenario: Protected cache folders stay read-only after the data substitution
- **WHEN** a scratch home mirrors a real install (`bin/rg`, `node_modules`) and an L1 launch spec is computed
- **THEN** both protected folders remain shielded read-only in the bubblewrap argv / Seatbelt profile after every writable bind, and the existing M10-06 tests pass unchanged

### Requirement: Owner-chosen toolchain folders are visible read-only
At L1/L2 the sandbox SHALL bind each `sandboxToolchainPaths` folder read-only. The setting SHALL be user-only. An entry that is relative, missing, not a folder, or home or an ancestor of home SHALL refuse the start. `devweft doctor` SHALL suggest home-installed tool folders without exposing any. (ADR-022; R-L03; DW-009)

#### Scenario: Home-installed node runs inside the sandbox
- **WHEN** the owner lists their nvm Node.js folder and an L1 attempt starts
- **THEN** the agent can read and run the tools there, cannot write there, and the rest of home stays hidden

#### Scenario: npm runs inside L1 (F7)
- **WHEN** a declared toolchain folder contains `lib/node_modules/npm` and an L1 attempt runs `npm --version` and `npm test`
- **THEN** both succeed inside the sandbox, the binds stay read-only, and the rest of home stays hidden
