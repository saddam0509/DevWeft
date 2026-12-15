# Spec Delta: web-ui

## MODIFIED Requirements

### Requirement: Overview metrics come only from real counts
The Overview SHALL show exactly three count tiles — Verified (verified/total), Running and Review — plus the shared `overview` KPIs (review age, first-pass, utilisation, quota headroom, integrations + trend) rendered verbatim from `GET /v1/dashboard`, never derived in the browser; a null KPI renders `—`; utilisation stays visible (active count, capacity `—` without a probe); no series from any tile total; every tile drills into its list. (DW-003, DW-024; ADR-041; UF-10, UF-14)

#### Scenario: Absent state renders unknown
- **WHEN** `taskCounts` is empty because no task data exists
- **THEN** each tile shows `—` and no invented number

#### Scenario: Missing state beside real counts is zero
- **WHEN** `taskCounts` has counts for some states but no `awaiting-review` key
- **THEN** the Review tile shows 0, because the server omits states that have no tasks

#### Scenario: No fabricated trend
- **WHEN** the Overview renders
- **THEN** no tile sparkline or icon is present, no series is derived from any tile total, and the only trend shown is the server's per-day integration counts

#### Scenario: Metric drills into Tasks
- **WHEN** the user activates the Review tile
- **THEN** the Tasks view opens filtered to `awaiting-review`

#### Scenario: KPI tiles render the shared view-model verbatim
- **WHEN** `GET /v1/dashboard` returns `overview` with a review age, a first-pass fraction, utilisation numbers, headroom rows, and today's integrations with trend
- **THEN** the Overview shows each exactly as reported (fraction with its denominator, `—` for any null member, utilisation as the active count with capacity `—` when no probe reports) and the TUI shows the same values from the same payload

#### Scenario: KPI tile drills into its list
- **WHEN** the user activates the review-age or first-pass tile
- **THEN** the review queue (or the decided reviews) opens filtered to the tasks behind that number

### Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019)

The Projects page SHALL offer "Register project" (reusing the switcher
registration flow) and SHALL open a Project detail page per row with
Overview, Files, Git & GitHub, Onboarding and Danger zone tabs; Overview shows
path, target branch, status, task summary and recent activity (DW-004), and
Files shows the read-only project file tree of the `project-files` capability.

#### Scenario: Row click opens the detail page
- **WHEN** the user clicks a project row or its Open control
- **THEN** the detail page for that project renders with the Overview tab active

#### Scenario: Register project reuses the existing flow
- **WHEN** the user activates "Register project" on the Projects page
- **THEN** the same registration form as the switcher opens and no second implementation exists

#### Scenario: Files tab reachable and keyboard navigable
- **WHEN** a keyboard user tabs to the Files tab and presses Enter, then uses arrow keys and Enter in the tree
- **THEN** the tree expands, a file previews, focus stays visible at every stop, and Escape returns focus to the tab

## ADDED Requirements

### Requirement: Files view is read-only with explicit states
The Files tab SHALL render the `project-files` listing and preview with loading, empty, error, truncated and secret-refused states on every list, git badges as text plus glyph (never colour alone), per-file task/change links that navigate to the task, and an "Open in editor" button that POSTs to `…/files/open` (refusals naming `set editor.command` shown verbatim, no `vscode://` link anywhere); no control on the tab SHALL write a file. (UF-12; DW-003, DW-021, DW-023; ADR-019, ADR-041)

#### Scenario: Empty project directory is explicit
- **WHEN** the project tree has no listable entries
- **THEN** the tab shows the empty state naming the project, not a blank panel

#### Scenario: Secret preview refused in the UI
- **WHEN** the user selects a file whose preview answers `kind: secret`
- **THEN** the pane shows "Preview unavailable — looks like a secret" with the Open-in-editor button and no content

#### Scenario: File link navigates to its task
- **WHEN** the user activates a `touchedBy` task link on a file row
- **THEN** the Tasks view opens on that task, and the change name, when present, is shown beside it
