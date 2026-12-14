# tui

## MODIFIED Requirements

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

### Requirement: Help lists the actual bindings

The `?` help overlay and footer help line SHALL list every actual keybinding with no invented or inert bindings: `q`/Ctrl-C quit, Tab/Shift-Tab panes, `1`–`7` views, `/` search, `f` filter, `:` palette, `n` new task, `r` review, Enter focus/steer, ↑↓/`j`/`k` move-or-scroll, PageUp/PageDown scroll, `a`/`i`/`R`/`p`/`c`/`h`/`x` task actions, `t` theme, `?` help. Existing non-conflicting bindings SHALL NOT be removed. (DW-021, DW-022; ADR-020; TF-01)

#### Scenario: Documented bindings are exactly the acted-on bindings
- **WHEN** a consistency check compares `TUI_KEYS`/`TUI_HELP_LINE` against `tuiActionForKey` and the help text
- **THEN** every actual binding is documented, every documented key maps to a real action, and `h`/`l` are not documented as scroll keys

#### Scenario: Help/keymap consistency is enforced
- **WHEN** a user opens Help with `?`
- **THEN** every binding named in `TUI_KEYS`/`TUI_HELP_LINE` appears in the help text with a real action mapping, including the Enter focus/steer rule and Esc step-back, and `h`/`l` are not documented as scroll keys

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

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Focus mode

**Reason**: Replaced by the architect's single Enter rule (this change, ADDED 'Focus mode'): Enter focuses, Enter again on a focused task opens the steer composer, Esc steps back. The old `f`-toggle scenarios contradicted the new `f` filter key.
**Migration**: Use ADDED 'Enter focus and step-back'. Inside a review confirmation `f` keeps its verdict-fail meaning.

### Requirement: Filter and help overlay

**Reason**: Split under the new keymap — `f` filters the current list, `/` is global search (tui-keymap delta); the old single-filter scenarios duplicated the new behaviour.
**Migration**: Use ADDED 'Filter, search and help overlays' with the same scenarios under the new keys; `/` behaviour is specified in `tui-keymap`.

### Requirement: Mission Control layouts per §08

**Reason**: Superseded by 'Adaptive multi-pane layout' in this change, which now carries the merged breakpoints (≥160, 120–159, 100–119, <100); its stale 140×40/100×30/70×24 scenarios are dropped per review.
**Migration**: Use 'Adaptive multi-pane layout' scenarios. The `T`-at-wide behaviour is retained there; no other behaviour is lost.
