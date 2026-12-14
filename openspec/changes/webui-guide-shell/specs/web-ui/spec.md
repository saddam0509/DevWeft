# web-ui delta

## MODIFIED Requirements

### Requirement: Responsive shell with bottom bar
The app shell SHALL provide a text sidebar with the eight DESIGN §06 areas on wide screens and a bottom bar on phones (≤720 px) holding the first four areas plus a More sheet with the rest, with tables becoming cards on narrow screens; every section SHALL remain keyboard reachable at 360 px and at 2560 px without horizontal page overflow. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Bottom bar replaces sidebar on phones
- **WHEN** the viewport is 390 px wide
- **THEN** the bottom bar shows Overview, Projects, Tasks & reviews, Agents and More, the sidebar is hidden, both landmarks stay labelled and the page scroll width equals the viewport

#### Scenario: Sidebar collapses on desktop
- **WHEN** the viewport is 1024 px or wider
- **THEN** the sidebar stays a 224 px text list of the eight areas with no collapse control, so no section hides behind an icon rail

### Requirement: Grouped navigation keeps every route reachable
The shell SHALL present the fifteen sections inside eight areas — Overview, Projects, Tasks & reviews, Agents, Providers, Knowledge, Activity, Settings — and an area with several sections SHALL show them as tabs. Every section SHALL stay reachable from sidebar plus tab, phone bar or More sheet, and the command palette, and no `SectionId`, route or endpoint SHALL change. (DW-003, DW-021; ADR-019, ADR-041).

#### Scenario: Grouped sidebar reaches every section
- **WHEN** a user picks "Vault" in the command palette, or Providers in the sidebar and then the Keys tab
- **THEN** the Providers area is selected (`aria-current="page"`) and the Keys tab carries `aria-current="page"`; single-section areas such as Activity show no tab strip

#### Scenario: Collapsed rail still labels sections
- **WHEN** an assistive-technology user reaches the sidebar or a tab strip
- **THEN** each area and tab is a button whose visible text is its label, inside a labelled nav

### Requirement: Every section page carries an area eyebrow
Every section page SHALL show an "AREA / PAGE" eyebrow above its content, from the section's area and tab label, rendered once by the shell; when both are equal the area reads "Workspace". Overview renders its own heading. (Brand guide §03).

#### Scenario: Grouped section
- **WHEN** the Approvals tab is shown
- **THEN** the eyebrow reads "Tasks & reviews / Approvals" exactly once

#### Scenario: Ungrouped section
- **WHEN** the About tab is shown
- **THEN** the eyebrow reads "Settings / About"

## ADDED Requirements

### Requirement: Shell matches the brand-guide Web UI mock
The shell SHALL follow the brand guide §03 mock and DESIGN §04: a 56 px top bar with a "DevWeft / project" breadcrumb, text connection state and quiet search and theme buttons; a 224 px text sidebar under a "WORKSPACE" label with the selected area raised in link colour; 24 px workspace padding; 14/22 body; flat 10 px panels; 13 px tables with muted head cells. (DW-021; ADR-041).

#### Scenario: Desktop shell at 1440 px
- **WHEN** Tasks & reviews is opened at 1440×900
- **THEN** the sidebar lists exactly the eight areas without icons, one marked selected, and the top bar has no bordered button row
