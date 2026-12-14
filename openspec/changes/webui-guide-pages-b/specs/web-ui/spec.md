## ADDED Requirements

### Requirement: Agent, knowledge and settings pages use the guide's language
The Agents, Roles, Projects, Knowledge and Settings pages SHALL use the brand guide's language: mono muted labels over plain content separated by hairlines instead of boxed cards, plain 13 px tables, state as coloured words, quiet text actions, mono 12 px paths shown home-relative (`~/`), and long model lists collapsed to a count with a disclosure. (DW-021; ADR-041; DESIGN §04/§06).

#### Scenario: Settings General shows paths home-relative
- **WHEN** the doctor reports a config path under the user's home
- **THEN** Settings › General shows it as `~/…` in mono with the full path as a tooltip, and each check as a row with a coloured status word

#### Scenario: Setup collapses model lists
- **WHEN** a detected agent reports forty models
- **THEN** its row reads "40 models" with a Show models disclosure, never the joined list

## MODIFIED Requirements

### Requirement: Every section page carries an area eyebrow
Every section page SHALL show an "AREA / TAB" eyebrow above its content, from the section's area and tab label, rendered once by the shell. No tab SHALL repeat its area's name (Agents › Workers, Providers › Connections, Settings › General); only a single-page area named like its page reads "Workspace" (Projects). Palette entries keep their section names and show "Area / Tab". Overview renders its own heading. (Brand guide §03).

#### Scenario: Grouped section
- **WHEN** the Approvals tab is shown
- **THEN** the eyebrow reads "Tasks & reviews / Approvals" exactly once

#### Scenario: Ungrouped section
- **WHEN** the About tab is shown
- **THEN** the eyebrow reads "Settings / About"

#### Scenario: Renamed first tab
- **WHEN** the Settings section is shown
- **THEN** its tab reads "General", the eyebrow reads "Settings / General", and typing "settings" in the palette still finds it

### Requirement: Agents page shows architect, workers and recent incidents
The Web UI SHALL provide an Agents section showing architect leases, running workers and recent stalls, crashes and escalations, refreshed on the dashboard cadence; when the supervision route answers 501 it SHALL state that supervision is not available on this controller instead of showing empty data.

#### Scenario: Supervision available
- **WHEN** the controller reports running workers and recent incidents
- **THEN** each worker row shows task, role, model, elapsed time and last activity (a dash where the dashboard does not know the task), and each incident shows kind, task, time and reason

#### Scenario: Supervision seam absent
- **WHEN** `GET /v1/supervision` answers 501
- **THEN** the page says supervision is not available on this controller

### Requirement: Roles designer in the UI

The Roles view SHALL load `GET /v1/roles` and show the six roles as one table (role, resolution, active model, budget) whose Edit action expands an inline editor with the ordered model chain and rules; chains SHALL be editable by reorder, add and remove, with candidates from discovery and overlay models. (DW-003; ADR-041).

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

The Roles view SHALL show a live preview from `GET /v1/roles/preview`, debounced after edits and refetched after save, naming the resolved model per role in the table's Active model column and blocked reasons when none resolves; the view SHALL state it previews the saved roles. (DW-003; ADR-041).

#### Scenario: Preview names the resolved model per role
- **WHEN** the preview returns an active model for a role
- **THEN** the role's row shows the active model and the reason as inert text

#### Scenario: Blocked role shows its reasons
- **WHEN** the preview returns `active: null` for a role with fallback reasons
- **THEN** the row reads Blocked with the reason, and its editor lists each member's reasons, never a blank row

### Requirement: Guided setup wizard walks a new user to a working setup

The UI SHALL provide a setup wizard in five steps — Detect (detection tables with rescan), Recipe (plan view, apply only after explicit confirmation), Key (only when a gateway reports `authRequired`), Plugins (ADR-042 offers after a confirm dialog), Done (roles preview) — skippable and resumable from `localStorage` progress that never contains a secret. (DW-003, DW-006; ADR-041 decisions 1–6; ADR-042).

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
