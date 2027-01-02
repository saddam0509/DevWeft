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

The TUI SHALL be fully operable by keyboard alone: every action (switch pane, scroll, quit, approve where scoped) SHALL have a documented keybinding shown in an on-screen help line, with no mouse-only path, and every mission-control action (command palette, task detail, filter, help overlay, theme) SHALL likewise have a documented keybinding. (DW-003, DW-021; ADR-020).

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

### Requirement: Adaptive multi-pane layout

The TUI SHALL fit exactly within `rows × cols` (header line 1, footer last). At ≥160 cols it SHALL show header, tabs, KPI strip, three panes, command line and footer per the mockup; at 120–159 the right pane SHALL hide behind a toggle; at 100–119 one pane plus a pane switcher; below 100 one pane, degrading gracefully. Resize SHALL preserve selection, scroll, connection and event state. (DW-003, DW-024; ADR-020, ADR-041 decision 7; TF-01, decision 4)

#### Scenario: Wide terminal shows all panes
- **WHEN** the terminal is at least 160 columns wide
- **THEN** the project tree, OpenSpec changes, task session, worker state history, providers/resources pane, KPI strip and footer are all visible with no overflow

#### Scenario: Medium terminal shows the focused pane
- **WHEN** the terminal is 120–159 columns wide and the user toggles the right pane
- **THEN** the providers/resources pane shows or hides without losing selection, scroll, or connection state, and the frame still fits exactly

#### Scenario: Single pane at 100–119 cols
- **WHEN** the terminal is 100–119 columns wide
- **THEN** exactly one pane is visible with a pane switcher naming every pane, Tab cycles the visible pane, and no row exceeds the terminal width

#### Scenario: Narrow terminal shows one pane
- **WHEN** the terminal is below 100 columns wide
- **THEN** exactly one pane is visible with a pane switcher naming every pane, Tab cycles the visible pane, and Enter opens detail full-screen while Escape returns to the tree

#### Scenario: Exact terminal fit is preserved
- **WHEN** the TUI renders at wide, medium or narrow sizes, including very narrow widths after resize
- **THEN** no row exceeds the terminal width, the header remains on line 1, the footer remains last, the connection glyph plus word remains visible at narrow widths, and the received-event counter is not clipped mid-number

#### Scenario: T at wide width explains itself
- **WHEN** the user presses `T` at 160 cols
- **THEN** a one-line status states the tree is already visible and nothing toggles

### Requirement: Mission-control tree and detail semantics

The tree SHALL group by project and float user-action tasks under `needs you`; each task SHALL be one line (glyph-plus-word status, bold id, title, age), with model/role/attempt and the latest event on a reason line only for selected and failed rows. Detail SHALL show metadata, timeline and bounded log. Tree keys `a`/`r`/`R`/`p` SHALL route approve/review/retry/pause, with approval scoped and two-step. Reconnect SHALL show a `while you were away` summary (DW-003, DW-024; ADR-020, ADR-041 d7).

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

A command palette opened on `:` or Ctrl-K SHALL list approve, review, retry, pause, switch project and filter; running an action SHALL call the corresponding loopback API route for the admitted principal, and every mutating action SHALL be confirmed before its request is sent. `switch-project` SHALL open a project picker and switch when two or more projects exist, and SHALL NOT be listed when fewer than two projects exist. (DW-024; ADR-018, ADR-041 decision 7).

#### Scenario: Palette approve calls the approve route
- **WHEN** a user selects approve from the palette for a focused task and confirms
- **THEN** exactly one approve request is sent to the controller and its outcome is shown

#### Scenario: Palette refuses without scope
- **WHEN** a user runs a mutating palette action without the required scope
- **THEN** no request is sent and the refusal is shown in the TUI

#### Scenario: Switch project picks a project
- **WHEN** two or more projects exist and the user runs switch-project
- **THEN** a picker lists the projects and selecting one switches the board to it

#### Scenario: One project hides switch-project
- **WHEN** only one project exists and the user opens the palette
- **THEN** switch-project is not listed

### Requirement: Task detail view

Enter on a focused task SHALL open a detail view showing the task timeline, diff summary and evidence from the existing task and diff routes; Escape SHALL close it and return focus to the task board with scroll and connection state intact. (DW-003; ADR-020).

#### Scenario: Task detail opens and closes
- **WHEN** a user presses Enter on a focused task
- **THEN** the detail view shows its timeline, diff summary and evidence, and Escape returns to the task board

### Requirement: Themes and no-colour rendering

The TUI SHALL offer dark, light and high-contrast themes cycled with `t`. It SHALL honour `NO_COLOR` and reduced-motion by rendering without colour and without animation, keeping every status visible without colour alone (glyph plus word). (DW-003; ADR-020, ADR-041 decision 7)

#### Scenario: Theme cycles on t
- **WHEN** a user presses `t`
- **THEN** the theme advances dark, light, high-contrast, and the help overlay names the active theme

#### Scenario: NO_COLOR renders without colour
- **WHEN** `NO_COLOR` is set in the environment
- **THEN** no ANSI colour sequence is emitted and pane focus is still shown by the text marker

### Requirement: TUI palettes derive from the canonical brand token source

The TUI dark and light palettes SHALL be derived from the single canonical brand token source shared with the website and Web UI, mapping supplied theme roles and semantic status colours onto the renderer's tones (truecolor where supported, documented ANSI degradation otherwise). The header SHALL show the text wordmark `DevWeft` and require no image or custom icon font. (DW-021; ADR-036)

#### Scenario: PALETTE tones match the shared source

- **WHEN** the TUI tone palette is compared with the canonical token source's dark and light status/semantic values
- **THEN** each tone maps to its shared token (allowing documented truecolor→ANSI quantisation) and a drift check fails otherwise

#### Scenario: Status survives no-colour and quantisation

- **WHEN** any status renders under `NO_COLOR` or on a 16-colour terminal
- **THEN** its glyph and word label still convey the state without relying on the colour difference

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

`GET /v1/dashboard` SHALL be feature-detected: on a 404 the agents panel and provider strip SHALL use fixtures derived from `/v1/tasks`, marked derived; when live, the shape SHALL replace the fixtures with no layout change; the TUI SHALL render the shared `overview` KPI values verbatim from that payload (the same numbers as the Web UI), derive no KPI client-side, and its files pane SHALL render the `project-files` listing. (DW-024; ADR-018, ADR-041/7; UF-14)

