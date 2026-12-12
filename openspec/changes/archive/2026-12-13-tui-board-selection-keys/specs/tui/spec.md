# Spec Delta

## ADDED Requirements

### Requirement: Board selection keys move the task cursor

When the task board is the focused pane (mission-control focus `tasks`, or
the legacy `tasks` pane when no mission-control focus is supplied), the
documented move keys (`↑`/`k`, `↓`/`j`) SHALL move the `▸` task selection by
one filtered row and SHALL NOT scroll the event window. (DW-003, DW-021;
ADR-020).

#### Scenario: Board arrows move selection

- **WHEN** the task board is focused and the user presses ↓ or `j`
- **THEN** the `▸` marker moves to the next filtered task and the event
  scroll offset is unchanged

#### Scenario: Board vim keys move selection up

- **WHEN** the task board is focused, a task beyond the first is selected,
  and the user presses ↑ or `k`
- **THEN** the `▸` marker moves to the previous filtered task

#### Scenario: Selection clamps at the board ends

- **WHEN** the first task is selected and the user presses ↑ or `k`, or the
  last task is selected and the user presses ↓ or `j`
- **THEN** the selection stays on that task and no scroll occurs

### Requirement: Scrollable-pane keys keep scrolling

When a scrollable pane is focused (mission-control focus `log` or `events`,
including the legacy `events` pane with no mission-control focus supplied),
the documented move keys (`↑`/`k`, `↓`/`j`) SHALL scroll that pane's held
window by one line as before and SHALL NOT move the task selection.
(DW-003; ADR-020).

#### Scenario: Events arrows scroll

- **WHEN** the events pane is focused and the user presses ↑ or `k`
- **THEN** the event window scrolls back one line and the task selection
  is unchanged

#### Scenario: Log keys scroll the log

- **WHEN** the log pane is focused and the user presses ↓ or `j`
- **THEN** the log window scrolls toward the tail by one line and the
  task selection is unchanged

### Requirement: Move keys preserve modal behaviour

The move keys SHALL NOT act while the command palette, filter input, help
overlay, task detail overlay, or a two-step confirmation is active; those
modals keep their existing key handling (palette query/navigation, filter
text, help close, confirmation). PageUp/PageDown SHALL scroll in every
pane, including the board. (DW-003, DW-021; ADR-020).

#### Scenario: Palette keeps its keys

- **WHEN** the command palette is open and the user presses `j`/`k` or the
  arrow keys
- **THEN** the palette highlight/query behaviour is unchanged and the
  board selection does not move

#### Scenario: Help and detail keep their keys

- **WHEN** the help overlay or task detail is open and the user presses
  `j`/`k` or the arrow keys
- **THEN** no board selection movement or pane scroll occurs

#### Scenario: Page keys still scroll on the board

- **WHEN** the task board is focused and the user presses PageUp/PageDown
- **THEN** the event window scrolls by ten lines and the task selection
  is unchanged
