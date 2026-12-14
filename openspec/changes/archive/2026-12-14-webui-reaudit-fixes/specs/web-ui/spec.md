## MODIFIED Requirements

### Requirement: Design-token system with checked contrast
The web UI SHALL style itself through semantic CSS custom-property tokens projected from the single canonical `brand.tokens.json` source (R-G01), light and dark themes, with automated WCAG 2.2 AA contrast checks; glass tokens SHALL be tabled at composited ~72% alpha and state SHALL never be colour alone (symbol plus label); every interactive target SHALL be at least 40×40 px on desktop and 44×44 px at 390 px. (DW-022; ADR-041, ADR-019).

#### Scenario: Token pairs meet AA contrast
- **WHEN** the token contrast test runs over the shipped token table
- **THEN** every text pair reports at least 4.5:1 and every non-text/large pair at least 3:1, glass pairs included at their new alphas

#### Scenario: Dark theme is the default, light theme selectable
- **WHEN** the UI loads without a stored preference
- **THEN** the dark theme applies, and the theme toggle switches to the light theme and back

#### Scenario: Wordmark gradient meets AA
- **WHEN** the wordmark gradient stops are checked against each theme's canvas
- **THEN** both the dark (#3B82F6→#22D3EE) and light (#1D4ED8→#0E7490) gradients report at least 4.5:1 at every stop

#### Scenario: Interactive targets meet the size floor
- **WHEN** the audit script scans every reachable control at 1440 px and at 390 px
- **THEN** no enabled control measures below 40×40 px at 1440 px or below 44×44 px at 390 px, including the task row "More actions" menu button, the project "Open project" link, the Knowledge search input and kind filter, and every Workers history timeline row (RD-01…RD-05)

### Requirement: Responsive shell with bottom bar
The app shell SHALL provide a text sidebar with the eight DESIGN §06 areas on wide screens and a bottom bar on phones (≤720 px) holding the first four areas plus a More sheet with the rest, with tables becoming cards on narrow screens; every section SHALL stay keyboard reachable from 360 px to 2560 px without page overflow; at 390 px the Workers timeline SHALL stack its labels inside the panel without sideways scrolling and bottom-bar items SHALL keep 8 px edge padding plus the safe-area inset. (DW-022, DW-024; ADR-041, ADR-019).

#### Scenario: Bottom bar replaces sidebar on phones
- **WHEN** the viewport is 390 px wide
- **THEN** the bottom bar shows Overview, Projects, Tasks & reviews, Agents and More, the sidebar is hidden, both landmarks stay labelled and the page scroll width equals the viewport

#### Scenario: Sidebar collapses on desktop
- **WHEN** the viewport is 1024 px or wider
- **THEN** the sidebar stays a 224 px text list of the eight areas with no collapse control, so no section hides behind an icon rail

#### Scenario: State-history timeline is reachable at 390 px
- **WHEN** the viewport is 390 px wide and Agents › Workers is open
- **THEN** every segment label and the time axis are fully visible after scrolling inside the timeline panel, and the page shows no horizontal overflow

#### Scenario: State-history timeline is readable at 390 px
- **WHEN** the viewport is 390 px wide and Agents › Workers is open
- **THEN** every segment label, row label and the time axis are fully visible with no sideways scrolling inside the timeline panel (WD-01)

#### Scenario: Bottom-bar padding clears the bar edge at 390 px
- **WHEN** the viewport is 390 px wide
- **THEN** each bottom-bar item's padding to the left and right bar edges is at least 8 px and the safe-area inset still applies below the items

### Requirement: Focus is retained across dialogs and view switches
Cancelling or closing a dialog, confirm or inline form SHALL return focus to the invoking control, or to the new view's heading when that control is gone; switching views SHALL move focus to the new view's heading (WCAG 2.4.3), at every viewport including 390 px (DW-022; ADR-041).

#### Scenario: Cancelled inline form returns focus to its opener
- **WHEN** an inline form opened from a control (review confirm, leadership editor, vault key removal) is cancelled
- **THEN** the list re-renders and focus is on the control that opened the form, never on `<body>` (RD-03/WD-17/WD-18)

#### Scenario: Cancelled dialog returns focus to its trigger
- **WHEN** a dialog opened from a control is cancelled or closed (Cancel, Escape, Close)
- **THEN** focus is on the invoking control, never on `<body>`

#### Scenario: View switch focuses the new heading
- **WHEN** a control activates a view switch at 390 px
- **THEN** focus lands on the new view's first heading (`tabIndex=-1`), never on `<body>`

### Requirement: Stale GETs are aborted and de-duplicated
The api client SHALL de-duplicate identical in-flight GETs — including `GET /v1/projects` behind `loadProjects()` — and abort superseded requests for the same resource, so rapid tab/section switching never sends duplicate or racing malformed queries and a stale response never overwrites fresher state. (DW-024; ADR-041).

#### Scenario: Rapid switches send one well-formed GET per resource
- **WHEN** the user switches tabs rapidly at 390 px
- **THEN** each resource is fetched at most once per in-flight window, every query string is well-formed, and no HTTP 400 is produced by the client (WD-19/RD-07)

### Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028)
The Git & GitHub tab SHALL show remote status, SHALL render every approved mutation scope as a checkbox, and SHALL connect, change scopes and disconnect through the remote commands (`POST /v1/remotes`, `POST /v1/remotes/:projectId/commands`); it SHALL never display a token and SHALL state merges to protected branches stay human-approved (ADR-028).

#### Scenario: Connect with chosen scopes
- **WHEN** the user enters a URL, picks scopes and auth method, and confirms connect
- **THEN** the remote status and checked scopes shown are the controller-confirmed record

#### Scenario: Disconnect requires confirmation
- **WHEN** the user chooses Disconnect
- **THEN** a confirmation runs before the disconnect command is sent

#### Scenario: Insufficient scope disables mutation controls
- **WHEN** the session lacks the `local` scope
- **THEN** connect, change-scopes, disconnect, push and onboarding controls are disabled with the reason shown

#### Scenario: No remote configured is a quiet empty state
- **WHEN** `GET /v1/remotes/<project>` answers 404 `not-found`
- **THEN** the tab shows the no-remote empty state with no console error (RD-06)

### Requirement: Agents page shows worker state history
The Agents page SHALL show, for the selected project, a timeline with one row per task and text-labelled state segments, a legend, time ticks, a window selector (6 h, 24 h, 7 d) and a toggleable data table; at narrow widths the timeline SHALL stack so labels stay readable without sideways scrolling, and every row SHALL be at least 40 px tall (44 px at 390 px). Time before a task's first recorded transition SHALL be shown as unknown (DW-022; ADR-041).

#### Scenario: Gap shown as unknown
- **WHEN** a task's first transition in the window is after the window start
- **THEN** the interval before it is an Unknown segment

#### Scenario: No project
- **WHEN** no project is selected
- **THEN** the panel reads "Select a project to see its history."

#### Scenario: Timeline rows are readable targets at 390 px
- **WHEN** the viewport is 390 px wide and Agents › Workers is open
- **THEN** every timeline row measure at least 44 px tall and its label is readable without sideways scrolling the panel (RD-04/WD-01)
