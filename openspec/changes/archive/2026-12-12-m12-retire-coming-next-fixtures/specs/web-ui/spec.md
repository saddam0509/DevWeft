## MODIFIED Requirements

### Requirement: Views cover control surface

The UI SHALL provide views for dashboard, projects, tasks, the review queue, logs, diffs, evidence, providers and accounts, skills, and doctor, each backed only by the consumed `client-api` and existing capability endpoints (task, provider, skill, doctor, version). Every shipped shell sidebar/palette section id SHALL be a live view; a coming-next placeholder bound to section contract fixtures SHALL NOT ship for providers, roles, recipes, vault, settings, or any other current `SectionId`. Dashboard route-level fixtures on 404/501 for `GET /v1/dashboard` remain allowed and are not a shell-section placeholder. (DW-003, DW-024; ADR-019, ADR-041).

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
