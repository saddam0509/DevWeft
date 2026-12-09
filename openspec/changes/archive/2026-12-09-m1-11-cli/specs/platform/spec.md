## MODIFIED Requirements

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
