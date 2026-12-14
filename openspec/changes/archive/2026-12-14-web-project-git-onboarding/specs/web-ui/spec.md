# Spec Delta: web-ui

## ADDED Requirements

### Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019)

The Projects page SHALL offer "Register project" (reusing the switcher
registration flow) and SHALL open a Project detail page per row with
Overview, Git & GitHub, Onboarding and Danger zone tabs; Overview shows
path, target branch, status, task summary and recent activity (DW-004).

#### Scenario: Row click opens the detail page
- **WHEN** the user clicks a project row or its Open control
- **THEN** the detail page for that project renders with the Overview tab active

#### Scenario: Register project reuses the existing flow
- **WHEN** the user activates "Register project" on the Projects page
- **THEN** the same registration form as the switcher opens and no second implementation exists

### Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028)

The Git & GitHub tab SHALL show remote status, SHALL render every
approved mutation scope as a checkbox, and SHALL connect, change scopes
and disconnect through the remote commands (`POST /v1/remotes`,
`POST /v1/remotes/:projectId/commands`); it SHALL never display a token
and SHALL state merges to protected branches stay human-approved (ADR-028).

#### Scenario: Connect with chosen scopes
- **WHEN** the user enters a URL, picks scopes and auth method, and confirms connect
- **THEN** the remote status and checked scopes shown are the controller-confirmed record

#### Scenario: Disconnect requires confirmation
- **WHEN** the user chooses Disconnect
- **THEN** a confirmation runs before the disconnect command is sent

#### Scenario: Insufficient scope disables mutation controls
- **WHEN** the session lacks the `local` scope
- **THEN** connect, change-scopes, disconnect, push and onboarding controls are disabled with the reason shown

### Requirement: Push task branches with preview (DW-014; ADR-028)

The Git & GitHub tab SHALL preview which task branches would be pushed
and to which remote, SHALL confirm before pushing, and SHALL push one
branch per `POST /v1/projects/:id/push` call; a refusal (no remote,
missing scope, protected branch) SHALL surface the envelope text and
push nothing.

#### Scenario: Confirmed push reports each branch outcome
- **WHEN** the user confirms the preview
- **THEN** each branch ends with a reported pushed or refused outcome

#### Scenario: Refusal pushes nothing
- **WHEN** the controller refuses a push (e.g. scope-missing)
- **THEN** the refusal text is shown and no branch is reported pushed

### Requirement: GitHub connect without tokens (DW-014; ADR-028)

The Git & GitHub tab SHALL connect GitHub through
`POST /v1/projects/:id/github` (open PR / read issues), SHALL never
display a token, and SHALL state that merges to protected branches stay
human-approved (ADR-028).

#### Scenario: Open PR reports the URL
- **WHEN** the user opens a pull request for a task branch
- **THEN** the returned PR URL is shown and no token is displayed

#### Scenario: Missing read-issues scope refuses visibly
- **WHEN** the remote lacks the `read-issues` scope
- **THEN** the issues control is disabled with the missing scope named

### Requirement: Onboarding choices (DW-015; ADR-017, ADR-018)

The Onboarding tab SHALL offer scan the repository (`analyse`), import
existing specs or issues (`import`), and skip (`skip`) through
`POST /v1/projects/:id/onboarding`, SHALL show progress and the result
counts, and SHALL surface a scope refusal without creating tasks.

#### Scenario: Analyse reports sync counts
- **WHEN** the user chooses "Scan repository"
- **THEN** the added/updated/removed/skipped counts are shown

#### Scenario: Issue import without scope is refused
- **WHEN** the user imports issues without the `read-issues` scope
- **THEN** the refusal is shown and no tasks are created

### Requirement: Remove project with typed confirmation (DW-004; ADR-017)

The Danger zone SHALL remove the project through `DELETE /v1/projects/:id`
only after the user types the exact project name, SHALL explain that
checkouts and branches on disk are kept, and SHALL return to the
Projects list on success (DW-004).

#### Scenario: Typed name enables removal
- **WHEN** the typed text differs from the project name
- **THEN** the Remove control stays disabled

#### Scenario: Non-empty project removal is refused by the controller
- **WHEN** the project still has non-terminal tasks
- **THEN** the controller's `project-not-empty` text is shown and the row remains
