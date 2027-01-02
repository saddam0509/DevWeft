# web-ui Specification

## Purpose
React 19 + Vite SPA served same-origin behind admission, showing projects, tasks, the review queue, logs, diffs, evidence, providers and accounts, skills, and doctor, with strict CSP, inert rendering of untrusted content, virtualised logs, and full accessibility (DW-003, DW-021, DW-024; ADR-019).

## Requirements

### Requirement: Same-origin serving behind admission

The web UI SHALL be built to static assets and served same-origin by the controller behind the consumed `client-api` `admit()` gate (HttpOnly session cookie, `SameSite=Strict`); static assets and API calls SHALL share that admission, and no cross-origin API access is permitted. (DW-003; ADR-018, ADR-019).

#### Scenario: Unadmitted browser is refused
- **WHEN** a browser without a valid session requests the UI or any `/v1/` route
- **THEN** admission refuses with the error envelope and no app shell is served

#### Scenario: Admitted browser loads the SPA
- **WHEN** a browser bootstrapped by `devweft ui` loads the origin
- **THEN** the SPA loads and its API/SSE calls succeed same-origin

### Requirement: Strict CSP

Every web UI response SHALL carry a strict Content-Security-Policy: `default-src 'self'`, no inline script or style, `frame-ancestors 'none'`; a page or payload attempting to violate it SHALL be blocked by the browser with no script execution. (DW-022, DW-003; ADR-019).

#### Scenario: CSP violation is blocked
- **WHEN** rendered content attempts inline script, inline style, or framing of the UI
- **THEN** the browser blocks the violation, no script runs, and the UI remains intact

#### Scenario: External resource load is refused
- **WHEN** a payload references an external script, style, or frame source
- **THEN** the load is blocked under `default-src 'self'` and the content shows as inert text

### Requirement: Views cover control surface

The UI SHALL provide views for dashboard, projects, tasks, the review queue, logs, diffs, evidence, providers and accounts, skills, and doctor, each backed only by the consumed `client-api` and existing capability endpoints. Every shipped shell sidebar/palette section id SHALL be a live view; no coming-next placeholder may ship for a current `SectionId` (DW-003, DW-024; ADR-019, ADR-041).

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

#### Scenario: Dashboard route fixture is not a section placeholder
- **WHEN** `GET /v1/dashboard` returns 404 or 501
- **THEN** the dashboard may show its route-level fixture banner, and that banner MUST NOT be treated as a shell-section coming-next placeholder

#### Scenario: Tasks with no project selected shows guidance
- **WHEN** a user with no registered project opens the Tasks view
- **THEN** the view renders the no-project empty state with a hint to register a project, issues no `GET /v1/tasks` request, and shows no raw API error text

#### Scenario: Tasks for a selected project still loads
- **WHEN** a project is selected and the user opens Tasks
- **THEN** the view loads that project's tasks (or its empty state) exactly as before

### Requirement: Markdown rendered with HTML disabled

Markdown SHALL render with raw HTML disabled: `<script>`, event-handler attributes, and raw HTML blocks in agent or evidence Markdown SHALL display as inert/escaped text and SHALL never reach the DOM as executable markup. (DW-003, DW-021; ADR-019).

#### Scenario: Script in Markdown is inert
- **WHEN** Markdown evidence contains `<script>alert(1)</script>` or raw HTML with handlers
- **THEN** the text is shown inert, no script executes, and no DOM injection occurs

#### Scenario: Ordinary Markdown still reads well
- **WHEN** Markdown contains headings, lists, code fences, and links
- **THEN** it renders readably with links confined to safe schemes (http/https) or shown as text

### Requirement: Mermaid diagrams sandboxed

Diagram source — however malicious — SHALL never run script, access the DOM, or navigate the page: fenced diagram blocks SHALL render as SVG on demand only, under the strict security level with HTML labels disabled, the SVG sanitised before insertion, and the unchanged strict CSP; the diagram source stays available as text and on parse or render error the inert source view with the error message SHALL show. (DW-003, DW-021, DW-025; ADR-019, ADR-028).

#### Scenario: Malicious diagram cannot run script
- **WHEN** a diagram source contains click handlers, `javascript:` URLs, or script-bearing labels
- **THEN** the diagram renders or fails inertly, no script runs in the UI origin, and the page is not navigated

#### Scenario: Diagram loads only when viewed
- **WHEN** a user opens evidence containing a diagram
- **THEN** the Mermaid library loads on demand for that view only, not in the initial bundle path

#### Scenario: Diagram renders to sanitised SVG
- **WHEN** a valid diagram block is viewed
- **THEN** only the sanitised SVG the renderer returns is inserted, following the dark or light theme

#### Scenario: Source stays reachable and editable
- **WHEN** the user toggles View source on a rendered diagram, or a parse or render error occurs
- **THEN** the editable source text shows, with the error message on failure, and no markup from the source reaches the DOM

### Requirement: Diffs shown in a viewer

Diffs SHALL display in a dedicated viewer that treats file content and patch text as data (no raw HTML interpretation), with changed lines distinguished by text/pattern as well as colour; the viewer SHALL be fed by read-scope `GET /v1/tasks/:id/diff`, returning the checkpoint diff, else the task branch git diff, else an explicit empty diff. (DW-003, DW-024; ADR-019).

#### Scenario: Diff content with markup stays inert
- **WHEN** a diff hunk contains `<script>` or HTML in added lines
- **THEN** the viewer shows the line as escaped text and executes nothing

### Requirement: Virtualised logs

The logs view SHALL virtualise rendering so only the visible window of lines is in the DOM; a 100k-line log SHALL remain scrollable and responsive with the full history held in the store. (DW-003, DW-024; ADR-019).

#### Scenario: 100k-line log stays responsive
- **WHEN** a user opens a 100,000-line log
- **THEN** initial render is fast, scrolling does not freeze the UI, and DOM node count stays bounded to the visible window

#### Scenario: Live tail appends without losing position
- **WHEN** new log lines stream in while the user is scrolled back
- **THEN** the view does not yank the scroll position; new lines are indicated without forcing a jump

### Requirement: Accessibility baseline

Every view SHALL provide labelled controls, landmark regions (header/nav/main), live regions (`aria-live`) for streamed content, visible focus, and full keyboard operation (Tab/Shift-Tab, Enter/Space, Escape, Ctrl/Cmd-K) with state never conveyed by colour alone; automated axe-core checks are part of implementation verification. (DW-021, DW-003; ADR-019, ADR-041).

#### Scenario: Keyboard-only task approval path
- **WHEN** a keyboard-only user tabs to the review queue, opens an item, and activates Approve
- **THEN** every step is reachable and operable by keyboard with visible focus at each stop

#### Scenario: Stream announced without focus theft
- **WHEN** a streamed summary updates while focus is on another control
- **THEN** `aria-live` announces summaries without moving focus or interrupting the current control

#### Scenario: Landmarks and labels present
- **WHEN** an automated axe check (or equivalent landmark/label assertion) runs on a shipped view
- **THEN** landmarks, headings in order, and labels on all controls are discoverable (automated check passes)

### Requirement: Premium shell accessibility audit evidence

