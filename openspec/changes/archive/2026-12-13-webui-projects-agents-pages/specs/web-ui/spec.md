## ADDED Requirements

### Requirement: Projects page lists registered projects
The Web UI SHALL provide a Projects section listing each registered project with repository path, target branch, task count and registration time, marking the active project and offering a Switch control that selects it; unknown values SHALL show a dash and an empty registry SHALL show "No projects yet".

#### Scenario: Switching project from the Projects page
- **WHEN** a user activates Switch on a project that is not active
- **THEN** that project becomes the active project exactly as if chosen in the header switcher

#### Scenario: No projects registered
- **WHEN** the registry is empty
- **THEN** the page shows "No projects yet" with the registration path

### Requirement: Agents page shows architect, workers and recent incidents
The Web UI SHALL provide an Agents section showing architect leases, running workers and recent stalls, crashes and escalations, refreshed on the dashboard cadence; when the supervision route answers 501 it SHALL state that supervision is not available on this controller instead of showing empty data.

#### Scenario: Supervision available
- **WHEN** the controller reports running workers and recent incidents
- **THEN** each worker row shows task, attempt, owner, project and last activity, and each incident shows kind, task, time and reason

#### Scenario: Supervision seam absent
- **WHEN** `GET /v1/supervision` answers 501
- **THEN** the page says supervision is not available on this controller

## MODIFIED Requirements

### Requirement: Responsive shell with bottom bar
The app shell SHALL provide a grouped, collapsible sidebar with the fifteen sections
under DESIGN §06 group headings on wide screens and a bottom bar on phones (≤720 px),
with tables becoming cards on narrow screens; every section SHALL remain keyboard
reachable at 360 px and at 2560 px. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Bottom bar replaces sidebar on phones
- **WHEN** the viewport is 390 px wide
- **THEN** the bottom bar is shown with the primary sections and the sidebar is hidden, both landmarks remaining labelled

#### Scenario: Sidebar collapses on desktop
- **WHEN** a desktop user activates the collapse control
- **THEN** the sidebar shrinks to an icon rail and the same sections stay reachable by keyboard

### Requirement: Grouped navigation keeps every route reachable
The shell SHALL present the fifteen sections under DESIGN §06 group headings
(Work, Agents & providers, Knowledge, Activity, Settings) with Overview pinned first and
About pinned last, Projects leading Work and Agents leading Agents & providers; group
headings SHALL NOT hide any section, every section SHALL remain
keyboard reachable in the sidebar, phone More sheet and command palette, and no
existing `SectionId`, route or endpoint SHALL change. (DW-003, DW-021; ADR-019, ADR-041).

#### Scenario: Grouped sidebar reaches every section
- **WHEN** a user tabs through the expanded sidebar
- **THEN** all fifteen sections are reachable as buttons with group headings between them, and the current section carries `aria-current="page"`

#### Scenario: Collapsed rail still labels sections
- **WHEN** the sidebar is collapsed to the icon rail
- **THEN** each button still exposes its section label to assistive technology
