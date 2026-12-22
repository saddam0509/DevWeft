## ADDED Requirements

### Requirement: Palette opens on `:` under a real terminal

Under a real PTY, sending `:` to a live `devweft tui` SHALL show the palette (`palette:` header and candidate rows) on the next rendered frame. The TUI SHALL NOT use a render mode that drops keystroke-driven frames (Ink incremental rendering, root cause of R-V02) (DW-003; ADR-020).

#### Scenario: Palette opens on `:` under a real PTY

- **WHEN** a real-PTY `devweft tui` is connected to a live `devweft serve` and the user sends `:`
- **THEN** the next rendered frame shows the `palette:` header with the `Learn missions (learn)` candidate listed, not `Enter a command, or focus a session…`

#### Scenario: Learn goal set through the palette persists

- **WHEN** the user opens Learn from the palette and selects a goal with Tab, arrows and Enter
- **THEN** the goal is saved and shown again after the TUI restarts
