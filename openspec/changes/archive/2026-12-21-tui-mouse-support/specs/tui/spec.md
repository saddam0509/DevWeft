## ADDED Requirements

### Requirement: SGR mouse parser decodes clicks and wheel events safely (DW-002, DW-003; ADR-020, ADR-023)
The TUI SHALL parse ANSI SGR mouse sequences (`\x1b[<b;x;yM/m`) into typed press, release, and wheel events without corrupting text input or throwing on truncated sequences.

#### Scenario: Left click and wheel events parse accurately
- **WHEN** the parser receives `\x1b[<0;12;5M` and `\x1b[<64;30;10M`
- **THEN** it emits a left press at (12,5) and a wheel-up event at (30,10)

#### Scenario: Non-mouse text passes through untouched
- **WHEN** ordinary keystrokes or truncated escape bytes arrive
- **THEN** text passes through intact without throwing

### Requirement: Click and wheel interactions map to real TUI actions (DW-003, DW-021; ADR-020)
Clicking a view tab, task row, or overlay dismiss control SHALL perform the same state transition as its keyboard binding, and wheel events SHALL scroll the hovered or focused pane.

#### Scenario: Clicking a view tab switches views
- **WHEN** a user left-clicks the Tasks or Review tab in the header row
- **THEN** the TUI switches to that view identically to pressing its number key

#### Scenario: Mouse wheel scrolls the focused or hovered pane
- **WHEN** the user scrolls wheel-up over the log or chat pane
- **THEN** the pane scrolls up by bounded lines without exiting

### Requirement: Mouse tracking always disables cleanly on exit and opt-out (DW-002; ADR-020, ADR-023)
On interactive TTYs, SGR mouse mode SHALL be disabled idempotently on quit, signals, uncaught errors, and process exit, and SHALL stay disabled under `--no-mouse` or `DEVWEFT_TUI_MOUSE=0`.

#### Scenario: Exit emits disable sequences even once on repeated signals
- **WHEN** cleanup runs on quit followed by process exit
- **THEN** `\x1b[?1000l\x1b[?1006l` is written safely and leaves no stuck terminal reporting
