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
- **WHEN** a user opens a section with no backend yet (Providers, Roles, Recipes, Settings)
- **THEN** a coming-next placeholder names the section and shows its contract fixture summary as inert text

### Requirement: Dashboard with fixtures and live detection

The Dashboard view SHALL render live agent cards (motion-animated SVG threads flowing while an agent runs), a task board grouped by state, provider health, free vs paid runs, and recent escalations from `GET /v1/dashboard`; while the route is absent (404) it SHALL render contract fixtures with a visible fixture banner, and when the route returns 200 it SHALL render the live data with no banner. (DW-003, DW-024; ADR-041, ADR-018).

#### Scenario: Fixture banner while the route is absent
- **WHEN** `GET /v1/dashboard` returns 404
- **THEN** the dashboard renders the fixture agents, board, providers and escalations with a visible fixture-data banner

#### Scenario: Live data replaces fixtures without the banner
- **WHEN** `GET /v1/dashboard` returns 200 with dashboard data
- **THEN** the same widgets render the returned data and no fixture banner is shown

## ADDED Requirements

### Requirement: Live dashboard refresh and honest absence

While the route answers 200 the dashboard SHALL refresh on task events over `/v1/events` and every 10 s; only 404 or 501 SHALL show fixtures with the banner, a network failure SHALL show the classified unreachable state, and unknown values SHALL render `—`. (DW-003, DW-024; ADR-041, ADR-018).

#### Scenario: Task event refreshes live data
- **WHEN** an `/v1/events` message carries a task or attempt event
- **THEN** the dashboard reloads `GET /v1/dashboard` without a manual retry

#### Scenario: Ten-second poll refreshes live data
- **WHEN** ten seconds elapse with the dashboard open
- **THEN** the dashboard reloads `GET /v1/dashboard` and shows the latest counts

#### Scenario: 501 shows fixtures with the banner
- **WHEN** `GET /v1/dashboard` returns 501 (unwired seam)
- **THEN** the dashboard renders contract fixtures with the visible fixture-data banner

#### Scenario: Network failure is unreachable, never fixtures
- **WHEN** fetching `GET /v1/dashboard` fails at the network level
- **THEN** the dashboard shows the controller-unreachable state with retry and no fixture data

### Requirement: TokenEconomizer panel

The dashboard SHALL render `dashboard.tokenEconomizer` rows verbatim (project, host, sessions, effective/overhead tokens, facts injected, nudges, tool-prune proposal count) with "proposals are never applied automatically", SHALL never estimate savings, and when absent SHALL show an empty state naming Setup > Agent plugins. (DW-006; ADR-042, ADR-041).

#### Scenario: Rows render verbatim with the propose-only text
- **WHEN** `GET /v1/dashboard` returns tokenEconomizer rows
- **THEN** each row's fields render as returned, the proposal count is shown, and the text "proposals are never applied automatically" is visible with no savings figure

#### Scenario: Absent field shows the calm empty state
- **WHEN** `GET /v1/dashboard` omits `tokenEconomizer` or returns it empty
- **THEN** the panel shows an empty state naming Setup > Agent plugins and the `devweft setup plugins` hint, with no estimated savings

### Requirement: Count-only board states link to Tasks

A board column whose state has a task count but no agent cards SHALL show the count with a "view in Tasks" link filtered to that state, and SHALL show "No tasks in this state." only when the count is zero. (DW-003, DW-024; ADR-041).

#### Scenario: Draft count links instead of claiming empty
- **WHEN** `taskCounts` reports `draft: 2` and no agent cards exist for draft
- **THEN** the column shows `2` with a "view in Tasks" link for the draft state and does not say "No tasks in this state."

#### Scenario: View in Tasks opens the matching state filter
- **WHEN** a user activates "view in Tasks" on a count-only column
- **THEN** the Tasks view opens with that state selected as its filter so only tasks in that state are listed

#### Scenario: Zero count keeps the honest empty text
- **WHEN** a state column has count zero and no agents
- **THEN** the column shows "No tasks in this state."

### Requirement: Vault page over the vault routes

The UI SHALL provide a Vault view backed by `GET /v1/vault/status` and `GET /v1/vault/keys` showing backend kind, locked state, and per-key provider, label, last-4 fingerprint and added time, with explicit loading, empty, error and success states. (DW-006, DW-003; ADR-041, ADR-018).

#### Scenario: Status and keys render from the routes
- **WHEN** an admitted user opens Vault and both routes return 200
- **THEN** the backend kind and locked state show, and each key's provider, label, fingerprint and added time render as metadata only

#### Scenario: Empty vault is contextual with a CLI hint
- **WHEN** `GET /v1/vault/keys` returns an empty list
- **THEN** the view shows "No keys in the vault yet" with the `devweft key add` hint, never a blank screen

#### Scenario: Vault failure shows the server message
- **WHEN** a vault route fails with an error envelope
- **THEN** the view shows the server message with retry where meaningful

### Requirement: Vault mutations never echo a secret

Add, verify, remove, export and import SHALL send exactly one request each through the existing `/v1/` routes (secret and passphrase only in password fields and POST bodies, cleared after send), remove SHALL require confirmation, export/import SHALL require the passphrase field, and no secret or bundle content SHALL be echoed except the export bundle text for saving. (DW-006, DW-022; ADR-041, ADR-018, ADR-033).

#### Scenario: Add sends the secret once and shows last-4 only
- **WHEN** a scoped user submits the add form with a password-field secret
- **THEN** exactly one `POST /v1/vault/keys` carries the secret in its body, the field clears, and the list shows only the returned fingerprint

#### Scenario: Verify sends the key command without a secret
- **WHEN** a scoped user activates Verify on a key
- **THEN** exactly one `POST /v1/vault/keys/:id/commands` with `{command:'verify'}` is sent and the returned result detail is shown

#### Scenario: Remove requires confirmation before DELETE
- **WHEN** a scoped user activates Remove on a key
- **THEN** a confirmation naming the key is shown first, and confirming sends exactly one `DELETE /v1/vault/keys/:id`

#### Scenario: Export requires the passphrase and shows the bundle
- **WHEN** a scoped user submits export with a passphrase
- **THEN** exactly one `POST /v1/vault/export` is sent and only the returned bundle text is shown for saving

#### Scenario: Unscoped session sees the vault read-only
- **WHEN** the session lacks `local` scope
- **THEN** no add, verify, remove, export or import control is rendered and no vault mutation is sent