#### Scenario: Dashboard 404 falls back to fixtures
- **WHEN** `GET /v1/dashboard` answers 404
- **THEN** the mission-control panes render from the derived fixtures and the header shows dashboard-unavailable

#### Scenario: Shared overview renders verbatim
- **WHEN** `GET /v1/dashboard` returns `overview` with review age, first-pass counts, utilisation, headroom and integrations
- **THEN** the KPI strip shows those exact values (null members as unknown) identical to the Web UI Overview, and no client derivation runs

#### Scenario: Files pane lists the selected project
- **WHEN** a project is selected and the files pane is focused
- **THEN** its tree shows the server listing with git badges as glyph plus word, and selecting a file shows its redacted preview or the named refusal (binary, secret, too large)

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

### Requirement: Archived work kept out of the active list

The TUI SHALL keep finished/archived work separate from active work: tasks in `integrated` or `approved-merge` SHALL group under an `Archived` heading that renders after every active lifecycle group (Running, Awaiting review, Reviewed, Queued, Blocked, Failed, Rejected) in the board summary and the needs-you-free tree; finished work SHALL never float above active work nor be counted as active. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Archived group renders last, separately
- **WHEN** the board contains an active running task, an awaiting-review task, and an integrated task
- **THEN** the grouped summary lists the active groups first and `Archived` last, and the tree shows the integrated task only after the `Archived` heading, below every active task

### Requirement: Status glyph, word, colour with ASCII fallback

Every task/agent status SHALL render as glyph + word + colour (DESIGN.md §03); `unknown` SHALL render as the word `unknown`, never a fabricated value. The tree SHALL use one glyph set: Unicode by default, the §03 ASCII fallback symbols only when `DEVWEFT_ASCII` is set or the locale is not UTF-8, never mixed. The word always follows the symbol. (DW-003, DW-021, DW-024; ADR-020, ADR-041 d7)

#### Scenario: Narrow terminal keeps one glyph set plus word
- **WHEN** a running task renders in a 70-col terminal without `DEVWEFT_ASCII`
- **THEN** the tree row shows the Unicode running glyph followed by the word `running`, no group heading mixes ASCII letters with Unicode expanders, and the frame contains no fabricated quota/percent for unknown values

#### Scenario: Narrow ASCII fallback keeps glyph plus word
- **WHEN** a running task renders in a 70-col terminal with `DEVWEFT_ASCII` set
- **THEN** the tree row shows the ASCII fallback symbol `>` followed by the word `running`, the group headings use ASCII marks too, and the frame contains no fabricated quota/percent for unknown values

#### Scenario: NO_COLOR and high-contrast keep glyph plus word
- **WHEN** `NO_COLOR` is set, or the high-contrast theme is active
- **THEN** every status still shows its glyph and word with no colour required to read it

### Requirement: Help lists the actual bindings

The `?` help overlay and footer help line SHALL list every actual keybinding with no invented or inert bindings: `q`/Ctrl-C quit, Tab/Shift-Tab panes, `1`–`7` views, `/` search, `f` filter, `:` palette, `n` new task, `r` review, Enter focus/steer, ↑↓/`j`/`k` move-or-scroll, PageUp/PageDown scroll, `a`/`i`/`R`/`p`/`c`/`h`/`x` task actions, `t` theme, `?` help. Existing non-conflicting bindings SHALL NOT be removed. (DW-021, DW-022; ADR-020; TF-01)

#### Scenario: Documented bindings are exactly the acted-on bindings
- **WHEN** a consistency check compares `TUI_KEYS`/`TUI_HELP_LINE` against `tuiActionForKey` and the help text
- **THEN** every actual binding is documented, every documented key maps to a real action, and `h`/`l` are not documented as scroll keys

#### Scenario: Help/keymap consistency is enforced
- **WHEN** a user opens Help with `?`
- **THEN** every binding named in `TUI_KEYS`/`TUI_HELP_LINE` appears in the help text with a real action mapping, including the Enter focus/steer rule and Esc step-back, and `h`/`l` are not documented as scroll keys

### Requirement: Live log lines are readable

The live log pane SHALL render each OpenCode JSON event as one short tagged human line (text, tool name plus short target, step done, error) in the existing palette tones, SHALL drop pure bookkeeping events, SHALL fall back to the event type name for unknown shapes, and SHALL pass non-JSON lines through sanitised.

#### Scenario: Tool event is summarised
- **WHEN** the log contains a `tool_use` event for tool `read` with input path `src/a.ts`
- **THEN** the pane shows `[tool] read src/a.ts` and no raw JSON

#### Scenario: Error event is toned
- **WHEN** the log contains an `error` event
- **THEN** the pane shows its message in the failed tone

### Requirement: Task list rows are one line

Each tree task SHALL occupy one line showing glyph, bold id, state word, truncated title and age, the title truncating before the age; the reason line (model, role, attempt, latest event) SHALL appear only for the selected row and failed, rejected, blocked or escalated rows. Unknown values SHALL render as unknown, never invented. A long id SHALL always render whole; the title column truncates before the id ever does. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Long title truncates
- **WHEN** a task title is longer than the pane
- **THEN** the row stays one line, ends the title with an ellipsis and keeps the age visible

#### Scenario: Long id stays whole
- **WHEN** a task id is longer than the pane can show with its title
- **THEN** the id renders whole and the title is shortened or dropped, never the id

#### Scenario: Reason line is selective
- **WHEN** four tasks are listed and one is selected and one failed
- **THEN** exactly two reason lines are shown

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

### Requirement: Per-task next action in the detail column

When a task is selected, the TUI detail column SHALL show a next action derived from that task's state (for example ready: waiting for an eligible runner; awaiting-review: review the diff, then approve or reject; failed: retry or inspect the log). The project-level next action SHALL remain in the overview. (R-K12 F5)

#### Scenario: Selected failed task
- **WHEN** a failed task is selected among ready tasks
- **THEN** the detail column next action reads "retry or inspect the log"

### Requirement: Failed count stays visible in the header

The TUI header SHALL keep the failed count visible at every width that shows counts, dropping the done, review and running counts first. At 120 cols the counters SHALL keep glyph plus short label where they fit, falling back to compact glyph+number only as the last resort. (R-K12 F7; DW-024; ADR-020)

#### Scenario: 100 columns
- **WHEN** the header is rendered at 100 columns with a failed task
- **THEN** it contains the failed count

