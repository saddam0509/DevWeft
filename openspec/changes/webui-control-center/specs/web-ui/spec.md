# web-ui Delta — Control Center redesign (R-H01 / MM-14)

## ADDED Requirements

### Requirement: Grouped navigation keeps every route reachable
The shell SHALL present the thirteen existing sections under DESIGN §06 group headings
(Work, Agents & providers, Knowledge, Activity, Settings) with Overview pinned first and
About pinned last; group headings SHALL NOT hide any section, every section SHALL remain
keyboard reachable in the sidebar, phone bottom bar and command palette, and no
`SectionId`, route or endpoint SHALL change. (DW-003, DW-021; ADR-019, ADR-041).

#### Scenario: Grouped sidebar reaches every section
- **WHEN** a user tabs through the expanded sidebar
- **THEN** all thirteen sections are reachable as buttons with group headings between them, and the current section carries `aria-current="page"`

#### Scenario: Collapsed rail still labels sections
- **WHEN** the sidebar is collapsed to the icon rail
- **THEN** each button still exposes its section label to assistive technology

### Requirement: Overview metrics come only from real counts
The Overview SHALL show verified tasks, running workers, ready reviews and blocked tasks
sourced from `GET /v1/dashboard` `taskCounts` (fixture mode only behind the existing
fixture banner); a state absent from `taskCounts` SHALL render as unknown (`—`), never a
guessed zero, and no sparkline or chart SHALL be drawn without a real endpoint series —
the fabricated `seedSeries` trend SHALL NOT be rendered. (DW-003, DW-024, DW-006; ADR-041, ADR-018).

#### Scenario: Absent state renders unknown
- **WHEN** `taskCounts` is empty because no task data exists
- **THEN** each metric shows `—` with an "unknown" label and no invented number

#### Scenario: Missing state beside real counts is zero
- **WHEN** `taskCounts` has counts for some states but no `blocked` key
- **THEN** the Blocked metric shows 0, because the server omits states that have no tasks

#### Scenario: No fabricated trend
- **WHEN** the Overview renders
- **THEN** no tile sparkline is present and no series is derived from the tile total

#### Scenario: Metric drills into Tasks
- **WHEN** the user activates the Ready reviews metric
- **THEN** the Tasks view opens filtered to `awaiting-review`

### Requirement: One persistent needs-attention entry
The Overview SHALL surface exactly one "needs attention" panel combining the first-run
setup state, ready-review count, blocked count and the latest escalation (reason +
relative time), all from existing endpoints; an empty panel SHALL read "Nothing needs
attention right now" rather than a blank or optimistic state. (DW-003, DW-024; ADR-041).

#### Scenario: Escalation appears once with its reason
- **WHEN** `recentEscalations` is non-empty
- **THEN** the panel names the latest escalation's task, reason and time, and links to the task

#### Scenario: Quota never claims healthy without telemetry
- **WHEN** a dashboard provider has `healthy: true` but `quotaUsedPct: null`
- **THEN** the label reads "Signed in — no limit pause reported" with a "quota — unknown" line, never "Healthy"

### Requirement: Tasks legend and review-versus-verified honesty
The Tasks view SHALL show a plain-language status legend (symbol + label per DESIGN §03);
the task sheet SHALL state that an `awaiting-review` task is implemented and needs a
review pass before it counts as verified, and SHALL state that merging to a protected
branch remains the human's action in Git. Review, integrate and create behaviour SHALL
not change. (DW-003, DW-024, DW-021; ADR-041, ADR-027).

#### Scenario: Legend precedes the table
- **WHEN** the Tasks view renders tasks
- **THEN** the legend names each state with its symbol and label before the table

#### Scenario: Awaiting-review sheet distinguishes implemented from verified
- **WHEN** a task in `awaiting-review` is opened
- **THEN** the sheet says it is implemented and needs review to be verified, and no verified claim is made

### Requirement: Providers and Setup share the control-center components
Provider rows and setup wizard surfaces SHALL use the shared chip/panel styles; health
badges SHALL pair symbol with label (Reachable / Needs a key / Not reachable / Reviewed
overlay) and SHALL render "quota — unknown" when no percent exists; setup SHALL gloss
gateway, overlay and lease at first use. Existing test, vault and install behaviour
SHALL NOT change. (DW-006, DW-003, DW-021; ADR-041, ADR-042).

#### Scenario: Unknown quota is labelled, not percentaged
- **WHEN** a provider row has no quota percent
- **THEN** the row shows "quota — unknown" and no percentage

#### Scenario: Wizard glosses first-use terms
- **WHEN** the setup wizard renders its step copy
- **THEN** gateway, overlay and lease are explained in plain language at first use

## MODIFIED Requirements

### Requirement: Design-token system with checked contrast
The web UI SHALL style itself through the semantic CSS custom-property tokens projected
from the single canonical `brand.tokens.json` source (R-G01/`brand-design-system`), in
light and dark themes, with an automated contrast check asserting WCAG 2.2 AA ratios for
the text/background pairs used; state SHALL never be conveyed by colour alone (icon plus
label). (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Token pairs meet AA contrast
- **WHEN** the token contrast test runs over the shipped token table
- **THEN** every text pair reports at least 4.5:1 and every non-text/large pair at least 3:1

#### Scenario: Dark theme is the default, light theme selectable
- **WHEN** the UI loads without a stored preference
- **THEN** the dark theme applies, and the theme toggle switches to the light theme and back

### Requirement: Dashboard with fixtures and live detection
The Dashboard (Overview) view SHALL render live agent cards, a task board grouped by
state, provider health with honest signed-in/pause/unknown labels, free vs paid runs and
recent escalations from `GET /v1/dashboard`; while the route is absent (404/501) it
SHALL render contract fixtures with a visible fixture banner, and when the route returns
200 it SHALL render the live data with no banner. Overview metrics SHALL additionally
follow the real-counts requirement above. (DW-003, DW-024; ADR-041, ADR-018).

#### Scenario: Fixture banner while the route is absent
- **WHEN** `GET /v1/dashboard` returns 404
- **THEN** the dashboard renders the fixture agents, board, providers and escalations with a visible fixture-data banner

#### Scenario: Live data replaces fixtures without the banner
- **WHEN** `GET /v1/dashboard` returns 200 with dashboard data
- **THEN** the same widgets render the returned data and no fixture banner is shown

### Requirement: Responsive shell with bottom bar
The app shell SHALL provide a grouped, collapsible sidebar with the thirteen sections
under DESIGN §06 group headings on wide screens and a bottom bar on phones (≤720 px),
with tables becoming cards on narrow screens; every section SHALL remain keyboard
reachable at 360 px and at 2560 px. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Bottom bar replaces sidebar on phones
- **WHEN** the viewport is 390 px wide
- **THEN** the bottom bar is shown with the primary sections and the sidebar is hidden, both landmarks remaining labelled

#### Scenario: Sidebar collapses on desktop
- **WHEN** a desktop user activates the collapse control
- **THEN** the sidebar shrinks to an icon rail and the same sections stay reachable by keyboard
