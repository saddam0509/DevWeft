## ADDED Requirements

### Requirement: Web session terminal
The web UI SHALL list the selected project's live agent sessions and SHALL open any of them in an in-browser terminal that renders the stream frames of `GET /v1/sessions/:id/stream` with their colours, sends typed keys to `POST /v1/sessions/:id/input`, and follows the panel size through `POST /v1/sessions/:id/resize`. A waiting session SHALL be visibly marked. Kill and revive SHALL be available from the list. Session text SHALL never be interpreted as HTML. (ADR-044; PRD DW-003, DW-024)

#### Scenario: Watching a running session
- **WHEN** a person opens a running `shell` session and the shell prints `dw-42`
- **THEN** the terminal shows `dw-42` without a page reload

#### Scenario: Answering a prompt
- **WHEN** the session waits on a trust prompt and the person presses Enter in the terminal
- **THEN** the key reaches the session and the status leaves `waiting`

#### Scenario: Card opens the session
- **WHEN** a person activates a live-session card on the Overview board
- **THEN** that session opens in the web terminal
