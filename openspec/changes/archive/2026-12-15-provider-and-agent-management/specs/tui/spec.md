# tui Specification

## ADDED Requirements

### Requirement: TUI renders the shared provider and agent records

The TUI Providers and Agents panes SHALL render the same `GET /v1/providers` and `GET /v1/agents` records the Web UI consumes (metadata only, no key material), refreshed from the stream and dashboard cadence; a disabled record SHALL show its state word, never colour alone. (UF-14; DW-003, DW-024; ADR-018, ADR-020)

#### Scenario: Panes show the registered records

- **WHEN** the dashboard cadence refreshes and records exist
- **THEN** each pane lists id, kind, enabled state word and sandbox level where applicable, matching the Web UI list

#### Scenario: Disabled agent reads disabled

- **WHEN** an agent record is disabled
- **THEN** its row shows `disabled` as text beside the status glyph, in colour and no-colour rendering

#### Scenario: Running-on-disabled count is visible

- **WHEN** tasks are still running on a disabled provider
- **THEN** its Providers pane row shows that count as text beside the state word

### Requirement: TUI management actions use the shared routes

TUI enable/disable and test actions SHALL POST the same loopback routes the Web UI uses, only where the principal gate admits them; the TUI process SHALL never read or write the store directly, and a refused action SHALL render the server message verbatim. (UF-14; DW-022, DW-024; ADR-018, ADR-020)

#### Scenario: Palette disable posts once and confirms

- **WHEN** a human runs the palette disable action on a provider
- **THEN** exactly one disable POST is sent and the pane re-renders the record Disabled

#### Scenario: Refused action shows the server detail

- **WHEN** a non-human principal attempts a provider mutation from the TUI
- **THEN** the pane shows the `403` detail verbatim and the record is unchanged

### Requirement: CLI lists the same records read-only

`devweft providers list` and `devweft agents list` SHALL render the same records as the Web UI and TUI; `… enable|disable` SHALL post the shared routes under the human gate. No CLI path SHALL read the store directly. (UF-14; DW-003, DW-022; ADR-018, ADR-020)

#### Scenario: List matches the hub

- **WHEN** a human runs `devweft providers list`
- **THEN** the printed rows match the hub's registered providers field for field, with no secret or key material
