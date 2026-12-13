# logging Specification

## Purpose
Log format and files, rotation and retention, the one shared redactor applied before disk, evidence and client streams, the `logs` command, and the on-request support bundle.

## Requirements

### Requirement: JSON-lines log format
Each record SHALL be one JSON object per line with `ts` (ISO 8601 UTC), `level` (`debug|info|warn|error`), `module`, `msg`, and optional `project`, `task`, `attempt` and structured fields; the default level SHALL be `info`. (ADR-033; PRD DW-024)

#### Scenario: Controller record has the required fields
- **WHEN** the controller logs an informational message for a module
- **THEN** the line parses as JSON with `ts`, `level` `info`, `module` and `msg` present, and `ts` is ISO 8601 UTC

#### Scenario: Optional fields appear when set
- **WHEN** a task attempt logs with project, task and attempt set
- **THEN** the record carries those fields alongside the required ones

#### Scenario: Below-level messages are not written
- **WHEN** the configured level is `warn` and a `debug` record is emitted
- **THEN** no line is appended for that record

### Requirement: Log files for controller and workers
Controller logs SHALL go to `<logs>/devweft.log`; worker output SHALL go to `<logs>/tasks/<task>/<attempt>.log` as raw lines wrapped with `ts` and `stream`. (ADR-033; PRD DW-024)

#### Scenario: Controller writes to devweft.log
- **WHEN** the controller emits a record
- **THEN** the record is appended to `<logs>/devweft.log`

#### Scenario: Worker output is wrapped per attempt
- **WHEN** a worker prints a line on stdout during attempt 2 of a task
- **THEN** `<logs>/tasks/<task>/2.log` holds that line as JSON with `ts`, `stream` `stdout` and the raw text

#### Scenario: Worker stderr is distinguished from stdout
- **WHEN** a worker prints to stderr
- **THEN** its wrapped record carries `stream` `stderr`, distinct from stdout records

### Requirement: One redactor runs before every sink
One shared redactor SHALL run before anything is written to disk, stored as evidence, or sent to a client stream, replacing matches with `[REDACTED:<kind>]`. (ADR-033; PRD DW-023)

#### Scenario: Registered exact secret is redacted on disk
- **WHEN** a registered secret value appears in a controller log message
- **THEN** the written line contains `[REDACTED:...]` in place of the secret and never the secret itself

#### Scenario: Redaction applies to evidence
- **WHEN** worker output containing a known token shape is stored as evidence
- **THEN** the stored evidence contains the redaction placeholder, not the token

#### Scenario: Redaction applies to client streams
- **WHEN** worker output containing a registered secret is streamed to a client
- **THEN** the streamed text contains the placeholder, not the secret

#### Scenario: Redaction applies to structured fields and keys
- **WHEN** a secret appears in a structured field value or a field name
- **THEN** both the value and the key are redacted in the emitted record

#### Scenario: Clean text passes through unchanged
- **WHEN** `redact` is given text with no secret and no known token shape
- **THEN** the output equals the input

### Requirement: Redactor matches registered secrets and built-in token shapes
The redactor SHALL remove (a) every secret value DevWeft holds (keychain entries, bearer and session tokens) matched exactly, and (b) the built-in token shapes of ADR-033. (ADR-033; PRD DW-023)

#### Scenario: Exact-match registered secret
- **WHEN** `registerSecret` adds a value and that exact value recurs in later text
- **THEN** every occurrence is replaced, and a different value that merely resembles it is checked only against the built-in shapes

#### Scenario: OpenAI-style key shape
- **WHEN** text contains an `sk-...` shaped token
- **THEN** it is replaced with `[REDACTED:kind]` for that shape

#### Scenario: GitHub classic token shape
- **WHEN** text contains a `ghp_...` shaped token
- **THEN** it is replaced with `[REDACTED:kind]` for that shape

#### Scenario: GitHub fine-grained token shape
- **WHEN** text contains a `github_pat_...` shaped token
- **THEN** it is replaced with `[REDACTED:kind]` for that shape

#### Scenario: Slack token shape
- **WHEN** text contains an `xox...` shaped token
- **THEN** it is replaced with `[REDACTED:kind]` for that shape

#### Scenario: AWS access key id shape
- **WHEN** text contains an `AKIA...` shaped token
- **THEN** it is replaced with `[REDACTED:kind]` for that shape

#### Scenario: Authorization bearer value
- **WHEN** text contains `Authorization: Bearer <value>`
- **THEN** the bearer value is replaced and the header shape is not reproduced with the secret in it

#### Scenario: Private key block
- **WHEN** text contains a PEM private-key block
- **THEN** the whole block is replaced with the placeholder

### Requirement: Rotation and retention are configurable
Controller logs SHALL rotate at 10 MB keeping 5 files, with files older than 14 days deleted; worker logs SHALL be kept 30 days or until the task is archived, whichever is first; both retentions SHALL be configurable. (ADR-033; ADR-031; PRD DW-024)

#### Scenario: Controller log rotates at the size limit
- **WHEN** `<logs>/devweft.log` grows past 10 MB
- **THEN** it rotates and at most 5 rotated files are kept

#### Scenario: Aged controller files are deleted
- **WHEN** a controller log file is older than the configured retention (default 14 days)
- **THEN** the file is deleted on the next retention pass

#### Scenario: Worker logs are deleted on archive
- **WHEN** a task is archived before 30 days have passed
- **THEN** that task's worker logs are deleted at archive time, not held to day 30

#### Scenario: Worker logs are deleted after retention
- **WHEN** a worker log file is older than the configured retention (default 30 days) and its task is not archived
- **THEN** the file is deleted on the next retention pass

#### Scenario: Configured retention overrides the defaults
- **WHEN** the user sets a shorter controller retention in `<config>/config.json`
- **THEN** files older than the configured value are deleted instead of at 14 days

### Requirement: A logging failure never stops a task
Log writes SHALL be append-only and best effort; a logging failure SHALL never stop a task and SHALL be counted and reported once through a consume-once failure report that `doctor` reads. (ADR-033; PRD DW-024)

#### Scenario: Unwritable log folder does not block the task
- **WHEN** the log folder is unwritable and a worker run emits output
- **THEN** the task proceeds to its normal outcome without a logging-caused failure

#### Scenario: Failure is reported once in doctor
- **WHEN** a logging failure has occurred since the last report
- **THEN** the failure report is returned once, and a second consumption without a new failure returns nothing

Tests for these requirements live in `packages/devweft/src/log/` and run via `npm run check`.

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

### Requirement: Log files are owner-only
On POSIX hosts the logger SHALL create the controller log and every per-task worker log file with mode `0600`, independent of the process umask, matching the `0700` log directories. (R-M01 F-03; MM-19; DW-023)

#### Scenario: Log files are owner-only
- **WHEN** the logger writes its first controller line and first worker line under umask `0002`
- **THEN** both files exist with mode `0600`