#### Scenario: 120 columns keep short labels
- **WHEN** the header is rendered at 120 columns
- **THEN** each counter shows its glyph with its short label (for example `◐ run`), not a bare glyph+number

### Requirement: Detail shows the task conversation

The detail column SHALL show a bounded conversation block for the selected task, loaded on selection and on the existing task refresh, one line per entry prefixed owner, worker or ctrl, with undelivered notes marked "pending" and control characters removed. A failed load SHALL show "conversation unavailable" and never crash the view.

#### Scenario: Entries render safely

- **WHEN** the selected task has a pending owner note containing an escape sequence
- **THEN** the block shows `owner <text> · pending` with no control characters, within the pane width

#### Scenario: Load failure

- **WHEN** the conversation request fails
- **THEN** the block reads "conversation unavailable"

### Requirement: Owner can steer a task from the terminal

Enter SHALL first focus the selected task's session (see 'Enter focus and step-back'); Enter again on the focused task SHALL open a one-line `steer <id> ›` composer. Enter inside the composer SHALL post the trimmed text as a note, Esc SHALL step back (close composer, then unfocus), and empty input SHALL send nothing. For done, integrated, approved-merge, rejected or failed tasks no composer SHALL open. API refusals SHALL show inline. (DW-003; ADR-020; TF-01, decision 4)

#### Scenario: Note sent
- **WHEN** the owner presses Enter twice on a selected steerable task, types a note and presses Enter
- **THEN** one note is posted and the queued message is shown

#### Scenario: Terminal task
- **WHEN** the selected task is done, focused, and the owner presses Enter
- **THEN** no steer composer opens and "task is done; it can no longer be steered" is shown

#### Scenario: Esc steps back from the composer
- **WHEN** the steer composer is open and the owner presses Esc
- **THEN** the composer closes sending nothing, the task stays focused, and a second Esc returns focus to navigation

### Requirement: TUI lifecycle keys act on the selected task

The TUI SHALL bind `c` cancel, `h` hold/release-hold, `p` pause/resume,
`R` retry and `x` request-changes to the selected task, sending the
same local task commands (`POST /v1/tasks/:id/commands`) as the Web UI.
Each key SHALL have exactly one meaning in a given state (`r` stays
review; retry is `R` only). Only actions valid for the task's status
under the shared `taskActions(status, scope)` matrix SHALL act; an
invalid key SHALL send nothing. (DW-010, DW-022; ADR-020, ADR-041)

#### Scenario: Cancel a running task
- **WHEN** the selected task is running and the user presses `c` then confirms with `y`
- **THEN** a cancel command is sent for that task and no other

#### Scenario: Invalid key sends nothing
- **WHEN** the selected task is integrated and the user presses `c`
- **THEN** no command is sent and the frame shows the task offers no lifecycle action

### Requirement: Lifecycle actions confirm before sending

Cancel, request-changes, retry, hold, release-hold, pause and resume SHALL show the task and action first and send only on `y`/Enter; Esc SHALL cancel, sending nothing. While a confirmation is armed the footer SHALL show only the confirmation keys (`y`/`Enter`, Esc, and `p`/`f` verdicts where offered); any other key SHALL show one visible hint to finish or cancel first. (DW-022; ADR-020, ADR-041 decision 7).

#### Scenario: Confirm-out sends nothing
- **WHEN** the user presses `c` on a selected task then `Esc`
- **THEN** no command is sent and the confirmation clears

#### Scenario: Empty note refuses locally
- **WHEN** the user confirms `x` request-changes with an empty or whitespace note
- **THEN** no command is sent and the refusal is shown in the frame

#### Scenario: Armed confirmation lists only its keys
- **WHEN** a lifecycle confirmation is armed
- **THEN** the footer shows only `y`/`Enter` confirm and Esc cancel (plus `p`/`f` for a review), never the normal-mode hints

#### Scenario: Other keys during confirmation explain themselves
- **WHEN** a confirmation is armed and the user presses an unrelated key such as `R`
- **THEN** nothing is sent and a one-line hint says to finish or cancel the confirmation first

#### Scenario: Cancel sends nothing and shows the reason
- **WHEN** a user presses Esc while a cancel confirmation is armed
- **THEN** no command is sent and the frame shows the cancellation outcome

### Requirement: Key strip and help show only valid actions

The footer key strip and the `?` help SHALL list only the lifecycle
actions valid for the selected task's status, in a fixed order with no
key letter repeated; without `local` scope every lifecycle action
SHALL be disabled with the reason "Needs local access". (DW-022;
ADR-020)

#### Scenario: Ready task strip
- **WHEN** a ready task is selected
- **THEN** the key strip shows hold and cancel, and not retry or request-changes

#### Scenario: No key letter twice
- **WHEN** any status task is selected
- **THEN** no key letter appears twice in the strip, and `r` is never labelled retry

#### Scenario: No local scope
- **WHEN** the session lacks the `local` scope
- **THEN** lifecycle keys send nothing and the reason is shown

### Requirement: Lifecycle command refusals render verbatim

A refused lifecycle command (for example 409 or 403) SHALL render the
controller's message in the frame unchanged, clear the confirmation,
and send nothing further. (DW-022; ADR-020)

#### Scenario: 409 refusal shown
- **WHEN** a confirmed cancel is refused with 409 because the task changed state
- **THEN** the frame shows the refusal message and the confirmation is gone

### Requirement: Footer hints fit whole at 120 cols

Footer hint rows SHALL never clip a hint mid-word: at any width the hint groups that fit are shown whole and the lowest-priority groups drop entirely, keeping `q quit` discoverable and the received counter intact. (DW-021, DW-022; ADR-020)

#### Scenario: 120-col footer drops whole hints
- **WHEN** the footer renders at 120 columns
- **THEN** every visible hint is a complete `key word` pair and no hint ends in a clipped fragment

#### Scenario: q quit survives at narrow widths
- **WHEN** the footer renders at 80 columns
- **THEN** the `q quit` hint and the received counter are still shown whole

### Requirement: Provider placeholder carries its reason

A provider row with no reading yet SHALL show `--` together with a short reason such as `no reading yet`, never a bare `--`; the inspector PROVIDERS and Providers panes agree. (DW-024; ADR-020)

#### Scenario: No reading yet is labelled
- **WHEN** the dashboard has no provider rows
- **THEN** both the Providers pane and the inspector show `--` with `no reading yet`

