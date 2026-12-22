# tui-rendering Specification

## Purpose
State-driven rendering with bounded refresh, NO_COLOR/16/256/truecolor support, and ASCII fallback for box drawing — no idle animation.

## Requirements

### Requirement: State-driven rendering

The TUI SHALL render only on state change: a spinner appears only during real pending operations, no idle animation runs, and SSE updates are batched to at most 4 fps. (DW-003; ADR-020)

#### Scenario: Idle terminal is still
- **WHEN** no events are arriving
- **THEN** the frame does not repaint and no spinner animates

#### Scenario: Burst is batched
- **WHEN** many events arrive in one second
- **THEN** repaints occur at most 4 times per second

### Requirement: Colour capability and NO_COLOR

The TUI SHALL honour NO_COLOR (plain text, every status still readable by glyph and word), and SHALL degrade truecolor to 256-colour and 16-colour palettes. (DW-003; ADR-020)

#### Scenario: NO_COLOR renders plain
- **WHEN** NO_COLOR is set
- **THEN** no ANSI colour sequence is emitted and pane focus is still shown by the text marker

### Requirement: ASCII fallback

With DEVWEFT_ASCII=1 or a non-UTF-8 locale the TUI SHALL draw boxes with ASCII characters; status glyphs use the §03 ASCII fallback and the word always follows the symbol. (DW-003; ADR-020)

#### Scenario: ASCII box drawing
- **WHEN** DEVWEFT_ASCII=1
- **THEN** pane borders use `+`, `-`, `|` and a running task shows `>` followed by the word `running`

### Requirement: Idle TUI performs no repaint

An idle TUI SHALL perform no repaint when nothing it displays has changed: polls returning equal data SHALL keep the model state unchanged, and time text SHALL repaint only when its displayed text changes (the header clock once a minute). (DW-003, DW-024; ADR-020)

#### Scenario: Idle polls with unchanged data

- **WHEN** the task, dashboard and machine polls return data equal at display precision for ten consecutive idle ticks within one minute
- **THEN** the model state object and the rendered frame are unchanged on every tick and no re-render occurs

#### Scenario: Real changes still repaint

- **WHEN** a poll returns a new task, a changed provider state, or a gauge value that prints differently
- **THEN** the model state changes and the next frame shows the new value
