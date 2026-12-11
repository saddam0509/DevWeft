## MODIFIED Requirements

### Requirement: Views cover control surface

The UI SHALL provide views for dashboard, projects, tasks, the review queue, logs, diffs, evidence, providers and accounts, skills, and doctor, each backed only by the consumed `client-api` and existing capability endpoints; sections without a backend yet SHALL show a labelled coming-next placeholder bound to the contract fixtures. (DW-003, DW-024; ADR-019, ADR-041).

#### Scenario: Each view loads its data
- **WHEN** a user navigates to each of the nine views while admitted
- **THEN** the view renders its endpoint data or an explicit empty/error state, never a blank screen

#### Scenario: Doctor view mirrors the CLI doctor capability
- **WHEN** a user opens the doctor view
- **THEN** it shows the `platform` capability doctor checks (paths, ok/warn/fail, outbound destinations) without restating their logic

#### Scenario: Placeholder section renders contract fixture
- **WHEN** a user opens a section with no backend yet (Roles, Vault, Recipes, Settings)
- **THEN** a coming-next placeholder names the section and shows its contract fixture summary as inert text

#### Scenario: Setup wizard and providers hub load their data
- **WHEN** a user opens the Setup or Providers section while admitted
- **THEN** each renders its endpoint data (discovery, recipes, plugins, roles preview, overlay) or an explicit loading, empty or error state, never a blank screen

## ADDED Requirements

### Requirement: Guided setup wizard walks a new user to a working setup

The UI SHALL provide a setup wizard in five steps — Detect (discovery cards with rescan), Recipe (plan view, apply only after explicit confirmation), Key (only when a gateway reports `authRequired`), Plugins (ADR-042 offers after a confirm dialog), Done (roles preview) — skippable and resumable from `localStorage` progress that never contains a secret. (DW-003, DW-006; ADR-041 decisions 1–6; ADR-042).

#### Scenario: Recipe plan shows changes, missing items and unverified free models before apply
- **WHEN** a user picks a recipe and views its plan
- **THEN** every config/roles/overlay change (from → to), every missing item with its fix, and every unverified-free model is shown, and nothing is applied yet

#### Scenario: Apply is sent only after explicit confirmation with the planned ids
- **WHEN** a scoped user confirms applying a viewed plan
- **THEN** exactly one apply POST is sent carrying that `planId` and the explicit `confirmOverlay` value, and the server refusal (if any) is shown verbatim

#### Scenario: Wizard progress resumes without secrets
- **WHEN** the wizard is reloaded mid-flow
- **THEN** the furthest step, chosen recipe and tested providers are restored from `localStorage`, and no secret value exists in the stored progress

#### Scenario: Done step shows which model each role will use and why any role is blocked
- **WHEN** a user reaches the Done step
- **THEN** the roles preview is rendered per role with its active model, or its blocked reason and fallback reasons as inert text

### Requirement: First-run banner points to the wizard when no usable provider exists

The Dashboard SHALL show a first-run setup banner linking to the wizard when discovery reports no usable provider — no reachable gateway or local server exposing models; an auth-required gateway counts as not usable, and while discovery is loading or failed no banner is shown. (DW-003, DW-006; ADR-041).

#### Scenario: No usable provider shows the banner
- **WHEN** discovery returns no reachable gateway or local server with models (auth-required included)
- **THEN** the dashboard shows the setup banner and its button opens the wizard

#### Scenario: Usable provider hides the banner
- **WHEN** discovery reports a reachable gateway or local server with at least one model and no auth required
- **THEN** no first-run banner is shown on the dashboard

### Requirement: Wizard key step never exposes a secret

When a discovered gateway reports `authRequired`, the wizard SHALL offer a labelled password field that posts the secret once to `POST /v1/vault/keys`, clears the field, and shows only the returned last-4 fingerprint; the secret SHALL never be rendered, logged, stored in progress, or re-sent. A following Test (`POST /v1/providers/:id/test`) SHALL show ok, rejected or unreachable outcomes from the server detail. (DW-006, DW-022; ADR-041 decision 2).

