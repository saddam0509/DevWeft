## MODIFIED Requirements

### Requirement: Mermaid diagrams sandboxed

Diagram source — however malicious — SHALL never run script, access the DOM, or navigate the page: while no licence-clean renderer is available (ADR-028), fenced diagram blocks SHALL render as inert source code with a visible note, and when rendering returns it SHALL be a non-executing render loaded on demand (never inline markup in the UI origin), all under the unchanged strict CSP. (DW-003, DW-021; ADR-019, ADR-028).

#### Scenario: Malicious diagram cannot run script
- **WHEN** a diagram source contains click handlers, `javascript:` URLs, or script-bearing labels
- **THEN** the diagram renders or fails inertly, no script runs in the UI origin, and the page is not navigated

#### Scenario: Diagram loads only when viewed
- **WHEN** a user opens evidence containing a diagram
- **THEN** the Mermaid library loads on demand for that view only, not in the initial bundle path

### Requirement: Diffs shown in a viewer

Diffs SHALL display in a dedicated viewer that treats file content and patch text as data (no raw HTML interpretation), with changed lines visually distinguished by text/pattern as well as colour; the viewer SHALL be fed by a read-scope `GET /v1/tasks/:id/diff` route returning the latest checkpoint's recorded diff text, or an explicit empty diff for tasks with none. (DW-003, DW-024; ADR-019).

#### Scenario: Diff content with markup stays inert
- **WHEN** a diff hunk contains `<script>` or HTML in added lines
- **THEN** the viewer shows the line as escaped text and executes nothing

## ADDED Requirements

### Requirement: Task diff route over checkpoint state

The API SHALL expose `GET /v1/tasks/:id/diff` at read scope returning `{taskId, diff}` where `diff` is the latest checkpoint's recorded `state.diff` (or `state.patch`) string, empty when the task has no recorded diff, and a 404 error envelope for unknown tasks; the route SHALL be read-only and SHALL never mutate state. (DW-003, DW-024; ADR-018).

#### Scenario: Recorded diff is returned verbatim
- **WHEN** an admitted read-scope client requests the diff of a task whose latest checkpoint recorded diff text
- **THEN** the response carries that text unchanged and the task state is untouched

#### Scenario: No recorded diff is an explicit empty state
- **WHEN** an admitted read-scope client requests the diff of a task with no recorded diff text
- **THEN** the response carries an empty `diff` string (200), so the UI shows an explicit empty state rather than an error

### Requirement: Skill approvals in the UI

The UI SHALL list skill intakes awaiting review and SHALL render approve/reject controls only when the session scopes include `local`, confirming the item (id, origin, licence) before exactly one `POST /v1/skills/:id/commands` request; server refusals SHALL surface via the error envelope with no state claimed changed. (DW-024, DW-022; ADR-018, ADR-024).

#### Scenario: Scoped skill approval confirms before mutating
- **WHEN** a `local`-scoped user activates Approve on a skill intake awaiting review
- **THEN** a confirmation naming the intake is shown first, and confirming sends exactly one approve command

#### Scenario: Unscoped skill approval sends nothing
- **WHEN** the session scopes include neither `local` nor `approve`
- **THEN** no skill approve/reject control is rendered and no mutation is sent

### Requirement: Licence (About) view

The UI SHALL provide an About view listing the third-party notices entries (name, version, licence) identical to `THIRD-PARTY-NOTICES.md`, fetched from the read-scope `GET /v1/about/licences` route and rendered as text; a missing notices file SHALL show an explicit empty state, never fabricated entries. (DW-001; ADR-028).

#### Scenario: Web UI About view lists the notices entries
- **WHEN** the web UI About view is opened with the notices file present
- **THEN** it lists the same entries with name, version and licence as the notices file

#### Scenario: Missing notices file is explicit, not fabricated
- **WHEN** the licences route reports no notices file (501 envelope)
- **THEN** the About view shows an explicit unavailable state with no entries listed

### Requirement: Plugin approvals deferred to M7-02

Plugin approval controls SHALL NOT be offered in this UI slice because no plugin-approval HTTP route exists; the Skills view SHALL carry a visible note naming M7-02 (#61) as the home of plugin approval UX. (DW-024; ADR-019).

#### Scenario: Plugin approval absence is stated, not silent
- **WHEN** a user opens the Skills view
- **THEN** a note states plugin approvals arrive with M7-02 (#61) and no plugin control is rendered