### Requirement: Project picker lists projects

The palette switch-project action SHALL present the projects returned by the loopback client as a picker; choosing one SHALL switch the board to that project, and cancelling SHALL leave the current project unchanged. (DW-024; ADR-018, ADR-020)

#### Scenario: Picker switches the board
- **WHEN** the user picks project `beta` from the switch-project picker
- **THEN** the board shows only `beta` tasks and the header names `beta`

#### Scenario: Picker cancel keeps the project
- **WHEN** the user cancels the switch-project picker with Esc
- **THEN** the board keeps the previously selected project

### Requirement: Global search over the shared endpoint

Pressing `/` SHALL open global search over the shared `GET /v1/search` endpoint (tasks, specs/changes, project files, agents, providers), grouped by kind with the same project scoping and caps (default 20, maximum 50 per kind) as the Web UI; `f` SHALL filter the current list; Enter on a task result SHALL open its detail, and no search SHALL fabricate results when the endpoint is unavailable (the refusal renders verbatim). (UF-09, UF-14; DW-003; ADR-018, ADR-020, ADR-025).

#### Scenario: Slash searches across kinds
- **WHEN** the user presses `/` and types a term matching a task and a provider
- **THEN** grouped results appear and Enter on the task result opens task detail

#### Scenario: Endpoint absent renders the refusal
- **WHEN** `/v1/search` answers 501 (seam unwired)
- **THEN** the search overlay shows the refusal verbatim and no fabricated rows

### Requirement: TUI lists consume the paginated contract

TUI list panes SHALL consume the shared paginated contract (`{ rows, total }`) with explicit page indicators; moving past the loaded page SHALL fetch the next server page, and the footer total SHALL match the server count. (UF-05, UF-14; DW-003; ADR-018, ADR-020).

#### Scenario: Board page turn fetches the next page
- **WHEN** the task board holds more rows than one page and the user pages down
- **THEN** the next server page renders and the indicator shows the new page of the server total

### Requirement: Enter focus and step-back

Enter SHALL focus the selected pane/item (first press); Enter again on a focused task opens the steer composer; Esc steps back one level; below 100 `T` toggles the tree overlay. Focus SHALL NOT act inside overlays or armed confirmations; inside a review confirmation `f` keeps verdict-fail. (DW-003, DW-021, DW-024; ADR-020, ADR-041 d7; TF-01)

#### Scenario: Enter focuses the selected pane or item
- **WHEN** the user presses Enter on a selected item outside any overlay
- **THEN** that pane or item takes focus and fills the body at widths ≥100, with selection, scroll and connection state unchanged

#### Scenario: Enter again on a focused task opens the steer composer
- **WHEN** a task is focused and the user presses Enter again
- **THEN** the one-line steer composer opens for that task and no other action fires

#### Scenario: Esc steps back
- **WHEN** the steer composer is open and the user presses Esc, then presses Esc again
- **THEN** the first Esc closes only the composer (task stays focused) and the second returns focus to navigation

#### Scenario: Focus expansion preserves state and exact fit
- **WHEN** the terminal resizes while a pane is focused
- **THEN** selection, scroll and connection state are preserved, the frame fits exactly within `rows × cols` (header line 1, footer last), and the received counter is never clipped mid-number

### Requirement: Filter, search and help overlays

`f` SHALL open a filter input narrowing the current list (tasks, agents, files, changes) by text; `/` SHALL open global search (see `tui-keymap`). `?` SHALL open a help overlay listing every keybinding and the current theme. Both SHALL close with Escape, and pressing `q` while help is open SHALL close help without exiting. (DW-003, DW-021; ADR-020; TF-01, UF-09)

#### Scenario: Filter narrows the current list
- **WHEN** a user presses `f` and types a fragment matching one task id
- **THEN** only matching tasks remain visible in the current list, and clearing the filter restores the full list

#### Scenario: Help overlay lists every binding
- **WHEN** a user presses `?`
- **THEN** an overlay lists every documented keybinding and the active theme, closable with Escape

#### Scenario: q closes help instead of quitting
- **WHEN** the help overlay is open and the user presses `q`
- **THEN** the help overlay closes and the session continues

### Requirement: Mission Control layout at 160×44

At 160×44 the frame SHALL show, top to bottom: header; view tabs 1–7 with counts plus search; 7-tile KPI strip; left pane (tree, OpenSpec changes, views); centre pane (session cards, worker history, next action, needs-attention); right pane (providers, resources, sandbox/lease, last update); command line; footer. Region detail in design.md D1. (DW-003, DW-024; ADR-020, ADR-041 d7; TF-01, TF-04, decision 4)

#### Scenario: 160×44 matches the approved mockup regions
- **WHEN** the TUI renders a populated session at 160×44
- **THEN** every mockup region above is present in order, tab counts match the data, and no region overflows its pane

#### Scenario: Empty session still shows the frame
- **WHEN** no tasks, providers or events exist yet
- **THEN** the header, tabs, KPI strip, panes, command line and footer still render with honest empty states and no fabricated values

### Requirement: KPI strip tiles

The KPI strip SHALL show exactly seven tiles — Running, In review, Waiting, Failed, Integrated today, First-pass rate, Free quota — sourced only from the shared `overview` view model. An unsourced KPI SHALL render `—` with its label, never an invented number; worker utilisation shows the active count with capacity `—` when unknown. (DW-024; ADR-018, ADR-041 d5; UF-10, UF-14, TF-01)

#### Scenario: Tiles render sourced values
- **WHEN** the dashboard overview reports counts and rates
- **THEN** each tile shows its value and subtext (slots, oldest age, dependency, retry, yesterday delta, denominator, reset time) matching the server figures

#### Scenario: Unsourced KPI stays honest
- **WHEN** the overview field is absent or a KPI is null
- **THEN** the tile shows `—`, the frame stays legible, and no client-side derivation fills the gap

### Requirement: Colour depth fallbacks and no-colour mode

The TUI SHALL render truecolor using exactly the mockup tokens, degrade to the nearest 256-colour then 16-colour ANSI equivalents, and honour `NO_COLOR` or `--no-color` by emitting no colour. Every state SHALL carry a text label or glyph plus word, never colour alone; unknown SHALL render as the word `unknown`, never a fabricated percent. (DW-003, DW-021, DW-024; ADR-020, ADR-041 d7; TF-01)

