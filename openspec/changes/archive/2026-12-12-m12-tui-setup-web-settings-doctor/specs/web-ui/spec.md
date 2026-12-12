# Spec Delta

## MODIFIED Requirements

### Requirement: Views cover control surface

The UI SHALL provide views for dashboard, projects, tasks, the review queue, logs, diffs, evidence, providers and accounts, skills, and doctor, each backed only by the consumed `client-api` and existing capability endpoints (task, provider, skill, doctor, version); sections without a backend yet SHALL show a labelled coming-next placeholder bound to the contract fixtures. (DW-003, DW-024; ADR-019, ADR-041).

#### Scenario: Each view loads its data
- **WHEN** a user navigates to each of the nine views while admitted
- **THEN** the view renders its endpoint data or an explicit empty/error state, never a blank screen

#### Scenario: Doctor view mirrors the CLI doctor capability
- **WHEN** a user opens the doctor view (via Settings)
- **THEN** it shows the `platform` capability doctor checks (paths, ok/warn/fail, outbound destinations) without restating their logic

#### Scenario: Placeholder section renders contract fixture
- **WHEN** a user opens a section with no backend yet
- **THEN** a coming-next placeholder names the section and shows its contract fixture summary as inert text (Settings is live and MUST NOT use this path)

#### Scenario: Setup wizard and providers hub load their data
- **WHEN** a user opens the Setup or Providers section while admitted
- **THEN** each renders its endpoint data (discovery, recipes, plugins, roles preview, overlay) or an explicit loading, empty or error state, never a blank screen

## ADDED Requirements

### Requirement: Settings section is live with doctor

The Settings section SHALL be a live view (not a coming-next placeholder): it SHALL show device summary from discovery when available (or an explicit empty/unavailable state), current project context, and the platform doctor checks/outbound destinations from `GET /v1/doctor`, without offering repository or protected settings mutations. (DW-002, DW-003, DW-024; ADR-019, ADR-028, ADR-032, ADR-041)

#### Scenario: Settings loads doctor checks
- **WHEN** an admitted user opens Settings while the doctor route is present
- **THEN** the view lists each check with ok/warn/fail status and outbound destinations, or an explicit error/empty state — never a blank panel or coming-next fixture

#### Scenario: Settings refuses repository settings mutation
- **WHEN** the user attempts a repository or protected settings change from Settings
- **THEN** no mutation is sent that would change repository settings, and any refused action shows the existing refusal envelope or a clear non-actionable note

#### Scenario: Doctor route missing degrades Settings
- **WHEN** Settings opens and `GET /v1/doctor` answers 404 or is unreachable
- **THEN** Settings still renders device/project context (or empty) and shows an explicit doctor-unavailable state instead of a perpetual spinner

### Requirement: Doctor surface reachable from Settings

The doctor diagnostics required by the control-surface views SHALL be reachable from the Settings section (sidebar/palette `settings`) without a separate coming-next doctor placeholder. (DW-003, DW-024; ADR-019, ADR-041)

#### Scenario: Palette Settings opens doctor-backed view
- **WHEN** the user chooses Settings from the shell or command palette
- **THEN** the live Settings view opens and includes the doctor report region
