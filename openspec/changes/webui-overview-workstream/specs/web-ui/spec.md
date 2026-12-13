## ADDED Requirements

### Requirement: Overview shows the project workstream
The Overview SHALL show a Workstream table of the selected project's most recently updated tasks (at most eight: id and title, state, owner or "—", updated time) with a link to the full Tasks view, and SHALL show guidance instead when no project is selected.

#### Scenario: Recent tasks listed
- **WHEN** the selected project has more than eight tasks
- **THEN** the eight most recently updated render, newest first, with "View all N tasks" opening Tasks

#### Scenario: No project selected
- **WHEN** no project is selected
- **THEN** the panel reads "Select or register a project to see its tasks."

## MODIFIED Requirements

### Requirement: Dashboard with fixtures and live detection
The Dashboard (Overview) view SHALL render live agent cards, the project workstream table, provider health with honest signed-in/pause/unknown labels, free vs paid runs and
recent escalations from `GET /v1/dashboard`; while the route is absent (404/501) it
SHALL render contract fixtures with a visible fixture banner, and when the route returns
200 it SHALL render the live data with no banner. Overview metrics SHALL additionally
follow the real-counts requirement above (DW-003, DW-024; ADR-041).

#### Scenario: Fixture banner while the route is absent
- **WHEN** `GET /v1/dashboard` returns 404
- **THEN** the dashboard renders the fixture agents, providers and escalations with a visible fixture-data banner

#### Scenario: Live data replaces fixtures without the banner
- **WHEN** `GET /v1/dashboard` returns 200 with dashboard data
- **THEN** the same widgets render the returned data and no fixture banner is shown

### Requirement: Motion respects reduced-motion

Animations (staggered entry, layout moves and counters) SHALL use spring physics capped at 400 ms for navigation and SHALL be disabled or reduced to instant under `prefers-reduced-motion`; no animation SHALL exceed 400 ms on navigation. (DW-021; ADR-041, ADR-019).

#### Scenario: Reduced motion disables animation
- **WHEN** the user prefers reduced motion and navigates or a list renders
- **THEN** transitions are instant or absent and counters show their final values with no tween

#### Scenario: Navigation animation stays within budget
- **WHEN** navigation animation constants are inspected
- **THEN** every navigation duration is at most 400 ms