#### Scenario: 256-colour terminal degrades hues
- **WHEN** `TERM` advertises only 256 colours
- **THEN** every mockup hue maps to its nearest 256-colour cell and all status words and glyphs remain readable

#### Scenario: 16-colour and NO_COLOR keep labels
- **WHEN** the terminal supports 16 colours, or `NO_COLOR`/`--no-color` is set
- **THEN** statuses still read glyph-plus-word, focus shows a text marker, and no status depends on colour alone

#### Scenario: Footer mode line reflects the actual session
- **WHEN** the TUI renders at 160×44 in truecolor with reduced motion off
- **THEN** the footer right side reads `truecolor · reduced-motion off · 160×44`; under `NO_COLOR` it reads `no-colour`, with reduced motion on it reads `reduced-motion on`, and after a resize the size segment updates to the new dimensions

### Requirement: Motion tokens and event-driven redraw

Transitions SHALL use the brand motion tokens — 120 ms hover/selection, 180 ms tab switch, 240 ms panel, 320 ms reveal — with no perpetual animation. Redraw SHALL be event-driven and rate-bounded, the event buffer SHALL stay bounded under flood, idle CPU SHALL stay under 5%, and reduced motion (env or config) SHALL make every transition instant. (DW-003, DW-024; ADR-020; TF-02, brand-guide §05)

#### Scenario: Tab switch animates once, then rests
- **WHEN** the user switches views repeatedly while the stream is idle
- **THEN** each switch uses the 180 ms token, no spinner or blink continues afterwards, and idle CPU stays under 5%

#### Scenario: Reduced motion is instant
- **WHEN** reduced motion is set by env or config
- **THEN** hover, tab, panel and reveal transitions complete with zero duration and all content is unchanged

#### Scenario: Flood stays bounded
- **WHEN** 10,000 events arrive in a burst
- **THEN** redraws coalesce within the bound, memory stays bounded, and the received counter still reports the total

### Requirement: Shared view-model data binding

The TUI SHALL render only server-computed data: `GET /v1/dashboard` overview/KPIs, paginated list endpoints, `GET /v1/search`, the R-U03 change picker, and SSE events resumed by `Last-Event-ID`. It SHALL derive no counts, rates or history itself. Offline tests and older controllers SHALL use the labelled fixture fallback; a dashboard 404 SHALL read dashboard-unavailable, never disconnected. (DW-024; ADR-018, ADR-020; UF-09, UF-14, TF-01)

#### Scenario: Live overview fills header, tabs and KPIs
- **WHEN** `GET /v1/dashboard` answers with an `overview` field
- **THEN** header, tab counts, KPI tiles and providers render the server values verbatim with no client recomputation

#### Scenario: Older controller uses labelled fixtures
- **WHEN** the dashboard route answers 404 or the session is offline-fixture mode
- **THEN** panes render from fixtures marked derived, the header shows dashboard-unavailable, and the layout is unchanged when live data lands

#### Scenario: Search groups come from the server
- **WHEN** the user submits `/` global search
- **THEN** results render per-kind groups from `GET /v1/search`, and an unwired kind shows its unavailable notice, never fabricated rows

### Requirement: Worker state history timeline

The centre pane SHALL show a worker state history timeline (one row per worker/architect, state segments over a labelled axis with legend and right-hand state word) derived only from stored events; unknown/stale gaps render idle/unknown; Enter-focus then Enter drills down to source events (Esc steps back); a text data-table equivalent SHALL be reachable. (DW-024; ADR-017, ADR-020; TF-02, brand-guide §05)

#### Scenario: Segments match stored events
- **WHEN** events record running, review and verified spans for a worker in the window
- **THEN** the row shows those segments in order with the legend, axis ticks and the final state word matching the latest event

#### Scenario: Gap renders as idle, never invented work
- **WHEN** a worker has no events for part of the window
- **THEN** that span renders idle/unknown with the `?` word where required, and no segment is fabricated

#### Scenario: Drill-down reaches source events
- **WHEN** the user presses Enter to focus a history segment, then Enter again
- **THEN** the source events for that span list below or beside the timeline with timestamps and event ids, and Esc steps back to the timeline

### Requirement: Acceptance screenshots at three sizes

Build acceptance SHALL capture PTY screenshots (tmux capture rendered to PNG) at 160×44, 120×36 and 100×30 against the same seeded session, stored side by side with the owner mockup in the evidence folder, with no tokens or home paths in any file. (DW-003, DW-022; ADR-020; TF-04, decision 4)

#### Scenario: Three sizes captured side by side
- **WHEN** acceptance runs on the seeded session
- **THEN** PNGs for 160×44, 120×36 and 100×30 exist beside `mission-control-160x44.png`, each frame fits its size, and the 160×44 frame matches the mockup regions

#### Scenario: Narrow captures degrade, never overflow
- **WHEN** the 100×30 capture renders
- **THEN** exactly one pane plus switcher shows, the footer hints stay whole, and no row exceeds 100 columns

### Requirement: TUI renders the shared provider and agent records

The TUI Providers and Agents panes SHALL render the same `GET /v1/providers` and `GET /v1/agents` records the Web UI consumes (metadata only, no key material), refreshed from the stream and dashboard cadence; a disabled record SHALL show its state word, never colour alone. (UF-14; DW-003, DW-024; ADR-018, ADR-020)

#### Scenario: Panes show the registered records

- **WHEN** the dashboard cadence refreshes and records exist
- **THEN** each pane lists id, kind, enabled state word and sandbox level where applicable, matching the Web UI list

#### Scenario: Disabled agent reads disabled

- **WHEN** an agent record is disabled
- **THEN** its row shows `disabled` as text beside the status glyph, in colour and no-colour rendering

#### Scenario: Running-on-disabled count is visible

- **WHEN** tasks are still running on a disabled provider
- **THEN** its Providers pane row shows that count as text beside the state word

### Requirement: TUI management actions use the shared routes

TUI enable/disable and test actions SHALL POST the same loopback routes the Web UI uses, only where the principal gate admits them; the TUI process SHALL never read or write the store directly, and a refused action SHALL render the server message verbatim. (UF-14; DW-022, DW-024; ADR-018, ADR-020)

#### Scenario: Palette disable posts once and confirms

- **WHEN** a human runs the palette disable action on a provider
- **THEN** exactly one disable POST is sent and the pane re-renders the record Disabled

#### Scenario: Refused action shows the server detail

