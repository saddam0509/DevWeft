## ADDED Requirements

### Requirement: Responsive layout at mobile breakpoints

The marketing site SHALL present a usable, non-overlapping layout at viewport widths of 320px, 390px, and 768px. Navigation SHALL collapse to a hamburger drawer on small screens; primary CTAs SHALL stack vertically and take full width on phones; hero and diagram visuals SHALL scale to fit the viewport without horizontal overflow; and container padding SHALL be consistent across breakpoints. (DW-001, DW-003, DW-024; ADR-019, ADR-028)

#### Scenario: Mobile navigation does not overlap

- **WHEN** the site is rendered at a viewport width of 390px
- **THEN** the logo, menu toggle, and theme toggle are visible without overlapping, and navigation links are hidden until the menu toggle is activated

#### Scenario: CTAs stack on phones

- **WHEN** the home route is rendered at a viewport width of 390px
- **THEN** the primary and secondary CTAs stack vertically and each takes the full available width

#### Scenario: No horizontal overflow at mobile widths

- **WHEN** any explainer route is rendered at viewport widths of 320px, 390px, and 768px
- **THEN** the document has no horizontal scrollbar and no element overflows the viewport width

#### Scenario: Hero visual scales

- **WHEN** the home route is rendered at a viewport width of 390px
- **THEN** the hero woven-thread SVG fits within the viewport and does not cause horizontal scroll

#### Scenario: Step pills wrap

- **WHEN** the how-it-works route is rendered at a viewport width of 390px
- **THEN** the step selector pills wrap to multiple rows instead of overflowing horizontally
