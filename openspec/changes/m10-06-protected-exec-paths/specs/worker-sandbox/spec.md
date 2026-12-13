## ADDED Requirements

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
