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

Tab and Shift+Tab SHALL cycle focus between panes (tree, main area, inspector). The focused pane SHALL be visibly indicated without colour alone. (DW-003, DW-021; ADR-020)

#### Scenario: Tab cycles panes
- **WHEN** the user presses Tab at width 160
- **THEN** focus moves from tree to main area to inspector and back, each focus marked with a text indicator

### Requirement: Focus mode toggle

Pressing `f` outside overlays SHALL toggle focus mode: at wide the inspector hides and the tree fills the width; at standard/narrow the selected pane fills the body. Inside a review confirmation `f` SHALL keep its verdict-fail meaning. (DW-003, DW-021, DW-024; ADR-020)

#### Scenario: f toggles focus mode
- **WHEN** the user presses `f` outside any overlay
- **THEN** focus mode toggles and the help text documents both meanings

#### Scenario: f in confirmation keeps verdict
- **WHEN** a review confirmation is armed and the user presses `f`
- **THEN** verdict-fail is selected and focus mode does not toggle

### Requirement: Navigation, search, palette, help, quit

Up/Down and `j`/`k` SHALL move selection in navigation mode. `/` SHALL open search. `:` SHALL open the command palette. `?` SHALL open help. Enter SHALL open/focus the selected item. `q` SHALL exit the UI without terminating workers. Esc SHALL close overlays. (DW-003, DW-021; ADR-020)

#### Scenario: q exits without stopping workers
- **WHEN** the user presses `q` in navigation mode
- **THEN** the TUI exits to the shell and running workers continue

#### Scenario: Help lists real bindings
- **WHEN** the user presses `?`
- **THEN** every documented key maps to a real action and no inert or invented binding appears
