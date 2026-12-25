# tui-views Specification

## Purpose
All 8 TUI views (Overview, Tasks, Agents, Providers, Review, Activity, Setup, Settings) — each displays its correct content and is switchable by keys 1–8.

## Requirements

### Requirement: Views Overview and Tasks

View 1 (Overview) SHALL show the architect session feed with task-scoped entries and a NEXT ACTION line. View 2 (Tasks) SHALL show the task table. (DW-003, DW-024; ADR-020)

#### Scenario: Overview shows architect feed
- **WHEN** the user switches to Overview (key `1`)
- **THEN** the main area shows `[task X]` entries and a NEXT ACTION line

#### Scenario: Tasks shows the table
- **WHEN** the user switches to Tasks (key `2`)
- **THEN** the main area shows the task table with id, title, state, and age columns

### Requirement: Views Agents and Providers

View 3 (Agents) SHALL list active/standby/archived workers with model, elapsed, and last activity. View 4 (Providers) SHALL show status, reset date/time (local + UTC), next check, source, and verification age. A provider with no reading yet SHALL render `--` together with a short reason instead of a bare `--`. (DW-003, DW-024; ADR-020)

#### Scenario: Agents list fields
- **WHEN** the user switches to Agents (key `3`) and workers exist
- **THEN** each worker row shows model, elapsed time, and last activity

#### Scenario: Providers reset times
- **WHEN** the user switches to Providers (key `4`)
- **THEN** each provider row shows status, reset time with both local and UTC representations, and verification age

#### Scenario: Unknown provider shows a reason
- **WHEN** no provider reading has arrived yet
- **THEN** the provider row shows `--` with the words `no reading yet`

### Requirement: Views Review and Activity

View 5 (Review) SHALL list awaiting-review tasks with per-file/hunk diff navigation (`n`/`p` hunk, `]`/`[` file) using the existing diff API. When no diff is recorded for the selected task the view SHALL say so with a clear reason instead of a bare `diff unavailable`. View 6 (Activity) SHALL show the events log, searchable. (DW-003, DW-024; ADR-020)

#### Scenario: Review hunk navigation
- **WHEN** a task is awaiting review and the user presses `r` in navigation mode
- **THEN** the Review view shows the task and `n`/`p` move between hunks, `]`/`[` between files

#### Scenario: No recorded diff says why
- **WHEN** the selected awaiting-review task has no recorded diff
- **THEN** the Review view states that no diff is recorded for the task

#### Scenario: Activity search
- **WHEN** the user switches to Activity (key `6`) and presses `/`
- **THEN** a search prompt filters the events log by text

### Requirement: Views Setup and Settings

View 7 (Setup) SHALL show discovery/doctor results. View 8 (Settings) SHALL show read-only config paths from the doctor route and theme, with no edit controls. (DW-003, DW-024; ADR-020)

#### Scenario: Setup shows doctor results
- **WHEN** the user switches to Setup (key `7`)
- **THEN** the main area shows discovery checks and their results

#### Scenario: Settings shows the real paths
- **WHEN** the user switches to Settings (key `8`) on a connected controller
- **THEN** the config and data paths from the doctor route are shown instead of `--`

#### Scenario: Settings is read-only
- **WHEN** the user switches to Settings (key `8`)
- **THEN** config paths and the current theme are shown with no edit controls

### Requirement: Agents screen is the default TUI screen
The TUI SHALL open on the Agents screen laid out as the approved prototype (docs/design/tui-prototype/agents.jpg): a top bar, a left column of agents grouped by project with a computer-gauges box, and a right pane for the focused agent with Chat, Raw CLI, Diff and Info tabs, a Ponytail bar, a stats strip and a message input.

#### Scenario: Default screen
- **WHEN** a person runs `devweft tui` with at least one project
- **THEN** the Agents screen is shown with the first live agent focused, its last prompt (`❯`) and last output (`↳`) lines visible in the list

#### Scenario: Chat view of an agent
- **WHEN** an agent is focused and the Chat tab is active
- **THEN** the pane shows the task's conversation as a user bubble and agent turns with tool chips (read, edit with +/− counts, ran with result) and updates as new turns arrive

#### Scenario: Raw CLI toggle
- **WHEN** the person presses ctrl+t in the agent pane
- **THEN** the pane shows the live terminal screen of the agent session, and ctrl+t again returns to Chat

### Requirement: Command Center screen
The TUI SHALL provide a Command Center screen on F2 laid out as docs/design/tui-prototype/command-center.jpg with KPI tiles, Tasks, Needs you, Activity, Providers, Specs and Quality stack panels, whose actions (approve, integrate, merge into main, new task, open in Agents) call the same API as the web app.

#### Scenario: Approve from Needs you
- **WHEN** a task is awaiting review and the person presses `a` on it
- **THEN** the TUI asks for confirmation, calls the approve-merge command, and the task leaves Needs you on the next refresh

### Requirement: Ponytail bar
The agent pane SHALL show a Ponytail bar with the levels off, lite, full and ultra; ctrl+p or a click SHALL change the project's level through `PUT /v1/projects/:id/quality`, and review, audit and debt SHALL send the matching Ponytail request to the focused agent.

#### Scenario: Cycle level
- **WHEN** the person presses ctrl+p with level full
- **THEN** the level becomes ultra, the one-line meaning changes, and the new level is stored for the project

### Requirement: Web parity screens
The TUI SHALL provide Chat & spec (F3), Connections (F4) and Settings (F5) screens covering the web areas Chat & spec, Connections (providers, accounts, agents, models, vault) and Settings/Setup/Knowledge, with the same create, test, enable, disable and remove actions.

#### Scenario: Add a provider from the terminal
- **WHEN** the person adds a provider on the Connections screen
- **THEN** it is created through `POST /v1/providers` and appears in the web app's Connections without a restart

#### Scenario: Chat to spec
- **WHEN** the person types `/spec` in a chat on the Chat & spec screen
- **THEN** an OpenSpec draft is created from the chat through the same route the web uses and the spec rail shows the step done

### Requirement: Shared visual language
Every TUI screen SHALL use the web dark-theme colours, legend-titled rounded panels, the gradient spaced wordmark and a footer listing the screen's keys, and SHALL stay usable at 80×24 by collapsing the left column.

#### Scenario: Narrow terminal
- **WHEN** the terminal is 80×24
- **THEN** no text overlaps or is cut mid-glyph and the focused pane remains usable

### Requirement: TUI progress view
The TUI workspace SHALL offer a Progress view (key `4`) listing, for the scoped project, each agent at work: agent/model, task, state, elapsed time and latest activity line, refreshed from controller events. Enter SHALL open the task or attach to the session. (PRD DW-003; ADR-044)

#### Scenario: Running worker listed
- **WHEN** a task is running under `omniroute/coding-free-fallback` and the person presses `4`
- **THEN** the Progress view lists that model, the task title, `running` and its latest activity

### Requirement: Brand canvas and readable chat colours
On colour terminals the TUI workspace SHALL paint the brand canvas (navy-black) with blue accents, and the chat pane SHALL render the person, the agent, tool calls, file edits and diff lines in distinct colours; NO_COLOR SHALL emit no colour. (ADR-020; DW-021)

#### Scenario: Truecolor dark theme
- **WHEN** the TUI starts on a truecolor dark terminal
- **THEN** the frame background is the brand canvas and focused borders use the blue accent

#### Scenario: Tool call in chat
- **WHEN** a transcript line records a tool call
- **THEN** it renders in the tool colour with its tool name, distinct from agent prose
