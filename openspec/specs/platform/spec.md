# platform Specification

## Purpose
Per-OS data roots resolved in one place, user-only folders, and the `doctor` diagnostics that report paths, platform warnings and configured outbound destinations.

## Requirements

### Requirement: Per-OS data roots
The system SHALL resolve `<config>`, `<data>`, `<logs>` and `<cache>` per OS per ADR-032, and all callers SHALL use `Platform.paths()` rather than constructing paths separately. (ADR-032; PRD DW-002)

#### Scenario: Linux XDG absolute values are honoured
- **WHEN** `XDG_CONFIG_HOME`, `XDG_DATA_HOME`, `XDG_STATE_HOME` and `XDG_CACHE_HOME` are set to absolute paths on Linux
- **THEN** `Platform.paths()` returns `<xdg-config>/devweft`, `<xdg-data>/devweft`, `<xdg-state>/devweft/logs` and `<xdg-cache>/devweft`

#### Scenario: Linux defaults apply when XDG variables are unset
- **WHEN** no XDG variable is set on Linux
- **THEN** the four roots are `~/.config/devweft`, `~/.local/share/devweft`, `~/.local/state/devweft/logs` and `~/.cache/devweft`

#### Scenario: macOS native roots
- **WHEN** the platform is macOS
- **THEN** the roots are `~/Library/Application Support/DevWeft/Config`, `~/Library/Application Support/DevWeft/Data`, `~/Library/Logs/DevWeft` and `~/Library/Caches/DevWeft`

#### Scenario: Windows native roots
- **WHEN** the platform is Windows
- **THEN** the roots are `%LOCALAPPDATA%\DevWeft\Config`, `%LOCALAPPDATA%\DevWeft\Data`, `%LOCALAPPDATA%\DevWeft\Logs` and `%LOCALAPPDATA%\DevWeft\Cache`

#### Scenario: Same roots resolve on restart
- **WHEN** the process restarts with the same environment and platform
- **THEN** `Platform.paths()` returns the same four roots as before the restart

#### Scenario: Resolution uses injected platform and environment
- **WHEN** `Platform.paths()` is called with injected platform, env and home values
- **THEN** it returns roots for that platform and environment without reading the host OS

### Requirement: Single-folder override and absolute-only XDG
`DEVWEFT_HOME`, or `--home <dir>` for one invocation, SHALL place all four roots under `<home>/{config,data,logs,cache}`; relative or empty XDG and `DEVWEFT_HOME` values SHALL be ignored. (ADR-032; PRD DW-002)

#### Scenario: DEVWEFT_HOME places all four roots under one folder
- **WHEN** `DEVWEFT_HOME` is set to an absolute directory
- **THEN** all four roots are that directory's `config`, `data`, `logs` and `cache` subfolders on every OS

#### Scenario: --home overrides for one invocation only
- **WHEN** an invocation passes `--home <dir>`
- **THEN** that invocation resolves all four roots under `<dir>`, and a later invocation without `--home` resolves the native or `DEVWEFT_HOME` roots again

#### Scenario: Relative XDG values are ignored
- **WHEN** an XDG variable holds a relative path on Linux
- **THEN** that variable is ignored and the default under the home directory is used for that root

#### Scenario: Home override ignores XDG values
- **WHEN** `DEVWEFT_HOME` is set and XDG variables are also set
- **THEN** all four roots come from `DEVWEFT_HOME`, not from XDG

#### Scenario: Relative DEVWEFT_HOME is ignored
- **WHEN** `DEVWEFT_HOME` holds a relative path
- **THEN** it is ignored and the native per-OS roots are used

#### Scenario: Empty override values are treated as unset
- **WHEN** `DEVWEFT_HOME` or an XDG variable is set to an empty string
- **THEN** it is ignored as if unset

### Requirement: Folders are created user-only and cache is deletable
The four root folders SHALL be created user-only (0700 on POSIX, owner-only ACL on Windows), and everything under `<cache>` SHALL be deletable and rebuilt on demand. (ADR-032; PRD DW-002)

#### Scenario: Roots are created with user-only permissions
- **WHEN** DevWeft first needs the four roots on Linux or macOS
- **THEN** each root directory has mode 0700

#### Scenario: Windows roots get an owner-only ACL
- **WHEN** DevWeft first needs the four roots on Windows
- **THEN** each root directory carries an ACL granting access to the current user only

#### Scenario: Deleting cache loses no irreplaceable data
- **WHEN** the whole `<cache>` folder is deleted while DevWeft is not running
- **THEN** the next start recreates it empty, and config, data and logs are untouched

#### Scenario: Cache content is rebuilt on demand
- **WHEN** a cached artefact such as the catalogue snapshot is missing
- **THEN** it is recreated on demand without user intervention

