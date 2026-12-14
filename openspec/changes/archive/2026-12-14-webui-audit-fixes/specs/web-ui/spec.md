# web-ui delta — webui-audit-fixes

## MODIFIED Requirements

### Requirement: Responsive shell with bottom bar
The app shell SHALL provide a text sidebar with the eight DESIGN §06 areas on wide screens and a bottom bar on phones (≤720 px) holding the first four areas plus a More sheet with the rest, with tables becoming cards on narrow screens; every section SHALL remain keyboard reachable at 360 px and at 2560 px without horizontal page overflow; at 390 px the Workers state-history timeline SHALL scroll inside its panel (segment labels and time axis fully reachable) and bottom-bar items SHALL keep at least 8 px padding to the bar edge with the safe-area inset preserved. (DW-022, DW-024; ADR-041, ADR-019).

#### Scenario: Bottom bar replaces sidebar on phones
- **WHEN** the viewport is 390 px wide
- **THEN** the bottom bar shows Overview, Projects, Tasks & reviews, Agents and More, the sidebar is hidden, both landmarks stay labelled and the page scroll width equals the viewport

#### Scenario: Sidebar collapses on desktop
- **WHEN** the viewport is 1024 px or wider
- **THEN** the sidebar stays a 224 px text list of the eight areas with no collapse control, so no section hides behind an icon rail

#### Scenario: State-history timeline is reachable at 390 px
- **WHEN** the viewport is 390 px wide and Agents › Workers is open
- **THEN** every segment label and the time axis are fully visible after scrolling inside the timeline panel, and the page shows no horizontal overflow

#### Scenario: Bottom-bar padding clears the bar edge at 390 px
- **WHEN** the viewport is 390 px wide
- **THEN** each bottom-bar item's padding to the left and right bar edges is at least 8 px and the safe-area inset still applies below the items

### Requirement: Design-token system with checked contrast
The web UI SHALL style itself through semantic CSS custom-property tokens projected from the single canonical `brand.tokens.json` source (R-G01), light and dark themes, with automated WCAG 2.2 AA contrast checks; glass tokens SHALL be tabled at composited ~72% alpha and state SHALL never be colour alone (symbol plus label); every interactive target SHALL be at least 40×40 px on desktop and 44×44 px at 390 px, including area tabs, header controls, task rows, chips, history controls, provider Test buttons, text buttons, the search input, and dialog/wizard actions. (DW-022; ADR-041, ADR-019).

#### Scenario: Token pairs meet AA contrast
- **WHEN** the token contrast test runs over the shipped token table
- **THEN** every text pair reports at least 4.5:1 and every non-text/large pair at least 3:1, glass pairs included at their new alphas

#### Scenario: Dark theme is the default, light theme selectable
- **WHEN** the UI loads without a stored preference
- **THEN** the dark theme applies, and the theme toggle switches to the light theme and back

#### Scenario: Wordmark gradient meets AA
- **WHEN** the wordmark gradient stops are checked against each theme's canvas
- **THEN** both the dark (#3B82F6→#22D3EE) and light (#1D4ED8→#0E7490) gradients report at least 4.5:1 at every stop

#### Scenario: Interactive targets meet the size floor
- **WHEN** the audit script scans every reachable control at 1440 px and at 390 px
- **THEN** no enabled control measures below 40×40 px at 1440 px or below 44×44 px at 390 px (WD-03…WD-14, WD-16)

## ADDED Requirements

### Requirement: Area tabs use the tab pattern
Area tabs SHALL be a `tablist` of `tab` controls with `aria-selected`, roving tabindex, and Left/Right/Home/End arrow-key navigation that moves focus and activates the tab (automatic activation), while keeping the existing URL/history navigation and `aria-current` behaviour. (DW-022; ADR-041).

#### Scenario: Arrow keys move between area tabs
- **WHEN** focus is on an area tab and ArrowRight, ArrowLeft, Home or End is pressed
- **THEN** focus and the active tab move to the next, previous, first or last tab, wrapping at the ends, and only the active tab is in the tab order

#### Scenario: Tab activation keeps routing
- **WHEN** a tab is clicked or activated by arrow key
- **THEN** the section behind the tab is shown, exactly as the previous button-based tabs behaved

### Requirement: Focus is retained across dialogs and view switches
Cancelling or closing a dialog or confirm SHALL return focus to the invoking control; switching views SHALL move focus to the new view's heading (WCAG 2.4.3), at every viewport including 390 px. (DW-022; ADR-041).

#### Scenario: Cancelled dialog returns focus to its trigger
- **WHEN** a dialog opened from a control is cancelled or closed (Cancel, Escape, Close)
- **THEN** focus is on the invoking control, never on `<body>`

#### Scenario: View switch focuses the new heading
- **WHEN** a control activates a view switch at 390 px
- **THEN** focus lands on the new view's first heading, never on `<body>`

### Requirement: Stale GETs are aborted and de-duplicated
The api client SHALL de-duplicate identical in-flight GETs and abort superseded requests for the same resource, so rapid tab/section switching never sends malformed queries and a stale response never overwrites fresher state. (DW-024; ADR-041).

#### Scenario: Rapid switches send one well-formed GET per resource
- **WHEN** the user switches tabs rapidly at 390 px
- **THEN** each resource is fetched at most once per in-flight window, every query string is well-formed, and no HTTP 400 is produced by the client
