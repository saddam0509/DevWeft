## ADDED Requirements

### Requirement: Idle TUI performs no repaint

An idle TUI SHALL perform no repaint when nothing it displays has changed: polls returning equal data SHALL keep the model state unchanged, and time text SHALL repaint only when its displayed text changes (the header clock once a minute). (DW-003, DW-024; ADR-020)

#### Scenario: Idle polls with unchanged data

- **WHEN** the task, dashboard and machine polls return data equal at display precision for ten consecutive idle ticks within one minute
- **THEN** the model state object and the rendered frame are unchanged on every tick and no re-render occurs

#### Scenario: Real changes still repaint

- **WHEN** a poll returns a new task, a changed provider state, or a gauge value that prints differently
- **THEN** the model state changes and the next frame shows the new value