Wave 9/10 premium surfaces (dashboard, setup wizard, providers hub, vault, roles, recipes, command palette) SHALL meet the Accessibility baseline; an audit evidence folder SHALL record pass/fail per surface for landmarks, labels, keyboard path, contrast tokens and reduced-motion. (DW-021; ADR-041; GitHub #99).

#### Scenario: Premium shell audit evidence
- **WHEN** the M11-02 accessibility audit runs against dashboard, setup wizard, providers, vault, roles, recipes and the command palette
- **THEN** each surface has a recorded pass or fail with remediation for material AA failures before the change is archived

### Requirement: Approval UX with scope gate

Approval actions SHALL display exactly what is being approved (item, diff summary, requester identity) and SHALL require `local` or `approve` scope; a `read`-only session SHALL see approvals refused via the consumed error envelope, with no mutation sent (EXECUTION scenario 8). (DW-024, DW-022; ADR-018, ADR-027).

#### Scenario: Scoped approval confirms then mutates
- **WHEN** a `local`-scoped user clicks Approve on a review item
- **THEN** the confirmation shows the item and diff summary, and confirmation sends exactly one approval

#### Scenario: Unscoped approval refused with envelope
- **WHEN** a `read`-only session attempts approval (direct API call bypassing the button)
- **THEN** the controller returns the error envelope, the UI shows its message, and task state is unchanged

### Requirement: Failure states are explicit

The UI SHALL render explicit states for controller unreachable, not admitted, and stream interruption — never a perpetual spinner or blank view — each with a retry affordance where retry is meaningful. (DW-024, DW-022; ADR-018).

#### Scenario: Controller unreachable shown, not blank
- **WHEN** the controller stops responding while the UI is open
- **THEN** views show a controller-unreachable message with retry, and last-known data is marked stale rather than presented as live

#### Scenario: Session not admitted shown
- **WHEN** the session cookie is revoked or expired and a request fails admission
- **THEN** the UI shows the not-admitted state and directs the user to re-run `devweft ui`, without looping redirects

### Requirement: Untrusted content rule

Agent output, logs, Markdown, diagrams, diffs, and evidence SHALL be rendered as data only: never raw HTML in the DOM, never inline script/style, and always subject to the strict CSP; `redact()` output from upstream SHALL be displayed as received without re-exposing secrets. (DW-022, DW-023; ADR-019).

#### Scenario: Flood of output does not wedge the UI
- **WHEN** a task floods the log stream with 100k lines
- **THEN** the UI stays responsive (virtualised logs), announcements are batched, and no script from the flood executes

#### Scenario: Malicious evidence bundle stays inert
- **WHEN** an evidence item contains Markdown, a diagram, and a diff each carrying script payloads
- **THEN** all three render inertly and the page console shows CSP blocks rather than execution

### Requirement: Built assets served only when present
The controller SHALL serve the built web UI only when a complete asset set is present: the on-disk dist directory when configured and containing `index.html`, or — in the packaged single executable — the web UI assets embedded at build time. When neither source is present, non-API paths SHALL keep the existing 404 error-envelope behaviour. An explicitly configured on-disk dist SHALL take precedence over embedded assets. (DW-003; ADR-019)

#### Scenario: Built UI loads at the origin
- **WHEN** the dist directory exists and an admitted browser loads `/`
- **THEN** it receives `index.html` and the hashed assets it references

#### Scenario: No build, no change
- **WHEN** the dist directory is absent and an admitted client requests `/`
- **THEN** it receives the existing 404 error envelope, unchanged from API-only behaviour

#### Scenario: Packaged UI loads at the origin from embedded assets
- **WHEN** the controller runs in the packaged single executable, no on-disk dist is configured, and an admitted browser loads `/`
- **THEN** it receives the embedded `index.html` and the hashed assets it references, with no dist directory required beside the binary

#### Scenario: Configured dist wins over embedded assets
- **WHEN** an explicit on-disk dist directory is configured and embedded assets are also present
- **THEN** the on-disk dist is served and the embedded set is not consulted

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
The UI SHALL list tasks for a project and show one task's status and events, using only existing `client-api` endpoints, and SHALL show the change link (`changeName`, `specItemId`) with a `tasks.md#<specItemId>` anchor and a clearly visible warning on any migration-era task that has no link. (DW-003, DW-024, DW-004; ADR-019, ADR-036)

#### Scenario: Task list renders endpoint data
- **WHEN** an admitted user opens the task list
- **THEN** it renders the tasks returned by the endpoint, or an explicit empty state

#### Scenario: Task detail shows status and events
- **WHEN** a user opens a task
- **THEN** the detail view shows its status and its events, or an explicit error state

#### Scenario: Linked task shows its change link
- **WHEN** a task has `changeName` and `specItemId`
- **THEN** the list and detail show the change name with a `tasks.md#<specItemId>` anchor to its line

#### Scenario: Standalone task shows a clearly visible warning
- **WHEN** a task has no change link
- **THEN** the list and detail show one clearly visible warning that it belongs to no OpenSpec change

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

Every list and view SHALL render explicit loading, empty and error states (DW-003, DW-024; ADR-019, ADR-041); the empty state SHALL use the shared empty-state pattern (see "Shared empty state with the logo mark"). A failure SHALL offer a working retry where the request is retryable.

#### Scenario: Controller unreachable is shown with retry
- **WHEN** an API request fails at the network level
- **THEN** the view shows a controller-unreachable message with a retry control

#### Scenario: Empty list never renders blank
- **WHEN** a list endpoint returns zero rows for the current filter
- **THEN** the shared empty state renders with the logo mark, one message, and at most one primary action

#### Scenario: Not admitted directs to re-bootstrap
- **WHEN** a request is refused as not admitted
- **THEN** the view directs the user to re-bootstrap instead of showing a retry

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

### Requirement: Task diff route over checkpoint state

The API SHALL expose `GET /v1/tasks/:id/diff` at read scope returning `{taskId, diff, source}`: the latest checkpoint's `state.diff` or `state.patch` string when present, else the task branch git diff, else empty; unknown tasks get a 404 envelope; the route SHALL be read-only. (DW-003, DW-024; ADR-018).

#### Scenario: Recorded diff is returned verbatim
- **WHEN** an admitted read-scope client requests the diff of a task whose latest checkpoint recorded diff text
- **THEN** the response carries that text unchanged with source checkpoint and the task state is untouched

#### Scenario: No recorded diff is an explicit empty state
- **WHEN** neither a checkpoint diff nor a task branch diff exists
- **THEN** the response carries an empty diff string with source none (200), so the UI shows an explicit empty state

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

### Requirement: Plugin approvals in the UI

The UI SHALL list plugin intakes from `GET /v1/plugins` (state, digest, licence), show each detail from `GET /v1/plugins/:id` before any decision, and render approve/reject/revoke only with `local` scope, confirming the item before exactly one command POST. (DW-012, DW-024; ADR-034, ADR-019, ADR-018).

#### Scenario: Scoped plugin approval confirms before mutating
- **WHEN** a `local`-scoped user activates Approve on a plugin intake
- **THEN** a confirmation naming the intake (id, name, digest, status) is shown first, and confirming sends exactly one approve command

#### Scenario: Rapid repeated confirmation sends one request
- **WHEN** the user confirms repeatedly while the decision POST is still in flight
- **THEN** exactly one command POST is sent, Confirm stays disabled until the send settles, and a failed send can be retried

#### Scenario: Approve-only session sees plugins read-only
- **WHEN** the session holds `approve` but not `local` scope (an approve-only remote session)
- **THEN** no plugin approve/reject/revoke control is rendered and no mutation is sent, because the decision endpoint requires `local` scope

#### Scenario: Unscoped plugin approval sends nothing
- **WHEN** the session does not hold `local` scope
- **THEN** no plugin approve/reject/revoke control is rendered and no mutation is sent

#### Scenario: Plugin detail shows declared capabilities and findings
- **WHEN** a user expands a plugin intake in the Plugins view
- **THEN** its declared port, read/write paths, origins, risk, warnings and stored findings are shown as inert text before any decision

### Requirement: Full-network acknowledgement in the UI

When a plugin detail declares network origins (`fullNetwork: true`), the approval confirmation SHALL show the full-network disclosure and SHALL send no approve request until the user explicitly ticks the acknowledgement; the sent command SHALL then carry `acknowledgeFullNetwork: true`, and the server SHALL remain the authority that refuses approval without it. (DW-012, DW-022; ADR-034, ADR-018).

#### Scenario: No acknowledgement, no approve request
- **WHEN** a plugin declares origins and the approver has not ticked the full-network acknowledgement
- **THEN** the Confirm approval control stays disabled, no approve request is sent, and the disclosure text is visible

#### Scenario: Acknowledged approval carries the flag
- **WHEN** the approver ticks the acknowledgement and confirms
- **THEN** exactly one approve command is sent with `acknowledgeFullNetwork: true`

### Requirement: Plugin text rendered inert

Plugin-supplied text in the Plugins view (name, source name, warnings, finding messages, approval text) SHALL render as inert data only — never raw HTML — under the unchanged strict CSP, and the view SHALL show explicit loading, empty and error states on API failure. (DW-022, DW-023; ADR-019).

#### Scenario: Malicious plugin text stays inert
- **WHEN** a plugin name, warning or finding message contains `<script>` or HTML handlers
- **THEN** the text is shown escaped, no script executes, and no DOM injection occurs

#### Scenario: Plugin list failure is explicit, not blank
- **WHEN** `GET /v1/plugins` fails at the network level or with an error envelope
- **THEN** the Plugins view shows the classified failure state with a retry control, never a blank screen

### Requirement: Design-token system with checked contrast

The web UI SHALL style itself through semantic CSS custom-property tokens (dark-first theme with selectable light theme, supplied spacing/radius/motion steps). An automated contrast check SHALL assert WCAG 2.2 AA ratios for every text/background pair used in both themes, including status tints after mixing. State SHALL never be conveyed by colour alone (icon plus label). (DW-003; ADR-041, ADR-019)

#### Scenario: Token pairs meet AA contrast
- **WHEN** the token contrast test runs over the shipped token table (now covering the shared brand pairs)
- **THEN** every text pair reports at least 4.5:1 and every non-text/large pair at least 3:1 in both dark and light themes

#### Scenario: Dark theme is the default, light theme selectable
- **WHEN** the UI loads without a stored preference
- **THEN** the dark theme applies, and the theme toggle switches to the light theme and back

### Requirement: Web-ui tokens derive from the canonical brand token source

The web UI tokens SHALL be generated from or mechanically checked against the single canonical brand token source shared with the website and TUI (supplied Midnight/Electric/Cyan/Teal/Violet/Frost primitives), with glass surfaces only where their composite still passes contrast. (DW-021; ADR-036)

#### Scenario: Token drift fails the check

- **WHEN** a shipped CSS token value differs from the canonical shared source
- **THEN** the parity/contrast check fails deterministically and names the drifting token

#### Scenario: Glass composite still passes

- **WHEN** text renders on a translucent glass panel over the shared canvas
- **THEN** the effective composite pair is present in the contrast table and meets its AA ratio

#### Scenario: Wordmark gradient meets AA
- **WHEN** the wordmark gradient stops are checked against each theme's canvas
- **THEN** both the dark (#3B82F6→#22D3EE) and light (#1D4ED8→#0E7490) gradients report at least 4.5:1 at every stop

#### Scenario: Interactive targets meet the size floor
- **WHEN** the audit script scans every reachable control at 1440 px and at 390 px
- **THEN** no enabled control measures below 40×40 px at 1440 px or below 44×44 px at 390 px (WD-03…WD-14, WD-16)

### Requirement: Responsive shell with bottom bar
The app shell SHALL show the DESIGN §06 areas in a text sidebar on wide screens and, on phones (≤720 px), a bottom bar with the first four plus a More sheet, tables becoming cards; every section SHALL stay keyboard reachable from 360 px to 2560 px without page overflow; at 390 px the Workers timeline SHALL stack its labels inside the panel without sideways scrolling and bottom-bar items SHALL keep 8 px edge padding plus the safe-area inset. (DW-022, DW-024; ADR-041, ADR-019).

#### Scenario: Bottom bar replaces sidebar on phones
- **WHEN** the viewport is 390 px wide
- **THEN** the bottom bar shows Overview, Projects, Tasks & reviews, Agents and More, the sidebar is hidden, both landmarks stay labelled and the page scroll width equals the viewport

#### Scenario: Sidebar collapses on desktop
- **WHEN** the viewport is 1024 px or wider
- **THEN** the sidebar stays a 224 px text list of the eight areas with no collapse control, so no section hides behind an icon rail

#### Scenario: State-history timeline is reachable at 390 px
- **WHEN** the viewport is 390 px wide and Agents › Workers is open
- **THEN** every segment label and the time axis are fully visible after scrolling inside the timeline panel, and the page shows no horizontal overflow

#### Scenario: State-history timeline is readable at 390 px
- **WHEN** the viewport is 390 px wide and Agents › Workers is open
- **THEN** every segment label, row label and the time axis are fully visible with no sideways scrolling inside the timeline panel (WD-01)

#### Scenario: Bottom-bar padding clears the bar edge at 390 px
- **WHEN** the viewport is 390 px wide
- **THEN** each bottom-bar item's padding to the left and right bar edges is at least 8 px and the safe-area inset still applies below the items

### Requirement: Phone bottom-bar content clearance

On phone viewports the scrolling main content and the root scroller's scroll padding SHALL each reserve at least the fixed bottom bar's height plus any safe-area inset, so no content in any section (primary or More) is obscured by the bar. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Last Settings content clears the bottom bar at 390 px
- **WHEN** the viewport is 390 px wide, Settings is opened via More, and the page is scrolled to the bottom
- **THEN** the final Settings content (the read-only note) sits fully above the fixed bottom bar with no overlap

#### Scenario: Focus-scrolled control is not obscured
- **WHEN** a control in a More-sheet section (e.g. Providers) receives keyboard focus at a 390 px viewport and the browser scrolls it into view
- **THEN** the control's bottom edge is at or above the fixed bottom bar's top edge

### Requirement: Command palette

`Ctrl/Cmd-K` SHALL open a command palette (modal dialog with focus trap) that navigates sections, searches tasks by id/title, and runs actions (theme toggle, retry), operable entirely by keyboard with arrow keys, Enter, and Escape; reduced-motion SHALL leave it fully functional. (DW-003, DW-021; ADR-041, ADR-019). Pressing `/` outside a text field SHALL open the same dialog in global-search mode (see "Global search dialog").

#### Scenario: Palette opens on shortcut and navigates
- **WHEN** the user presses Ctrl/Cmd-K and selects a section with Enter
- **THEN** the palette closes and that section is shown with focus managed into the dialog correctly

#### Scenario: Palette searches tasks client-side
- **WHEN** the user types a task id fragment in the palette after tasks have loaded
- **THEN** matching tasks are listed and selecting one opens the Tasks view on that task

#### Scenario: Slash opens the palette in search mode
- **WHEN** focus is not in a text field and the user presses `/`
- **THEN** the palette opens with the search field focused and no character typed into any underlying input

### Requirement: Motion respects reduced-motion
Animations SHALL use DESIGN §09 durations (fast 120, normal 180, panel 240, reveal 320 ms), easing `cubic-bezier(.2,.8,.2,1)`, transform/opacity only; under `prefers-reduced-motion` durations SHALL be 0 and no pulse/shimmer/dash SHALL run; rows SHALL animate once on mount only, never on SSE refresh. (DW-021; ADR-041, ADR-019).

#### Scenario: Reduced motion disables animation
- **WHEN** the user prefers reduced motion and navigates or a list renders
- **THEN** transitions are instant or absent, counters show their final values with no tween, and the stylesheet zeroes animation durations

#### Scenario: Navigation animation stays within budget
- **WHEN** navigation animation constants are inspected
- **THEN** every navigation duration is at most 400 ms and the four §09 tokens are 120/180/240/320 ms

### Requirement: Dashboard with fixtures and live detection
The Dashboard (Overview) view SHALL render the stat tiles, dependency flow, workstream table, recent activity and the right rail (Needs attention, current architect, next recovery, providers) from `GET /v1/dashboard`; while the route is absent (404/501) it SHALL render contract fixtures with a visible fixture banner, and on 200 it SHALL render live data with no banner. (DW-003, DW-024; ADR-041).

#### Scenario: Fixture banner while the route is absent
- **WHEN** `GET /v1/dashboard` returns 404
- **THEN** the dashboard renders the fixture counts, providers and escalations with a visible fixture-data banner

#### Scenario: Live data replaces fixtures without the banner
- **WHEN** `GET /v1/dashboard` returns 200 with dashboard data
- **THEN** the same widgets render the returned data and no fixture banner is shown

### Requirement: Premium shell chrome
The top bar SHALL show the brand lockup — cropped D icon at 28px before the live-text wordmark (“Dev” solid, “Weft” gradient) inside the page heading — plus project switcher, connection pill and theme toggle; favicon SHALL be the cropped icon; outcomes SHALL appear as toasts with live announcements; loading SHALL use shimmer skeletons keeping `role="status"` summaries. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Connection pill reflects controller reachability
- **WHEN** a fetch fails at the network level
- **THEN** the pill shows the unreachable state with an icon and label, and recovers when a fetch succeeds

#### Scenario: Brand lockup in the top bar
- **WHEN** any section renders at desktop width
- **THEN** the top bar shows the icon image immediately before the wordmark text, and the document favicon resolves to the cropped icon

#### Scenario: Skeleton keeps the live summary
- **WHEN** a view loads its data
- **THEN** shimmering skeleton placeholder blocks render while the existing status summary text remains available to assistive technology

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
- **THEN** the view shows "No keys in the vault yet" with a hint naming the Add a key action (web-only-journey: not a CLI command), never a blank screen

#### Scenario: Vault failure shows the server message
- **WHEN** a vault route fails with an error envelope
- **THEN** the view shows the server message with retry where meaningful

### Requirement: Vault mutations never echo a secret

Add, verify, remove, export and import SHALL send exactly one request each through the existing `/v1/` routes (secret and passphrase only in password fields and POST bodies, cleared after send), remove SHALL require confirmation, export/import SHALL require the passphrase field, and no secret or bundle content SHALL be echoed except the export bundle text for saving; a provider created with a key SHALL store only the returned key id. (DW-006, DW-022; ADR-041, ADR-018; UF-07).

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

#### Scenario: Provider creation stores a key id, never the secret

- **WHEN** a human creates a provider in the dialog with a password-field key
- **THEN** exactly one vault POST carries the secret, the field clears, and the provider record holds only the returned key id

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

The Providers hub SHALL list gateways and local servers from discovery with health (reachable/unreachable/unknown) and needs-key badges, reviewed-overlay providers from `GET /v1/overlay`, a per-provider Test button (`POST /v1/providers/:id/test`), registered provider and agent records from `GET /v1/providers` and `GET /v1/agents`, and a link to the Vault section; unknown values SHALL render as honest unknowns, never guesses. (DW-003, DW-006; ADR-041; UF-07, UF-08)

#### Scenario: Hub rows carry health, needs-key and overlay badges
- **WHEN** the hub loads discovery and overlay
- **THEN** each provider row shows its reachable/needs-key state with icon plus label, and a provider with a matching overlay row is badged reviewed

#### Scenario: Per-provider Test reports the server outcome
- **WHEN** a user activates Test on a hub row
- **THEN** exactly one test POST is sent for that provider and the ok/rejected/unreachable outcome is shown on the row

#### Scenario: Hub empty and error states are contextual
- **WHEN** discovery is empty, unreachable, or refused admission
- **THEN** the hub shows the contextual empty state (with the `devweft setup detect` hint), the classified failure message, or the not-admitted state — never a blank panel

#### Scenario: Registered records render beside discovered rows

- **WHEN** registered providers and agents exist alongside discovered gateways
- **THEN** each registered record shows kind, enabled state (icon plus label) and its probe health, and discovered rows are unchanged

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

### Requirement: Learning panels in task and failure views

When admitted and the learning layer is on, the web UI SHALL show learning content from `GET /v1/learning/explanations` and `GET /v1/learning/project/:projectId/aids` inside the existing task/diff and failure views: a labelled explanation (or an explicit empty state), Git command equivalent text for the relevant action, and a debug checklist offer for a failed check; when learning is off or the routes return 501 without a seam, those panels SHALL be omitted. (DW-003, DW-021; ADR-019, ADR-041)

#### Scenario: Explanation label on a completed task

- **WHEN** learning is on and `GET /v1/learning/explanations` returns an explanation for the open task
- **THEN** the task/diff view shows the generated label and a link to the same task and diff

#### Scenario: Git aid on a Git action surface

- **WHEN** learning is on and aids include a Git command equivalent for the action being shown
- **THEN** the view shows that command text as inert labelled help

#### Scenario: Checklist on failed check

- **WHEN** learning is on and a failed check is shown with a checklist from aids
- **THEN** the failure view offers that checklist without changing task state

#### Scenario: Learning off omits panels

- **WHEN** aids report learning off, or learning routes return 501
- **THEN** the task and failure views show no learning panels

### Requirement: New task flow with templates

The Tasks view SHALL offer a New-task control that opens a dialog to pick a bundled template (or blank), edit title/objective/acceptance/id, and create a draft via `POST /v1/tasks` under local scope. (DW-003, DW-021, DW-024; ADR-041, ADR-019, ADR-018).

#### Scenario: Template pick pre-fills the form

- **WHEN** the user opens New task and selects the `bugfix` template
- **THEN** objective and acceptance fields show that template’s scaffolds and remain editable

#### Scenario: Successful create closes and lists the draft

- **WHEN** the user submits a complete New-task form and the controller returns the created draft
- **THEN** the dialog closes, the Tasks list includes the new task, and no second create is sent

#### Scenario: Create refusal keeps the draft edits

- **WHEN** `POST /v1/tasks` returns an error envelope
- **THEN** the message is shown and the user’s edited fields remain in the dialog

### Requirement: New task dialog accessibility

The New-task dialog SHALL meet the Accessibility baseline: labelled fields, Escape closes, focus trap while open, and visible focus. (DW-021; ADR-041, ADR-019).

#### Scenario: Escape closes without creating

- **WHEN** the New-task dialog is open and the user presses Escape
- **THEN** the dialog closes and no `POST /v1/tasks` is sent

### Requirement: TokenEconomizer empty state opens Setup Agent plugins

When TokenEconomizer measurements are absent, the dashboard panel SHALL offer a control labelled to open Setup > Agent plugins that switches the shell to the Setup section and presents the Agent plugins wizard step. A CLI hint MAY remain. A dead in-page hash that does not change section SHALL NOT be the sole action. (DW-006, DW-003, DW-021; ADR-041, ADR-042).

#### Scenario: Empty-state control opens the plugins step

- **WHEN** the TokenEconomizer panel has no reporting rows and the user activates “Setup > Agent plugins”
- **THEN** the shell shows the Setup section on the Agent plugins step (or equivalent labelled step) without requiring a separate nav click

### Requirement: Skip link to main content

The premium shell SHALL provide a skip link as an early focusable control that moves focus to the main content landmark. The main landmark SHALL expose a stable id targeted by that link. (DW-021; ADR-019, ADR-041; WCAG 2.2 Bypass Blocks).

#### Scenario: Skip link targets main

- **WHEN** a keyboard user tabs to the skip link and activates it
- **THEN** focus moves to the element identified as main content (`#main-content` or the documented equivalent id on `<main>`)

### Requirement: Web project registration uses the controller

The web shell SHALL offer an authorised project registration action and select a project only after controller confirmation. Refusals SHALL preserve entered non-secret fields and show a useful error (DW-003, ADR-019, ADR-041).

#### Scenario: First web project is registered

- **WHEN** an authorised user submits valid project metadata
- **THEN** the controller registers the project and the shell selects its returned ID

#### Scenario: Registration is refused

- **WHEN** the controller rejects the request
- **THEN** the shell shows the error and does not select an unknown ID

### Requirement: Review controls reflect supported actions

Web and terminal clients SHALL expose supported local review verdicts and eligible local integration to authorised users with explicit confirmation; with auto-integrate on, the pass confirmation also confirms integration. Protected merge SHALL remain fenced and SHALL be clearly distinguished from local integration (ADR-019, ADR-020, ADR-028, ADR-041).

#### Scenario: Human submits a local review

- **WHEN** an authorised user confirms a review verdict
- **THEN** the client sends one supported command and shows the actual result

#### Scenario: Protected merge is unavailable

- **WHEN** protected merge cannot be authorised
- **THEN** the client communicates that boundary without sending an invalid approval command

#### Scenario: One confirmation covers pass and integration

- **WHEN** auto-integrate is on and an authorised user confirms a pass
- **THEN** the client sends one review command and shows the integration result

### Requirement: Settings section is live with doctor

The Settings section SHALL be a live view (not a coming-next placeholder): it SHALL show device summary from discovery when available (or an explicit empty/unavailable state), current project context, and the platform doctor checks/outbound destinations from `GET /v1/doctor`, without offering repository or protected settings mutations; the per-project auto-integrate control is allowed. (DW-002, DW-003, DW-024; ADR-019, ADR-028, ADR-032, ADR-041)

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

### Requirement: Embedded assets carry the static-serving guarantees
Embedded web UI assets SHALL be served under exactly the same guarantees as on-disk assets: the consumed `admit()` gate at read scope before any byte is revealed, the strict CSP on every response, GET/HEAD only, the SPA fallback for extensionless paths, the immutable caching of hashed assets and no-cache for `index.html`, and refusal of any path that would escape the embedded set. (DW-003; DW-022; ADR-018; ADR-019)

#### Scenario: Unadmitted browser is refused embedded content
- **WHEN** a browser without a valid session requests `/` or an embedded asset path from the packaged executable
- **THEN** admission refuses with the error envelope and no asset bytes are served

#### Scenario: Embedded responses carry the strict CSP
- **WHEN** any embedded static response is inspected on the packaged executable
- **THEN** its Content-Security-Policy contains `default-src 'self'`, `script-src 'self'`, `connect-src 'self'` and `frame-ancestors 'none'`, with no `unsafe-inline` or `unsafe-eval`

#### Scenario: Path escaping the embedded set is refused
- **WHEN** a request path escapes the embedded asset set (e.g. encoded `..` segments) against the packaged executable
- **THEN** the controller refuses with the 404 error envelope and serves no bytes

#### Scenario: Missing embedded asset keeps the envelope
- **WHEN** an admitted client requests an asset path with a filename extension that is not in the embedded set
- **THEN** it receives the 404 error envelope, while an extensionless path still receives the embedded `index.html` shell

### Requirement: Source mode is unchanged by embedding
Source and npm runs SHALL serve the on-disk dist exactly as before and SHALL NOT require, consult, or fail on the absence of embedded assets; embedding is active only inside the packaged single executable. (DW-003; ADR-019; ADR-020)

#### Scenario: npm mode without a dist still answers the envelope
- **WHEN** the controller runs under npm with no dist directory present
- **THEN** `GET /` returns the existing 404 error envelope and startup is unaffected

#### Scenario: Packaged without assets does not break startup
- **WHEN** the packaged executable carries no embedded web assets and starts `serve`
- **THEN** it binds its listener and answers the authenticated API normally, with static serving disabled

### Requirement: Grouped navigation keeps every route reachable
The shell SHALL present the fifteen sections inside eight areas — Overview, Projects, Tasks & reviews, Agents, Providers, Knowledge, Activity, Settings — and an area with several sections SHALL show them as tabs. Every section SHALL stay reachable from sidebar plus tab, phone bar or More sheet, and the command palette, and no `SectionId`, route or endpoint SHALL change. (DW-003, DW-021; ADR-019, ADR-041).

#### Scenario: Grouped sidebar reaches every section
- **WHEN** a user picks "Vault" in the command palette, or Providers in the sidebar and then the Keys tab
- **THEN** the Providers area is selected (`aria-current="page"`) and the Keys tab carries `aria-current="page"`; single-section areas such as Activity show no tab strip

#### Scenario: Collapsed rail still labels sections
- **WHEN** an assistive-technology user reaches the sidebar or a tab strip
- **THEN** each area and tab is a button whose visible text is its label, inside a labelled nav

### Requirement: Overview metrics come only from real counts
The Overview SHALL show four count tiles — Running, In review, Blocked, Done — counted from the selected project's tasks (`GET /v1/tasks`), or from `taskCounts` of `GET /v1/dashboard` when no project is selected, plus one compact line of the shared `overview` KPIs rendered verbatim from `GET /v1/dashboard`. A null KPI is left out, never guessed; no series is derived from a tile total; every tile drills into its list. (DW-003, DW-024; ADR-041; UF-10, UF-14)

#### Scenario: Absent state renders unknown
- **WHEN** no task data has loaded for the selected project
- **THEN** each tile shows `—` and no invented number

#### Scenario: Missing state beside real counts is zero
- **WHEN** tasks exist but none awaits review
- **THEN** the In review tile shows 0

#### Scenario: No fabricated trend
- **WHEN** the Overview renders
- **THEN** no tile sparkline is present and no series is derived from any tile total

#### Scenario: Metric drills into Tasks
- **WHEN** the user activates the In review tile
- **THEN** the Tasks view opens filtered to `awaiting-review`

#### Scenario: KPI tiles render the shared view-model verbatim
- **WHEN** `GET /v1/dashboard` returns `overview` with a first-pass fraction and today's integrations, and a null review age
- **THEN** the KPI line shows the fraction with its denominator and today's integrations exactly as reported, and leaves out review age; the TUI reads the same payload

#### Scenario: KPI tile drills into its list
- **WHEN** the user activates the first-pass entry of the KPI line
- **THEN** the review list opens filtered to the tasks behind that number

### Requirement: One persistent needs-attention entry
The Overview rail SHALL open with a "Needs attention" heading followed by one entry per non-zero count of ready reviews, blocked and failed tasks, each a mono chip (for example "5 reviews ready") that drills into Tasks plus one explanatory sentence; with none it SHALL read "Nothing needs you right now." Blocked SHALL NOT be a tile. (DW-003, DW-024; ADR-041).

#### Scenario: Escalation appears once with its reason
- **WHEN** `recentEscalations` is non-empty and `taskCounts` reports two blocked tasks
- **THEN** the rail shows a "2 blocked" chip and no Blocked tile, and Recent activity lists the escalation once with time, task link and reason

#### Scenario: Quota never claims healthy without telemetry
- **WHEN** a dashboard provider has `healthy: true` but `quotaUsedPct: null`
- **THEN** the providers entry reads "signed in", never "Healthy"

### Requirement: Providers and Setup share the control-center components
Provider rows and setup wizard surfaces SHALL use the shared guide styles; health
states SHALL pair symbol with label (Reachable / Needs a key / Not reachable / Reviewed
overlay) and the Quota column SHALL read "unknown" (named "quota — unknown") when no percent exists; setup SHALL gloss
gateway, overlay and lease at first use. Existing test, vault and install behaviour
SHALL NOT change. (DW-006, DW-003, DW-021; ADR-041, ADR-042).

#### Scenario: Unknown quota is labelled, not percentaged
- **WHEN** a provider row has no quota percent
- **THEN** the Quota cell shows "unknown", named "quota — unknown", and no percentage

#### Scenario: Wizard glosses first-use terms
- **WHEN** the setup wizard renders its step copy
- **THEN** gateway, overlay and lease are explained in plain language at first use

### Requirement: Phone content keeps a readable gutter

At phone widths (<=720px) the main content SHALL have at least `--space-3` horizontal padding on each side plus any safe-area inset, so cards never touch the screen edge. (DW-003, DW-021; ADR-041, ADR-019)

#### Scenario: Overview cards clear the screen edge at 390px

- **WHEN** the viewport is 390px wide and Overview is shown
- **THEN** the leftmost card edge is at least `--space-3` (12px) from the screen edge, with the bottom bar unchanged and the three tiles still side by side

### Requirement: Overview follows the brand guide layout
The Web UI SHALL open in the dark theme when no theme choice is stored. The Overview SHALL place its side rail (needs attention, architect, recovery, providers) beside the workspace on wide screens and below it at 1100px or less.

#### Scenario: Dark by default
- **WHEN** no theme is stored and the OS prefers light
- **THEN** the Web UI opens dark, and the toggle can still select light

#### Scenario: Flow counts are real
- **WHEN** tasks are running and others await review
- **THEN** the running and in-review tiles carry their real counts, and an unknown count is not shown as zero

### Requirement: Overview shows the current architect lease
The Overview rail SHALL show a "Current architect" entry with the selected project's lease (else the first reported) as "holder · epoch N" and a status of Live lease, Lease expired or Vacant from the dashboard `architects` field. When absent or empty it SHALL show "No architect lease" and "Leadership is not configured for this project." and SHALL NOT invent a holder.

#### Scenario: Live lease
- **WHEN** the dashboard reports an architect with a holder and an unexpired lease
- **THEN** the entry shows "holder · epoch N" and "Live lease"

#### Scenario: Older controller
- **WHEN** the dashboard response has no `architects` field
- **THEN** the entry shows "No architect lease"

### Requirement: Tasks table follows the brand guide
The Tasks table SHALL show the columns ID, Title, State, Owner, Attempt and Updated with one line per task at 1280px and wider; Title SHALL be truncated with the full text in a `title` attribute, and Owner SHALL come from the current lease owner and read "—" (aria-label "no owner") when none is known, never a guess. (MM-14; DESIGN §06).

#### Scenario: One-line row with owner
- **WHEN** a leased task with a long objective is listed
- **THEN** its row shows the ID, a truncated title, the state chip, the lease owner, the attempt number and the age, with no Model or Role column

#### Scenario: Unowned task
- **WHEN** a task has no current lease
- **THEN** the Owner cell shows "—" labelled "no owner"

### Requirement: Projects page lists registered projects
The Web UI SHALL provide a Projects section listing each registered project with repository path, target branch, task count and registration time, marking the active project and offering a Switch control that selects it; unknown values SHALL show a dash and an empty registry SHALL show "No projects yet".

#### Scenario: Switching project from the Projects page
- **WHEN** a user activates Switch on a project that is not active
- **THEN** that project becomes the active project exactly as if chosen in the header switcher

#### Scenario: No projects registered
- **WHEN** the registry is empty
- **THEN** the page shows "No projects yet" with the registration path

### Requirement: Agents page shows architect, workers and recent incidents
The Web UI SHALL provide an Agents section showing architect leases, running workers and recent stalls, crashes and escalations, refreshed on the dashboard cadence; when the supervision route answers 501 it SHALL state that supervision is not available on this controller instead of showing empty data.

#### Scenario: Supervision available
- **WHEN** the controller reports running workers and recent incidents
- **THEN** each worker row shows task, role, model, elapsed time and last activity (a dash where the dashboard does not know the task), and each incident shows kind, task, time and reason

#### Scenario: Supervision seam absent
- **WHEN** `GET /v1/supervision` answers 501
- **THEN** the page says supervision is not available on this controller

### Requirement: Overview shows the project workstream
The Overview SHALL show, without a panel or heading, a Task | State | Owner table of the selected project's most recently updated tasks (at most eight; "ID · title" on one line, state as coloured text, owner or "—") with a "View all N tasks" link to Tasks, and SHALL show guidance instead when no project is selected.

#### Scenario: Recent tasks listed
- **WHEN** the selected project has more than eight tasks
- **THEN** the eight most recently updated render, newest first, with "View all N tasks" opening Tasks

#### Scenario: No project selected
- **WHEN** no project is selected
- **THEN** the area reads "Select or register a project to see its tasks."

### Requirement: Task detail carries the task contract

`GET /v1/tasks/:id` SHALL include title, objective, scopeIn, scopeOut, acceptanceCriteria, expectedTests and branch from the stored task row, each null when absent, so a reviewer can see what the task asked for. (DW-003; MM-14).

#### Scenario: Contract returned
- **WHEN** an admitted read-scope client requests a task that has a recorded contract
- **THEN** the response carries those fields, and null for any that are absent

### Requirement: Task diff comes from the task branch

When no checkpoint diff is recorded, `GET /v1/tasks/:id/diff` SHALL return the git diff of the task checkout branch against the project target branch, capped at 512 KiB, and SHALL report `source` as checkpoint, git or none. The checkout path SHALL stay inside the checkouts root and git SHALL run without a shell. (DW-003, DW-022; MM-14).

#### Scenario: Branch diff
- **WHEN** the task branch has commits beyond the target branch and no checkpoint diff exists
- **THEN** the response carries that diff with source git

#### Scenario: Unavailable checkout
- **WHEN** the checkout is missing or escapes the checkouts root
- **THEN** the response carries an empty diff with source none

### Requirement: Review sheet shows the contract and diff

The task sheet SHALL show the real title once with the id beneath it, a Task contract section listing only recorded fields with acceptance criteria as a read-only checklist (or "No contract recorded"), and the diff with its source. (DW-003, DW-024; MM-14).

#### Scenario: Contract rendered
- **WHEN** a task with an objective and acceptance criteria is opened
- **THEN** the sheet lists the objective and each criterion line, and omits empty fields

### Requirement: History route lists task transitions
`GET /v1/history?project=<id>` (read scope) SHALL return `{ generatedAt, transitions }` from stored transition events, oldest first, within `since` (default last 24 h) and `limit` (default 2000, max 10000). A missing `project` SHALL answer 400.

#### Scenario: Transitions listed
- **WHEN** a project has transition events and the route is called with its id
- **THEN** each transition carries id, taskId, from, to, at, attempt and reason

#### Scenario: Project required
- **WHEN** the route is called without `project`
- **THEN** the response is a 400 error envelope

### Requirement: Agents page shows worker state history
The Agents page SHALL show, for the selected project, a timeline with one row per task and text-labelled state segments, a legend, time ticks, a window selector (6 h, 24 h, 7 d) and a toggleable data table; at narrow widths the timeline SHALL stack so labels stay readable without sideways scrolling, and every row SHALL be at least 40 px tall (44 px at 390 px). Time before a task's first recorded transition SHALL be shown as unknown (DW-022; ADR-041).

#### Scenario: Gap shown as unknown
- **WHEN** a task's first transition in the window is after the window start
- **THEN** the interval before it is an Unknown segment

#### Scenario: No project
- **WHEN** no project is selected
- **THEN** the panel reads "Select a project to see its history."

#### Scenario: Timeline rows are readable targets at 390 px
- **WHEN** the viewport is 390 px wide and Agents › Workers is open
- **THEN** every timeline row measure at least 44 px tall and its label is readable without sideways scrolling the panel (RD-04/WD-01)

### Requirement: Every section page carries an area eyebrow
Every section page SHALL show an "AREA / TAB" eyebrow above its content, from the section's area and tab label, rendered once by the shell. No tab SHALL repeat its area's name (Agents › Workers, Providers › Connections, Settings › General, Projects › All projects); only a single-page area named like its page reads "Workspace". Palette entries keep their section names and show "Area / Tab". Overview renders its own heading. (Brand guide §03; R-H19).

#### Scenario: Grouped section
- **WHEN** the Approvals tab is shown
- **THEN** the eyebrow reads "Tasks & reviews / Approvals" exactly once

#### Scenario: Ungrouped section
- **WHEN** the About tab is shown
- **THEN** the eyebrow reads "Settings / About"

#### Scenario: Renamed first tab
- **WHEN** the Settings section is shown
- **THEN** its tab reads "General", the eyebrow reads "Settings / General", and typing "settings" in the palette still finds it

#### Scenario: Projects first tab
- **WHEN** the Projects area is shown
- **THEN** its first tab reads "All projects", the eyebrow reads "Projects / All projects", and its section id and route are unchanged

### Requirement: Command palette reaches every section

The command palette SHALL list every section regardless of the task-result cap and SHALL keep the keyboard-highlighted row in view, so Plugins, Settings and About are reachable.

#### Scenario: Many tasks loaded
- **WHEN** more tasks are loaded than the task cap
- **THEN** all fifteen sections are still listed and only task results are capped

#### Scenario: Arrow-key navigation
- **WHEN** the highlight moves below the visible list area
- **THEN** the highlighted row scrolls into view

### Requirement: Task sheet shows a task-scoped conversation

The task sheet SHALL show a Conversation section after the Task contract, merging owner notes, worker checkpoint progress and controller transitions from `GET /v1/tasks/:id/conversation`, labelled Owner, Worker or Controller, with a pending or delivered tag on notes. (R-H13)

#### Scenario: Notes show delivery state
- **WHEN** an owner note has no delivery event
- **THEN** it is tagged "pending delivery" and becomes "delivered" after the worker pulls it

### Requirement: Owner can steer a task with a note

The task sheet SHALL offer a "Steer this task" composer that posts to `POST /v1/tasks/:id/notes`, states that delivery happens when the worker next calls the controller, and shows refusals inline. It SHALL be enabled only while another worker attempt can still run (draft, ready, leased, running, checkpointed, blocked, retryable); otherwise it is disabled with the reason, and the route returns 409. (R-H13, R-K16 F4)

#### Scenario: Terminal task
- **WHEN** the task is integrated or rejected
- **THEN** the composer is disabled and says no further worker attempt will read a note

#### Scenario: Task awaiting review
- **WHEN** the task is awaiting review
- **THEN** the composer is disabled and a POST to the notes route returns 409

### Requirement: Shell matches the brand-guide Web UI mock
The shell SHALL follow the brand guide §03 mock and DESIGN §04: a 56 px top bar with a "DevWeft / project" breadcrumb, text connection state and quiet search and theme buttons; a 224 px text sidebar under a "WORKSPACE" label with the selected area raised in link colour; 24 px workspace padding; 14/22 body; flat 10 px panels; 13 px tables with muted head cells. (DW-021; ADR-041).

#### Scenario: Desktop shell at 1440 px
- **WHEN** Tasks & reviews is opened at 1440×900
- **THEN** the sidebar lists exactly the eight areas without icons, one marked selected, and the top bar has no bordered button row

### Requirement: Overview matches the brand-guide mock
The Overview SHALL lead with the selected project's name, branch and last refresh (real values only), four state tiles (running, in review, blocked or held, done) with distinct colours that drill into Tasks, the agent progress board, a needs-attention list and recent activity. Widgets without data SHALL be hidden rather than rendered with placeholder dashes. This supersedes the brand guide §03 rule that kept agent cards off the Overview (owner review 2026-12-23). (PRD DW-021; ADR-020)

#### Scenario: Empty metrics are hidden
- **WHEN** the controller reports no quota headroom and no review queue
- **THEN** no tile or chart for those values is rendered

#### Scenario: Tile drills into Tasks
- **WHEN** a person activates the blocked tile
- **THEN** the Tasks page opens filtered to blocked tasks

#### Scenario: Recovery from a real pause
- **WHEN** `GET /v1/quota` reports a limit-paused account with a future `pausedUntil`
- **THEN** the rail shows that provider and local reset time with "Quota waiting"

#### Scenario: No decorative panels
- **WHEN** the Overview renders
- **THEN** no TokenEconomizer panel and no icon tiles are present; agent cards appear only on the progress board

### Requirement: Work, provider and activity pages use the guide's table language
Approvals, Providers and Keys SHALL list items in plain guide tables (muted heads, hairline rows, "ID · title" or name on one line, state as coloured text, quiet 6 px row actions) that scroll inside their wrapper on phones; Keys SHALL never render a secret; Live logs SHALL show mono lines with a muted clock and "No log lines yet. Logs appear here while agents run." when empty.

#### Scenario: Approvals table
- **WHEN** tasks await review and others are reviewed
- **THEN** two Task | State | Updated tables render with Pass review / Fail review and Integrate locally row actions that only open the confirmation

#### Scenario: Providers table
- **WHEN** discovery lists providers
- **THEN** a Provider | Kind | Endpoint | Status | Quota table renders with a Test action per row and a "Manage keys →" link

### Requirement: Tasks state column and review-versus-verified honesty
The Tasks view SHALL label every row's state with symbol and label in the State column and SHALL NOT show a separate status legend;
the task sheet SHALL state that an `awaiting-review` task is implemented and needs a
review pass before it counts as verified, and SHALL state that merging to a protected
branch remains the human's action in Git. Review, integrate and create behaviour SHALL
follow the controller rules, including auto-integrate. (DW-003, DW-024, DW-021; ADR-041, ADR-027).

#### Scenario: State column labels every row
- **WHEN** the Tasks view renders tasks
- **THEN** each row's State cell shows its icon and label and no "Status guide" row precedes the table

#### Scenario: Awaiting-review sheet distinguishes implemented from verified
- **WHEN** a task in `awaiting-review` is opened
- **THEN** the sheet says it is implemented and needs review to be verified, and no verified claim is made

### Requirement: Agent, knowledge and settings pages use the guide's language
The Agents, Roles, Projects, Knowledge and Settings pages SHALL use the brand guide's language: mono muted labels over plain content separated by hairlines instead of boxed cards, plain 13 px tables, state as coloured words, quiet text actions, mono 12 px paths shown home-relative (`~/`), and long model lists collapsed to a count with a disclosure. (DW-021; ADR-041; DESIGN §04/§06).

#### Scenario: Settings General shows paths home-relative
- **WHEN** the doctor reports a config path under the user's home
- **THEN** Settings › General shows it as `~/…` in mono with the full path as a tooltip, and each check as a row with a coloured status word

#### Scenario: Setup collapses model lists
- **WHEN** a detected agent reports forty models
- **THEN** its row reads "40 models" with a Show models disclosure, never the joined list

#### Scenario: Leadership history cells never overlap
- **WHEN** Agents › Workers is open at 1440 px, 1024 px and 390 px with long holder ids, From→to pairs and reasons in the Leadership history table
- **THEN** every cell's text is clipped inside its own column (ellipsis) with the full text in its `title`, no column paints over its neighbour, and the table scrolls inside its wrapper on phones without page overflow (F4)

### Requirement: Glass chrome with solid fallbacks
Chrome (top bar, sidebar, phone bottom bar/More sheet, palette, task sheet, new-task dialog, toasts, project-switcher menu, Overview tiles, dependency-flow panel and rail) SHALL use glass fills, 16px blur at 140% saturate, over a static ambient layer of electric/violet/cyan radial gradients at 14–20% alpha, `pointer-events: none`; unsupported, reduced-transparency or forced-colors SHALL fall back to solid surfaces; tables/forms/data stay solid. (DW-021; ADR-019).

#### Scenario: Glass visible in both themes
- **WHEN** the Overview renders at 1440px in dark and in light theme (screenshot crop of top bar, sidebar and a stat tile)
- **THEN** every glass surface shows perceptible frosting over the ambient gradients, while the workstream table stays solid

#### Scenario: Solid fallback under reduced transparency
- **WHEN** the OS requests reduced transparency (emulated in the browser)
- **THEN** every glass surface renders solid surface colour with no backdrop blur and all text stays legible

### Requirement: One status-tone authority with guide symbols
Every task status SHALL resolve through the single pure `status-tone` mapping to {tone, symbol, label} per DESIGN §03 (`>` running, `+` ready, `v` verified, `?` review/unknown, `!` waiting, `x` failed, `-` idle); tables SHALL show symbol plus coloured label with a visible gap, rail/filter chips SHALL be tinted (tone ~14% tint, ~40% border, mono 12px), and the symbol SHALL be the only glyph (no second icon); no hard-coded state hex SHALL remain in feature components. (DW-021, DW-024; ADR-019).

#### Scenario: Every status maps completely
- **WHEN** the status-tone unit test enumerates draft, ready, leased, running, checkpointed, blocked, retryable, awaiting-review, reviewed, integrated, approved-merge, rejected, failed and cancelled
- **THEN** each returns its §03 tone, symbol and label, and an unlisted status returns the unknown tone with `?` and its raw label

#### Scenario: States read without colour
- **WHEN** the Tasks and Approvals tables render
- **THEN** each state cell shows its symbol with its label in the tone colour, and the source grep finds no state hex in feature components

### Requirement: Brand icon assets from the supplied logo
The shipped brand icon SHALL be derived only by `scripts/brand/crop-icon.py` from the ICON (D) band of the supplied logo on a transparent square canvas with ~4% padding (tighter at 16px), exported at 512/256/128/64/32px plus 32px and 16px favicons under `packages/web/public/brand/`; the original artwork SHALL stay untouched and SHALL never be recoloured, retouched, given additional glow, stretched, or reduced directly to a favicon. (DW-003; ADR-019).

#### Scenario: Icon exports exist and are square
- **WHEN** the brand assets are listed after running the crop script
- **THEN** all seven PNGs exist, are square with transparent padding, and the source logo's bytes are unchanged

#### Scenario: Welcome screen shows the icon large
- **WHEN** no project is registered (empty-project welcome/setup state)
- **THEN** the 96px icon renders above the welcome copy

### Requirement: Spacing and control geometry follow the guide

Workspace padding SHALL be 24px at ≥1024px and 16px below; page headers SHALL put the eyebrow 4px above a 32px-line title, 16px to content; inputs SHALL be 36px with labels above and a 6px radius; targets SHALL be ≥40px desktop and 44px on coarse pointers. All spacing and radii SHALL come from the `--space-1..6` and `--radius-*` tokens; buttons SHALL have hover, focus-visible, pressed, disabled and loading (`aria-busy` plus spinner) states. (DW-021; ADR-019)

#### Scenario: Desktop spacing at 1440px and compact at 390px
- **WHEN** a page renders at 1440×900 and again at 390px wide
- **THEN** the workspace padding is 24px and 16px respectively, with no horizontal page overflow at either width

#### Scenario: Loading button announces busy
- **WHEN** project registration or a review decision is in flight
- **THEN** its button carries `aria-busy`, shows a spinner, and stays disabled until the request settles

#### Scenario: No page-local control families remain
- **WHEN** the web sources are scanned for `gp-action`, `prj-primary`, `kn-btn`, `sec-primary` and `gp-text-button` classes
- **THEN** none are defined or used; every button renders through the one family

### Requirement: Providers Accounts tab over accounts and quota
The Providers area SHALL include an Accounts tab listing accounts from `GET /v1/accounts` joined with `GET /v1/quota` by id (provider, account id, signed-in/paused status with reason, quota with local reset time and UTC tooltip, source, verified age) with Sign in, Sign out, Pause and Clear pause actions, an Add-account form that never takes secrets, and explicit loading, empty, stale and error states. (DW-006, DW-024; ADR-018, ADR-019)

#### Scenario: Accounts render with quota
- **WHEN** accounts and quota return rows
- **THEN** each account shows provider, status, and quota (reported figure, paused reset in local time with a UTC tooltip, or an honest unknown reason), never a guessed number

#### Scenario: Empty, error and denied states
- **WHEN** the list is empty, the request fails, or the controller answers 403
- **THEN** the view shows contextual empty copy, the server message with retry, or "Needs local access" respectively

### Requirement: Architect leadership section
Agents › Workers SHALL show the current holder, epoch, state and acquired time, next candidate, last probe and last handover refusal (`—` "not reported" when the API provides none), and a Leadership history table (epoch, holder, from→to, time, reason) from the stored leadership events. (DW-007, DW-010, DW-024; ADR-018, ADR-019)

#### Scenario: Lease and history render honestly
- **WHEN** leadership data loads
- **THEN** holder, epoch, state and acquired time show, missing fields read `—` with "not reported", and history rows render as inert text

### Requirement: Choose architects editor
The Architect section SHALL offer an ordered editor over the saved architect candidates (move up/down buttons, add/remove) with candidates from `GET /v1/models` and the roles preview, a confirmation explaining the change takes effect at the next handover, and one save through `POST /v1/projects/:id/leadership`; refusals show the server message with the draft kept. (DW-007, DW-010; ADR-018)

#### Scenario: Reorder is keyboard-operable and confirmed
- **WHEN** a user moves a candidate up or down, adds or removes one, and confirms
- **THEN** the draft reflects button-only reorder, confirmation names the next-handover effect, and exactly one leadership POST is sent

#### Scenario: Save refusal keeps the draft
- **WHEN** the leadership POST is refused
- **THEN** the server message is shown verbatim and the edited order remains, unsaved

### Requirement: Leadership read carries lease times and history
`GET /v1/projects/:id/leadership` SHALL additionally return `acquiredAt`, `renewedAt` and a bounded newest-first `history` derived from stored `leadership.*` events, as additive fields only (see the `client-api` delta for the bounded-history contract). (DW-007, DW-010; ADR-018)

#### Scenario: Extended read is additive
- **WHEN** an admitted client reads leadership for a project with a lease
- **THEN** the response carries the existing fields plus acquired/renewed times and history entries, unchanged otherwise

### Requirement: Task lifecycle actions in the UI
The Tasks view and task sheet SHALL offer exactly the owner commands valid for the task's status, ALL derived from one pure `taskActions(status, scope)` helper; without `local` scope every action is disabled with the reason "Needs local access". (DW-024; ADR-019; task-lifecycle-controls)

#### Scenario: Actions match the status
- **WHEN** a `running` task's sheet opens with a local session
- **THEN** the actions bar offers pause and cancel, and cancel requires a confirm step explaining the worker is stopped and its branch and checkout are kept

#### Scenario: Read-only session sees disabled actions
- **WHEN** a session without local scope opens a task sheet
- **THEN** every valid action renders disabled with the reason "Needs local access"

### Requirement: Approvals request-changes
The Approvals view SHALL offer "Request changes" next to Pass/Fail; it requires a note, its confirm names the follow-up task that will be created, and the created follow-up id is shown after the command succeeds. (DW-009, DW-024; ADR-019; task-lifecycle-controls)

#### Scenario: Note is required before confirming
- **WHEN** the owner opens request-changes and leaves the note empty
- **THEN** the confirm action stays disabled and names the follow-up task id that will be created once a note exists

#### Scenario: Confirm sends one command
- **WHEN** the owner confirms request-changes with a note
- **THEN** exactly one `request-changes` command is sent and the follow-up task id from the response is shown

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

### Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028)
The Git & GitHub tab SHALL show remote status, SHALL render every approved mutation scope as a checkbox, and SHALL connect, change scopes and disconnect through the remote commands (`POST /v1/remotes`, `POST /v1/remotes/:projectId/commands`); it SHALL never display a token and SHALL state merges to protected branches stay human-approved (ADR-028).

#### Scenario: Connect with chosen scopes
- **WHEN** the user enters a URL, picks scopes and auth method, and confirms connect
- **THEN** the remote status and checked scopes shown are the controller-confirmed record

#### Scenario: Disconnect requires confirmation
- **WHEN** the user chooses Disconnect
- **THEN** a confirmation runs before the disconnect command is sent

#### Scenario: Insufficient scope disables mutation controls
- **WHEN** the session lacks the `local` scope
- **THEN** connect, change-scopes, disconnect, push and onboarding controls are disabled with the reason shown

#### Scenario: No remote configured is a quiet empty state
- **WHEN** `GET /v1/remotes/<project>` answers 404 `not-found`
- **THEN** the tab shows the no-remote empty state with no console error (RD-06)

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

### Requirement: Knowledge search view (DW-013, ADR-025)
The Search tab SHALL search the selected project's index with query box and kind filter, listing path, kind, score, snippet with the match highlighted as inert text. On 501/503 it SHALL show "no index yet" with the next action; a never-synced project SHALL read "Nothing indexed yet" ("Indexing…" while searching) instead of "No matches"; a synced-empty project SHALL read "No matches for …"; Enter searches and arrows move the selected result.

#### Scenario: Search returns highlighted results
- **WHEN** the user enters a query and presses Enter
- **THEN** results list path, kind and snippet with the match wrapped in `<mark>` and no raw HTML from snippets

#### Scenario: No index yet state
- **WHEN** the search route answers 501 or 503 knowledge-unavailable
- **THEN** the view shows "no index yet" with the CLI sync next action, not a blank or error-only panel

#### Scenario: Never-synced project is honest
- **WHEN** a registered project has never completed an index sync and is searched
- **THEN** the view shows "Nothing indexed yet" with the registration/completion hint, never "No matches for …" (F5)

#### Scenario: Synced empty result reads as no-match
- **WHEN** a synced project's index contains no hit for the query
- **THEN** the view shows "No matches for …" with the widen-the-filter hint (F5)

### Requirement: Skill registry lifecycle (DW-012, ADR-024)
The Skills view SHALL show the registry table (name, digest pin, origin, licence, state, approver) and per-agent skill paths; each row SHALL offer only the commands its state allows (verify, revoke, rollback to another approved digest, activate for the active entry, promote/approve-promote from intakes, mark-path-verified), each behind a confirm explaining its effect, single-flighted, with server refusals shown verbatim.

#### Scenario: Command matrix by state
- **WHEN** a registry row is revoked, inactive or active
- **THEN** revoke is offered only when not revoked, rollback only when another approved digest exists, activate only for the active entry

#### Scenario: Confirm before send
- **WHEN** the user clicks a registry command
- **THEN** an inline confirm names the skill, digest and effect, and only Confirm sends the POST

### Requirement: Model catalogue and overlay (DW-005, DW-021, ADR-021)
The Providers area's Models tab SHALL list catalogue models with provider, model, price class (unknown price shown as paid), eligibility with reasons, tool support, source and snapshot age; it SHALL offer free-only and eligible-only filters, a refresh action, and an overlay-entry form validated inline against the overlay contract before posting with an explicit reviewed-evidence confirmation.

#### Scenario: Unknown price reads as paid
- **WHEN** a model has no stated cost or a partial cost
- **THEN** its price class reads "paid (unknown price)" and the free-only filter excludes it

#### Scenario: Overlay validation is inline
- **WHEN** the overlay form has an invalid access class, negative cost or empty evidence
- **THEN** the field error is shown inline and no request is sent

### Requirement: Settings Security shows remote-access state and policy

Settings SHALL open a Security section (a real Settings-area tab, eyebrow `SETTINGS / SECURITY`, no in-section strip) showing remote-access state from `GET /v1/remote/access` (off by default, never public) and a read-only policy summary (spend, sandbox, approval), with explicit loading/failure/not-admitted states. (DW-019, DW-023; ADR-027, ADR-018, ADR-019)

#### Scenario: Remote state off by default
- **WHEN** an admitted user opens Settings › Security
- **THEN** remote mode, allowed hosts and the paired-device list render from the route (off with no hosts), and the policy summary shows the configured spend policy, sandbox level and approval default

#### Scenario: Unadmitted or remote session is refused
- **WHEN** the access route answers 403 (`insufficient-scope` / not-admitted)
- **THEN** the Security section shows the not-admitted state directing to `devweft ui`, renders no pairing or revoke control, and sends no mutation

### Requirement: Pairing code has a one-time lifecycle in the UI

"Create pairing code" SHALL send exactly one `POST /v1/remote/pairing` and show the issued code with an expiry countdown; the code SHALL leave the DOM on expiry, on Close, and on unmount, SHALL never be written to storage, logs or a URL, and a refusal SHALL show the server message with nothing shown. (DW-019, DW-022; ADR-027, ADR-018)

#### Scenario: Code shows with countdown, then is removed at expiry
- **WHEN** a scoped user creates a pairing code and the expiry passes
- **THEN** the code and countdown are visible before expiry and the code text is absent from the DOM after expiry

#### Scenario: Code removed on close
- **WHEN** a user closes the issued-code panel before expiry
- **THEN** the code text leaves the DOM immediately and cannot be re-shown without issuing a new code

#### Scenario: Issuance refusal shows the server message
- **WHEN** `POST /v1/remote/pairing` answers an error envelope
- **THEN** the view shows that message, shows no code, and focus stays usable

### Requirement: Paired devices revoke with confirmation

The Security section SHALL list paired sessions by hash prefix and expiry and SHALL send exactly one `POST /v1/remote/revoke` only after a confirmation naming the session; success refetches the list, failure shows the server message verbatim. (DW-019; ADR-027, ADR-018)

#### Scenario: Revoke confirms then sends one request
- **WHEN** a scoped user activates Revoke on a session row and confirms
- **THEN** a confirmation naming the session prefix is shown first, confirming sends exactly one revoke for that `idHash`, and the refreshed list no longer shows it

#### Scenario: Unscoped session sees no revoke control
- **WHEN** the session lacks `local` scope
- **THEN** no revoke or create-pairing control is rendered and no mutation is sent

### Requirement: Settings Device shows sourced readings and worker recommendation

The Device section — a real tab of the Settings area in the shell's single area tab strip, eyebrow `SETTINGS / DEVICE` — SHALL render `GET /v1/device` readings — CPU, RAM, GPU/VRAM, disk — with sample age, the recommended worker count and its reasons; a reading with no value SHALL render `--`, never a guess. The Refresh/Retry control SHALL be content-width and left-aligned, never full-width. (DW-016; ADR-023, ADR-019)

#### Scenario: Readings render with unknowns as --
- **WHEN** an admitted user opens Settings › Device and the snapshot returns null-valued readings
- **THEN** each unknown reading shows `--` beside its source, known readings show value plus age, and the worker recommendation with reasons renders

#### Scenario: Device failure is explicit, not blank
- **WHEN** `GET /v1/device` fails at the network level or with an error envelope
- **THEN** the Device section shows the classified failure with a retry control, never a blank panel

### Requirement: Settings Local models recommends only fitting eligible models

The Local models section (a real Settings-area tab, eyebrow `SETTINGS / LOCAL MODELS`) SHALL render the `GET /v1/local-models` table (model, fit, quantisation, context, tools, why); recommended only when it fits and is worker-eligible; no auto-install; text-only guidance requiring owner approval. (DW-018, DW-016; ADR-021, ADR-023, ADR-019)

#### Scenario: Recommended row requires fit and eligibility
- **WHEN** the route returns a fitting eligible model and a does-not-fit model
- **THEN** only the fitting eligible model is marked recommended, the other shows its fit and required memory, and neither carries an install control

#### Scenario: No stated sizes is an honest empty recommendation state
- **WHEN** no candidate states params/quantisation numbers wide enough to estimate
- **THEN** the table shows the explicit no-recommendation state with the text-only install guidance and no invented fit

#### Scenario: No local-access model remains
- **WHEN** the route returns no rows because no candidate has local access (gateway routes and non-local candidates excluded server-side)
- **THEN** the section shows "No local models found. Install one with your local server (for example Ollama or LM Studio), then it appears here." instead of an empty table, with the text-only install guidance below

### Requirement: Local-models route is read-only behind admission

The API SHALL expose `GET /v1/local-models` at read scope through the injected seam (501 unwired, 503 failing, no write/download). The serve seam SHALL list only locally runnable models: gateway-route candidates excluded, included only on overlay `access: 'local'` evidence — by marker, never provider name. (DW-018; ADR-018, ADR-021)

#### Scenario: Unwired seam answers 501
- **WHEN** an admitted read-scope client requests the route with no seam wired
- **THEN** the response is the 501 error envelope and no state changes

#### Scenario: Unadmitted request is refused before the seam
- **WHEN** a request without a valid session hits the route
- **THEN** admission refuses with the error envelope and the seam is never called

#### Scenario: Gateway routes and non-local candidates are excluded
- **WHEN** the handler's candidates include a gateway-route alias, an api-key-access candidate and a local-access candidate
- **THEN** the route lists only the local-access candidate and no other row

### Requirement: Area tabs use the tab pattern
Area tabs SHALL be a `tablist` of `tab` controls with `aria-selected`, roving tabindex, and Left/Right/Home/End arrow-key navigation that moves focus and activates the tab (automatic activation), while keeping the existing URL/history navigation and `aria-current` behaviour. (DW-022; ADR-041).

#### Scenario: Arrow keys move between area tabs
- **WHEN** focus is on an area tab and ArrowRight, ArrowLeft, Home or End is pressed
- **THEN** focus and the active tab move to the next, previous, first or last tab, wrapping at the ends, and only the active tab is in the tab order

#### Scenario: Tab activation keeps routing
- **WHEN** a tab is clicked or activated by arrow key
- **THEN** the section behind the tab is shown, exactly as the previous button-based tabs behaved

### Requirement: Focus is retained across dialogs and view switches

Cancelling or closing a dialog, confirm or creation form SHALL return focus to the invoking control, or to the new view's heading when that control is gone; switching views SHALL move focus to the new view's heading (WCAG 2.4.3), at every viewport including 390 px (DW-022; ADR-041). Creation dialogs (see "Record creation happens in a modal dialog") SHALL follow the same rule.

#### Scenario: Cancelled inline form returns focus to its opener
- **WHEN** a confirm opened from a control (review confirm, leadership editor, vault key removal) is cancelled
- **THEN** the list re-renders and focus is on the control that opened the form, never on `<body>` (RD-03/WD-17/WD-18)

#### Scenario: Cancelled dialog returns focus to its trigger
- **WHEN** a dialog opened from a control is cancelled or closed (Cancel, Escape, Close)
- **THEN** focus is on the invoking control, never on `<body>`

#### Scenario: View switch focuses the new heading
- **WHEN** a control activates a view switch at 390 px
- **THEN** focus lands on the new view's first heading (`tabIndex=-1`), never on `<body>`

### Requirement: Stale GETs are aborted and de-duplicated
The api client SHALL de-duplicate identical in-flight GETs — including `GET /v1/projects` behind `loadProjects()` — and abort superseded requests for the same resource, so rapid tab/section switching never sends duplicate or racing malformed queries and a stale response never overwrites fresher state. (DW-024; ADR-041).

#### Scenario: Rapid switches send one well-formed GET per resource
- **WHEN** the user switches tabs rapidly at 390 px
- **THEN** each resource is fetched at most once per in-flight window, every query string is well-formed, and no HTTP 400 is produced by the client (WD-19/RD-07)

### Requirement: Integration activity shows the merge commit
The Web UI activity feed SHALL render `integration-recorded` events with the merge commit short SHA, target branch and task in the detail text. (PRD DW-022; ADR-019)

#### Scenario: Integrated task shows its merge SHA
- **WHEN** the activity feed lists an `integration-recorded` event
- **THEN** the detail names the short merge SHA, `ai/integration` and the task branch

### Requirement: New task can be saved as a held draft
The New-task dialog SHALL offer "Save as draft" beside "Create task": a draft-saved task SHALL stay `draft`, SHALL carry the server's held marker, and SHALL NOT be promoted or leased by the scheduler until the owner chooses "Mark ready" in the task actions; "Create task" SHALL keep today's behaviour. Edit SHALL stay offered for `draft`, `ready` and `blocked` tasks. (DW-003, DW-024; ADR-041, ADR-018)

#### Scenario: Saved-as-draft task is not leased
- **WHEN** a complete task is created with "Save as draft" and several scheduler ticks run
- **THEN** the task remains `draft` with no lease, and the queue names the `draft-held` owner-only reason (F6)

#### Scenario: Mark ready releases the held draft
- **WHEN** the owner chooses "Mark ready" on a held draft
- **THEN** the marker clears and the existing `draft→ready` promotion applies on a later tick; an incomplete draft stays `draft` with its missing-decomposition reason (F6)

### Requirement: Diagram source never reaches the DOM as markup

A `<script>` or `onerror` payload in diagram source SHALL never reach the DOM: rendered output is sanitised SVG only, and source is carried as text data. (DW-003, DW-021; ADR-019).

#### Scenario: Script payload stays out of the DOM
- **WHEN** diagram source contains `<script>` or an `onerror` handler
- **THEN** no script element or handler attribute derived from the source appears in the DOM

### Requirement: One button family and page-header placement

Every button SHALL render through one token-based family — primary (one per view), secondary, ghost, destructive — with the brand geometry (6px radius, 9px 14px padding, 600 weight, ≥40px desktop / 44px coarse targets) from `brand-guide.html` `.btn`; each page header SHALL carry at most one primary action, placed top-right of the header; no second primary-styled button SHALL appear on the same page outside a dialog or empty state. (UF-01; DW-021; ADR-019, ADR-041).

#### Scenario: Primary action sits top-right
- **WHEN** any page with a create action renders at 1440px (Tasks, Projects, Accounts, Keys, Models, Recipes)
- **THEN** exactly one primary button is visible in the page header at its top-right, and opening a creation dialog moves primary styling into the dialog only

#### Scenario: Two primaries never coexist on one page
- **WHEN** a page is scanned for primary-family buttons outside dialogs and the empty state
- **THEN** at most one is found, and it is the header action

#### Scenario: Destructive is not primary-styled
- **WHEN** a destructive action (remove key, delete task, disconnect) renders
- **THEN** it uses the destructive family and requires its existing confirmation

### Requirement: One form field pattern

Every form field SHALL use the shared field pattern: label above the control, optional hint below the label, and validation errors rendered at the field and associated via `aria-describedby` with `role="alert"` on the error text; spacing between fields SHALL use the `--space-*` scale; no view SHALL define a private field/label/error class family. (UF-01; DW-021; ADR-019, ADR-041).

#### Scenario: Error is attached to its field
- **WHEN** the reviewed-overlay entry form is submitted with an invalid cost value
- **THEN** the error text appears at the cost field, the input carries `aria-describedby` pointing to it, and focus moves to the first invalid field

#### Scenario: Hint and label survive validation
- **WHEN** any form field is invalid
- **THEN** its label and hint remain visible and the control keeps its 36px height and 6px radius

### Requirement: Record creation happens in a modal dialog

Creating any record — task, project registration, account, vault key, reviewed overlay entry, recipe import — SHALL happen in a modal dialog with focus trap, Escape-to-close without saving, focus moved into the dialog on open and returned to the invoking control on close; the dialog SHALL show server refusals verbatim and keep entered values on refusal. Inline confirms remain only for destructive or irreversible commands named in the audit table. (UF-03; DW-021; ADR-019, ADR-041).

#### Scenario: Esc closes without creating
- **WHEN** the Add account dialog is open with text typed and Escape is pressed
- **THEN** no account is created, the dialog closes, and focus returns to the Add account button

#### Scenario: Refusal keeps the dialog and its values
- **WHEN** adding a vault key is refused by the server
- **THEN** the dialog stays open showing the refusal text, every non-secret value is preserved, and the secret field is cleared

#### Scenario: No inline creation form remains
- **WHEN** Accounts, Keys, Models, Recipes and Projects pages are rendered
- **THEN** no creation form is present in the page body; each create action opens its dialog

### Requirement: Shared empty state with the logo mark

Every empty list SHALL render one shared empty-state component: the brand logo mark (the cropped `BrandIcon`) centred above one helpful message, an optional CLI hint line, and at most one primary action; generic icons and text-only blocks SHALL NOT be used; the component SHALL be `role="status"` and its action, when present, SHALL be the page's primary action moved into the state. (UF-02; DW-001, DW-021; ADR-019, ADR-041).

#### Scenario: Empty tasks list shows logo, message, one action
- **WHEN** a project has no tasks
- **THEN** the empty state shows the centred logo mark above the contextual message and exactly one primary "New task" button (the header New task button is not also rendered)

#### Scenario: Filtered-to-zero list offers reset, not create
- **WHEN** a filter or search matches no rows but unfiltered rows exist
- **THEN** the empty state offers one primary reset/clear action and no logo-mark deviation

### Requirement: Row actions in a trailing kebab; no meaningless chevrons

List rows SHALL open their detail on activation with a real focusable control; further row actions SHALL sit in a trailing `⋯` kebab menu holding only actions valid for that row's state and scope; no trailing chevron or arrow SHALL render on any list row unless the whole row navigates. (UF-04; DW-021; ADR-019, ADR-041).

#### Scenario: Kebab holds only valid actions
- **WHEN** the kebab of a `ready` task row is opened by a read-only session
- **THEN** only the actions valid for `ready` are enabled, disabled ones carry their reason, and activating one sends at most one command

#### Scenario: Row activation opens detail, chevron absent
- **WHEN** a row's primary control is activated in Projects, Approvals, Skills or History
- **THEN** its detail opens (or the row has no activation affordance at all) and no trailing arrow/chevron glyph is present in the row

#### Scenario: Seeded lists carry no decorative arrows
- **WHEN** populated lists (R-U06 demo seed) render at 1440px and 390px with keyboard only
- **THEN** no row shows a trailing chevron/arrow unless activating the whole row navigates, and the Overview flow shows no `.ov-edge` separators

### Requirement: Every list is server-paginated with a keyboard pager

Every list view SHALL fetch server-paginated pages via the shared `client-api` contract (default page size 25) and render a keyboard-operable pager (total, page, page size, previous/next); a partial page reads "N of TOTAL items"; changing page, page size or filter resets to the first page; an offset past the end renders the empty page with the true total. (UF-05; DW-003, DW-024; ADR-018, ADR-019).

#### Scenario: Second page loads from the server
- **WHEN** the Tasks list holds more rows than one page and the user activates Next
- **THEN** exactly one paginated request is sent, the new rows render, and the pager reads the correct page and total

#### Scenario: Filter change resets to first page
- **WHEN** the user is on page 3 and changes the state filter
- **THEN** the first filtered page renders and the pager shows page 1 of the filtered total

#### Scenario: Pager works by keyboard alone
- **WHEN** the pager is operated with Tab, Enter and arrow keys only
- **THEN** every control is reachable, visible focus is shown, and page changes match the pointer path

#### Scenario: Partial page says so
- **WHEN** 42 tasks exist, the page size is 25 and page 1 is shown
- **THEN** the count reads "25 of 42 items"; on page 2 it reads "17 of 42 items"; when the whole list fits on one page it reads "14 items"

### Requirement: Global search dialog

Pressing `/` outside a text field (and the top-bar search button) SHALL open a modal global-search dialog (focus trap, Escape closes, focus returns) over tasks, specs/changes, files, agents and providers via `GET /v1/search`; results are grouped, inert and keyboard-operable; a file result opens the R-U04 preview (copy-path until it lands). (UF-09; DW-003, DW-021; ADR-018, ADR-019, ADR-025).

#### Scenario: Slash search finds a task and a provider
- **WHEN** the user presses `/` and types a string matching a task title and a provider name
- **THEN** both appear grouped under their kinds and Enter on the task opens its sheet

#### Scenario: Search is inert and project-scoped
- **WHEN** a result snippet contains markup-like text from a file
- **THEN** it renders as inert text and results never include another project's files

#### Scenario: No results state
- **WHEN** the query matches nothing in any kind
- **THEN** the dialog shows one "No results" line per kind group searched and keeps focus in the field

### Requirement: No visible control is dead

Every visible control SHALL perform its labelled action; a control whose prerequisites are unmet SHALL render disabled with a visible reason (`title` plus adjacent text or `aria-describedby`), never silently inert; optional-handler props SHALL NOT render a button when the handler is absent (the control is omitted, not disabled); each page's disposition is recorded in the change's design.md audit table. (UF-06; DW-022, DW-024; ADR-019, ADR-041).

#### Scenario: Absent handler omits the control
- **WHEN** a view is rendered without an optional handler (e.g. no drill handler on the Overview)
- **THEN** the corresponding button is absent from the DOM rather than rendered disabled without a handler

#### Scenario: Disabled always explains itself
- **WHEN** a button is disabled for scope, state or validation reasons
- **THEN** its reason is readable adjacent to it (or via `title`) at 1440px and 390px

#### Scenario: Audit table is satisfied
- **WHEN** every control listed in the design.md audit table is activated in a served build
- **THEN** each performs its action or is absent, and none is a no-op

#### Scenario: Populated-state audit passes (R-U06 seed)
- **WHEN** the audit repeats against lists populated with the R-U06 demo seed
- **THEN** every populated-state control (row actions, Setup steps, Overview stages, Roles editors) performs its action or is absent, including the three controls the Playwright audit found dead

### Requirement: Provider and agent create and edit happen in a modal dialog

Creating or editing a provider or agent SHALL happen in a focus-trapped modal dialog with labelled fields, inline validation mirroring the API rules, ESC/cancel leaving no partial record, and focus returned to the invoking control; no create form SHALL be inline in the list. (UF-03, UF-07, UF-08; DW-003, DW-021; ADR-019)

#### Scenario: Cancel leaves nothing behind

- **WHEN** a user cancels the create dialog after typing a provider name and base URL
- **THEN** no POST is sent, the list is unchanged, and focus is back on the Add control

#### Scenario: Validation mirrors the server rule

- **WHEN** a custom-provider dialog is submitted without a base URL
- **THEN** the field error names the missing base URL and no request is sent

### Requirement: Management controls are wired, named and confirmed

Every provider/agent row control SHALL perform its named action exactly once (test, enable/disable, edit, delete); delete SHALL confirm first naming the record, a `provider-in-use` refusal SHALL offer reassignment to an enabled provider, and no rendered control SHALL be a placeholder. (UF-06, UF-07, UF-08; DW-022; ADR-019)

#### Scenario: Disable names the new state

- **WHEN** a human activates Disable on an enabled provider row
- **THEN** exactly one disable POST is sent, the row re-renders Disabled with icon plus label, and no other control changes meaning

#### Scenario: In-use delete offers reassignment

- **WHEN** confirming delete of an in-use provider returns `409 provider-in-use`
- **THEN** the dialog offers a select of enabled providers and retries once with `reassignTo` only on confirmation

### Requirement: Provider and agent lists carry explicit states

The providers and agents lists SHALL render loading (skeleton plus `role="status"` summary), empty (contextual copy with the CLI hint), error (server message with retry) and success views at every width and theme; state SHALL never be colour alone. (UF-07, UF-08; DW-003, DW-021; ADR-019, ADR-041)

#### Scenario: Empty registry is contextual

- **WHEN** both list routes return empty arrays
- **THEN** the view shows contextual empty copy with the Add action and the `devweft providers list` hint, never a blank panel

#### Scenario: Failed list shows the server message with retry

- **WHEN** a list route fails with an error envelope
- **THEN** the view shows the server message and a Retry control that re-issues exactly one GET

### Requirement: Provider dialogs never expose a secret

A provider create/edit dialog SHALL take any key only in a password field forwarded once to `POST /v1/vault/keys`, cleared after send; the record, list and dialogs SHALL show only the returned key id or last-4 fingerprint, never the secret. (UF-07; DW-006, DW-023; ADR-041)

#### Scenario: Key field clears and only the fingerprint renders

- **WHEN** a human saves a key while creating a provider
- **THEN** the field clears immediately, exactly one vault POST is sent, and the row shows only the fingerprint badge

#### Scenario: No secret reaches storage or the DOM

- **WHEN** the dialog is open or after saving
- **THEN** no secret value exists in `localStorage`, the DOM text, or any rendered attribute

### Requirement: Management views are keyboard operable at WCAG 2.2 AA

Provider and agent management SHALL be fully operable by keyboard with visible focus, dialogs trapping and restoring focus, every status carrying icon plus text label, and layout holding at 390, 1024 and 1440 px in both themes under `prefers-reduced-motion`. (UF-06, UF-14; DW-021; ADR-019; brand-guide §05)

#### Scenario: Keyboard-only management path

- **WHEN** a keyboard-only user opens the hub, creates a provider in the dialog, disables it, and closes
- **THEN** every control is reachable and operable with visible focus, and focus returns to the invoking control each time

#### Scenario: State is never colour alone

- **WHEN** a provider is disabled or unreachable
- **THEN** its row shows the state word and symbol beside the colour, in both themes

#### Scenario: Running-on-disabled count is visible

- **WHEN** tasks are still running on a disabled provider
- **THEN** its hub row and the Agents/Providers view show that count as text beside the Disabled state

### Requirement: Change picker with New change creates a stub
The task-create dialog and the TUI `:new-task` flow SHALL offer a change picker (existing changes from the metadata endpoint, plus "New change") with identical behaviour in both (UF-14); choosing "New change" creates the change (proposal stub plus `tasks.md`) and links the task, and the picker is keyboard operable. (DW-004, DW-003; ADR-019, ADR-020)

#### Scenario: New change in the picker creates a stub and links
- **WHEN** a user creates a task choosing "New change" with a title
- **THEN** the change folder, proposal stub and `tasks.md` exist, the task's line is appended, and the task shows the link

#### Scenario: Picker is keyboard operable
- **WHEN** a keyboard user opens the task-create dialog
- **THEN** the change picker and "New change" are reachable and operable by keyboard, with focus returned on close

#### Scenario: TUI picker matches the Web UI
- **WHEN** a user creates a task through the TUI `:new-task` picker
- **THEN** the same choices produce the same stub, the same line and the same recorded link as the Web dialog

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

### Requirement: Setup step navigation does not overflow on phones

The web UI SHALL render the setup wizard step navigation without horizontal overflow of its container at viewport widths of 320px and 390px. Unreachable steps SHALL keep their reason available (for example via a tooltip) without inlining it into the step label. (DW-003, DW-024; ADR-019)

#### Scenario: Step nav fits the viewport

- **WHEN** the setup view is rendered at a viewport width of 390px
- **THEN** the step navigation container scrolls horizontally only when its content exceeds the container width, and no step label inlines a long reason string

### Requirement: Overview KPI values fit their cards on phones

The web UI SHALL render overview KPI values without overflowing their cards at a viewport width of 320px. (DW-003, DW-024; ADR-019)

#### Scenario: KPI value fits the card

- **WHEN** the dashboard is rendered at a viewport width of 320px
- **THEN** each KPI value stays within its card and does not overflow the viewport

### Requirement: The Web Architect plan panel supports a per-task weight

The Web Architect plan panel SHALL provide a weight selector covering `trivial`, `small`, `standard`, `heavy` and `critical`. Changing it refetches the plan with `?weight=`. (ADR-019)

#### Scenario: Selecting a weight refetches the plan

- **WHEN** the user selects `heavy` in the panel
- **THEN** the panel requests `GET /v1/architecture?weight=heavy` and renders that plan

### Requirement: Paginated vault and task API consumers unwrap rows safely (DW-003, DW-024; ADR-019)
Web UI views consuming paginated `PageResult` endpoints SHALL read `.rows` and SHALL NOT call array methods on the envelope object.

#### Scenario: Providers view opens with zero or more vault keys
- **WHEN** `GET /v1/vault/keys` returns `{ rows: [], total: 0 }` and the user opens Providers
- **THEN** no `TypeError` is thrown and both detected and registered provider sections render

#### Scenario: Add/Edit provider and agent dialogs read vault key rows
- **WHEN** the user opens the Add provider or Add agent dialog with a paginated vault key response
- **THEN** `vaultKeys` receives an array of key rows and the dialog renders without throwing

#### Scenario: Projects list reads paginated task rows
- **WHEN** `GET /v1/tasks` returns `{ rows: [...], total: N }`
- **THEN** the Projects view shows the accurate task counts without throwing

### Requirement: Web package is typechecked by the workspace gate (DW-022; ADR-016, ADR-019)
`scripts/typecheck.ts` SHALL typecheck both the root tsconfig and `packages/web/tsconfig.json`, failing non-zero on any type error in either.

#### Scenario: Type error in packages/web fails typecheck
- **WHEN** `node scripts/typecheck.ts` runs against a workspace with a `PageResult` mismatch in `packages/web`
- **THEN** the command exits non-zero and names the offending file and line

### Requirement: Discovery device readings are populated before first scan (DW-016; ADR-023)
`devweft serve` SHALL refresh the host device probe before caching the initial discovery report so `/v1/setup/discovery` does not serve placeholder zeros.

#### Scenario: Fresh Windows serve reports real CPU and RAM in discovery
- **WHEN** `devweft serve` boots on a fresh home and a client requests `GET /v1/setup/discovery`
- **THEN** `device.cpuCores` and `device.memoryGb` match the host's measured values (non-zero)

### Requirement: Windows discovery resolves runnable shims without DEP0190 (DW-002; ADR-023)
On Windows, agent binary lookup SHALL prefer `PATHEXT` runnable shims (`.exe`/`.cmd`) over extensionless POSIX shims, and `createOpenCodeListing` SHALL NOT pass an args array with `shell: true`.

#### Scenario: OpenCode listing emits no DEP0190 warning
- **WHEN** `createOpenCodeListing` runs on Windows
- **THEN** it completes without emitting Node `DEP0190` deprecation warnings

### Requirement: Vite dev config supports controller API proxying (DW-003; ADR-019)
`packages/web/vite.config.ts` SHALL proxy `/v1` requests to `DEVWEFT_CONTROLLER_URL` when set during local development without affecting production builds.

#### Scenario: Dev server forwards `/v1/version` to configured controller
- **WHEN** `DEVWEFT_CONTROLLER_URL` is set and Vite runs in dev mode
- **THEN** `/v1/*` requests proxy to that loopback controller URL

### Requirement: Overview shows a guided Start Here card when empty (DW-003, DW-021; ADR-019, ADR-041)
When no project is registered or no working provider is configured, the Overview SHALL present clear action cards for starting from an idea, opening an existing project, and configuring a provider.

#### Scenario: Fresh install shows three actionable entry points
- **WHEN** a user opens the Web UI with zero projects
- **THEN** the Overview displays cards for Start from an idea, Open existing project, and Set up AI provider with working buttons

### Requirement: Lifecycle stepper shows current project stage honestly (DW-021, DW-024; ADR-019)
When a project is active, the Overview SHALL display a plain-language lifecycle strip (`Idea & BRS → OpenSpec → Build → Test & Review → Deploy`) derived from real project state and naming the next action.

#### Scenario: Project with OpenSpec changes highlights Spec/Build stage
- **WHEN** an active project has OpenSpec changes and zero running tasks
- **THEN** the lifecycle strip reflects real counts and does not show fabricated progress

### Requirement: Single-command launcher simplifies startup (DW-001, DW-003, DW-021; ADR-020)
`devweft start` SHALL reuse an existing healthy controller or start one, wait until `/v1/version` responds, and print the Web UI URL (or attach `--tui`).

#### Scenario: Existing controller is reused cleanly
- **WHEN** `devweft start` runs while a healthy controller already listens on `livedata.json`
- **THEN** it prints the active status and fresh UI link without spawning a duplicate controller

### Requirement: Metrics and trends are readable

The Overview SHALL show each metric chip's label, value and hint as separate, spaced elements on an even grid, and SHALL draw the 14-day integration trend as bars with a text alternative instead of a raw `date: value` list.

#### Scenario: Overview metrics

- **WHEN** the owner opens Overview
- **THEN** each chip reads label, value, hint with visible separation and the trend renders as one bar per day with an accessible summary

### Requirement: People see readable text, not event codes

Failure reasons, escalation reasons and live log lines SHALL be shown as short human sentences with the task id and time; raw event-kind lists and internal event ids SHALL NOT be shown. Home-directory paths SHALL be shown as `~/…`, and unknown values SHALL use one consistent marker.

#### Scenario: Escalated task

- **WHEN** a task escalated after exits without a report and exhausted retries
- **THEN** the reason reads like "2 attempts ended without a report; retries used up", not a comma list of event kinds

### Requirement: Status panels tell one consistent story

When no architect is available, the architect plan panel SHALL NOT label the empty slot `primary`, SHALL NOT claim the primary is active, and SHALL state the reason once.

#### Scenario: No architect listed

- **WHEN** no architect model is listed
- **THEN** the panel shows a single "No architect model is listed" message with the fix, and no `primary` badge or hand-back claim

### Requirement: Model eligibility in the web matches the scheduler

The Models view SHALL show the eligibility the scheduler would apply, including reviewed-overlay rescue, and a missing catalogue SHALL be a quiet empty state without a console error.

#### Scenario: Overlay-rescued gateway route

- **WHEN** `omniroute/coding-free-fallback` is listed by the reviewed overlay because the gateway answers 401
- **THEN** the Models view shows it eligible with source overlay

### Requirement: The expired-link page uses the product styling

The page shown for a used or expired one-time UI link SHALL use the product's typography and colours and SHALL tell the person to run `devweft ui`.

#### Scenario: Reused link

- **WHEN** a person opens a one-time link a second time
- **THEN** a styled page explains the link expired and shows `devweft ui`

### Requirement: Viewing never writes

Opening or switching web views SHALL NOT record events or change stored state; a knowledge sync SHALL run only on the person's explicit action.

#### Scenario: Visiting Knowledge

- **WHEN** the person opens each Knowledge tab
- **THEN** no `knowledge.synced` event is recorded

### Requirement: Phone layouts keep content reachable

At 390 px width, wide tables SHALL scroll horizontally inside their card with a visible cue or stack as cards, live log lines SHALL wrap, and tab rows SHALL scroll so every tab is reachable.

#### Scenario: Providers on a phone

- **WHEN** the Providers table is wider than the screen
- **THEN** it scrolls inside its card and an edge cue shows more columns exist

### Requirement: Learning paths stay compact

Learning path cards SHALL list packs shared by several paths once, SHALL show availability with a quiet badge, and SHALL NOT log a console error before the person enrols in a mission.

#### Scenario: Not enrolled

- **WHEN** the person opens Learn without an enrolment
- **THEN** no request error appears in the console and shared packs are not repeated in every card

### Requirement: Badges are readable in both themes

Status badges SHALL meet a 4.5:1 text contrast ratio in the light and dark themes.

#### Scenario: Light theme warning badge

- **WHEN** a MISSING LOCALLY badge renders in the light theme
- **THEN** its text-to-background contrast is at least 4.5:1

### Requirement: One-click merge into the target branch
An integrated task's merge step SHALL offer "Merge into <target>" that, after an inline confirmation, calls `POST /v1/projects/:id/merge-integration`. The controller SHALL accept only a local human principal, SHALL refuse conflicts and a checked-out target with uncommitted tracked changes without changing anything, SHALL abort a failed merge leaving the target unchanged, and on success SHALL approve every integrated task whose integration merge is now in the target.

#### Scenario: Confirmed merge approves the task
- **WHEN** a local person confirms Merge into main for an integrated task with a clean checkout
- **THEN** main contains ai/integration and the task becomes approved-merge

#### Scenario: Conflict changes nothing
- **WHEN** ai/integration conflicts with main
- **THEN** the page shows the conflict with its paths and main is unchanged

#### Scenario: Remote session refused
- **WHEN** a paired remote session calls the merge route
- **THEN** it gets 403 and the repository is unchanged

### Requirement: Requirements chat uses connected providers
The Chat & spec page SHALL let a person start a requirements chat by picking a provider registered on Connections (with its known models) or a registered agent CLI, without typing a base URL. For a session whose base URL matches a registered provider, the controller SHALL send that provider's vault-bound key and SHALL NOT return or log it; the `DEVWEFT_IDEATION_API_KEY` environment variable remains a fallback.

#### Scenario: Local provider chat needs no environment key
- **WHEN** a person picks the registered local provider `ollama-e2e` and one of its models and starts a chat
- **THEN** the session uses the provider's base URL, cost class free, and replies without any server environment variable

#### Scenario: Registered key is used by reference
- **WHEN** a session's base URL equals a registered provider's base URL that has a vault key bound
- **THEN** the upstream call carries that key and no API response contains it

### Requirement: Integrated tasks show the merge step
A task in `integrated` SHALL show the merge step on the task page and on Reviews: the git command that merges `ai/integration` into the project's target branch, an action that opens a shell session in the project with that command typed but not run, and Approve merge, which calls `POST /v1/tasks/:id/approve-merge` and shows the controller's refusal text when the merge is not yet in the target branch. DevWeft SHALL NOT run the merge itself (ADR-028).

#### Scenario: Approve before merging explains what to do
- **WHEN** a person presses Approve merge before `ai/integration` is merged into `main`
- **THEN** the page shows the controller's message naming the git command and the task stays `integrated`

#### Scenario: Merge from the web terminal
- **WHEN** a person presses Open terminal with the command
- **THEN** a project shell session opens in the web terminal with the merge command typed and not executed

### Requirement: Vault unlock from the Keys page
When the vault is locked and the controller offers unlock, the Keys page SHALL show a passphrase field that calls `POST /v1/vault/unlock`; the passphrase SHALL NOT be stored in the browser or echoed back.

#### Scenario: Unlock with a passphrase
- **WHEN** a person enters the vault passphrase and presses Unlock
- **THEN** the lock state refreshes to unlocked and Add a key becomes usable

### Requirement: Run settings editable on the web
Settings General SHALL edit `testCommand`, `maxWorkers` and `stallMinutes` through `PUT /v1/config/:key`, showing schema refusals inline. Spend, sandbox, egress, gateway and editor keys SHALL stay CLI-only.

#### Scenario: Change the worker cap
- **WHEN** a local person sets max workers to 3 and saves
- **THEN** the controller stores 3 and the field shows the saved value

### Requirement: Web-first empty states
Empty states on Tasks and Keys SHALL name the web action that fills them (New task, Chat & spec, Add a key) rather than a CLI command. The project folder browser SHALL hide dot-folders.

#### Scenario: Empty project tasks
- **WHEN** a project has no tasks
- **THEN** the empty state offers New task and Chat & spec, with no CLI command

### Requirement: Chat rename and delete
The Chat page SHALL give each chat in the list a Rename and a Delete action. Rename SHALL edit the title inline: Enter or leaving the field saves, Escape cancels. Clicking the thread title SHALL also rename the open chat. Delete SHALL ask for confirmation inline, without a browser dialog, and the confirmation SHALL state that saved BRS and OpenSpec files in the project are kept. Deleting the open chat SHALL open New chat. (DW-021; ADR-019)

#### Scenario: Rename inline
- **WHEN** the user chooses Rename on a chat, types a new name and presses Enter
- **THEN** the list and the thread title show the new name

#### Scenario: Cancel a rename
- **WHEN** the user presses Escape while renaming
- **THEN** the old name stays

#### Scenario: Delete the open chat
- **WHEN** the user chooses Delete on the open chat and confirms
- **THEN** the chat leaves the list, New chat opens and the project files stay

### Requirement: Open chat in the URL
The open chat SHALL be addressable as `#/p/<project>/chat/<sessionId>`. Opening or creating a chat SHALL update the URL, and loading that URL SHALL reopen the chat. `#/p/<project>/chat` SHALL open a new chat. (DW-021)

#### Scenario: Reload keeps the chat
- **WHEN** the user reloads the page while a chat is open
- **THEN** the same chat opens again

### Requirement: Chat brand and design tokens
The assistant avatar and the empty-state mark SHALL use the DevWeft logo mark used by the shell's brand link. The chat styles SHALL use the app's design tokens; the only literal colour SHALL be white text on the user bubble, whose background SHALL be the primary-button colour. (ADR-020)

#### Scenario: Assistant reply shows the DevWeft logo
- **WHEN** an assistant reply is shown
- **THEN** its avatar is the DevWeft logo, not a generic bot icon

#### Scenario: User bubble matches primary buttons
- **WHEN** the user's message is shown in light or dark theme
- **THEN** its bubble uses the primary-button background colour

### Requirement: Setup renders in the app shell with working step navigation
The web UI SHALL render the Setup section inside the normal application shell, with the sidebar and top bar shown as on every other section. Every step in the Setup step navigation other than the current one SHALL open its step when activated; opening a later step SHALL mark the steps passed over as skipped and SHALL keep every durable answer. (DW-003, DW-006, DW-024; ADR-019, ADR-041)

#### Scenario: Setup keeps the sidebar
- **WHEN** a person opens `#/setup`
- **THEN** the sidebar and top bar are shown and the Setup step content renders in the main area

#### Scenario: A later step opens from the step navigation
- **WHEN** a person on the Detect step activates the "Add a key" step
- **THEN** the Add a key step is shown and the Profile and Recipe steps show as skipped

### Requirement: Task activity is a filterable, coloured timeline
The task Activity tab SHALL show the task's events newest first as a timeline; each event SHALL show a family icon and colour (lifecycle, agent, review, integration, spec, problems), its label, the actor as a chip and its relative and absolute time. The timeline SHALL offer family filters with counts, keep its header visible and scroll in its own container. Event text SHALL render as text, never as HTML. (DW-003, DW-024; ADR-019)

#### Scenario: A failed transition stands out
- **WHEN** a task has a transition event to `failed`
- **THEN** the event shows in the problems family colour and the Problems filter lists it

### Requirement: Event payloads render as readable details
Each timeline event with a payload SHALL offer collapsible details that render short values as key/value rows and nested or long values as code blocks, never as one raw JSON line. (DW-003, DW-024; ADR-019)

#### Scenario: Payload details are readable
- **WHEN** an `attempt-launched` event carries an owner and a nested environment object
- **THEN** its details show `owner` as a key/value row and the nested object in a JSON code block

### Requirement: Task overview presents a status banner and a structured contract
The task Overview tab SHALL show a status-aware banner naming the state and the next step, and SHALL present the task contract as separate sections (objective, acceptance criteria, in scope, out of scope, expected tests) each with its own heading colour and icon. Acceptance criteria SHALL render as a checklist that shows as met only when the task is verified (reviewed, integrated, approved-merge, done or completed). (DW-003, DW-024; ADR-019)

#### Scenario: Review banner
- **WHEN** a person opens the Overview of an `awaiting-review` task
- **THEN** the banner reads "Ready for review" and points to the Changes tab

#### Scenario: Checklist state
- **WHEN** a task with acceptance criteria is `running`
- **THEN** the checklist is labelled as not yet verified and no criterion shows a tick

### Requirement: Code, long values and tables never widen the page
The web UI SHALL render multi-line code and payload values in a shared code block with a language label, a copy control and its own scroll, SHALL render paths and identifiers as mono chips that wrap, SHALL place wide tables in a container that scrolls horizontally by itself, and SHALL style scrollbars thinly with theme tokens. The page itself SHALL NOT scroll horizontally. (DW-003, DW-024; ADR-019)

#### Scenario: Long payload line
- **WHEN** an event payload holds a 2,000-character single-line value
- **THEN** the value scrolls inside its code block and the page width is unchanged

#### Scenario: Wide licences table on a phone
- **WHEN** the About tab is shown at 390px wide
- **THEN** the licences table scrolls inside its wrapper and the page does not scroll sideways

### Requirement: One tab style across the web UI
Every tab strip (area tabs, project tabs, task tabs) SHALL share one style: an optional icon, the label, an accent underline on the selected tab and an optional count badge. Tab strips SHALL support arrow keys, Home and End as WAI-ARIA tabs. (DW-003, DW-024; ADR-019)

#### Scenario: Keyboard on task tabs
- **WHEN** focus is on the Overview task tab and the person presses End
- **THEN** the Evidence tab is selected and focused

### Requirement: Every page uses one page-title style
The web UI SHALL render the top-level title of every page (Overview, Tasks, Reviews, Activity, Agents, Connections, Knowledge, Learn, Projects, Settings, Setup, a task page and a project page) with one shared style: the same font size, weight and line height and the brand gradient used by the Settings title, with a plain system colour under forced colours. A page inside a tabbed area SHALL show its own heading in one shared subtitle style below the area title. (DW-003, DW-024; ADR-019, ADR-041)

#### Scenario: Tasks and Reviews titles match
- **WHEN** a person opens the Tasks page and then the Reviews page
- **THEN** both titles render with the same size, weight and brand gradient

#### Scenario: Forced colours keep the title readable
- **WHEN** the browser runs in forced-colours mode
- **THEN** page titles render in the system text colour without the gradient

### Requirement: Page headers follow one structure
Each page header SHALL follow the order breadcrumb, title, lede, then tabs or actions, with the same spacing on every page, and a page SHALL NOT show two top-level titles. (DW-003, DW-024; ADR-019)

#### Scenario: Setup shows one title
- **WHEN** a person opens Setup
- **THEN** the page shows the single title "Get DevWeft ready" with one breadcrumb, and the wizard heading is available to screen readers only

### Requirement: Sections share the Settings card language
Section blocks across areas SHALL use the Settings card treatment (surface card, coloured uppercase heading) and list tables SHALL sit in a framed card with uppercase column headers, using design tokens only. (DW-003, DW-024; ADR-019)

#### Scenario: Agents sections are cards
- **WHEN** a person opens Agents → Workers
- **THEN** each section renders as a card with a coloured uppercase heading like Settings → General

### Requirement: Buttons use one button family
Every action button SHALL use the shared button family (base class plus a primary, secondary, ghost or destructive variant, small size in table rows), and a primary button in a form SHALL keep its natural width. (DW-003, DW-024; ADR-019)

#### Scenario: Save key is a normal primary button
- **WHEN** a person reaches the Setup "Add a key" step with local scope
- **THEN** "Save key for <provider>" renders as a normal-width primary button

### Requirement: Task conversation has room to read
The task Activity tab SHALL show the Conversation as a card whose message log scrolls within a height of up to the smaller of 60% of the viewport and 560 pixels, with Send as the primary action. (DW-003, DW-024; ADR-019)

#### Scenario: A long conversation scrolls inside its card
- **WHEN** a task has more conversation entries than fit in the card
- **THEN** the log scrolls inside the card and the composer stays below it

### Requirement: Web session terminal
The web UI SHALL list the selected project's live agent sessions and SHALL open any of them in an in-browser terminal that renders the stream frames of `GET /v1/sessions/:id/stream` with their colours, sends typed keys to `POST /v1/sessions/:id/input`, and follows the panel size through `POST /v1/sessions/:id/resize`. A waiting session SHALL be visibly marked. Kill and revive SHALL be available from the list. Session text SHALL never be interpreted as HTML. (ADR-044; PRD DW-003, DW-024)

#### Scenario: Watching a running session
- **WHEN** a person opens a running `shell` session and the shell prints `dw-42`
- **THEN** the terminal shows `dw-42` without a page reload

#### Scenario: Answering a prompt
- **WHEN** the session waits on a trust prompt and the person presses Enter in the terminal
- **THEN** the key reaches the session and the status leaves `waiting`

#### Scenario: Card opens the session
- **WHEN** a person activates a live-session card on the Overview board
- **THEN** that session opens in the web terminal

### Requirement: Chat workspace
The project Chat & spec page SHALL fill the content area with three panes that scroll independently, with no page-level scroll. The panes SHALL be a searchable chat list, the message thread and a collapsible Spec panel. Below 900 px wide, the chat list and the Spec panel SHALL collapse to toggles. The thread SHALL show a typing indicator while waiting and an error message with Retry on failure. (PRD DW-021; ADR-020)

#### Scenario: Chat list entries
- **WHEN** a project has chats
- **THEN** each one is listed with its title, a model chip and its relative time, and the open chat is highlighted

#### Scenario: Spec steps report progress
- **WHEN** a person runs Validate & Sync Tasks from the Spec panel
- **THEN** the step shows running, then done or error with the controller message, and each created or updated task is listed as a link to its task overview

### Requirement: Chat composer and model picker
The composer SHALL be pinned below the thread. Enter SHALL send and Shift+Enter SHALL insert a newline. The composer SHALL hold a provider/model picker showing the provider, the model and a free, paid or unknown cost badge. A model change SHALL apply to the open chat on the next send. (PRD DW-021, DW-011)

#### Scenario: First message starts a chat
- **WHEN** a person on a new chat types an idea and presses Enter
- **THEN** a chat is created on the picked route, titled from the first line of the message, listed in the chat list, and the reply appears in the thread

#### Scenario: Shift+Enter keeps writing
- **WHEN** a person presses Shift+Enter in the composer
- **THEN** a newline is inserted and nothing is sent

#### Scenario: Switch model mid-chat
- **WHEN** a person picks another model for an open chat and sends a message
- **THEN** the chat is switched to that route before the message is sent, and the header shows the new model

### Requirement: Safe chat Markdown
Assistant replies SHALL render as React elements built from parsed Markdown tokens, never as an HTML string. Raw HTML SHALL display as text. Only these elements SHALL be emitted: paragraphs, headings, lists, blockquotes, emphasis, tables and code. Links SHALL keep an `http(s)` href only. Images SHALL render as their alt text. Fenced code SHALL render in a monospace block with its language label, a Copy button and horizontal scrolling. (DW-021; ADR-019)

#### Scenario: Script in a reply is inert
- **WHEN** a reply contains `<script>` or an `<img onerror>` tag
- **THEN** the thread shows the text and no such element is created

#### Scenario: Code block can be copied
- **WHEN** a reply contains a fenced `ts` block
- **THEN** it renders with the label `ts` and a Copy button that copies the code

### Requirement: Streaming chat reply
The Chat & spec page SHALL send messages through the streamed reply route and show the assistant bubble as soon as the first text arrives, appending text rendered with the safe chat Markdown renderer (no raw HTML). The thread SHALL follow the growing reply only while the reader is near the bottom.

#### Scenario: Reply grows in place
- **WHEN** the first delta arrives
- **THEN** the thinking dots are replaced by an assistant bubble whose Markdown grows with each delta

### Requirement: Stopping and falling back
While a reply streams, the composer SHALL offer a Stop button that aborts the request. Errors SHALL keep the inline Retry and Dismiss actions. A JSON, 404 or 501 answer SHALL fall back to the non-streaming behaviour.

#### Scenario: Stop
- **WHEN** the user presses Stop during a reply
- **THEN** the request is aborted, no assistant turn is kept, and the error line offers Retry

#### Scenario: Older controller
- **WHEN** the controller answers the streamed send with JSON, 404 or 501
- **THEN** the page shows the reply as the non-streaming send did

### Requirement: Learn chapter verify collects the check inputs
The web Learn mission view SHALL, when a learner activates "Verify checks" on a chapter whose registered checks need input, show labelled inline fields in that chapter card before anything is sent: a checkbox "I have finished this chapter" for learner-confirms, and text fields for file-exists (path), openspec-valid (change name), tests-pass (test command) and url-responds (URL). A chapter whose checks need no input (git-has-commit) SHALL verify at once. (DW-026, DW-003; ADR-019)

#### Scenario: Fields appear for learner-confirms
- **WHEN** a learner presses "Verify checks" on Problem discovery
- **THEN** the chapter card shows the "I have finished this chapter" checkbox, a Verify button and a Cancel button, and no request is sent yet

#### Scenario: Cancel sends nothing
- **WHEN** the verify fields are open and the learner presses Cancel
- **THEN** the fields close and no request is sent

### Requirement: Learn verify sends the inputs in the request body
The Verify button SHALL send the values in the verify request body (`confirmed: true`, `path`, `change`, `testCommand`, `url`) and SHALL stay disabled while a field is empty or the box is unchecked. The test command SHALL be split on whitespace into an argv array, shown to the learner, and never sent as a shell string. Other verbs SHALL send an empty body. (DW-026; ADR-019, ADR-041)

#### Scenario: Learner confirms a chapter
- **WHEN** a learner ticks "I have finished this chapter" and presses Verify
- **THEN** the verify request body is `{"confirmed": true}`

#### Scenario: File path is sent
- **WHEN** a learner enters `plan.md` for Product planning and presses Verify
- **THEN** the verify request body is `{"path": "plan.md"}`

#### Scenario: Test command is argv
- **WHEN** a learner enters `npm test` as the test command
- **THEN** the form shows `["npm","test"]` and the verify body carries `testCommand: ["npm", "test"]`

#### Scenario: Empty input sends nothing
- **WHEN** a field is empty or the box is unchecked
- **THEN** the Verify button is disabled and no request is sent

### Requirement: An integration conflict is shown where the person acts
The web Reviews row and task page SHALL show the last refused integration of a task as "Conflicts with ai/integration at <paths>" with "Redo on latest" and "Reject", instead of offering Integrate as if nothing happened. (DW-010; ADR-028)

#### Scenario: Conflicted task shows the conflict and the way out
- **WHEN** a reviewed task's last integration was refused for conflicts
- **THEN** its Reviews row shows the conflicting paths with Redo on latest and Reject

### Requirement: Web Learn area shows packs and install profiles with confirm-after-preview

The Web UI Learn area SHALL show installed packs (id, version, state, tier, digest, measured size)
and the five install profiles from the loopback API, SHALL preview a profile plan before any
mutation, and SHALL apply only after explicit user confirmation with local session scope.
Unmeasured sizes SHALL show `unknown`, never `0`; an empty install SHALL explain how to import a
folder; API failures SHALL show an error banner. (DW-021, DW-005; ADR-041, ADR-017)

#### Scenario: Panel shows empty state on a clean install

- **WHEN** no pack is installed and the Learn area opens
- **THEN** the panel shows zero packs, `unknown` for unmeasured totals, and the local
  `devweft pack install --from <folder>` instruction

#### Scenario: Profile apply requires preview and confirmation

- **WHEN** the user activates a profile in the panel
- **THEN** a plan dialog lists additions, keeps, missing packs, removals, runtime status,
  peak temporary space and blockers; nothing changes until Apply is confirmed

#### Scenario: Read-only session cannot mutate

- **WHEN** the session lacks local scope
- **THEN** profile buttons are disabled and a note explains that applying needs local scope

### Requirement: Motion respects reduced-motion preferences

The pack and profile panel SHALL use short entrance, skeleton and hover motion driven by
existing motion tokens, and SHALL disable all panel animation and transitions under
`prefers-reduced-motion: reduce`. Existing colours and tokens SHALL NOT change.
(DW-021; ADR-041)

#### Scenario: Reduced motion disables panel animation

- **WHEN** the operating system requests reduced motion
- **THEN** the panel renders without entrance, shimmer, float or hover transforms

### Requirement: Agent progress board
The web UI SHALL show, for the selected project, one card per agent at work: each leased/running task (agent or model from the lease owner, task title, state, elapsed time, latest transcript line) and each running or waiting live session (agent, model, linked task if any). Cards SHALL link to the task or session. With no agent at work the board SHALL say so in one line and offer the next ready task. (PRD DW-003, DW-021; ADR-044)

#### Scenario: A worker is running
- **WHEN** a task of the selected project is leased by `omniroute/coding-free-fallback`
- **THEN** the Overview shows a card with that model, the task title, state `running`, elapsed time and the latest activity line, linking to the task page

#### Scenario: A live session waits for input
- **WHEN** a live session of the project is `waiting`
- **THEN** its card shows the agent, the word `waiting` and a waiting colour, linking to the session

#### Scenario: Nobody is working
- **WHEN** no task is leased or running and no session is live
- **THEN** the board shows one line saying no agent is working, not an empty grid

### Requirement: Hash routes address every page and task

The web UI SHALL keep its location in the URL hash (ADR-019; DW-003): project pages under `#/p/:project/…` (overview, tasks, `tasks/:id/:tab`, reviews, chat, activity) and workspace pages under `#/agents`, `#/connections`, `#/knowledge`, `#/learn`, `#/settings` and `#/setup`. Task list filters SHALL live in the query (`?state=&q=`). Back, refresh and a pasted link SHALL restore the same page; an unknown route SHALL fall back to the project overview.

#### Scenario: Refresh keeps the page

- **WHEN** the user is on `#/p/demo-alpha/tasks/alpha-05/changes` and reloads
- **THEN** the task page for `alpha-05` opens on the Changes tab

#### Scenario: Back returns to the previous page

- **WHEN** the user opens Tasks, then a task, then presses Back
- **THEN** the Tasks list shows again with the same filters

#### Scenario: Unknown route

- **WHEN** the hash is `#/does/not/exist`
- **THEN** the router resolves to the selected project's overview without an error

### Requirement: Task list search and filters refetch

The Tasks list SHALL refetch when the search text (debounced 200 ms) or the state filter changes, sending `q` and `status` to the existing list route (DW-003; WUX-01).

#### Scenario: Search narrows the rows

- **WHEN** the user types `alpha-07` in the task search
- **THEN** a list request carrying `q=alpha-07` is sent and only matching rows render

### Requirement: Task page with changes and activity

A task SHALL open as a page with the tabs Overview, Changes, Activity and Evidence (DW-003, DW-024; ADR-019). Changes SHALL list changed files with +/− counts and show the selected file's unified diff as inert text. Activity SHALL list task events and conversation, and the agent transcript from `GET /v1/tasks/:id/transcript` when that route answers; a 404 or 501 SHALL render "Transcript not available yet", not an error.

#### Scenario: Diff split by file

- **WHEN** the task diff touches two files
- **THEN** the Changes tab lists both paths with their +/− counts and shows the first file's hunks

#### Scenario: Empty diff

- **WHEN** the task branch has no changes
- **THEN** the Changes tab shows an empty state "No changes on the task branch yet"

#### Scenario: Transcript route missing

- **WHEN** `GET /v1/tasks/:id/transcript` returns 404
- **THEN** the Activity tab still lists events and shows "Transcript not available yet"

### Requirement: Connection status follows the event stream

The top bar SHALL show Connected, Reconnecting or Offline from the live `/v1/events` stream state (ADR-018; DW-021; WUX-05). A stream error SHALL show Reconnecting at once; no successful reconnect within 10 s, or a failed `/v1/version` probe, SHALL show Offline with a Retry action. A reopened stream SHALL show Connected.

#### Scenario: Controller stops

- **WHEN** the controller process stops while the UI is open
- **THEN** the status changes from Connected to Reconnecting and then Offline, never staying Connected

### Requirement: One component system with self-hosted fonts

The web UI SHALL use self-hosted Geist, Geist Mono and Inter fonts served same-origin (ADR-041, ADR-028), one implementation per control (Button, Input, Select, Table, Tabs, Sheet, Dialog, Toast, Tooltip, StatusBadge, EmptyState, Skeleton), 4 px-scale spacing, at most ten font sizes, opaque menus and dialogs, a visible focus ring, and 120–220 ms motion reduced to opacity under `prefers-reduced-motion` (DW-021).

#### Scenario: Font sizes stay within the scale

- **WHEN** the stylesheet is scanned
- **THEN** it declares no more than ten distinct `font-size` values

#### Scenario: Row menu never empty

- **WHEN** a task has no available actions
- **THEN** its row shows no actions menu instead of an empty popover

### Requirement: Status labels come from one map

Every view SHALL take a task status's label, tone and icon from one `statusMeta` map, so the same task shows the same label on Overview, Tasks, Reviews and the task page (DW-003; WUX-07).

#### Scenario: Held task

- **WHEN** a task is held
- **THEN** Overview and Tasks both label it with the same text from the map

### Requirement: Session terminal placeholder boundary

The routes `#/agents/sessions` and `#/p/:project/chat/:session` SHALL mount a `SessionTerminal` component that, until the ADR-044 sessions API exists, renders an explicit "Live sessions are not available yet" state and sends no input anywhere (ADR-044).

#### Scenario: Sessions page before the API

- **WHEN** the user opens `#/agents/sessions`
- **THEN** the page shows the not-available state and no terminal or input control

### Requirement: Setup opens on first run

Setup SHALL be a full-screen route `#/setup`, reachable from the sidebar and palette, and SHALL open automatically once when discovery reports no usable provider and the user has not dismissed it (DW-003, DW-006).

#### Scenario: First run

- **WHEN** the UI loads with no usable provider and no stored dismissal
- **THEN** the location becomes `#/setup`

### Requirement: Merged-but-skipped tasks are reported honestly
When `POST /v1/projects/:id/merge-integration` has merged `ai/integration` into the target branch, a task that cannot advance to `approved-merge` (for example because its linked change is archived) SHALL NOT fail the request or hide the completed merge. The response SHALL keep `approved` and add `skipped` with the task id and reason, other tasks SHALL still be approved, and the merge step SHALL name the skipped task as a note rather than an error. (ADR-028; DW-003, DW-022)

#### Scenario: Merged task whose linked change is archived is reported as skipped
- **WHEN** main is merged with ai/integration and an integrated task's linked change is archived
- **THEN** the request returns 200 with the merge result, the task is listed in `skipped` with its reason, other integrated tasks are still approved, and the page names the skipped task with a note rather than an error

### Requirement: Installable web app with an offline shell only
The web UI SHALL ship a web app manifest and a service worker that caches only the built app shell. The service worker SHALL never cache or serve `/v1/` responses, and the CSP SHALL allow only same-origin manifest and worker sources (ADR-046, ADR-019; DW-003).

#### Scenario: API never served from cache
- **WHEN** the service worker handles a request under `/v1/`
- **THEN** it passes the request to the network and stores nothing

#### Scenario: New build replaces the shell
- **WHEN** a new build's service worker activates
- **THEN** the old shell cache is deleted

### Requirement: Phone settings for install, passkey and notifications
On a remote session the web UI SHALL offer install help, passkey registration and a notifications opt-in, and SHALL say when the browser does not support one of them instead of failing silently (ADR-046; DW-003, DW-019).

#### Scenario: Unsupported push explained
- **WHEN** the browser has no Push API (for example iOS Safari outside the home-screen app)
- **THEN** the notifications setting says to install the app to the home screen first, and no subscription is attempted

### Requirement: Live session key bar on phones
At phone width the live agent session view SHALL show a key bar with Esc, Tab, Ctrl-C, arrow keys and Enter that sends those keys through the session input route (ADR-046, ADR-044; DW-003).

#### Scenario: Ctrl-C from the key bar
- **WHEN** a person on a phone taps Ctrl-C on the key bar of a live session
- **THEN** the session input route receives the Ctrl-C sequence for that session

### Requirement: Project areas without a project point to Projects
When no project is selected, choosing Tasks, Reviews or Chat SHALL open the Projects page and show a toast saying a project is needed, instead of silently staying on the overview. Overview and Activity keep their no-project views. (DW-003, DW-021; ADR-019)

#### Scenario: Tasks with no project
- **WHEN** no project is registered and the user picks Tasks, Reviews or Chat in the sidebar
- **THEN** the URL becomes `#/projects` and a toast says to add or select a project first

#### Scenario: Tasks with a project
- **WHEN** a project is selected and the user picks Tasks
- **THEN** the URL becomes `#/p/<project>/tasks` and no toast is shown

### Requirement: Spec panel recovers from its own drafts
Saving requirements SHALL commit the chat's own uncommitted OpenSpec draft with the BRS and SHALL still refuse, naming the files, when unrelated files are dirty. Draft OpenSpec change SHALL redraft when "Overwrite existing" is ticked, and otherwise SHALL say how to continue.

#### Scenario: Own draft does not block saving
- **WHEN** the chat's `openspec/changes/<slug>/` files are uncommitted and the person saves requirements
- **THEN** the BRS and those files are committed together

#### Scenario: Unrelated dirty file refuses
- **WHEN** an unrelated file is dirty and the person saves requirements
- **THEN** the save is refused and the message names the file

#### Scenario: Overwrite redrafts an existing change
- **WHEN** the change exists and the person drafts with "Overwrite existing" ticked
- **THEN** a new draft is committed in place of the old one

### Requirement: Spec panel shows why validation failed
A failed OpenSpec validation SHALL show up to the first 10 non-empty lines of openspec's output in the panel.

#### Scenario: Validation lines are shown
- **WHEN** drafting or syncing fails strict validation
- **THEN** the step's error shows openspec's validation lines

### Requirement: Chat Markdown line breaks
Chat Markdown SHALL render `<br>` as a line break, including in table cells, and SHALL keep all other model HTML escaped.

#### Scenario: Break in a table cell
- **WHEN** a model reply has `one<br>two` in a table cell
- **THEN** the cell shows two lines and any `<script>` or `<img>` stays escaped text

### Requirement: Chat picker lists the free router's real models
The chat picker SHALL offer the DevWeft free router's live models from `GET /v1/router/models`, with `devweft/auto` first and labelled "Auto (best available free model)", then `devweft/coding`, then each source model. Free-only refusal of paid and unknown routes SHALL stay unchanged.

#### Scenario: Real models with Auto first
- **WHEN** the free router is running with ready sources
- **THEN** the router route lists `devweft/auto`, `devweft/coding` and the sources' models, Auto first

#### Scenario: Router not running
- **WHEN** `GET /v1/router/models` is called while the router is stopped
- **THEN** it answers 503 with a plain message

### Requirement: Chat picker remembers the last choice per project
A new chat SHALL start with the person's last route and model for that project while that route is still offered, and otherwise with the first route.

#### Scenario: Stored route still offered
- **WHEN** the stored route is in the route list
- **THEN** the new chat uses it, with the stored model if the route still lists it

#### Scenario: Stored route gone
- **WHEN** the stored route is no longer offered
- **THEN** the new chat uses the first route

### Requirement: Update available banner
The web UI SHALL show a dismissible banner when a newer DevWeft release is available, with links to the release notes and to update instructions, and SHALL not show it again for that version once dismissed.

#### Scenario: New version
- **WHEN** `/v1/update` reports a newer version
- **THEN** the banner shows the version with "What's new" and "How to update"

### Requirement: Checks and run records in the web UI
The web UI SHALL let a person review and confirm detected checks per project, show each task's run records on its detail page, and show per-model first-try pass rate and average retries (DW-024, DW-017).

#### Scenario: Blocked by checks
- **WHEN** a task is blocked with `checks-failed`
- **THEN** its detail page shows the failing check and output tail with Resume task and Edit checks actions, and no Release hold action

#### Scenario: Edit checks
- **WHEN** the person chooses Edit checks on that task
- **THEN** Settings opens at the project's Automatic checks card

#### Scenario: Resume refused
- **WHEN** the server refuses the resume
- **THEN** the page shows the server's message and the task's current state

#### Scenario: Read-only session on a blocked task
- **WHEN** a read-only session opens a task blocked with `checks-failed`
- **THEN** no Resume task action is offered

### Requirement: Turning off checks and readable check output
The web UI SHALL let a person turn off a project's saved checks by removing all of them and saving, and SHALL keep check output inside its card (DW-003, DW-024).

#### Scenario: Turn off checks
- **WHEN** a person removes every saved check and presses Turn off checks
- **THEN** an empty list is saved and the card says `Automatic checks are off.`

#### Scenario: Nothing to turn off
- **WHEN** the project has no saved checks and the list is empty
- **THEN** the save button is disabled

#### Scenario: Read-only session
- **WHEN** a read-only session views the card
- **THEN** checks cannot be removed or turned off

#### Scenario: Long output line
- **WHEN** a run's output or AI review contains a long unbroken line
- **THEN** the text wraps inside its card

### Requirement: Auto-integrate choice when adding a project
The web project registration form SHALL offer an unchecked "Integrate automatically after a passed review" checkbox with help text saying it merges into `ai/integration` and that merging into the target branch stays manual. (DW-003, DW-014; ADR-019, ADR-028)

#### Scenario: Register with it on
- **WHEN** a person checks the box and registers the project
- **THEN** the project is created with auto-integrate on and the box is unchecked the next time the form opens

#### Scenario: Picking a folder keeps the choice
- **WHEN** a person checks the box and then picks a repository in the folder browser
- **THEN** the box is still checked

#### Scenario: Registration refused
- **WHEN** the controller refuses the registration
- **THEN** the form shows the refusal and keeps the checkbox value

### Requirement: Auto-integrate control in Settings
Web Settings SHALL show the current project's auto-integrate setting and let the user change it. Turning it on from a remote session SHALL ask for the passkey first. (DW-003, DW-014; ADR-019, ADR-046)

#### Scenario: Change in Settings
- **WHEN** a local user turns the setting on
- **THEN** the control shows on and the state is still on after a reload

#### Scenario: Remote session
- **WHEN** a remote session turns the setting on and confirms with the passkey
- **THEN** the control shows on

#### Scenario: Passkey cancelled or missing
- **WHEN** the passkey prompt is cancelled or the phone has no registered passkey
- **THEN** the control stays off and shows why

#### Scenario: Save or load fails
- **WHEN** loading or saving the setting fails
- **THEN** the control shows the error and does not claim a value the controller did not confirm

### Requirement: Web review shows automatic integration
When auto-integrate is on, every web pass confirmation SHALL say the task will also be integrated into `ai/integration`. After the pass the UI SHALL show the merge SHA or the refusal reason, and activity views SHALL label the integration as automatic. (DW-003, DW-024; ADR-019, ADR-028)

#### Scenario: Confirmation and success
- **WHEN** a person confirms a pass on Reviews or the task page and the merge is clean
- **THEN** one review command is sent and the notice shows the short merge SHA

#### Scenario: Refusal
- **WHEN** the automatic attempt is refused
- **THEN** the notice says the review passed but integration did not happen, with the reason, and the task offers its usual actions for that state

#### Scenario: Setting cannot be read
- **WHEN** the UI cannot read the setting before confirming
- **THEN** the confirmation says the task may also be integrated if the setting is on

#### Scenario: Activity label
- **WHEN** an `integration-recorded` event has `trigger: auto`
- **THEN** the activity entry says the integration was automatic

### Requirement: Choosing branches and commenting in Git & GitHub
The Git & GitHub tab SHALL offer the branch of every started task, push only the branches the user selects, open a pull request for the branch the user selects, show all returned issues and let the user comment on an issue. (DW-014; ADR-019, ADR-028)

#### Scenario: Push one branch
- **WHEN** the user selects one of several branches and confirms
- **THEN** only that branch is pushed

#### Scenario: Nothing selected
- **WHEN** no branch is selected for a push or a pull request
- **THEN** the matching button is disabled and the reason is shown

#### Scenario: Comment on an issue
- **WHEN** `comment-issues` is approved and the user submits an issue number and text
- **THEN** the comment is sent and the result is shown

#### Scenario: Comment scope missing
- **WHEN** `comment-issues` is not approved
- **THEN** the comment control is disabled and the missing scope is named

#### Scenario: Outcome in a collapsed list
- **WHEN** a branch beyond the first five has a push outcome
- **THEN** that row and its outcome are shown

#### Scenario: Typing a URL
- **WHEN** the user types `https://github.com/` one character at a time with SSH selected
- **THEN** the method changes to `gh` once the host is complete

### Requirement: Web review and merge send the commit shown
With auto-integrate on, every web pass confirmation SHALL load the pinned diff and send its `headSha`. The one-click merge confirmation SHALL load the merge preview and send its SHA. A stale refusal SHALL ask the person to look again. (DW-014, DW-022; ADR-019, ADR-028)

#### Scenario: Pinned pass
- **WHEN** a person confirms a pass
- **THEN** the command carries the SHA of the diff that was loaded

#### Scenario: Stale pass
- **WHEN** the controller answers `stale-review`
- **THEN** the UI says the work changed and reloads the diff

#### Scenario: Pinned diff unavailable
- **WHEN** the pinned diff has no SHA
- **THEN** the confirmation says the task will be passed without automatic integration

### Requirement: Undo integration in the web UI
An `integrated` task SHALL offer "Undo integration" on the task page and Reviews, asking for a reason and confirmation and showing any refusal. (DW-003, DW-010; ADR-019)

#### Scenario: Undo confirmed
- **WHEN** a person enters a reason and confirms
- **THEN** the task is shown as rejected and the notice shows the short revert SHA

#### Scenario: Undo refused
- **WHEN** the controller refuses
- **THEN** the UI shows the reason and the task stays integrated