#### Scenario: Creating existing roots leaves their content untouched
- **WHEN** the four roots already exist with content and folder creation runs again
- **THEN** the folders and their contents are unchanged

#### Scenario: Windows ACL application is narrow and verified
- **WHEN** DevWeft creates the four roots on Windows
- **THEN** each root is set by absolute-path `icacls` with inheritance removed and only the current user granted full control, verified by reading the ACL back

#### Scenario: Windows ACL failure is reported, never silent
- **WHEN** applying the owner-only ACL fails on Windows (missing binary, non-zero exit, undeterminable user)
- **THEN** the failure is reported with the root and precise cause, and no other principal is silently granted

#### Scenario: Doctor reports the real Windows ACL verdict
- **WHEN** `doctor` runs on Windows
- **THEN** the overlay and gateway-token lines pass when the file and its containing root are owner-only and warn naming the precise problem otherwise, with no deferral warning

#### Scenario: Guarded Windows files verify their own ACL
- **WHEN** the overlay or gateway-token file is consumed on Windows
- **THEN** its regular-file status, effective ACL and containing root ACL are all owner-only before any content is read, so an independently permissive child ACE is refused

### Requirement: Doctor command reports paths, warnings and checks
`devweft doctor` SHALL print every resolved path, report registered checks with ok/warn/fail status, and warn when roots or repositories sit on WSL2 `/mnt/<drive>` mounts or network filesystems; `Platform.doctor()` SHALL return that report — paths, warnings, checks and outbound destinations — without modifying settings or files. (ADR-032; ADR-023; PRD DW-002)

#### Scenario: Doctor prints the resolved paths
- **WHEN** `devweft doctor` runs
- **THEN** its output lists the `config`, `data`, `logs` and `cache` paths exactly as resolved by `Platform.paths()`

#### Scenario: Module-registered check appears in doctor output
- **WHEN** a module has registered a doctor check through `Platform.registerDoctorCheck`
- **THEN** `devweft doctor` runs it and reports its id, status (`ok`, `warn` or `fail`) and detail

#### Scenario: WSL2 /mnt warning
- **WHEN** `<data>` or a repository sits under a WSL2 `/mnt/<drive>` mount
- **THEN** `doctor` reports a warning naming the affected path

#### Scenario: Network filesystem warning
- **WHEN** `<data>` sits on a network filesystem
- **THEN** `doctor` reports a warning that SQLite WAL is unsafe there

#### Scenario: Unsupported platform is refused with a clear message
- **WHEN** the platform is unsupported per ADR-023 (for example 32-bit or Windows below 10)
- **THEN** `doctor` refuses with a clear unsupported-platform message rather than reporting checks as passing, and exits `1`

#### Scenario: Doctor does not modify settings
- **WHEN** `devweft doctor` runs
- **THEN** no config file, data root or log file content is changed by the command

#### Scenario: Doctor report carries paths, warnings, checks and destinations
- **WHEN** `doctor()` runs on a supported platform
- **THEN** the report contains the resolved paths, any warnings, the result of every registered check and the registered outbound destinations

#### Scenario: A throwing check is reported as failed
- **WHEN** a registered doctor check throws
- **THEN** the report marks that check `fail` with the error message as detail and still reports the other checks

#### Scenario: Registering a duplicate check id is rejected
- **WHEN** a doctor check is registered with an id that is already registered
- **THEN** registration throws and the original check remains registered

#### Scenario: Doctor runs without a server
- **WHEN** `devweft doctor` runs with no controller listening
- **THEN** it prints the full report from the platform module alone and exits `0` when no check fails

### Requirement: Doctor lists configured outbound destinations
`devweft doctor` SHALL list every outbound destination DevWeft is configured to contact, covering only configured, user-asked or documented destinations. (ADR-035; PRD DW-023)

#### Scenario: A configured provider destination is listed
- **WHEN** an account or provider is configured with a remote endpoint
- **THEN** `doctor` lists that endpoint as an outbound destination

#### Scenario: No unconfigured destination appears
- **WHEN** no account or provider is configured
- **THEN** the outbound list contains no provider endpoint and no telemetry collector

#### Scenario: Listed destinations match configuration exactly
- **WHEN** the configured endpoints are known
- **THEN** the doctor outbound list equals that set, with no additional hosts

#### Scenario: A destination registered twice is listed once
- **WHEN** the same outbound destination is registered more than once
- **THEN** the doctor outbound list contains it exactly once

### Requirement: No telemetry and no unconfigured network calls
DevWeft SHALL contain no telemetry SDK and send no usage statistics, crash reports or identifiers; network traffic SHALL occur only for configured or explicitly requested destinations. (ADR-035; PRD DW-023)

#### Scenario: No automatic update check
- **WHEN** DevWeft starts without a user-requested update check
- **THEN** no update-check request is made; updates are checked only via the manual command

