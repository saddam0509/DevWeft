# web-ui Specification Delta

## ADDED Requirements

### Requirement: Phone bottom-bar content clearance

On phone viewports the scrolling main content and the root scroller's scroll padding SHALL each reserve at least the fixed bottom bar's height plus any safe-area inset, so no content in any section (primary or More) is obscured by the bar. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Last Settings content clears the bottom bar at 390 px
- **WHEN** the viewport is 390 px wide, Settings is opened via More, and the page is scrolled to the bottom
- **THEN** the final Settings content (the read-only note) sits fully above the fixed bottom bar with no overlap

#### Scenario: Focus-scrolled control is not obscured
- **WHEN** a control in a More-sheet section (e.g. Providers) receives keyboard focus at a 390 px viewport and the browser scrolls it into view
- **THEN** the control's bottom edge is at or above the fixed bottom bar's top edge