- **WHEN** a non-human principal attempts a provider mutation from the TUI
- **THEN** the pane shows the `403` detail verbatim and the record is unchanged

### Requirement: CLI lists the same records read-only

`devweft providers list` and `devweft agents list` SHALL render the same records as the Web UI and TUI; `… enable|disable` SHALL post the shared routes under the human gate. No CLI path SHALL read the store directly. (UF-14; DW-003, DW-022; ADR-018, ADR-020)

#### Scenario: List matches the hub

- **WHEN** a human runs `devweft providers list`
- **THEN** the printed rows match the hub's registered providers field for field, with no secret or key material

### Requirement: TUI files pane is read-only and keyboard-bound
The TUI SHALL provide a files pane for the selected project on the existing pane keys (Tab, arrows, Enter, Esc), rendering the `project-files` listing and preview with loading, empty and error states, git badges as glyph plus word, and an open action calling the same `POST …/files/open` as the Web UI (refusals naming `set editor.command` shown verbatim); the TUI spawns nothing itself and writes no file. (UF-12, UF-14; DW-020, DW-021; ADR-020)

#### Scenario: File preview from the keyboard
- **WHEN** the user focuses the files pane, moves to a text file and presses Enter
- **THEN** the preview shows the redacted, capped text within the pane and Esc returns focus to the tree

#### Scenario: Open goes through the controller endpoint
- **WHEN** the user activates open in the files pane
- **THEN** the same `POST …/files/open` call the Web UI makes is sent, its refusal (`set editor.command`) or success is shown inline, and the TUI itself spawns nothing

### Requirement: Focus Chat Mode center pane
The TUI center pane SHALL offer a Focus Chat Mode that turns the focused task's conversation into a visible, scrollable chat: task context header at top, conversation history (owner/worker entries) in the middle, and a visible chat input field at the bottom. Chat Mode activates on the `c` key or double-Enter on a focused task, and exits on `Esc`/`Ctrl-c` or task completion. (DW-003, DW-024; ADR-020, ADR-041; tui-focus-chat-mode)

#### Scenario: Enter chat mode on focused task
- **WHEN** a task is focused (single Enter) and the user presses Enter again (or `c`)
- **THEN** `chatMode` becomes true, `chatTaskId` is set to the focused task, `chatInput` is empty, `chatScroll` is 0

#### Scenario: Exit chat mode
- **WHEN** chat mode is active and the user presses Esc (or Ctrl-c)
- **THEN** `chatMode` becomes false, `chatTaskId` is null, `chatInput` is cleared, `chatScroll` is 0

#### Scenario: Chat input submits a steer note
- **WHEN** chat mode is active, the user types a non-empty note and presses Enter
- **THEN** `submitChat` returns a send payload `{ taskId, text }`; the input is cleared; scroll resets to 0

#### Scenario: Empty chat input sends nothing
- **WHEN** chat mode is active and the user presses Enter with empty/whitespace input
- **THEN** `submitChat` returns `send: null`; no request is posted

#### Scenario: Chat input is capped and sanitized
- **WHEN** the user types text longer than 2000 characters or containing control characters
- **THEN** `setChatInput` slices to 2000 characters (oneLine) and strips control characters

#### Scenario: Chat rows render owner/worker entries
- **WHEN** `chatRowsFor` is called with entries of kind `note` (owner) and `progress`/`checkpoint` (worker)
- **THEN** each entry renders with `accent` tone for notes and `plain` tone for worker entries, prefixed by actor, within pane width

#### Scenario: Empty conversation shows hint
- **WHEN** the task has no conversation entries
- **THEN** chat rows show "No conversation yet · Start typing to steer"

#### Scenario: Chat scroll clamps at zero
- **WHEN** `scrollChat` is called with a negative delta that would go below 0
- **THEN** `chatScroll` remains 0

### Requirement: TUI lifecycle commands mark-ready, hold-draft, edit, delete
The TUI lifecycle action surface SHALL include `mark-ready`, `hold-draft`, `edit` and `delete` in addition to `cancel`, `hold`, `release-hold`, `pause`, `resume`, `retry`, `request-changes`. Each posts `{ command: <cmd>, ... }` to `POST /v1/tasks/:id/commands` through `runLifecycleCommand`. `delete` requires a confirm step before the POST; `edit` opens an inline field form. Refusals print a message and exit non-zero. (DW-003, DW-021, DW-024; ADR-018, ADR-020; tui-lifecycle-commands)

#### Scenario: mark-ready sends mark-ready command
- **WHEN** a user selects `mark-ready` for a `draft` task in the TUI
- **THEN** `runLifecycleCommand` POSTs `{ command: 'mark-ready' }` to `POST /v1/tasks/<id>/commands` and prints the resulting status

#### Scenario: hold-draft sends hold-draft command
- **WHEN** a user selects `hold-draft` for a `draft` task in the TUI
- **THEN** `runLifecycleCommand` POSTs `{ command: 'hold-draft' }` and prints the resulting status

#### Scenario: edit sends edit patch
- **WHEN** a user submits the edit form for a `draft`/`ready`/`blocked` task with title, objective, acceptance, depends-on and role
- **THEN** `runLifecycleCommand` POSTs `{ command: 'edit', title, objective, acceptance, dependsOn, role }` and prints the resulting task

#### Scenario: delete requires confirm then posts delete
- **WHEN** a user selects `delete` for a `draft`/`cancelled` task with attempt 0
- **THEN** a confirm step is shown ("This cannot be undone."); after confirm, `runLifecycleCommand` POSTs `{ command: 'delete' }` and prints `{ taskId, deleted: true }`

#### Scenario: inapplicable command refused 409
- **WHEN** `delete` is attempted on a `running` task or `edit` on a `running` task
- **THEN** the response is the 409 `illegal-transition` envelope naming the current state, no status changes, and the TUI prints the message

### Requirement: OpenCode listing works on Windows

The TUI's opencode model listing SHALL succeed on Windows by resolving the `opencode` binary through the shell (PATHEXT) rather than by invoking a quoted shim path that hangs. A failed listing SHALL return an error result; a successful listing SHALL return the model list. (DW-003, DW-024; ADR-020, ADR-023)

#### Scenario: Listing succeeds on Windows

- **WHEN** the TUI requests opencode models on Windows
- **THEN** the listing returns a non-empty model list instead of a `listing-failed` error

#### Scenario: Listing failure is reported

