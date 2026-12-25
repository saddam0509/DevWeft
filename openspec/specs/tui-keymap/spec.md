# tui-keymap Specification

## Purpose
Full keybinding set per DESIGN §08 keymap — pane cycling, view switching, focus mode, navigation, and mission-control actions, all documented in Help.

## Requirements

### Requirement: View switching keys 1–7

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

### Requirement: Navigation, search, palette, help, quit

In navigation mode: ↑↓/`j`/`k` move selection; `/` opens global search; `f` filters the list; `:` opens the palette; `n` opens new-task with the R-U03 change picker; `r` opens review; Enter focuses the selected pane/item, Enter again on a focused task opens the steer composer, Esc steps back; `?` opens help; `q` exits without stopping workers. Quit keys SHALL NOT act inside any overlay or text field. (DW-003, DW-021; ADR-020; TF-01, UF-09, UF-13)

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

#### Scenario: Slash opens global search
- **WHEN** the user presses `/` in navigation mode and submits a query
- **THEN** grouped server results (tasks, specs, files, agents, providers) show, and selecting one navigates to it

#### Scenario: n opens the change picker
- **WHEN** the user presses `n` in navigation mode with local scope
- **THEN** the new-task flow opens with the OpenSpec change picker (existing change or new stub), and Esc cancels sending nothing

#### Scenario: r opens review for the selected task
- **WHEN** the user presses `r` with an awaiting-review task selected and confirms
- **THEN** the Review view opens on that task's diff and evidence

#### Scenario: Enter focuses, Enter again steers, Esc steps back
- **WHEN** the user presses Enter on a selected task, then Enter again, then Esc twice
- **THEN** the first Enter focuses the task session, the second opens the steer composer, the first Esc closes only the composer, and the second Esc returns focus to navigation

### Requirement: View switching keys

Pressing `1` through `7` in navigation mode SHALL switch to the numbered view (Overview, Tasks, Agents, Providers, Review, Specs, Files). Keys SHALL NOT act inside overlays or text input. Setup and Settings remain reachable via the palette (`:`) or `--setup`, not numbered views. (DW-003, DW-021; ADR-020; TF-01, decision 4)

#### Scenario: Key 1 switches to Overview
- **WHEN** the user presses `1` in navigation mode
- **THEN** the Overview view becomes the active main area

#### Scenario: Key 7 switches to Files
- **WHEN** the user presses `7` in navigation mode
- **THEN** the Files view becomes the active main area

#### Scenario: Keys inert in palette
- **WHEN** the command palette is open and the user presses `3`
- **THEN** the `3` is treated as palette query text, not a view switch

### Requirement: Filter key f

Pressing `f` in navigation mode SHALL open the filter for the current list (see `tui`: Filter, search and help overlays). Inside a review confirmation `f` SHALL keep its verdict-fail meaning. Pane focus is Enter (first press focuses; second press on a focused task opens the steer composer; Esc steps back — see `tui`: Enter focus and step-back). (DW-003, DW-021, DW-024; ADR-020; TF-01)

#### Scenario: f opens the filter
- **WHEN** the user presses `f` outside any overlay
- **THEN** a filter input opens for the current list and typing narrows it

#### Scenario: f in confirmation keeps verdict
- **WHEN** a review confirmation is armed and the user presses `f`
- **THEN** verdict-fail is selected and no filter opens

### Requirement: One meaning per key per view (new keymap)

Each key SHALL have exactly one meaning per view. In the Review view `n`/`p` SHALL move between diff hunks and `]`/`[` between diff files, and SHALL NOT fire new-task, steer, or pause there; in every other view `n` opens the new-task picker and Enter steers (first press focuses, second press on a focused task opens the composer). The keymap SHALL be covered by a test that asserts the mapping for every view. (DW-021, DW-022; ADR-020; TF-01)

#### Scenario: Review n/p never create or steer
- **WHEN** the Review view is active and the user presses `n` or `p`
- **THEN** the diff hunk selection moves and no new-task flow, steer note or pause request fires

#### Scenario: ]/[ move files only in Review
- **WHEN** the Review view is active and the user presses `]`
- **THEN** the diff file selection moves to the next file

#### Scenario: n keeps picker meaning outside Review
- **WHEN** the Tasks view is active and the user presses `n` with local scope
- **THEN** the new-task flow with the change picker opens for a new task

### Requirement: Every footer key has a scenario

Each key named in the footer — Tab panes, 1–7 views, `/` search, `f` filter, `:` commands, `n` new task, `r` review, Enter focus/steer, `?` help, `q` exit — SHALL act as documented in navigation mode and SHALL be inert (text or ignored with a hint) inside overlays and text inputs. The keymap test SHALL assert the mapping for every view. (DW-021, DW-022; ADR-020; TF-01, TF-03)

#### Scenario: Footer key acts in its view
- **WHEN** the user presses each footer key in turn in navigation mode
- **THEN** the documented action happens exactly once and the footer hint updates to the new mode

#### Scenario: Footer keys do not fire inside search text
- **WHEN** the search input is open and the user presses `n`, `r` or `q`
- **THEN** those characters enter the query text, no action fires, and Esc closes search

### Requirement: One workspace keymap drives keys, footer, help and palette

The workspace SHALL define every binding once. The footer SHALL list the focused panel's valid actions first, then global ones, and only bindings that act. `?` SHALL open a scrollable help generated from the keymap with one meaning per key per panel, and `:` SHALL list only commands that exist. (DW-026; ADR-020)

#### Scenario: Footer hints are real

- **WHEN** each footer hint key is pressed in its panel
- **THEN** each one performs its labelled action or shows why it cannot

### Requirement: Workspace navigation keys

`Tab`/`Shift-Tab` and `1`–`3` SHALL focus panels, `[`/`]` SHALL switch detail tabs, `j`/`k` and arrows SHALL move in display order with the viewport following the cursor, `g`/`G` SHALL jump to first/last, `/` SHALL filter the focused list, `Esc` SHALL close the top overlay or clear the filter, and `q` SHALL quit. (DW-026; ADR-020)

#### Scenario: Cursor beyond the viewport

- **WHEN** the Tasks panel shows 5 rows and the person presses `j` 8 times
- **THEN** the eighth row from the top is highlighted and visible
