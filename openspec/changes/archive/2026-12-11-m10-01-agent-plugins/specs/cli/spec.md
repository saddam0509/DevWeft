# cli Specification

## ADDED Requirements

### Requirement: Agent plugin setup subcommands
The CLI SHALL provide `devweft setup plugins` (list the catalogue) and `devweft setup plugins install <id> --agent <agent>` (install after a confirmation prompt `Install …? (y/N)` unless `--yes`), through the loopback client only — never by opening the store (DW-003, DW-005, DW-024; ADR-017, ADR-020, ADR-042).

#### Scenario: Plugins list renders the catalogue
- **WHEN** a user runs `devweft setup plugins` while admitted and the controller is reachable
- **THEN** each offer prints with its per-agent installed/installable state and exits `0`

#### Scenario: Install asks before it dials
- **WHEN** a user runs `devweft setup plugins install tokeneconomizer --agent claude-code` without `--yes` and declines the prompt
- **THEN** nothing is dialled, nothing is installed, and the command exits `2`

#### Scenario: Confirmed install prints the commands run
- **WHEN** a user confirms (or passes `--yes`)
- **THEN** the CLI posts the confirmed install, prints the detail and the argv arrays actually run, and exits `0` on `ok: true` or `1` on `ok: false`

#### Scenario: Plugin subcommands with no controller are unreachable
- **WHEN** a user runs any `setup plugins` command with no controller running
- **THEN** the command exits `4` with the standard unreachable message and opens no store

### Requirement: Status shows TokenEconomizer measurements when present
`devweft status` SHALL, when the dashboard carries `tokenEconomizer` rows, print one line per row with the plugin's own sessions, effective/overhead tokens, facts injected, nudges and tool-prune proposal count (ADR-042; DW-003, DW-006).

#### Scenario: Status prints TokenEconomizer lines
- **WHEN** the dashboard response includes `tokenEconomizer` rows
- **THEN** `devweft status` prints one line per row before exiting `0`, and `--json` carries the rows

#### Scenario: Status without rows is unchanged
- **WHEN** the dashboard omits `tokenEconomizer` (plugin absent or no data)
- **THEN** `devweft status` output is exactly as before this change