- **WHEN** the opencode binary is unavailable
- **THEN** the listing returns an error result and no empty-but-successful list

### Requirement: The TUI architect plan supports a per-task weight

The TUI architect plan overlay SHALL accept a task weight (via an optional token in the palette text, e.g. `architect heavy`) and render the plan for that weight. Pressing `w` in the overlay cycles to the next weight and refetches the plan. When no weight is given it defaults to `standard`. (ADR-020)

#### Scenario: A weight token selects that plan

- **WHEN** the user confirms `architect heavy` in the palette
- **THEN** the overlay shows the plan for the `heavy` weight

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

### Requirement: Palette opens on `:` under a real terminal

Under a real PTY, sending `:` to a live `devweft tui` SHALL show the palette (`palette:` header and candidate rows) on the next rendered frame. The TUI SHALL NOT use a render mode that drops keystroke-driven frames (Ink incremental rendering, root cause of R-V02) (DW-003; ADR-020).

#### Scenario: Palette opens on `:` under a real PTY

- **WHEN** a real-PTY `devweft tui` is connected to a live `devweft serve` and the user sends `:`
- **THEN** the next rendered frame shows the `palette:` header with the `Learn missions (learn)` candidate listed, not `Enter a command, or focus a session…`

#### Scenario: Learn goal set through the palette persists

- **WHEN** the user opens Learn from the palette and selects a goal with Tab, arrows and Enter
- **THEN** the goal is saved and shown again after the TUI restarts

### Requirement: Palette navigation and quit always work

Choosing `setup` or `settings` in the `:` palette SHALL show that screen, and `q` on the main screen SHALL quit, regardless of earlier palette use.

#### Scenario: Palette then quit

- **WHEN** the person runs `:setup`, presses Esc, then `:settings`, presses Esc, then `q`
- **THEN** each palette choice shows its screen and the TUI exits

### Requirement: Status panes tell one story

The TUI SHALL NOT claim a retry is queued for a task whose retries are used up, and NEEDS ATTENTION SHALL list a failed task when NEXT ACTION asks the person to inspect it.

#### Scenario: Exhausted task

- **WHEN** a task failed with retries used up
- **THEN** the FAILED card shows no retry claim and NEEDS ATTENTION lists the task

### Requirement: The tab bar is stable and readable

Tabs SHALL keep their positions when the selection changes, the selected tab SHALL carry a text marker visible without colour, and all seven tabs SHALL fit in 80 columns.

#### Scenario: Switching views at 80 columns

- **WHEN** the person presses 1 then 7 at 80×24
- **THEN** no tab moves, `7 Files` is fully shown and the selected tab is marked in plain text

### Requirement: The Providers view shows registered providers

The Providers view SHALL list every registered provider with its state.

#### Scenario: One registered provider

- **WHEN** OmniRoute is registered and enabled
- **THEN** view 4 lists it and the tab count is 1

### Requirement: TUI Learn verify asks for the check inputs
The classic TUI Learn overlay, including the workspace Learn frame, SHALL on Enter for a chapter whose first verb is verify ask for its check input first: a y / Esc confirm for learner-confirms that sends `{confirmed: true}` only on `y`, or a single-line text input for file-exists, openspec-valid, tests-pass and url-responds where Enter sends `path`, `change`, `testCommand` (whitespace-split argv) or `url` and Esc cancels. An empty input SHALL send nothing. (DW-026; ADR-020, ADR-041)

#### Scenario: Confirm step for learner-confirms
- **WHEN** a learner presses Enter on an in-progress learner-confirms chapter
- **THEN** the overlay asks "Confirm you finished <chapter>? y / Esc" and `y` sends verify with `{confirmed: true}`

#### Scenario: Text input sends the path
- **WHEN** a learner presses Enter on an in-progress file-exists chapter, types `docs/plan.md` and presses Enter
- **THEN** verify is sent with `{path: "docs/plan.md"}`

#### Scenario: Esc cancels the input
- **WHEN** the verify input is open and the learner presses Esc
- **THEN** the input closes, no request is sent and the overlay stays open

### Requirement: TUI Learn verb keys
The keys `b` block, `c` complete and `o` reopen SHALL send their verb only when the highlighted chapter's state offers it. The chapter hint and the Learn frame footer SHALL list the real keys, for example "Enter verify · b block — the server re-checks every step". (DW-026; ADR-020)

#### Scenario: Verb keys only when offered
- **WHEN** the highlighted chapter is in progress
- **THEN** `b` sends block while `c` and `o` send nothing, and on a verified chapter `c` sends complete and `o` sends reopen

#### Scenario: Hint names the keys
- **WHEN** the highlighted chapter is in progress
- **THEN** the hint reads "Enter verify · b block — the server re-checks every step" and the frame footer lists `b block`

### Requirement: Workspace is the default interactive view

An interactive `devweft tui` SHALL open the workspace: a header, a left column of Projects, Sessions and Tasks panels, a tabbed detail (Terminal, Chat, Diff, Logs, Info) and a key-hint footer. `--classic` SHALL open the previous dashboard, and requirements naming views 1–7, the KPI strip or Mission Control SHALL apply to that dashboard only. (DW-003, DW-026; ADR-020)

#### Scenario: Default and classic

- **WHEN** the person runs `devweft tui` and later `devweft tui --classic` in a terminal
- **THEN** the first shows the three panels and five tabs, and the second shows the classic dashboard

### Requirement: Project scope filters everything

Choosing a project SHALL scope the Tasks and Sessions panels, the header counts and the Logs tab to that project. "All projects" SHALL be an explicit first row, and the header SHALL show a branch only when one project is in scope. (DW-009; ADR-020)

#### Scenario: Switch project

- **WHEN** two projects have tasks and the person selects the second in the Projects panel
- **THEN** only its tasks are listed, and the header counts equal the counts of the listed tasks

### Requirement: Create or open a project from the TUI

The Projects panel SHALL offer `n` new project (name and folder; the folder is created with a first commit) and `o` open repository (path input with completion, detected git branch, editable id, and a confirm step), both sending `POST /v1/projects`. Refusals SHALL be shown verbatim and the form SHALL stay open. (DW-009, DW-015; ADR-018)

#### Scenario: Open an existing repository

- **WHEN** the person presses `o`, types a repository path, accepts a completion with Tab and confirms
- **THEN** the project is registered with the detected branch, listed, and selected

