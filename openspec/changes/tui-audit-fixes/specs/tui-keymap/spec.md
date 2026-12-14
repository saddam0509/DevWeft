## MODIFIED Requirements

### Requirement: Navigation, search, palette, help, quit

Up/Down and `j`/`k` SHALL move selection in navigation mode. `/` SHALL open search. `:` SHALL open the command palette. `?` SHALL open help. Enter SHALL open/focus the selected item. `q` SHALL exit the UI without terminating workers. Esc SHALL close overlays. Quit keys SHALL NOT act while any overlay (palette, filter, help, detail) is open: `q` closes help when help is open and stays ordinary text inside palette/filter text fields; Esc closes the topmost overlay. (DW-003, DW-021; ADR-020)

#### Scenario: q exits without stopping workers
- **WHEN** the user presses `q` in navigation mode
- **THEN** the TUI exits to the shell and running workers continue

#### Scenario: q inside Help closes Help, never the app
- **WHEN** the help overlay is open and the user presses `q`
- **THEN** the help overlay closes and the TUI keeps running

#### Scenario: q typed in palette is query text
- **WHEN** the command palette is open and the user presses `q`
- **THEN** `q` is added to the palette query text and the TUI keeps running

#### Scenario: Help lists real bindings
- **WHEN** the user presses `?`
- **THEN** every documented key maps to a real action and no inert or invented binding appears

### Requirement: Pane cycling with Tab

Tab and Shift+Tab SHALL cycle focus between panes (tree, main area, inspector). The focused pane SHALL be visibly indicated without colour alone at every width: its pane title line SHALL read as chosen in a text form (tone plus weight) that survives NO_COLOR and ASCII rendering. (DW-003, DW-021; ADR-020)

#### Scenario: Tab cycles panes
- **WHEN** the user presses Tab at width 160
- **THEN** focus moves from tree to main area to inspector and back, each focus marked with a text indicator

#### Scenario: Focus mark visible at 80 cols without colour
- **WHEN** focus is on the main area in an 80-col NO_COLOR session
- **THEN** the main pane title line is marked as the focused pane in text form

## ADDED Requirements

### Requirement: One meaning per key per view

Each key SHALL have exactly one meaning per view. In the Review view `n`/`p` SHALL move between diff hunks and `]`/`[` between diff files, and SHALL NOT fire steer or pause there; in every other view `n`/`p` keep their existing meanings. The keymap SHALL be covered by a test that asserts the mapping for every view. (DW-021, DW-022; ADR-020)

#### Scenario: Review n/p never steer or pause
- **WHEN** the Review view is active and the user presses `n` or `p`
- **THEN** the diff hunk selection moves and no steer note or pause request fires

#### Scenario: ]/[ move files only in Review
- **WHEN** the Review view is active and the user presses `]`
- **THEN** the diff file selection moves to the next file

#### Scenario: n keeps steer meaning outside Review
- **WHEN** the Tasks view is active and the user presses `n` with a conversation seam
- **THEN** a steer note prompt opens for the selected task
