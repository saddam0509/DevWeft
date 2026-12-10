# Spec Delta

## Purpose

Per-OS data roots resolved in one place, user-only folders, and the `doctor` diagnostics that report paths, platform warnings and configured outbound destinations.

## MODIFIED Requirements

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
