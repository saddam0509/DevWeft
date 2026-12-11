## ADDED Requirements

### Requirement: Design-token system with checked contrast

The web UI SHALL style itself through semantic CSS custom-property tokens (dark-first indigo-night base, light theme, aurora accents violet→cyan→teal, glass surfaces, 8 px grid) in light and dark themes, with an automated contrast check asserting WCAG 2.2 AA ratios for the text/background pairs used; state SHALL never be conveyed by colour alone (icon plus label). (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Token pairs meet AA contrast
- **WHEN** the token contrast test runs over the shipped token table
- **THEN** every text pair reports at least 4.5:1 and every non-text/large pair at least 3:1

#### Scenario: Dark theme is the default, light theme selectable
- **WHEN** the UI loads without a stored preference
- **THEN** the dark theme applies, and the theme toggle switches to the light theme and back

### Requirement: Responsive shell with bottom bar

The app shell SHALL provide a collapsible sidebar with the twelve sections (Dashboard, Tasks, Providers, Roles, Vault, Recipes, Logs, Approvals, Skills, Plugins, Settings, About) on wide screens and a bottom bar on phones (≤720 px), with tables becoming cards on narrow screens; every section SHALL remain keyboard reachable at 360 px and at 2560 px. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Bottom bar replaces sidebar on phones
- **WHEN** the viewport is 390 px wide
- **THEN** the bottom bar is shown with the primary sections and the sidebar is hidden, both landmarks remaining labelled

#### Scenario: Sidebar collapses on desktop
- **WHEN** a desktop user activates the collapse control
- **THEN** the sidebar shrinks to an icon rail and the same sections stay reachable by keyboard

### Requirement: Command palette

`Ctrl/Cmd-K` SHALL open a command palette (modal dialog with focus trap) that navigates sections, searches tasks by id/title, and runs actions (theme toggle, retry), operable entirely by keyboard with arrow keys, Enter, and Escape; reduced-motion SHALL leave it fully functional. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Palette opens on shortcut and navigates
- **WHEN** the user presses Ctrl/Cmd-K and selects a section with Enter
- **THEN** the palette closes and that section is shown with focus managed into the dialog correctly

#### Scenario: Palette searches tasks client-side
- **WHEN** the user types a task id fragment in the palette after tasks have loaded
- **THEN** matching tasks are listed and selecting one opens the Tasks view on that task

### Requirement: Motion respects reduced-motion

Animations (staggered entry, layout moves, animated threads and counters) SHALL use spring physics capped at 400 ms for navigation and SHALL be disabled or reduced to instant under `prefers-reduced-motion`; no animation SHALL exceed 400 ms on navigation. (DW-021; ADR-041, ADR-019).

#### Scenario: Reduced motion disables animation
- **WHEN** the user prefers reduced motion and navigates or a list renders
- **THEN** transitions are instant or absent and counters show their final values with no tween

#### Scenario: Navigation animation stays within budget
- **WHEN** navigation animation constants are inspected
- **THEN** every navigation duration is at most 400 ms

### Requirement: Dashboard with fixtures and live detection

The Dashboard view SHALL render live agent cards (motion-animated SVG threads flowing while an agent runs), a task board grouped by state, provider health, free vs paid runs, and recent escalations from `GET /v1/dashboard`; while the route is absent (404) it SHALL render contract fixtures with a visible fixture banner, and when the route returns 200 it SHALL render the live data with no banner. (DW-003, DW-024; ADR-041, ADR-018).

#### Scenario: Fixture banner while the route is absent
- **WHEN** `GET /v1/dashboard` returns 404
- **THEN** the dashboard renders the fixture agents, board, providers and escalations with a visible fixture-data banner

#### Scenario: Live data replaces fixtures without the banner
- **WHEN** `GET /v1/dashboard` returns 200 with dashboard data
- **THEN** the same widgets render the returned data and no fixture banner is shown

### Requirement: Premium shell chrome

The top bar SHALL show a project switcher, a connection status pill, and a theme toggle; decision outcomes SHALL appear as toasts alongside their live-region announcements, and loading states SHALL use skeleton placeholders that keep the `role="status"` summaries screen-reader equivalent. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Connection pill reflects controller reachability
- **WHEN** a fetch fails at the network level
- **THEN** the pill shows the unreachable state with an icon and label, and recovers when a fetch succeeds

#### Scenario: Skeleton keeps the live summary
- **WHEN** a view loads its data
- **THEN** skeleton placeholder blocks render while the existing status summary text remains available to assistive technology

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

### Requirement: Accessibility baseline

Every view SHALL provide labelled controls, landmark regions (header/nav/main), live regions (`aria-live`) for streamed content, visible focus, and full keyboard operation (Tab/Shift-Tab, Enter/Space, Escape, Ctrl/Cmd-K) with state never conveyed by colour alone; automated axe-core checks are part of implementation verification. (DW-021, DW-003; ADR-019, ADR-041).

#### Scenario: Keyboard-only task approval path
- **WHEN** a keyboard-only user tabs to the review queue, opens an item, and activates Approve
- **THEN** every step is reachable and operable by keyboard with visible focus at each stop

#### Scenario: Stream announced without focus theft
- **WHEN** live log/task events arrive while a user is elsewhere in the UI
- **THEN** `aria-live` announces summaries without moving focus or interrupting the current control

#### Scenario: Landmarks and labels present
- **WHEN** a screen-reader user loads any view
- **THEN** landmarks, headings in order, and labels on all controls are discoverable (automated axe check passes)
