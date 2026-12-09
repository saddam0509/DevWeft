# logging Specification

## MODIFIED Requirements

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

### Requirement: A logging failure never stops a task
Log writes SHALL be append-only and best effort; a logging failure SHALL never stop a task and SHALL be counted and reported once through a consume-once failure report that `doctor` reads. (ADR-033; PRD DW-024)

#### Scenario: Unwritable log folder does not block the task
- **WHEN** the log folder is unwritable and a worker run emits output
- **THEN** the task proceeds to its normal outcome without a logging-caused failure

#### Scenario: Failure is reported once in doctor
- **WHEN** a logging failure has occurred since the last report
- **THEN** the failure report is returned once, and a second consumption without a new failure returns nothing

Tests for these requirements live in `packages/devweft/src/log/` and run via `npm run check`.
