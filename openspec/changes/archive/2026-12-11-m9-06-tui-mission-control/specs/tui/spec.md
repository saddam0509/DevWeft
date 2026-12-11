## MODIFIED Requirements

### Requirement: Keyboard-only operation

The TUI SHALL be fully operable by keyboard alone: every action (switch pane, scroll, quit, approve where scoped) SHALL have a documented keybinding shown in an on-screen help line, with no mouse-only path, and every mission-control action (command palette, task detail, filter, help overlay, theme) SHALL likewise have a documented keybinding. (DW-003, DW-021; ADR-020).

#### Scenario: Quit and navigate by keyboard
- **WHEN** a user presses the documented quit key (Ctrl-C / `q`)
- **THEN** the TUI exits cleanly, restores terminal state, and returns to the shell prompt

#### Scenario: Pane switching by keyboard
- **WHEN** a user presses the pane-switch keys
- **THEN** focus moves between panes and the focused pane is visibly indicated without colour alone

### Requirement: Stream resume and connection state

The TUI SHALL follow the consumed SSE stream, resuming by `Last-Event-ID` after disconnect or controller restart, SHALL display connection state (connecting/connected/reconnecting) in a status bar at all times, and SHALL show `connected` once the stream delivers events rather than remaining at `connecting`; the header SHALL show the clock and project, redraws SHALL be throttled, and a `GET /v1/dashboard` 404 SHALL read dashboard-unavailable, never as a disconnect. (DW-024; ADR-018).

#### Scenario: Resume after controller restart
- **WHEN** the controller restarts and the TUI reconnects with its last `Last-Event-ID`
- **THEN** only missed events render, in order, with no gap or duplicate, and the status bar shows reconnected

#### Scenario: Unreachable controller is visible
- **WHEN** the controller is unreachable on TUI start
- **THEN** the status bar shows the unreachable state and the CLI exit-code contract applies (exit `4` on exit)

#### Scenario: Delivered events mark the stream connected
- **WHEN** the event stream delivers its first events to a connecting TUI
- **THEN** the status bar shows `connected`, replaced only by an explicit reconnecting/unreachable transition

## ADDED Requirements

### Requirement: Adaptive multi-pane layout

The TUI SHALL fit exactly within `rows × cols`, with the header on line 1 and footer last. At ≥140 cols it SHALL show tree, detail, machine and runs; at 80–139 cols it SHALL stack tree/detail or show the focused Detail/Log/Events pane; below 80 cols it SHALL show one tabbed pane. Resize SHALL preserve selection, scroll, connection and event state without restarting the stream. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Wide terminal shows all panes
- **WHEN** the terminal is at least 140 columns wide
- **THEN** the task tree, selected-task detail, machine panel and runs panel are all visible, with human-readable lifecycle/log/event text and no raw JSON outside task detail

#### Scenario: Medium terminal shows the focused pane
- **WHEN** the terminal is 80–139 columns wide and the user jumps to Events with `4`
- **THEN** the Events pane replaces the stacked tree/detail body, shows the bounded event window and received counter, and Tab or `1` returns to the stacked tree/detail view

#### Scenario: Narrow terminal shows one pane
- **WHEN** the terminal is below 80 columns wide
- **THEN** exactly one pane is visible with a tab bar naming every pane, Tab cycles the visible pane, and Enter opens detail full-screen while Escape returns to the tree

#### Scenario: Exact terminal fit is preserved
- **WHEN** the TUI renders at wide, medium or narrow sizes, including very narrow widths after resize
- **THEN** no row exceeds the terminal width, the header remains on line 1, the footer remains last, the connection glyph plus word remains visible at narrow widths, and the received-event counter is not clipped mid-number

### Requirement: Mission-control tree and detail semantics

The tree SHALL group by project and float user-action tasks under `needs you`; each task SHALL show glyph-plus-word status, bold id, model/role/attempt, age, objective and latest event sentence. Detail SHALL show metadata, timeline and bounded log. Tree keys `a`/`r`/`R`/`p` SHALL route approve/review/retry/pause, with approval scoped and two-step. Reconnect SHALL show a `while you were away` summary. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Needs-you lane floats to the top
- **WHEN** a task is awaiting review, escalated or otherwise needs user action
- **THEN** it appears under the `needs you` heading at the top of the tree with a violet review marker and glyph-plus-word status

#### Scenario: While you were away summary
- **WHEN** the stream disconnects and later reconnecting delivers a fresh task list
- **THEN** the frame shows a one-line summary of finished, review-needed and newly appearing tasks since the disconnect snapshot

### Requirement: Machine and runs status panels

The wide bottom band SHALL show cpu/mem/swap/disk gauges with percent and absolute values, workers cap/reason and an events sparkline, plus free/paid/agent-time totals and available provider health/quota. Machine sampling SHALL occur at most every 2 s via existing device/OS/statfs seams; unknown values SHALL render `—`. (DW-024; ADR-018, ADR-020, ADR-041 decision 7).

