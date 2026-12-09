## MODIFIED Requirements

### Requirement: Logs command reads local logs
`devweft logs [-f] [--task <id>]` SHALL read local logs, following new lines with `-f`, and SHALL never send logs off the machine. Log content SHALL be printed with terminal control sequences stripped. (ADR-033; PRD DW-024)

#### Scenario: Logs without flags prints the controller log
- **WHEN** `devweft logs` runs
- **THEN** the controller log lines are printed to the terminal

#### Scenario: Task filter reads only that task
- **WHEN** `logs --task <id>` runs
- **THEN** only that task's worker log lines are printed

#### Scenario: Follow streams new lines
- **WHEN** `logs -f` runs and a new record is appended
- **THEN** the new line is printed without restarting the command

#### Scenario: Missing task log is a clear error
- **WHEN** `logs --task <id>` names a task with no worker logs
- **THEN** the command reports that no logs exist for that task instead of printing nothing silently

### Requirement: Support bundle is on request, listed first and redacted
`devweft doctor --bundle` SHALL write a redacted support archive only on the user's request, listing its contents first; logs SHALL otherwise stay local. (ADR-033; ADR-035; PRD DW-023)

#### Scenario: Bundle lists contents before writing
- **WHEN** `doctor --bundle` is invoked
- **THEN** the included files are listed before the archive is written

#### Scenario: Bundle content is redacted
- **WHEN** a bundle is written from logs containing a registered secret
- **THEN** the archived copy contains the placeholder, not the secret

#### Scenario: No bundle without the flag
- **WHEN** `doctor` runs without `--bundle`
- **THEN** no support archive is written anywhere

#### Scenario: No automatic upload of the bundle
- **WHEN** a bundle has been written
- **THEN** it remains a local file; DevWeft sends it nowhere on its own
