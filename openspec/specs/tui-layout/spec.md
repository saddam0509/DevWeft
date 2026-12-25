# tui-layout Specification

## Purpose
TUI layout and pane arrangement per DESIGN.md §08 — multi-pane layout at ≥120 cols, stacked layout at 80–119 cols, single-pane below 80 cols, responsive resizing preserving selection.

## Requirements

### Requirement: Layout at wide width

The TUI SHALL arrange panes at widths ≥120 cols as: left tree (28–36 cols), main area (flexible), right inspector (28–34 cols). The header row SHALL show the wordmark, project, branch, connection, and lease holder. (DW-003, DW-024; ADR-020)

#### Scenario: Wide terminal layout
- **WHEN** the terminal is 160 columns wide
- **THEN** the tree, main area, and inspector are all visible side by side, with the header on line 1 and footer on the last line

#### Scenario: Column widths are bounded
- **WHEN** the terminal width changes between 120 and 200 cols
- **THEN** the tree remains 28–36 cols and the inspector remains 28–34 cols

### Requirement: Layout at standard width

At 80–119 cols the TUI SHALL hide the inspector and show the tree (28–36 cols) beside the main area. Focus mode SHALL hide the tree to fill the body with the main view. (DW-003, DW-024; ADR-020)

#### Scenario: Standard width hides inspector
- **WHEN** the terminal is 100 columns wide
- **THEN** the inspector is hidden, the tree and main area are visible, and no content is clipped

#### Scenario: Focus mode at standard width
- **WHEN** the user presses `f` at 100 cols outside any overlay
- **THEN** exactly the selected main view fills the body and the tree is hidden

### Requirement: Layout at narrow width

Below 80 cols the TUI SHALL show a single main view with the tree as an overlay toggled by a keyboard key. Resizing wider SHALL restore the tree beside the main area and preserve the selection. (DW-003, DW-024; ADR-020)

#### Scenario: Narrow single view
- **WHEN** the terminal is 70 columns wide
- **THEN** exactly one view is visible in the body with the header and footer intact

#### Scenario: Resize from narrow to wide
- **WHEN** the terminal is resized from 70 to 160 cols mid-session
- **THEN** the tree and inspector appear beside the main area and the selection is unchanged

### Requirement: Workspace layout is responsive

From 90 columns the workspace SHALL show the left panel column and the detail side by side; below 90 columns it SHALL show one of them full width, switching with Enter/Esc or Tab. Overlays SHALL float centred over the layout without moving it, and help SHALL scroll. No overlay header SHALL be clipped at 80×24, 120×30 or 200×60. (DW-026; ADR-020)

#### Scenario: Overlay does not push the layout

- **WHEN** the palette opens at 120×30
- **THEN** the header and footer rows are unchanged and the palette title is visible
