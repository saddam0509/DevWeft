## ADDED Requirements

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
