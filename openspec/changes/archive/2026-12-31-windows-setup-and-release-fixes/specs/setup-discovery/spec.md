## ADDED Requirements

### Requirement: Discovery runs agent CLIs on Windows and uses the real home folder
On Windows, discovery's process runner SHALL resolve a bare command through PATH and PATHEXT and start `.cmd`/`.bat` shims through `cmd.exe` with an argv array. Discovery and the plugin service SHALL take the home folder from `os.homedir()`, never only from `HOME`. (DW-005, DW-022; ADR-017, ADR-023)

#### Scenario: npm shim answers on Windows
- **WHEN** `claude` is installed as `claude.cmd` on PATH and discovery runs `claude plugin list --json`
- **THEN** the command runs and its output is parsed, instead of the entry degrading to `installed: null`

#### Scenario: HOME unset
- **WHEN** `HOME` is not set, as on Windows
- **THEN** the OpenCode plugins folder resolves under the user's home folder, not the working directory
