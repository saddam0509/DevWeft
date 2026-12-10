## ADDED Requirements

### Requirement: Built assets served only when present
The controller SHALL serve the built web UI from its dist directory only when that directory exists and contains `index.html`; when absent, non-API paths SHALL keep the existing 404 error-envelope behaviour. (DW-003; ADR-019)

#### Scenario: Built UI loads at the origin
- **WHEN** the dist directory exists and an admitted browser loads `/`
- **THEN** it receives `index.html` and the hashed assets it references

#### Scenario: No build, no change
- **WHEN** the dist directory is absent and an admitted client requests `/`
- **THEN** it receives the existing 404 error envelope, unchanged from API-only behaviour

### Requirement: Static serving behind admission
Static UI responses SHALL run the same consumed `admit()` gate (read scope) as `/v1/` routes: an unadmitted browser SHALL receive only the error envelope, never asset bytes. (DW-003, DW-022; ADR-018, ADR-019)

#### Scenario: Unadmitted browser is refused static content
- **WHEN** a browser without a valid session requests `/` or an asset path
- **THEN** admission refuses with the error envelope and no file content is served

#### Scenario: UI cookie session reaches the SPA
- **WHEN** a browser bootstrapped by the one-time UI cookie flow loads `/`
- **THEN** the SPA is served over that same admitted origin

### Requirement: Strict CSP on static responses
Every static UI response SHALL carry `default-src 'self'`, `script-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, with no inline script/style and no eval permitted. (DW-022, DW-003; ADR-019)

#### Scenario: CSP header blocks inline execution surface
- **WHEN** any static UI response is inspected
- **THEN** its Content-Security-Policy contains the four directives above and no `unsafe-inline` or `unsafe-eval`

#### Scenario: Path traversal refused
- **WHEN** a request path escapes the dist directory (e.g. encoded `..` segments)
- **THEN** the controller refuses with the 404 error envelope and serves no file outside dist

### Requirement: Task views over the existing contract
The UI SHALL list tasks for a project and show one task's status and events, using only existing `client-api` endpoints. (DW-003, DW-024; ADR-019)

#### Scenario: Task list renders endpoint data
- **WHEN** an admitted user opens the task list
- **THEN** it renders the tasks returned by the endpoint, or an explicit empty state

#### Scenario: Task detail shows status and events
- **WHEN** a user opens a task
- **THEN** the detail view shows its status and its events, or an explicit error state

### Requirement: Live logs virtualised over SSE
The logs view SHALL stream from the existing SSE events route and render only a bounded visible window of lines, holding history in memory; scrolling back SHALL keep position when new lines arrive. (DW-003, DW-024; ADR-019)

#### Scenario: Large history renders a bounded window
- **WHEN** 100,000 lines are held in the log store
- **THEN** the rendered window is computed from scroll metrics and stays bounded to the visible slice plus overscan

#### Scenario: Live tail does not yank scroll position
- **WHEN** new lines arrive while the user is scrolled back
- **THEN** the scroll position is preserved and the new-line count is indicated instead

### Requirement: Approvals view with scope gate
The approvals view SHALL list tasks awaiting review and SHALL render an approve control only when the session scopes include `local` or `approve`; confirmation SHALL show the item before exactly one approval request. (DW-024, DW-022; ADR-018, ADR-027)

#### Scenario: No approve control without scope
- **WHEN** the session scopes include neither `local` nor `approve`
- **THEN** no approve control is rendered for any approval item

#### Scenario: Scoped approval confirms before mutating
- **WHEN** a scoped user activates Approve
- **THEN** a confirmation naming the item is shown first, and confirming sends exactly one approval request

### Requirement: Explicit failure and empty states
The UI SHALL render explicit states for controller unreachable, not admitted, and empty collections — never a blank view or perpetual spinner — each with a retry affordance where retry is meaningful. (DW-024, DW-022; ADR-018)

#### Scenario: Controller unreachable is shown with retry
- **WHEN** an API request fails at the network level
- **THEN** the view shows a controller-unreachable message with a retry control

#### Scenario: Not admitted directs to re-bootstrap
- **WHEN** an API request is refused admission (401/403 envelope codes)
- **THEN** the view shows the not-admitted state directing the user to re-run `devweft ui`, with no redirect loop

### Requirement: Inert Markdown rendering
Markdown SHALL render with raw HTML disabled so script tags, handler attributes and raw HTML blocks display as escaped text, and links SHALL keep only http/https hrefs. (DW-003, DW-021; ADR-019)

#### Scenario: Script in Markdown is inert
- **WHEN** Markdown contains `<script>alert(1)</script>` or raw HTML with handlers
- **THEN** the rendered output contains the text escaped, with no script element and no handler attribute

#### Scenario: Unsafe link schemes lose their anchor
- **WHEN** Markdown contains a `javascript:` link
- **THEN** the link text renders without an anchor element; ordinary http/https links render as anchors

### Requirement: Accessibility baseline in initial views
Initial views SHALL provide header/nav/main landmarks, labelled controls, visible focus, keyboard-operable controls, and an `aria-live` region for streamed summaries that never moves focus. (DW-021, DW-003; ADR-019)

#### Scenario: Landmarks and labels present
- **WHEN** any initial view loads
- **THEN** header, navigation and main landmarks, an ordered heading structure, and labels on all controls are present in the markup

#### Scenario: Stream summary announced without focus theft
- **WHEN** SSE events arrive
- **THEN** the summary text updates in the live region and focus is not moved
