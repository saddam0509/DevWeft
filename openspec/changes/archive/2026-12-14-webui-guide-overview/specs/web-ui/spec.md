## MODIFIED Requirements

### Requirement: Dashboard with fixtures and live detection
The Dashboard (Overview) view SHALL render the stat tiles, dependency flow, workstream table, recent activity and the right rail (Needs attention, current architect, next recovery, providers) from `GET /v1/dashboard`; while the route is absent (404/501) it SHALL render contract fixtures with a visible fixture banner, and on 200 it SHALL render live data with no banner. (DW-003, DW-024; ADR-041).

#### Scenario: Fixture banner while the route is absent
- **WHEN** `GET /v1/dashboard` returns 404
- **THEN** the dashboard renders the fixture counts, providers and escalations with a visible fixture-data banner

#### Scenario: Live data replaces fixtures without the banner
- **WHEN** `GET /v1/dashboard` returns 200 with dashboard data
- **THEN** the same widgets render the returned data and no fixture banner is shown

### Requirement: Overview metrics come only from real counts
The Overview SHALL show exactly three tiles, Verified (verified/total), Running and Review, from `GET /v1/dashboard` `taskCounts`; when `taskCounts` is empty each SHALL render `—`, never a guessed zero; a missing state beside real counts SHALL be 0; no sparkline SHALL be drawn; each tile SHALL drill into Tasks filtered to its state. (DW-003, DW-024, DW-006; ADR-041, ADR-018).

#### Scenario: Absent state renders unknown
- **WHEN** `taskCounts` is empty because no task data exists
- **THEN** each tile shows `—` and no invented number

#### Scenario: Missing state beside real counts is zero
- **WHEN** `taskCounts` has counts for some states but no `awaiting-review` key
- **THEN** the Review tile shows 0, because the server omits states that have no tasks

#### Scenario: No fabricated trend
- **WHEN** the Overview renders
- **THEN** no tile sparkline or icon is present and no series is derived from the tile total

#### Scenario: Metric drills into Tasks
- **WHEN** the user activates the Review tile
- **THEN** the Tasks view opens filtered to `awaiting-review`

### Requirement: One persistent needs-attention entry
The Overview rail SHALL open with a "Needs attention" heading followed by one entry per non-zero count of ready reviews, blocked and failed tasks, each a mono chip (for example "5 reviews ready") that drills into Tasks plus one explanatory sentence; with none it SHALL read "Nothing needs you right now." Blocked SHALL NOT be a tile. (DW-003, DW-024; ADR-041).

#### Scenario: Escalation appears once with its reason
- **WHEN** `recentEscalations` is non-empty and `taskCounts` reports two blocked tasks
- **THEN** the rail shows a "2 blocked" chip and no Blocked tile, and Recent activity lists the escalation once with time, task link and reason

#### Scenario: Quota never claims healthy without telemetry
- **WHEN** a dashboard provider has `healthy: true` but `quotaUsedPct: null`
- **THEN** the providers entry reads "signed in", never "Healthy"

### Requirement: Phone content keeps a readable gutter

At phone widths (<=720px) the main content SHALL have at least `--space-3` horizontal padding on each side plus any safe-area inset, so cards never touch the screen edge. (DW-003, DW-021; ADR-041, ADR-019)

#### Scenario: Overview cards clear the screen edge at 390px

- **WHEN** the viewport is 390px wide and Overview is shown
- **THEN** the leftmost card edge is at least `--space-3` (12px) from the screen edge, with the bottom bar unchanged and the three tiles still side by side

### Requirement: Overview follows the brand guide layout

The Web UI SHALL open in the dark theme when no theme choice is stored. The Overview SHALL show a dependency flow Plan → Implement → Review in which only the stage with work in flight (running, else awaiting review) is highlighted and nodes carry no counts, beside one continuous right rail that moves below the workspace as a three-column grid at 1100px or less and to one column on phones.

#### Scenario: Dark by default

- **WHEN** no theme is stored and the OS prefers light
- **THEN** the Web UI opens dark, and the toggle can still select light

#### Scenario: Flow counts are real

- **WHEN** tasks are running and others await review
- **THEN** only Implement is highlighted, each node's accessible name carries its real count or unknown, and with nothing running or in review no node is highlighted

### Requirement: Overview shows the current architect lease
The Overview rail SHALL show a "Current architect" entry with the selected project's lease (else the first reported) as "holder · epoch N" and a status of Live lease, Lease expired or Vacant from the dashboard `architects` field. When absent or empty it SHALL show "No architect lease" and "Leadership is not configured for this project." and SHALL NOT invent a holder.

#### Scenario: Live lease
- **WHEN** the dashboard reports an architect with a holder and an unexpired lease
- **THEN** the entry shows "holder · epoch N" and "Live lease"

#### Scenario: Older controller
- **WHEN** the dashboard response has no `architects` field
- **THEN** the entry shows "No architect lease"

### Requirement: Overview shows the project workstream
The Overview SHALL show, without a panel or heading, a Task | State | Owner table of the selected project's most recently updated tasks (at most eight; "ID · title" on one line, state as coloured text, owner or "—") with a "View all N tasks" link to Tasks, and SHALL show guidance instead when no project is selected.

#### Scenario: Recent tasks listed
- **WHEN** the selected project has more than eight tasks
- **THEN** the eight most recently updated render, newest first, with "View all N tasks" opening Tasks

#### Scenario: No project selected
- **WHEN** no project is selected
- **THEN** the area reads "Select or register a project to see its tasks."

## ADDED Requirements

### Requirement: Overview matches the brand-guide mock
The Overview SHALL follow the brand guide §03 mock: eyebrow "PROJECT / OVERVIEW" (or "ALL PROJECTS / OVERVIEW"), the title "Development overview", a branch and last-refresh line with real values only, and a rail whose "Next recovery" entry shows the earliest future quota limit-pause reset from `GET /v1/quota` as "provider · time" with "Quota waiting", else "No recovery pending". Live agent cards and the TokenEconomizer panel SHALL NOT appear on the Overview.

#### Scenario: Recovery from a real pause
- **WHEN** `GET /v1/quota` reports a limit-paused account with a future `pausedUntil`
- **THEN** the rail shows that provider and local reset time with "Quota waiting"

#### Scenario: No decorative panels
- **WHEN** the Overview renders
- **THEN** no Live agents or TokenEconomizer panel and no icon tiles are present
