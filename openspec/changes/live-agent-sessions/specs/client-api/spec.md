# Client API delta

## ADDED Requirements

### Requirement: Session routes

The API SHALL serve `/v1/sessions` (GET read, POST local) and `/v1/sessions/:id` (GET read). It SHALL serve `/screen`, `/stream` (SSE), `/input`, `/resize`, `/kill`, `/revive` and `/merge`, all with the local scope. Errors SHALL use the standard envelope. Session ids SHALL match `^dw-[a-f0-9]{8,16}$`. (ADR-044, ADR-018; PRD DW-003, DW-024)

#### Scenario: No token

- **WHEN** `GET /v1/sessions` has no bearer token
- **THEN** the response is `401`

#### Scenario: Unknown session

- **WHEN** `GET /v1/sessions/dw-nothere1` is requested
- **THEN** the response is `404 not-found`

#### Scenario: No session host

- **WHEN** serve is started without the sessions seam
- **THEN** every session route answers `501 not-implemented`

### Requirement: Screen stream

`GET /v1/sessions/:id/stream` SHALL send `event: frame` with `{screen, status}` when the screen or status changes, polling about every 250 ms. Polling SHALL stop when the last subscriber disconnects. Session lifecycle events SHALL also appear on `/v1/events`. (ADR-044, ADR-018; PRD DW-024)

#### Scenario: Output arrives as a frame

- **WHEN** a subscriber is connected and the shell prints `dw-42`
- **THEN** a `frame` event containing `dw-42` arrives

#### Scenario: No subscriber, no polling

- **WHEN** the last subscriber disconnects
- **THEN** no further screen captures run for that session

### Requirement: Installed CLIs and task transcripts

`GET /v1/agents/clis` SHALL list each supported CLI with installed flag, absolute path, version, models, model source, efforts and paid flag, without sending a prompt. `GET /v1/tasks/:id/transcript` SHALL return a bounded, redacted tail of an attempt's worker output and normalised turns `{role, text, tool, args, result}`. Unknown lines SHALL stay raw. (ADR-044, ADR-021; PRD DW-024)

#### Scenario: Transcript of the latest attempt

- **WHEN** attempts 1 and 2 exist and no attempt is named
- **THEN** attempt 2 is returned, OpenCode `text` and `tool_use` events become assistant and tool turns, and a plain stderr line becomes an error turn

#### Scenario: Unknown task

- **WHEN** the task does not exist
- **THEN** the response is `404 not-found`
