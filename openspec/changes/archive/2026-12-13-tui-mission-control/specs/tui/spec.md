# Spec Delta: Mission Control TUI (R-I01)

## MODIFIED Requirements

### Requirement: Adaptive multi-pane layout

The TUI SHALL fit exactly within `rows × cols`, with the header on line 1 and footer last. At ≥120 cols (wide) it SHALL show tree, detail, machine and runs; at 80–119 cols (standard) it SHALL stack tree/detail or show the focused Detail/Log/Events pane; below 80 cols (narrow) it SHALL show one tabbed pane. Resize SHALL preserve selection, scroll, connection and event state without restarting the stream. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Wide terminal shows all panes
- **WHEN** the terminal is at least 120 columns wide
- **THEN** the task tree, selected-task detail, machine panel and runs panel are all visible, with human-readable lifecycle/log/event text and no raw JSON outside task detail

#### Scenario: Medium terminal shows the focused pane
- **WHEN** the terminal is 80–119 columns wide and the user jumps to Events with `4`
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

### Requirement: Learning labels in existing TUI panes

When the learning layer is on, the TUI SHALL present the same labelled explanations and non-model aids returned by the learning routes inside existing panes (task detail, log or failure context), without adding a dedicated learning-only screen and without exceeding ADR-020 bounded view memory. (DW-003, DW-021; ADR-020, ADR-041)

#### Scenario: Explanation line in task detail

- **WHEN** learning is on and an explanation exists for the selected task
- **THEN** the task detail pane shows the generated label and task/diff reference

#### Scenario: Git and checklist aids in context

- **WHEN** learning is on and the user views a Git action or failed check in the TUI
- **THEN** the command equivalent or checklist appears in the existing context pane

#### Scenario: Learning off omits TUI learning lines

- **WHEN** the effective learning layer is off
- **THEN** the TUI shows no learning labels from those routes

### Requirement: Setup flag and palette walk live routes

`devweft tui --setup` and the mission-control palette Setup action SHALL fetch the discovery, vault, recipes and roles routes over the loopback client, project results through the terminal setup wizard model, print or show each step in order, treat a 404 step as 'available after update' without failing the walk, and SHALL NEVER read or display secret values. (DW-001, DW-003, DW-024; ADR-020, ADR-041 decision 7)

#### Scenario: CLI --setup walks present routes
- **WHEN** the operator runs `devweft tui --setup` while setup routes answer successfully
- **THEN** the wizard walks discovery, vault, recipes and roles in order and reports each step's result before exiting successfully

#### Scenario: CLI --setup degrades missing routes
- **WHEN** one setup route answers 404 during `devweft tui --setup`
- **THEN** that step is reported as 'available after update' and the remaining steps still run

#### Scenario: Palette Setup uses the same walk
- **WHEN** the operator chooses Setup from the TUI command palette while interactive
- **THEN** the same step walk runs against the live routes (or degraded 404 handling) without leaving the admitted session

#### Scenario: Setup walk never shows secrets
- **WHEN** vault or discovery responses include key metadata during a setup walk
- **THEN** only non-secret fields (backend name, locked flag, key names/counts) are shown — never key material

### Requirement: Ink loads only for full-screen TUI

The TUI Ink/`react` renderer SHALL load only when the full-screen TUI starts (or when Ink initialisation is attempted for that start). CLI modules that prepare Setup wizard state or other non-renderer helpers MUST NOT require Ink/`react` to be present at process start. (DW-003, DW-022; ADR-020, ADR-029).

#### Scenario: Non-TUI CLI entry does not need react
- **WHEN** a CLI command other than the full-screen TUI runs from a package tree that has no `react` or Ink installed
- **THEN** module loading for that command succeeds without resolving `react` or Ink, and the command's own behaviour proceeds (or degrades per existing non-TTY rules)

#### Scenario: Full-screen TUI still loads Ink when available
- **WHEN** a user starts the full-screen TUI on a TTY with Ink available
- **THEN** the Ink renderer loads and the TUI runs as today

### Requirement: Board selection keys move the task cursor

When the task board is the focused pane (mission-control focus `tasks`, or
the legacy `tasks` pane when no mission-control focus is supplied), the
documented move keys (`↑`/`k`, `↓`/`j`) SHALL move the `▸` task selection by
one filtered row and SHALL NOT scroll the event window. (DW-003, DW-021;
ADR-020).

#### Scenario: Board arrows move selection

- **WHEN** the task board is focused and the user presses ↓ or `j`
- **THEN** the `▸` marker moves to the next filtered task and the event
  scroll offset is unchanged

#### Scenario: Board vim keys move selection up

- **WHEN** the task board is focused, a task beyond the first is selected,
  and the user presses ↑ or `k`
- **THEN** the `▸` marker moves to the previous filtered task

#### Scenario: Selection clamps at the board ends

- **WHEN** the first task is selected and the user presses ↑ or `k`, or the
  last task is selected and the user presses ↓ or `j`
- **THEN** the selection stays on that task and no scroll occurs

### Requirement: Scrollable-pane keys keep scrolling

When a scrollable pane is focused (mission-control focus `log` or `events`,
including the legacy `events` pane with no mission-control focus supplied),
the documented move keys (`↑`/`k`, `↓`/`j`) SHALL scroll that pane's held
window by one line as before and SHALL NOT move the task selection.
(DW-003; ADR-020).

#### Scenario: Events arrows scroll

- **WHEN** the events pane is focused and the user presses ↑ or `k`
- **THEN** the event window scrolls back one line and the task selection
  is unchanged

#### Scenario: Log keys scroll the log

- **WHEN** the log pane is focused and the user presses ↓ or `j`
- **THEN** the log window scrolls toward the tail by one line and the
  task selection is unchanged

