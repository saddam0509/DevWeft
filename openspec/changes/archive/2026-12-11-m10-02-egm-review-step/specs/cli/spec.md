# cli Specification

## MODIFIED Requirements

### Requirement: Status shows TokenEconomizer measurements when present
`devweft status` SHALL, when the dashboard carries `tokenEconomizer` rows, print one line per row with the plugin's own sessions, effective/overhead tokens, facts injected, nudges and tool-prune proposal count (ADR-042; DW-003, DW-006).

#### Scenario: Status prints TokenEconomizer lines
- **WHEN** the dashboard response includes `tokenEconomizer` rows
- **THEN** `devweft status` prints one line per row before exiting `0`, and `--json` carries the rows

#### Scenario: Status without rows is unchanged
- **WHEN** the dashboard omits `tokenEconomizer` (plugin absent or no data)
- **THEN** `devweft status` output is exactly as before this change

#### Scenario: Status and task detail show the latest EGM review
- **WHEN** the dashboard carries `egmReview` summaries, or `task status` reads a task with a finished review
- **THEN** status prints one line per reviewed task (outcome and counts, `unknown` for a count the report did not yield) and task detail shows the same latest summary, before exiting `0` (ADR-042; DW-003, DW-006, DW-023)

## ADDED Requirements

### Requirement: Task egm-review subcommand runs through the loopback API
The CLI SHALL provide `devweft task egm-review <id> [--project p]`, posting the `egm-review` command through the loopback client only — never by opening the store — and printing the outcome, counts and review folder (DW-003, DW-005, DW-011; ADR-017, ADR-020, ADR-042).

#### Scenario: EGM review prints the outcome
- **WHEN** a user runs `devweft task egm-review <id>` while admitted and the controller reachable
- **THEN** the review runs server-side and the CLI prints the outcome (counts and review folder, or the unavailable reason) and exits `0`

#### Scenario: EGM review subcommand with no controller is unreachable
- **WHEN** a user runs `devweft task egm-review <id>` with no controller running
- **THEN** the command exits `4` with the standard unreachable message and opens no store