#### Scenario: Key is sent once and shown as last-4 only
- **WHEN** a user saves a key for an auth-required gateway
- **THEN** exactly one vault POST carries the typed secret, the field clears, and only the server fingerprint (last-4) is displayed

#### Scenario: Test outcome distinguishes ok, rejected and unreachable
- **WHEN** a user tests a provider after (or without) saving a key
- **THEN** the result names the outcome — ok with latency, rejected (401/403 detail), or unreachable — from the server response, never from a guess

#### Scenario: Key step is skipped without an auth-required gateway
- **WHEN** discovery reports no gateway with `authRequired: true`
- **THEN** the key step states no key is needed and offers Continue, with no password field rendered

### Requirement: Agent plugin offers disclose changes and install only after consent

The wizard SHALL list `GET /v1/setup/plugins` offers with their licence, summary and disclosed `changes`, and SHALL send an install (`POST /v1/setup/plugins/:id/install` with `{ agent, confirm: true }`) only for the chosen agent after a confirm dialog naming the plugin and agent; the argv commands that ran SHALL be shown verbatim. (DW-005, DW-006; ADR-042).

#### Scenario: Install requires the confirm dialog
- **WHEN** a user activates Install for a plugin and agent
- **THEN** a dialog names the plugin, agent and disclosed changes first, and no install request is sent until it is confirmed

#### Scenario: Confirmed install shows the commands that ran
- **WHEN** a confirmed install returns
- **THEN** the outcome detail and every returned argv array are shown as inert text, and a failure names the failed step without claiming success

### Requirement: Providers hub combines discovery and overlay with health and tests

The Providers hub SHALL list gateways and local servers from discovery with health (reachable/unreachable/unknown) and needs-key badges, reviewed-overlay providers from `GET /v1/overlay`, a per-provider Test button (`POST /v1/providers/:id/test`), and a link to the Vault section; unknown values SHALL render as honest unknowns, never guesses. (DW-003, DW-006; ADR-041).

#### Scenario: Hub rows carry health, needs-key and overlay badges
- **WHEN** the hub loads discovery and overlay
- **THEN** each provider row shows its reachable/needs-key state with icon plus label, and a provider with a matching overlay row is badged reviewed

#### Scenario: Per-provider Test reports the server outcome
- **WHEN** a user activates Test on a hub row
- **THEN** exactly one test POST is sent for that provider and the ok/rejected/unreachable outcome is shown on the row

#### Scenario: Hub empty and error states are contextual
- **WHEN** discovery is empty, unreachable, or refused admission
- **THEN** the hub shows the contextual empty state (with the `devweft setup detect` hint), the classified failure message, or the not-admitted state — never a blank panel

### Requirement: Setup surfaces render explicit states at every width and theme

The wizard and hub SHALL render loading (skeleton), empty (contextual copy with a CLI hint), error (the server message via the classified failure state) and success views; every control SHALL be labelled and keyboard-reachable with visible focus, state SHALL never be colour alone, and layout SHALL hold at 390, 1024 and 1440 px in both themes under `prefers-reduced-motion`. (DW-003, DW-021; ADR-041 decision 1).

#### Scenario: Loading keeps a screen-reader summary
- **WHEN** discovery, recipes, plugins or preview data is loading
- **THEN** skeleton placeholders render while a `role="status"` summary names what is loading

#### Scenario: Keyboard-only wizard completion path
- **WHEN** a keyboard-only user tabs through the wizard steps, confirms a plan, and reaches Done
- **THEN** every control is reachable and operable by keyboard with visible focus, and dialogs trap and restore focus

#### Scenario: Reduced motion leaves the wizard fully operable
- **WHEN** the user prefers reduced motion
- **THEN** step transitions are instant or absent and every control remains operable
