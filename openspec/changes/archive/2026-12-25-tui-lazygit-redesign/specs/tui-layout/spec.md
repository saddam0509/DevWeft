## ADDED Requirements

### Requirement: Workspace layout is responsive

From 90 columns the workspace SHALL show the left panel column and the detail side by side; below 90 columns it SHALL show one of them full width, switching with Enter/Esc or Tab. Overlays SHALL float centred over the layout without moving it, and help SHALL scroll. No overlay header SHALL be clipped at 80×24, 120×30 or 200×60. (DW-026; ADR-020)

#### Scenario: Overlay does not push the layout

- **WHEN** the palette opens at 120×30
- **THEN** the header and footer rows are unchanged and the palette title is visible
