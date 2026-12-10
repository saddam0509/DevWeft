# tui Specification

## Purpose
Ink 8 full-screen terminal view (React 19) with bounded panes over the consumed `client-api` SSE stream: a fixed window of recent lines per pane, full history stays in the store (DW-003, DW-024; ADR-020).

## Requirements

### Requirement: Bounded live panes

Each TUI pane SHALL render only a fixed window of the most recent lines (the tested gate used a 30-line window); older lines SHALL leave the pane and remain retrievable from the store via `logs -f` or the web UI. No unbounded `<Static>` accumulation is permitted. (DW-003, DW-024; ADR-020).

#### Scenario: Flood of lines stays bounded
- **WHEN** 10,000 log lines arrive in a burst
- **THEN** the pane shows only the latest windowed lines, memory stays bounded, and the status bar still reports the total received count

#### Scenario: Full history remains in the store
- **WHEN** a user needs a line that scrolled out of the TUI pane
- **THEN** the full history is available through `devweft logs -f` or the web UI logs view, not the TUI pane

### Requirement: Keyboard-only operation

The TUI SHALL be fully operable by keyboard alone: every action (switch pane, scroll, quit, approve where scoped) SHALL have a documented keybinding shown in an on-screen help line, with no mouse-only path. (DW-003, DW-021; ADR-020).

#### Scenario: Quit and navigate by keyboard
- **WHEN** a user presses the documented quit key (Ctrl-C / `q`)
- **THEN** the TUI exits cleanly, restores terminal state, and returns to the shell prompt

#### Scenario: Pane switching by keyboard
- **WHEN** a user presses the pane-switch keys
- **THEN** focus moves between panes and the focused pane is visibly indicated without colour alone

### Requirement: Non-TTY and degradation fallback

When stdin or stdout is not a TTY, the TUI SHALL refuse to start the full-screen view and SHALL degrade to the plain CLI line output of the same feed; the same degradation applies when Ink fails to initialise. (DW-003, DW-022; ADR-020).

#### Scenario: Non-TTY stdout degrades to plain lines
- **WHEN** stdout is a pipe or file (`devweft tui | cat`)
- **THEN** output is plain streaming lines with no box-drawing or ANSI full-screen control

#### Scenario: Non-interactive stdin degrades
- **WHEN** stdin is not a terminal (scripted or piped input)
- **THEN** the TUI does not block on keyboard input and instead streams plain lines

### Requirement: Resize handling

On terminal resize, the TUI SHALL re-render panes at the new dimensions within one frame, preserving pane focus, scroll position, and connection state; no received line shall be lost or duplicated because of a resize. (DW-003, DW-024; ADR-020).

#### Scenario: Resize preserves state
- **WHEN** a user resizes the terminal narrower then wider while streaming
- **THEN** panes redraw at the new size, the latest window remains visible, and the stream continues without reconnect

### Requirement: Bracketed paste handling

Pasted text (bracketed-paste mode) SHALL be inserted as literal text into the active input/pane and SHALL NOT be executed keystroke-by-keystroke; multi-line pastes SHALL arrive as one logical input. (DW-003; ADR-020).

#### Scenario: Paste is literal, not executed
- **WHEN** a user pastes multi-line text containing newlines and control characters
- **THEN** the text appears verbatim in the pane/input and no embedded newline triggers submission or command execution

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

### Requirement: Untrusted content rendered as data

Log and agent lines SHALL render inside panes as literal text; ANSI escapes, OSC sequences, and markup inside a line SHALL NOT alter pane borders, inject status text, or reach the terminal as control. (DW-022; ADR-020).

#### Scenario: Malicious line content stays inert
- **WHEN** a log line contains ANSI/OSC escapes attempting to rewrite the status bar
- **THEN** the line displays as data, the status bar and pane chrome remain intact, and the terminal is not cleared or retitled

### Requirement: Admission and approval scope

The TUI SHALL be admitted like the CLI through `admit()` (bearer token; the `local` scope is held through it) and SHALL show the item being approved and require explicit confirmation before sending an approval request; the controller's `admit()` refuses approvals when the principal lacks `approve` or `local` scope (EXECUTION scenario 8). (DW-024; ADR-018, ADR-027).

#### Scenario: Approval refused by admission in-TUI
- **WHEN** the controller refuses an in-TUI approval for a missing scope
- **THEN** the TUI shows the error-envelope message and the gate is unchanged

#### Scenario: Approval shows the item first
- **WHEN** a user triggers approval
- **THEN** the TUI shows the gate item and requires explicit confirmation before sending
