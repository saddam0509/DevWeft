## ADDED Requirements

### Requirement: History route lists task transitions
`GET /v1/history?project=<id>` (read scope) SHALL return `{ generatedAt, transitions }` from stored transition events, oldest first, within `since` (default last 24 h) and `limit` (default 2000, max 10000). A missing `project` SHALL answer 400.

#### Scenario: Transitions listed
- **WHEN** a project has transition events and the route is called with its id
- **THEN** each transition carries id, taskId, from, to, at, attempt and reason

#### Scenario: Project required
- **WHEN** the route is called without `project`
- **THEN** the response is a 400 error envelope

### Requirement: Agents page shows worker state history
The Agents page SHALL show, for the selected project, a timeline with one row per task and text-labelled state segments, a legend, time ticks, a window selector (6 h, 24 h, 7 d) and a toggleable data table. Time before a task's first recorded transition SHALL be shown as unknown.

#### Scenario: Gap shown as unknown
- **WHEN** a task's first transition in the window is after the window start
- **THEN** the interval before it is an Unknown segment

#### Scenario: No project
- **WHEN** no project is selected
- **THEN** the panel reads "Select a project to see its history."
