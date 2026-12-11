## ADDED Requirements

### Requirement: Roles designer in the UI

The Roles view SHALL load `GET /v1/roles` and show each of the six roles with its ordered model chain and rules; chains SHALL be editable by reorder, add and remove, with candidates from discovery and overlay models. (DW-003; ADR-041).

#### Scenario: Roles load with chains and rules
- **WHEN** an admitted user opens Roles and `GET /v1/roles` returns a config
- **THEN** each role shows its chain order, enabled state and rules as inert text

#### Scenario: Chain reorder and edit update the draft
- **WHEN** the user moves a chain entry up or down, adds a picked model, or removes one
- **THEN** the draft chain reflects the new order/membership and the view is dirty until saved

#### Scenario: Keyboard reorder without drag
- **WHEN** a keyboard user activates a chain entry's Move up or Move down control
- **THEN** the entry moves exactly one position with focus retained on a labelled control

### Requirement: Roles live preview

The Roles view SHALL show a live preview from `GET /v1/roles/preview`, debounced after edits and refetched after save, naming the resolved model per role and blocked reasons when none resolves; the pane SHALL state it previews the saved roles. (DW-003; ADR-041).

#### Scenario: Preview names the resolved model per role
- **WHEN** the preview returns an active model for a role
- **THEN** the pane shows that role, the active model and the reason as inert text

#### Scenario: Blocked role shows its reasons
- **WHEN** the preview returns `active: null` for a role with fallback reasons
- **THEN** the pane shows the role as blocked with each member's reasons, never a blank row

### Requirement: Roles save refusal and unsaved guard

Saving SHALL send one `PUT /v1/roles`; a server refusal SHALL be shown verbatim with the draft preserved; unsaved edits SHALL guard section navigation, and reset SHALL restore the saved config. (DW-003, DW-006; ADR-041, ADR-018).

#### Scenario: Human-only refusal is shown, draft kept
- **WHEN** `PUT /v1/roles` returns an error envelope
- **THEN** the server message is shown and the draft edits remain in place, unsaved

#### Scenario: Navigation away with unsaved edits is guarded
- **WHEN** the user selects another section while the roles draft is dirty
- **THEN** an inline guard offers Save or Reset before leaving, and Reset restores the saved chains and rules

### Requirement: Recipes gallery and detail

The Recipes view SHALL list `GET /v1/recipes` as cards (name, tagline, audience, cost class, required items) and show one recipe's detail from `GET /v1/recipes/:id`, with an explicit empty state naming the CLI import path. (DW-003, DW-005; ADR-041).

#### Scenario: Gallery cards render summaries
- **WHEN** an admitted user opens Recipes and the list returns summaries
- **THEN** each card shows name, tagline, audience, cost class and required items as inert text

#### Scenario: Detail shows what the recipe sets up
- **WHEN** the user opens one recipe card
- **THEN** the detail shows its description, requirements, config keys, roles and overlay entries

#### Scenario: Empty gallery names the CLI path
- **WHEN** the recipe list is empty
- **THEN** the view shows a contextual empty state with the import CLI hint, never a blank panel

### Requirement: Recipe plan diff then confirmed apply

Applying a recipe SHALL first render its plan diff from `POST /v1/recipes/:id/plan` (changes, missing items, unverified free models) and, only after confirmation, send one `POST /v1/recipes/:id/apply` with the plan id and overlay choice. (DW-003; ADR-041 decisions 3–4).

#### Scenario: Plan diff is shown before any write
- **WHEN** the user plans a recipe
- **THEN** every planned change, missing item and unverified free model is shown and nothing is applied yet

#### Scenario: Confirmed apply sends plan id once
- **WHEN** the user confirms the shown plan
- **THEN** exactly one apply POST carries the plan id, with `confirmOverlay` true only when ticked

#### Scenario: Stale plan refusal is surfaced
- **WHEN** apply returns an error envelope (expired or unknown plan)
- **THEN** the server message is shown, nothing is claimed applied, and re-planning is offered

### Requirement: Recipe import preview before importing

Importing a recipe SHALL parse the chosen file and preview its summary before sending one `POST /v1/recipes/import`; unparseable files SHALL show an explicit error and send nothing. (DW-003, DW-005; ADR-041).

#### Scenario: File is previewed before import sends
- **WHEN** the user chooses a recipe JSON file
- **THEN** the parsed summary is previewed first, and import sends the recipe only on confirmation

#### Scenario: Unparseable file sends nothing
- **WHEN** the chosen file is not valid JSON
- **THEN** an explicit error names the file problem and no import request is sent

### Requirement: Roles and Recipes views are explicit, inert and accessible

The Roles and Recipes views SHALL render explicit loading, empty (with a CLI hint), error (server message) and success states, inert server text, and labelled keyboard-operable controls with visible focus under reduced motion. (DW-021, DW-022; ADR-041, ADR-019).

#### Scenario: Malicious server text stays inert
- **WHEN** a role chain entry, rule value or recipe field contains `<script>` markup
- **THEN** the text renders escaped as data, no script executes, and no DOM injection occurs

#### Scenario: Failure states are explicit with retry
- **WHEN** a roles or recipes request fails at the network level or with an error envelope
- **THEN** the classified failure and server message show with a retry control, never a blank screen

## MODIFIED Requirements

### Requirement: Views cover control surface

The UI SHALL provide views for dashboard, projects, tasks, the review queue, logs, diffs, evidence, providers and accounts, skills, and doctor, each backed only by the consumed `client-api` and existing capability endpoints (task, provider, skill, doctor, version); sections without a backend yet SHALL show a labelled coming-next placeholder bound to the contract fixtures. (DW-003, DW-024; ADR-019, ADR-041).

#### Scenario: Each view loads its data
- **WHEN** a user navigates to each of the nine views while admitted
- **THEN** the view renders its endpoint data or an explicit empty/error state, never a blank screen

#### Scenario: Doctor view mirrors the CLI doctor capability
- **WHEN** a user opens the doctor view
- **THEN** it shows the `platform` capability doctor checks (paths, ok/warn/fail, outbound destinations) without restating their logic

#### Scenario: Placeholder section renders contract fixture
- **WHEN** a user opens a section with no backend yet (Providers, Roles, Vault, Recipes, Settings)
- **THEN** a coming-next placeholder names the section and shows its contract fixture summary as inert text

#### Scenario: Setup wizard and providers hub load their data
- **WHEN** a user opens the Setup or Providers section while admitted
- **THEN** each renders its endpoint data (discovery, recipes, plugins, roles preview, overlay) or an explicit loading, empty or error state, never a blank screen
