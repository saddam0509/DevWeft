## ADDED Requirements

### Requirement: Workspace colours stay visible at every depth

Workspace colours SHALL come from `brand.tokens.json` roles with hand-picked 256- and 16-colour tables, never automatic downsampling. Borders SHALL be visible at truecolor, 256 and 16 colours, the focused panel SHALL have a bright border and title, the selected row SHALL be highlighted full width, and the light and high-contrast themes SHALL keep distinct status colours. NO_COLOR SHALL emit no colour. (DW-021; ADR-020)

#### Scenario: 16-colour borders

- **WHEN** the workspace renders with 16 colours
- **THEN** no border cell uses black foreground on the default background

### Requirement: Mouse hits the element under the pointer

With mouse enabled, a click SHALL focus the panel under the pointer and select the row by its index; clicks on tabs, footer chips, palette items, form fields and buttons SHALL act; the wheel SHALL scroll the pane under the pointer; a double-click SHALL open or attach; a click outside a modal SHALL close it. Mouse tracking SHALL be disabled on exit and while attached. (DW-003; ADR-020, ADR-023)

#### Scenario: Click a task row

- **WHEN** the person clicks the third visible row of the Tasks panel
- **THEN** the Tasks panel is focused and that row's task is selected
