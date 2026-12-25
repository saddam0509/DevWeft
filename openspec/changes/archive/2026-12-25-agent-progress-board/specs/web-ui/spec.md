## ADDED Requirements

### Requirement: Agent progress board
The web UI SHALL show, for the selected project, one card per agent at work: each leased/running task (agent or model from the lease owner, task title, state, elapsed time, latest transcript line) and each running or waiting live session (agent, model, linked task if any). Cards SHALL link to the task or session. With no agent at work the board SHALL say so in one line and offer the next ready task. (PRD DW-003, DW-021; ADR-044)

#### Scenario: A worker is running
- **WHEN** a task of the selected project is leased by `omniroute/coding-free-fallback`
- **THEN** the Overview shows a card with that model, the task title, state `running`, elapsed time and the latest activity line, linking to the task page

#### Scenario: A live session waits for input
- **WHEN** a live session of the project is `waiting`
- **THEN** its card shows the agent, the word `waiting` and a waiting colour, linking to the session

#### Scenario: Nobody is working
- **WHEN** no task is leased or running and no session is live
- **THEN** the board shows one line saying no agent is working, not an empty grid

## MODIFIED Requirements

### Requirement: Overview matches the brand-guide mock
The Overview SHALL lead with the selected project's name, branch and last refresh (real values only), four state tiles (running, in review, blocked or held, done) with distinct colours that drill into Tasks, the agent progress board, a needs-attention list and recent activity. Widgets without data SHALL be hidden rather than rendered with placeholder dashes. The owner's design review of 2026-12-23 supersedes the brand guide §03 rule that kept live agent cards off the Overview. (PRD DW-021; ADR-020)

#### Scenario: Empty metrics are hidden
- **WHEN** the controller reports no quota headroom and no review queue
- **THEN** no tile or chart for those values is rendered

#### Scenario: Tile drills into Tasks
- **WHEN** a person activates the blocked tile
- **THEN** the Tasks page opens filtered to blocked tasks

#### Scenario: Recovery from a real pause
- **WHEN** `GET /v1/quota` reports a limit-paused account with a future `pausedUntil`
- **THEN** the rail shows that provider and local reset time with "Quota waiting"

#### Scenario: No decorative panels
- **WHEN** the Overview renders
- **THEN** no TokenEconomizer panel and no icon tiles are present; agent cards appear only on the progress board

### Requirement: Overview follows the brand guide layout
The Web UI SHALL open in the dark theme when no theme choice is stored. The Overview SHALL place its side rail (needs attention, architect, recovery, providers) beside the workspace on wide screens and below it at 1100px or less.

#### Scenario: Dark by default
- **WHEN** no theme is stored and the OS prefers light
- **THEN** the Web UI opens dark, and the toggle can still select light

#### Scenario: Flow counts are real
- **WHEN** tasks are running and others await review
- **THEN** the running and in-review tiles carry their real counts, and an unknown count is not shown as zero

### Requirement: Overview metrics come only from real counts
The Overview SHALL show four count tiles — Running, In review, Blocked, Done — counted from the selected project's tasks (`GET /v1/tasks`), or from `taskCounts` of `GET /v1/dashboard` when no project is selected, plus one compact line of the shared `overview` KPIs (review age, first-pass, utilisation, quota headroom, integrations today) rendered verbatim from `GET /v1/dashboard`; a null KPI is left out of the line, never guessed; no series is derived from any tile total; every tile drills into its list. (DW-003, DW-024; ADR-041; UF-10, UF-14)

#### Scenario: Absent state renders unknown
- **WHEN** no task data has loaded for the selected project
- **THEN** each tile shows `—` and no invented number

#### Scenario: Missing state beside real counts is zero
- **WHEN** tasks exist but none awaits review
- **THEN** the In review tile shows 0

#### Scenario: No fabricated trend
- **WHEN** the Overview renders
- **THEN** no tile sparkline is present and no series is derived from any tile total

#### Scenario: Metric drills into Tasks
- **WHEN** the user activates the In review tile
- **THEN** the Tasks view opens filtered to `awaiting-review`

#### Scenario: KPI tiles render the shared view-model verbatim
- **WHEN** `GET /v1/dashboard` returns `overview` with a first-pass fraction and today's integrations, and a null review age
- **THEN** the KPI line shows the fraction with its denominator and today's integrations exactly as reported, and leaves out review age; the TUI reads the same payload

#### Scenario: KPI tile drills into its list
- **WHEN** the user activates the first-pass entry of the KPI line
- **THEN** the review list opens filtered to the tasks behind that number
