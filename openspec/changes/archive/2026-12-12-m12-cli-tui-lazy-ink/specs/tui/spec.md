# Spec Delta

## ADDED Requirements

### Requirement: Ink loads only for full-screen TUI

The TUI Ink/`react` renderer SHALL load only when the full-screen TUI starts (or when Ink initialisation is attempted for that start). CLI modules that prepare Setup wizard state or other non-renderer helpers MUST NOT require Ink/`react` to be present at process start. (DW-003, DW-022; ADR-020, ADR-029).

#### Scenario: Non-TUI CLI entry does not need react
- **WHEN** a CLI command other than the full-screen TUI runs from a package tree that has no `react` or Ink installed
- **THEN** module loading for that command succeeds without resolving `react` or Ink, and the command's own behaviour proceeds (or degrades per existing non-TTY rules)

#### Scenario: Full-screen TUI still loads Ink when available
- **WHEN** a user starts the full-screen TUI on a TTY with Ink available
- **THEN** the Ink renderer loads and the TUI runs as today
