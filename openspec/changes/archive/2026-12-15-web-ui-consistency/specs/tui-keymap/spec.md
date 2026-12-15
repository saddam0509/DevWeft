# Spec Delta: tui-keymap

## Purpose

The `/` binding opens global search; help and the footer list only real bindings (UF-09, UF-06).

## MODIFIED Requirements

### Requirement: Navigation, search, palette, help, quit

Up/Down and `j`/`k` SHALL move selection in navigation mode. `/` SHALL open global search over the shared search endpoint (tasks, specs/changes, files, agents, providers); `f` SHALL filter the current list. `:` SHALL open the command palette. `?` SHALL open help. Enter SHALL open/focus the selected item. `q` SHALL exit the UI without terminating workers. Esc SHALL close overlays. Quit keys SHALL NOT act while any overlay (palette, filter/help, detail, search) is open: `q` closes help when help is open and stays ordinary text inside palette/filter/search text fields; Esc closes the topmost overlay. (DW-003, DW-021; ADR-020).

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
