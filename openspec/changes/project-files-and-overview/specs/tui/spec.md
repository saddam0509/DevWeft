# Spec Delta: tui

## MODIFIED Requirements

### Requirement: Dashboard feature detection

`GET /v1/dashboard` SHALL be feature-detected: on a 404 the agents panel and provider strip SHALL use fixtures derived from `/v1/tasks`, marked derived; when live, the shape SHALL replace the fixtures with no layout change; the TUI SHALL render the shared `overview` KPI values verbatim from that payload (the same numbers as the Web UI), derive no KPI client-side, and its files pane SHALL render the `project-files` listing. (DW-024; ADR-018, ADR-041/7; UF-14)

#### Scenario: Dashboard 404 falls back to fixtures
- **WHEN** `GET /v1/dashboard` answers 404
- **THEN** the mission-control panes render from the derived fixtures and the header shows dashboard-unavailable

#### Scenario: Shared overview renders verbatim
- **WHEN** `GET /v1/dashboard` returns `overview` with review age, first-pass counts, utilisation, headroom and integrations
- **THEN** the KPI strip shows those exact values (null members as unknown) identical to the Web UI Overview, and no client derivation runs

#### Scenario: Files pane lists the selected project
- **WHEN** a project is selected and the files pane is focused
- **THEN** its tree shows the server listing with git badges as glyph plus word, and selecting a file shows its redacted preview or the named refusal (binary, secret, too large)

## ADDED Requirements

### Requirement: TUI files pane is read-only and keyboard-bound
The TUI SHALL provide a files pane for the selected project on the existing pane keys (Tab, arrows, Enter, Esc), rendering the `project-files` listing and preview with loading, empty and error states, git badges as glyph plus word, and an open action calling the same `POST …/files/open` as the Web UI (refusals naming `set editor.command` shown verbatim); the TUI spawns nothing itself and writes no file. (UF-12, UF-14; DW-020, DW-021; ADR-020)

#### Scenario: File preview from the keyboard
- **WHEN** the user focuses the files pane, moves to a text file and presses Enter
- **THEN** the preview shows the redacted, capped text within the pane and Esc returns focus to the tree

#### Scenario: Open goes through the controller endpoint
- **WHEN** the user activates open in the files pane
- **THEN** the same `POST …/files/open` call the Web UI makes is sent, its refusal (`set editor.command`) or success is shown inline, and the TUI itself spawns nothing