### Requirement: Move keys preserve modal behaviour

The move keys SHALL NOT act while the command palette, filter input, help
overlay, task detail overlay, or a two-step confirmation is active; those
modals keep their existing key handling (palette query/navigation, filter
text, help close, confirmation). PageUp/PageDown SHALL scroll in every
pane, including the board. (DW-003, DW-021; ADR-020).

#### Scenario: Palette keeps its keys

- **WHEN** the command palette is open and the user presses `j`/`k` or the
  arrow keys
- **THEN** the palette highlight/query behaviour is unchanged and the
  board selection does not move

#### Scenario: Help and detail keep their keys

- **WHEN** the help overlay or task detail is open and the user presses
  `j`/`k` or the arrow keys
- **THEN** no board selection movement or pane scroll occurs

#### Scenario: Page keys still scroll on the board

- **WHEN** the task board is focused and the user presses PageUp/PageDown
- **THEN** the event window scrolls by ten lines and the task selection
  is unchanged

## ADDED Requirements

### Requirement: Mission Control layouts per §08

The TUI SHALL place Mission Control panes by terminal width per DESIGN.md §08: at ≥120 cols the tree sits beside the detail/inspector column with the machine/runs bottom band; at 80–119 cols the inspector is hidden by default (stacked tree over detail, or the selected tab full-width); below 80 cols exactly one pane shows with a tab switcher. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: 120-wide shows tree plus inspector, 70-wide shows one tabbed pane
- **WHEN** the same session renders at 140×40, then 100×30, then 70×24
- **THEN** the 140-wide frame shows tree, detail, machine and runs side by side; the 100-wide frame shows the stacked tree/detail (inspector hidden) with a tab bar; the 70-wide frame shows exactly one pane plus the tab switcher (`tasks`) — and no frame exceeds its width or loses the received counter

### Requirement: Focus mode

Pressing `f` SHALL toggle focus mode: at wide the inspector and bottom band hide and the tree fills the width; at standard/narrow exactly the selected pane fills the body. Focus mode SHALL NOT change any other binding and SHALL NOT act inside the palette/filter/help/detail overlays or while a confirmation is armed (`f` keeps its verdict-fail meaning there). (DW-003, DW-021, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: f toggles focus mode without breaking bindings
- **WHEN** the user presses `f` (outside any overlay/confirmation) then presses `f` again
- **THEN** the first press enters focus mode (wide: inspector + bottom band hidden, tree full-width; standard: single selected pane only) and the second returns to the size-aware layout; inside a review confirmation `f` still selects verdict-fail, and `?` Help documents both meanings

#### Scenario: Focus mode preserves state and exact fit
- **WHEN** the terminal resizes while focus mode is on
- **THEN** selection, scroll and connection state are preserved, the frame fits exactly within `rows × cols` (header line 1, footer last), and the received counter is never clipped mid-number

### Requirement: Archived work kept out of the active list

The TUI SHALL keep finished/archived work separate from active work: tasks in `integrated` or `approved-merge` SHALL group under an `Archived` heading that renders after every active lifecycle group (Running, Awaiting review, Reviewed, Queued, Blocked, Failed, Rejected) in the board summary and the needs-you-free tree; finished work SHALL never float above active work nor be counted as active. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Archived group renders last, separately
- **WHEN** the board contains an active running task, an awaiting-review task, and an integrated task
- **THEN** the grouped summary lists the active groups first and `Archived` last, and the tree shows the integrated task only after the `Archived` heading, below every active task

### Requirement: Status glyph, word, colour with ASCII fallback

Every task/agent status SHALL render as glyph + word + colour (DESIGN.md §03); `unknown` SHALL render as the word `unknown` (glyph `?`) and never as a fabricated percent, healthy or zero. At widths below 80 cols the glyph SHALL use the §03 ASCII fallback symbol (`>` running, `+` ready, `v` verified/done, `?` review/unknown, `!` waiting/blocked, `x` failed, `-` idle/archived); the word always follows the symbol. (DW-003, DW-021, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Narrow ASCII fallback keeps glyph plus word
- **WHEN** a running task renders in a 70-col terminal
- **THEN** the tree row shows the ASCII fallback symbol `>` followed by the word `running`, and the frame contains no fabricated quota/percent for unknown values

#### Scenario: NO_COLOR and high-contrast keep glyph plus word
- **WHEN** `NO_COLOR` is set, or the high-contrast theme is active
- **THEN** every status still shows its glyph and word with no colour required to read it

### Requirement: Help lists the actual bindings

The `?` help overlay and the footer help line SHALL list every actual keybinding with no invented or inert bindings: `q`/Ctrl-C quit, Tab/Shift-Tab cycle, `1`–`4` jump to Tasks/Detail/Log/Events, ↑↓/`j`/`k` move-or-scroll, PageUp/PageDown scroll, Enter task detail, `a`/`i`/`r`/`R`/`p` tree actions, `f` focus mode, `t` theme, `/` filter, `:`/Ctrl-K palette, `?` help. Existing bindings SHALL NOT be removed or rebound. (DW-021; ADR-020).

#### Scenario: Documented bindings are exactly the acted-on bindings
- **WHEN** a consistency check compares `TUI_KEYS`/`TUI_HELP_LINE` against `tuiActionForKey` and the help text
- **THEN** every actual binding is documented, every documented key maps to a real action, and `h`/`l` are not documented as scroll keys

#### Scenario: Help/keymap consistency is enforced
- **WHEN** a user opens Help with `?`
- **THEN** every binding named in `TUI_KEYS`/`TUI_HELP_LINE` appears in the help text with a real action mapping, and `h`/`l` are not documented as scroll keys
