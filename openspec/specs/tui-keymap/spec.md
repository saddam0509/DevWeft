# tui-keymap Specification

## Purpose
Full keybinding set per DESIGN §08 keymap — pane cycling, view switching, focus mode, navigation, and mission-control actions, all documented in Help.

## Requirements

### Requirement: View switching keys 1–8

Pressing `1` through `8` in navigation mode SHALL switch to the numbered view (Overview, Tasks, Agents, Providers, Review, Activity, Setup, Settings). Keys SHALL NOT act inside overlays or text input. (DW-003, DW-021; ADR-020)

#### Scenario: Key 1 switches to Overview
- **WHEN** the user presses `1` in navigation mode
- **THEN** the Overview view becomes the active main area

#### Scenario: Keys inert in palette
- **WHEN** the command palette is open and the user presses `3`
- **THEN** the `3` is treated as palette query text, not a view switch

### Requirement: Pane cycling with Tab

Tab and Shift+Tab SHALL cycle focus between panes (tree, main area, inspector). The focused pane SHALL be visibly indicated without colour alone at every width: its pane title line SHALL read as chosen in a text form (tone plus weight) that survives NO_COLOR and ASCII rendering. (DW-003, DW-021; ADR-020)

#### Scenario: Tab cycles panes
- **WHEN** the user presses Tab at width 160
- **THEN** focus moves from tree to main area to inspector and back, each focus marked with a text indicator

#### Scenario: Focus mark visible at 80 cols without colour
- **WHEN** focus is on the main area in an 80-col NO_COLOR session
- **THEN** the main pane title line is marked as the focused pane in text form

### Requirement: Focus mode toggle

Pressing `f` outside overlays SHALL toggle focus mode: at wide the inspector hides and the tree fills the width; at standard/narrow the selected pane fills the body. Inside a review confirmation `f` SHALL keep its verdict-fail meaning. (DW-003, DW-021, DW-024; ADR-020)

#### Scenario: f toggles focus mode
- **WHEN** the user presses `f` outside any overlay
- **THEN** focus mode toggles and the help text documents both meanings

#### Scenario: f in confirmation keeps verdict
- **WHEN** a review confirmation is armed and the user presses `f`
- **THEN** verdict-fail is selected and focus mode does not toggle

### Requirement: Navigation, search, palette, help, quit

Up/Down and `j`/`k` SHALL move selection. `/` SHALL open global search over the shared endpoint; `f` SHALL filter the current list; `:` SHALL open the palette; `?` SHALL open help; Enter SHALL open the selected item; `q` SHALL exit without terminating workers; Esc SHALL close the topmost overlay. Quit keys SHALL NOT act while an overlay is open: `q` closes help and is ordinary text in palette, filter or search fields. (DW-003, DW-021; ADR-020).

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

#### Scenario: Slash opens global search, not only the filter
- **WHEN** the user presses `/` in navigation mode and types a provider name
- **THEN** the global-search overlay lists the provider result from the shared endpoint

#### Scenario: f filters the current list
- **WHEN** the user presses `f` in navigation mode and types a fragment
- **THEN** only matching rows of the current list remain, and quitting the filter restores the list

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