#### Scenario: Refused registration

- **WHEN** the controller refuses the registration
- **THEN** the form stays open and shows the refusal message

### Requirement: Create and run tasks from the TUI

`n` in the Tasks panel SHALL open a form with visible, Tab-ordered fields: title, objective, acceptance, spec change, agent CLI and model (from `GET /v1/agents/clis`, else the agent registry). Drafts SHALL be labelled `draft`, not queued. `s` SHALL mark the selected draft ready; `c`, `R`, `H` and `D` SHALL cancel, retry, hold or release, and delete, each confirming with the task id. (DW-003; ADR-018, ADR-044)

#### Scenario: Create then start

- **WHEN** the person fills the title, submits, and presses `s` on the new draft row
- **THEN** the task is created, selected, shown as `draft`, and after confirmation becomes `ready`

#### Scenario: Action not valid for the status

- **WHEN** the person presses `a` on a task that is not awaiting review
- **THEN** nothing is sent and a message names the task and its status

### Requirement: Review with a diff viewer

The Diff tab SHALL show the selected task's changed files with added/removed counts, and the selected file's hunks with header, old and new line numbers and coloured added/removed lines. `a` SHALL approve and `x` SHALL request changes with a comment, both on the highlighted task only. (DW-003; ADR-018)

#### Scenario: Request changes

- **WHEN** the cursor is on an awaiting-review task and the person presses `x`, types a comment and submits
- **THEN** `request-changes` with that note is sent for that task id

#### Scenario: No diff recorded

- **WHEN** the task has no diff
- **THEN** the tab says no diff is recorded for that task id

### Requirement: Conversation contract is shared

The TUI SHALL read the task conversation from the `rows` field of `GET /v1/tasks/:id/conversation`, using one contract type shared with the API, and a test SHALL fail when the route and the parser disagree. The Chat tab SHALL also show transcript turns from `GET /v1/tasks/:id/transcript` when that route answers. (DW-003; ADR-018)

#### Scenario: Real route parses

- **WHEN** the API conversation route answers for a task with a note and a transition
- **THEN** the TUI parser returns both entries

#### Scenario: Transcript route missing

- **WHEN** the transcript route answers 404 or 501
- **THEN** the Chat tab shows the conversation and one line saying the transcript is not available on this controller

### Requirement: Live agent sessions in the TUI

The Sessions panel SHALL list `GET /v1/sessions`; the Terminal tab SHALL preview the selected session's screen; Enter SHALL suspend the TUI and attach to the session's tmux session on DevWeft's private server, restoring the TUI on detach; `n`, `s`, `x` and `v` SHALL create, send a line to, kill (confirmed) and revive a session. A 404 or 501 SHALL show "sessions are not available on this controller". (ADR-044)

#### Scenario: Sessions unavailable

- **WHEN** `GET /v1/sessions` answers 501
- **THEN** the Sessions panel shows the unavailable message and the other panels keep working

### Requirement: Steering says whether an agent will read it

A steer note SHALL be sent only for a task with a live attempt; otherwise the TUI SHALL say no agent is running the task and offer to start it. (DW-003; ADR-018)

#### Scenario: Steer a draft

- **WHEN** the person presses `m` on a draft task
- **THEN** no note is sent and the message says no agent is running the task

### Requirement: TUI one-click merge names skipped tasks
After a one-click merge, the TUI SHALL report the merge and the number of approved tasks, and when the response lists `skipped` tasks it SHALL name them and the first reason, as the web merge step does. (ADR-028; DW-003)

#### Scenario: Merged task left unapproved is named
- **WHEN** the merge succeeds and the response lists task `b` in `skipped` with reason `illegal-transition`
- **THEN** the toast reads that the merge happened and names `b` as not approved with that reason

### Requirement: Resume after failed checks in the TUI
The TUI SHALL offer a resume action for a task blocked with `checks-failed` wherever it lists that task's lifecycle actions (DW-024, ADR-020).

#### Scenario: Resume from the terminal
- **WHEN** a person selects a task blocked with `checks-failed` and confirms the resume action
- **THEN** the TUI sends the `resume` command and shows the task as ready

#### Scenario: Resume refused in the terminal
- **WHEN** the server refuses the resume
- **THEN** the TUI shows the server's message

### Requirement: TUI auto-integrate setting
The workspace TUI SHALL offer an unchecked "Integrate automatically after a passed review" field in the New project and Register repository forms, and SHALL show the setting in Settings › Setup with a listed key that changes it after confirmation. (DW-003, DW-014; ADR-020)

#### Scenario: Create with it on
- **WHEN** a person checks the field and submits either form
- **THEN** the project is registered with auto-integrate on

#### Scenario: Change later
- **WHEN** a person presses the key in Settings › Setup and confirms
- **THEN** the setting changes and the row shows the new value

#### Scenario: Change refused
- **WHEN** the controller refuses the change
- **THEN** the TUI shows the refusal and the row keeps the old value

### Requirement: TUI approval shows automatic integration
When auto-integrate is on, the workspace TUI approval confirmation SHALL say the task will also be integrated into `ai/integration`, and the result SHALL show the merge SHA or the refusal reason. (DW-003, DW-024; ADR-020, ADR-028)

#### Scenario: Confirmation and success
- **WHEN** a person approves a task in a project with auto-integrate on and the merge is clean
- **THEN** the confirmation named `ai/integration` and the result shows the short merge SHA

#### Scenario: Refusal
- **WHEN** the automatic attempt is refused
- **THEN** the result says the approval was recorded and gives the refusal reason

#### Scenario: Setting cannot be read
- **WHEN** the TUI cannot read the setting before confirming
- **THEN** the confirmation says the task may also be integrated if the setting is on

### Requirement: TUI pinning and undo
With auto-integrate on, the workspace TUI approval SHALL show the pinned diff and send its SHA. The merge confirmation SHALL send the previewed SHA. A listed key SHALL undo an `integrated` task after asking for a reason. (DW-003, DW-010, DW-022; ADR-020)

#### Scenario: Pinned approval
- **WHEN** a person approves a task
- **THEN** the command carries the SHA of the diff summarised in the confirmation

#### Scenario: Undo
- **WHEN** a person presses the undo key on an integrated task and gives a reason
- **THEN** the result shows the short revert SHA

#### Scenario: Refusal
- **WHEN** the controller refuses a stale approval or an undo
- **THEN** the TUI shows the refusal
