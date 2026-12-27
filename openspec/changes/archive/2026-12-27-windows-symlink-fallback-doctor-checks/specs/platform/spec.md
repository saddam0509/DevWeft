## ADDED Requirements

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
