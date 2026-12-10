# tui Specification

## MODIFIED Requirements

### Requirement: Stream resume and connection state
The TUI SHALL follow the consumed SSE stream, resuming by `Last-Event-ID` after disconnect or controller restart, SHALL display connection state (connecting/connected/reconnecting) in a status bar at all times, and SHALL show `connected` once the stream delivers events rather than remaining at `connecting`. (DW-024; ADR-018).

#### Scenario: Resume after controller restart
- **WHEN** the controller restarts and the TUI reconnects with its last `Last-Event-ID`
- **THEN** only missed events render, in order, with no gap or duplicate, and the status bar shows reconnected

#### Scenario: Unreachable controller is visible
- **WHEN** the controller is unreachable on TUI start
- **THEN** the status bar shows the unreachable state and the CLI exit-code contract applies (exit `4` on exit)

#### Scenario: Delivered events mark the stream connected
- **WHEN** the event stream delivers its first events to a connecting TUI
- **THEN** the status bar shows `connected`, replaced only by an explicit reconnecting/unreachable transition