#### Scenario: Machine and runs boxes
- **WHEN** the terminal is wide and machine/run readings are available
- **THEN** the bottom band shows gauge percentages and absolute values, the workers cap line, the events sparkline, and free/paid/agent-time totals with subtext and provider chips

### Requirement: Agents panel fields

The agents panel SHALL list each running agent with its status dot, task, model, role, elapsed time, attempt and quota bar; an unknown quota SHALL render as a neutral placeholder, never as 0% or 100%. (DW-024; ADR-041 decision 7).

#### Scenario: Agents render their fields
- **WHEN** the dashboard reports running agents
- **THEN** each agent shows a status dot, task title, model, role, elapsed time, attempt count and quota bar

#### Scenario: Unknown quota stays neutral
- **WHEN** an agent or provider reports no quota value
- **THEN** its quota bar renders the neutral placeholder and no percentage is shown

### Requirement: Command palette

A command palette opened on `:` or Ctrl-K SHALL list approve, review, retry, pause, switch project and filter; running an action SHALL call the corresponding loopback API route for the admitted principal, and every mutating action SHALL be confirmed before its request is sent. (DW-024; ADR-018, ADR-041 decision 7).

#### Scenario: Palette approve calls the approve route
- **WHEN** a user selects approve from the palette for a focused task and confirms
- **THEN** exactly one approve request is sent to the controller and its outcome is shown

#### Scenario: Palette refuses without scope
- **WHEN** a user runs a mutating palette action without the required scope
- **THEN** no request is sent and the refusal is shown in the TUI

### Requirement: Task detail view

Enter on a focused task SHALL open a detail view showing the task timeline, diff summary and evidence from the existing task and diff routes; Escape SHALL close it and return focus to the task board with scroll and connection state intact. (DW-003; ADR-020).

#### Scenario: Task detail opens and closes
- **WHEN** a user presses Enter on a focused task
- **THEN** the detail view shows its timeline, diff summary and evidence, and Escape returns to the task board

### Requirement: Filter and help overlay

`/` SHALL open a filter input narrowing the task board and agents panel by text; `?` SHALL open a help overlay listing every keybinding and the current theme; both SHALL close with Escape. (DW-003, DW-021; ADR-020).

#### Scenario: Filter narrows the board
- **WHEN** a user types a filter containing a task id fragment
- **THEN** only matching tasks and agents remain visible, and clearing the filter restores the full board

#### Scenario: Help overlay lists every binding
- **WHEN** a user presses `?`
- **THEN** an overlay lists every documented keybinding and the active theme, closable with Escape

### Requirement: Themes and no-colour rendering

The TUI SHALL offer dark, light and high-contrast themes cycled with `t`, and SHALL honour `NO_COLOR` and reduced-motion by rendering without colour and without animation while keeping every status visible without colour alone. (DW-003; ADR-020, ADR-041 decision 7).

#### Scenario: Theme cycles on t
- **WHEN** a user presses `t`
- **THEN** the theme advances dark, light, high-contrast, and the help overlay names the active theme

#### Scenario: NO_COLOR renders without colour
- **WHEN** `NO_COLOR` is set in the environment
- **THEN** no ANSI colour sequence is emitted and pane focus is still shown by the text marker

### Requirement: Provider strip and events ticker

The TUI SHALL show a provider-health strip (one cell per provider: health and quota use) and an events-per-minute sparkline ticker; both SHALL update from the stream and the dashboard, and SHALL stay bounded under a flood. (DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Provider strip shows health and quota
- **WHEN** the dashboard reports providers
- **THEN** each provider cell shows its health state and quota use, or the neutral placeholder when unknown

#### Scenario: Ticker tracks events per minute
- **WHEN** events arrive over successive minutes
- **THEN** the ticker sparkline changes shape to reflect events per minute and its buffer stays bounded

### Requirement: Terminal setup wizard

`devweft tui --setup` SHALL walk the discovery, vault, recipe and roles steps against the loopback API; a step whose route answers 404 SHALL be shown as 'available after update' and SHALL NOT fail the wizard. (DW-001; ADR-041 decision 7).

#### Scenario: Missing setup route degrades gracefully
- **WHEN** the discovery route is not yet present (404)
- **THEN** the wizard shows that step as 'available after update' and still completes the remaining steps

#### Scenario: Present setup steps walk in order
- **WHEN** the setup routes are present
- **THEN** the wizard walks discovery, vault, recipes and roles in order, showing each step's result

### Requirement: Dashboard feature detection

`GET /v1/dashboard` SHALL be feature-detected: on a 404 the agents panel and provider strip SHALL use fixtures derived from `/v1/tasks` and the stream, marked as derived; when the route lands the live shape SHALL replace the fixtures with no layout change. (DW-024; ADR-018, ADR-041 decision 7).

#### Scenario: Dashboard 404 falls back to fixtures
- **WHEN** `GET /v1/dashboard` answers 404
- **THEN** the mission-control panes render from the derived fixtures and the header shows dashboard-unavailable
