# Spec Delta: tui

## ADDED Requirements

### Requirement: TUI reads the live dashboard

The TUI SHALL fetch `GET /v1/dashboard` on the same cadence as the task list and show its providers (signed in, paused or unknown, never healthy or active), free and paid runs and agents; a 404 SHALL keep the derived fixtures and any other failure SHALL keep the last-known values. (DW-024; ADR-018)

#### Scenario: Live dashboard fills the runs block
- **WHEN** the dashboard answers with providers and run counts
- **THEN** the runs block shows each provider status word and the free and paid counts, not dashes

#### Scenario: Older controller answers 404
- **WHEN** `GET /v1/dashboard` answers 404
- **THEN** the panes render from the task-derived fixtures

### Requirement: TUI shows the next action and architect epoch

The TUI SHALL show a NEXT ACTION line derived from real task counts (reviews, then blocked or failed, then running, then ready, else nothing needs you), the live architect lease epoch for the selected project in the header, and the relative time of the last successful refresh. (DW-024; ADR-020, MM-15)

#### Scenario: Reviews are waiting
- **WHEN** two tasks await review
- **THEN** the next action reads "Open 2 ready reviews"
