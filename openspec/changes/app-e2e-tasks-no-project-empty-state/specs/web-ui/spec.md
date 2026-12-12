# web-ui Specification Delta

## MODIFIED Requirements

### Requirement: Views cover control surface

The UI SHALL provide views for dashboard, projects, tasks, the review queue, logs, diffs, evidence, providers and accounts, skills, and doctor, each backed only by the consumed `client-api` and existing capability endpoints (task, provider, skill, doctor, version). Every shipped shell sidebar/palette section id SHALL be a live view; a coming-next placeholder bound to section contract fixtures SHALL NOT ship for any current `SectionId`. (DW-003, DW-024; ADR-019, ADR-041). With no project selected, project-scoped views SHALL render their no-project guidance without issuing a project-scoped request. (DW-003, DW-024; ADR-019, ADR-041).

#### Scenario: Each view loads its data
- **WHEN** a user navigates to each of the nine views while admitted
- **THEN** the view renders its endpoint data or an explicit empty/error state, never a blank screen

#### Scenario: Doctor view mirrors the CLI doctor capability
- **WHEN** a user opens the doctor view (via Settings)
- **THEN** it shows the `platform` capability doctor checks (paths, ok/warn/fail, outbound destinations) without restating their logic

#### Scenario: Placeholder section renders contract fixture
- **WHEN** a user opens providers, roles, recipes, vault, or settings
- **THEN** the live view for that section renders and a coming-next placeholder with a section contract fixture summary is NOT shown (those sections are live; the placeholder path is retired)

#### Scenario: Setup wizard and providers hub load their data
- **WHEN** a user opens the Setup or Providers section while admitted
- **THEN** each renders its endpoint data (discovery, recipes, plugins, roles preview, overlay) or an explicit loading, empty or error state, never a blank screen

#### Scenario: Dashboard route fixture is not a section placeholder
- **WHEN** `GET /v1/dashboard` returns 404 or 501
- **THEN** the dashboard may show its route-level fixture banner, and that banner MUST NOT be treated as a shell-section coming-next placeholder

#### Scenario: Tasks with no project selected shows guidance
- **WHEN** a user with no registered project opens the Tasks view
- **THEN** the view renders the no-project empty state with a hint to register a project, issues no `GET /v1/tasks` request, and shows no raw API error text

#### Scenario: Tasks for a selected project still loads
- **WHEN** a project is selected and the user opens Tasks
- **THEN** the view loads that project's tasks (or its empty state) exactly as before