#### Scenario: No destination is contacted before configuration
- **WHEN** DevWeft runs with no configured accounts or providers
- **THEN** startup performs no outbound network call attributable to Platform, Config or Log

### Requirement: Platform module needs no dependency
Data-root resolution SHALL be implemented in the `Platform` module without a third-party dependency. (ADR-032; PRD DW-022)

#### Scenario: Resolution runs on the platform APIs alone
- **WHEN** the resolved paths are computed on any supported OS
- **THEN** no third-party package is imported by the resolution code path

### Requirement: Doctor reports Windows symlink availability
`devweft doctor` SHALL register a doctor check `windows-dev-mode` that, on
Windows, probes real symlink creation in a temporary folder and removes the
folder afterwards: it reports `ok` when symlink creation succeeds and `warn`
with Developer Mode instructions when symlink creation is refused with
`EPERM`. On non-Windows platforms the check reports `ok` and notes that it is
not applicable. The check SHALL NOT use a shell string and SHALL NOT change
settings. (ADR-032, ADR-023; DW-002, DW-022)

#### Scenario: Windows without symlink privilege warns with the fix
- **WHEN** doctor runs on Windows and symlink creation fails with code `EPERM`
- **THEN** the `windows-dev-mode` check reports `warn`, names Developer Mode (Settings > System > For developers) or administrator, and says OpenCode plugin install copies the file instead

#### Scenario: Windows with symlink privilege reports ok
- **WHEN** doctor runs on Windows and the probe symlink is created
- **THEN** the `windows-dev-mode` check reports `ok` and the temporary folder is removed

#### Scenario: Non-Windows reports not applicable without probing
- **WHEN** doctor runs on Linux or macOS
- **THEN** the `windows-dev-mode` check reports `ok` with a not-Windows detail and creates no temporary folder

### Requirement: Doctor reports quality tools on PATH
`devweft doctor` SHALL register a doctor check `quality-tools` that looks up
`openspec` and `graphify` with `findOnPath` (PATHEXT variants on Windows).
It reports `ok` when both are found and `warn` with install commands for each
missing tool. It SHALL NOT install anything or call the network.
(ADR-032, ADR-023; DW-002, DW-022, DW-023)

#### Scenario: Missing tools warn with install steps
- **WHEN** neither `openspec` nor `graphify` is on PATH
- **THEN** the `quality-tools` check reports `warn` and names both tools with their install commands

#### Scenario: Both tools found reports ok
- **WHEN** `openspec` and `graphify` are on PATH
- **THEN** the `quality-tools` check reports `ok` and runs no command

### Requirement: Windows npm CLI shims resolve through their PATHEXT variant
On Windows, the quality-tools PATH lookup SHALL prefer the runnable PATHEXT
variant (`<name>.cmd`, `.exe`, `.bat`, ...) over the extensionless POSIX shell
shim that npm writes beside it, and SHALL start `.cmd`/`.bat` shims through
`cmd.exe` with an argv array (no shell). An `openspec init`, OpenSpec status,
Graphify build or tool install SHALL NOT fail with `spawn ...\openspec ENOENT`
on a machine where the npm-installed CLI works in a terminal. (DW-005, DW-022,
DW-023; ADR-020, ADR-023)

#### Scenario: OpenSpec init finds the npm shim on Windows
- **WHEN** a project is registered on Windows in a repository without an `openspec/` folder and `openspec.cmd` is on PATH
- **THEN** `findOnPath('openspec')` returns the `.cmd` path and `openspec init . --tools none` creates the folder without an ENOENT warning

#### Scenario: Extensionless POSIX shim is skipped on Windows
- **WHEN** the npm global prefix contains both `openspec` (extensionless) and `openspec.cmd`
- **THEN** the lookup returns `openspec.cmd` on Windows and the extensionless file on POSIX

#### Scenario: A .cmd tool runs without a shell string
- **WHEN** a `.cmd` shim is started by the quality-tools runner on Windows
- **THEN** `cmd.exe /d /s /c <shim> <args...>` runs with `shell: false`, and no Node DEP0190 warning is emitted

### Requirement: Generated OpenSpec files stay out of git status on Windows
When project registration runs `openspec init`, the local `.git/info/exclude`
entries for the generated files SHALL use `/` separators on every platform, so
a freshly registered project has a clean work tree and the first `task plan`
is not refused as dirty. (DW-005, DW-022; ADR-036)

#### Scenario: Registering a new project on Windows leaves the tree clean
- **WHEN** a project is registered on Windows and `openspec init` creates `openspec/config.yaml` and the `.gitkeep` files
- **THEN** `.git/info/exclude` lists `/openspec/config.yaml` (not `/openspec\config.yaml`), `git status --porcelain` is empty, and `devweft task plan` commits its spec without a dirty-tree refusal
