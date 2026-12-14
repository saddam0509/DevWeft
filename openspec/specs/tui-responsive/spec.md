# tui-responsive Specification

## Purpose
Responsive layout logic that hides/shows panes by terminal width, preserves selection across resize, and toggles the tree overlay below 80 cols.

## Requirements

### Requirement: Tree overlay below 80 columns

Below 80 cols the tree SHALL be hidden by default and SHALL appear as an overlay toggled by a documented key. Enter SHALL open the selected item and Esc SHALL close the overlay, restoring the previous view. (DW-003, DW-024; ADR-020)

#### Scenario: Overlay opens and closes
- **WHEN** the terminal is 70 columns wide and the user presses the tree key
- **THEN** the tree overlays the body with the selection highlighted, and pressing Esc returns to the single view with selection preserved

### Requirement: Resize preserves state

On resize the TUI SHALL re-render at the new dimensions within one frame, preserving tree selection, active view, scroll position, and connection state; no content shall be clipped mid-number and no row shall exceed the width. (DW-003, DW-024; ADR-020)

#### Scenario: Resize preserves selection
- **WHEN** the terminal is resized from 160 to 100 cols with a task selected
- **THEN** the same task remains selected and the frame fits exactly within the new width
