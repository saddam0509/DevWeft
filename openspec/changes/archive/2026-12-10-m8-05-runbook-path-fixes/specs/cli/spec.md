# cli Specification

## MODIFIED Requirements

### Requirement: `--json` machine output
With `--json`, every command SHALL emit exactly one JSON object per line to stdout, with field names matching the API responses verbatim; human output SHALL be the default when `--json` is absent. (DW-003, DW-022; ADR-020)

#### Scenario: `--json` emits one object per line
- **WHEN** a user runs `devweft tasks --json`
- **THEN** stdout is parseable line-by-line as JSON and each line's fields match the API response fields

#### Scenario: `--json` status shape is stable
- **WHEN** a user runs `devweft status --json`
- **THEN** stdout is a single JSON object naming controller version and capability states, with no human prose

#### Scenario: `--json` errors stay on stderr
- **WHEN** a `--json` command fails
- **THEN** stdout carries no partial JSON and stderr carries the error envelope message

#### Scenario: `version` reads the package version
- **WHEN** a user runs `devweft version` (with or without `--json`)
- **THEN** the reported devweft version is the package `VERSION`, the same value the API and MCP report

#### Scenario: `config set` accepts a JSON array for an array key
- **WHEN** a user runs `devweft config set allowedRunners '["local/fake-runner"]'`
- **THEN** the stored `allowedRunners` value is the one-element array `["local/fake-runner"]`, `config get` shows it, and doctor reports no `unmatched` entry for it

### Requirement: Line streaming and `logs -f` full history
`logs -f` SHALL stream the full log history as lines in order, then follow live events, resuming after disconnect or controller restart by `Last-Event-ID` so no event is skipped or duplicated (EXECUTION scenario 9). Without `-f`/`--follow`, `logs` (including `--events` and `--task <id>`, with or without `--events`) SHALL print what exists and exit `0`; only `-f`/`--follow` follows. (DW-003, DW-024; ADR-018, ADR-020)

#### Scenario: `logs -f` prints full history then follows
- **WHEN** a user runs `devweft logs -f`
- **THEN** all stored events print in id order followed by live events as they arrive

#### Scenario: `logs -f` resumes after controller restart
- **WHEN** the controller restarts mid-stream and the CLI reconnects with the last received `Last-Event-ID`
- **THEN** exactly the events after that id print, with no gap and no duplicate

#### Scenario: Stream interruption is reported, not silent
- **WHEN** the SSE stream drops and cannot be resumed within the retry window
- **THEN** the CLI reports the interruption on stderr and exits non-zero

#### Scenario: `logs --events` without `-f` prints stored events and exits
- **WHEN** a user runs `devweft logs --events` against a reachable controller
- **THEN** the stored events print in id order and the command exits `0` without following

#### Scenario: `logs --task` without `-f` prints existing lines and exits
- **WHEN** a user runs `devweft logs --task <id>` (with or without `--events`) and no `-f` is given
- **THEN** the task's existing log lines print and the command exits `0`; with `-f` it keeps following appended lines
