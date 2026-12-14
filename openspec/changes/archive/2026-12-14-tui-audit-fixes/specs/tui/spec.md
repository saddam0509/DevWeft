## MODIFIED Requirements

### Requirement: Filter and help overlay

`/` SHALL open a filter input narrowing the task board and agents panel by text; `?` SHALL open a help overlay listing every keybinding and the current theme; both SHALL close with Escape, and pressing `q` while help is open SHALL close help without exiting the UI. (DW-003, DW-021; ADR-020).

#### Scenario: Filter narrows the board
- **WHEN** a user types a filter containing a task id fragment
- **THEN** only matching tasks and agents remain visible, and clearing the filter restores the full board

#### Scenario: Help overlay lists every binding
- **WHEN** a user presses `?`
- **THEN** an overlay lists every documented keybinding and the active theme, closable with Escape

#### Scenario: q closes help instead of quitting
- **WHEN** the help overlay is open and the user presses `q`
- **THEN** the help overlay closes and the session continues

### Requirement: Command palette

A command palette opened on `:` or Ctrl-K SHALL list approve, review, retry, pause, switch project and filter; running an action SHALL call the corresponding loopback API route for the admitted principal, and every mutating action SHALL be confirmed before its request is sent. `switch-project` SHALL open a project picker and switch when two or more projects exist, and SHALL NOT be listed when fewer than two projects exist. (DW-024; ADR-018, ADR-041 decision 7).

#### Scenario: Palette approve calls the approve route
- **WHEN** a user selects approve from the palette for a focused task and confirms
- **THEN** exactly one approve request is sent to the controller and its outcome is shown

#### Scenario: Palette refuses without scope
- **WHEN** a user runs a mutating palette action without the required scope
- **THEN** no request is sent and the refusal is shown in the TUI

#### Scenario: Switch project picks a project
- **WHEN** two or more projects exist and the user runs switch-project
- **THEN** a picker lists the projects and selecting one switches the board to it

#### Scenario: One project hides switch-project
- **WHEN** only one project exists and the user opens the palette
- **THEN** switch-project is not listed

### Requirement: Lifecycle actions confirm before sending

Every destructive lifecycle action (cancel) and every note-requiring action (request-changes) SHALL show the task and action first and send only on `y`/Enter; Esc SHALL cancel out sending nothing. Retry, hold, release-hold, pause and resume SHALL also pass through the same confirmation. While a confirmation is armed the footer SHALL show only the confirmation keys (`y`/`Enter`, Esc, and `p`/`f` verdicts where offered); any other key SHALL show one visible hint to finish or cancel first. (DW-022; ADR-020, ADR-041 decision 7).

#### Scenario: Confirm-out sends nothing
- **WHEN** the user presses `c` on a selected task then `Esc`
- **THEN** no command is sent and the confirmation clears

#### Scenario: Empty note refuses locally
- **WHEN** the user confirms `x` request-changes with an empty or whitespace note
- **THEN** no command is sent and the refusal is shown in the frame

#### Scenario: Armed confirmation lists only its keys
- **WHEN** a lifecycle confirmation is armed
- **THEN** the footer shows only `y`/`Enter` confirm and Esc cancel (plus `p`/`f` for a review), never the normal-mode hints

#### Scenario: Other keys during confirmation explain themselves
- **WHEN** a confirmation is armed and the user presses an unrelated key such as `R`
- **THEN** nothing is sent and a one-line hint says to finish or cancel the confirmation first

#### Scenario: Cancel sends nothing and shows the reason
- **WHEN** a user presses Esc while a cancel confirmation is armed
- **THEN** no command is sent and the frame shows the cancellation outcome

### Requirement: Mission Control layouts per §08

The TUI SHALL place Mission Control panes by terminal width per DESIGN.md §08: at ≥120 cols the tree sits beside the detail/inspector column with the machine/runs bottom band; at 80–119 cols the inspector is hidden (stacked tree over detail, or the selected tab full-width); below 80 exactly one pane shows with a tab switcher. Focus mode at every width ≥80 SHALL visibly change the frame; below 80 `T` toggles the tree overlay, at ≥120 `T` shows a status that the tree is already visible. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: 120-wide shows tree plus inspector, 70-wide shows one tabbed pane
- **WHEN** the same session renders at 140×40, then 100×30, then 70×24
- **THEN** the 140-wide frame shows tree, detail, machine and runs side by side; the 100-wide frame shows the stacked tree/detail (inspector hidden) with a tab bar; the 70-wide frame shows exactly one pane plus the tab switcher (`tasks`) — and no frame exceeds its width or loses the received counter

#### Scenario: f visibly changes the frame at 80 cols
- **WHEN** the user presses `f` at 80×24
- **THEN** the tree column leaves the frame and the main pane fills the body width

#### Scenario: T at wide width explains itself
- **WHEN** the user presses `T` at 160 cols
- **THEN** a one-line status states the tree is already visible and nothing toggles

### Requirement: Focus mode

Pressing `f` SHALL toggle focus mode: at wide the inspector and bottom band hide and the tree fills the width; at standard/narrow exactly the selected pane fills the body. Focus mode SHALL NOT change any other binding and SHALL NOT act inside the palette/filter/help/detail overlays or while a confirmation is armed (`f` keeps its verdict-fail meaning there). (DW-003, DW-021, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: f toggles focus mode without breaking bindings
- **WHEN** the user presses `f` (outside any overlay/confirmation) then presses `f` again
- **THEN** the first press enters focus mode (wide: inspector + bottom band hidden, tree full-width; standard: single selected pane only) and the second returns to the size-aware layout; inside a review confirmation `f` still selects verdict-fail, and `?` Help documents both meanings

#### Scenario: Focus mode preserves state and exact fit
- **WHEN** the terminal resizes while focus mode is on
- **THEN** selection, scroll and connection state are preserved, the frame fits exactly within `rows × cols` (header line 1, footer last), and the received counter is never clipped mid-number

### Requirement: Task list rows are one line

Each tree task SHALL occupy one line showing glyph, bold id, state word, truncated title and age, the title truncating before the age; the reason line (model, role, attempt, latest event) SHALL appear only for the selected row and failed, rejected, blocked or escalated rows. Unknown values SHALL render as unknown, never invented. A long id SHALL always render whole; the title column truncates before the id ever does. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Long title truncates
- **WHEN** a task title is longer than the pane
- **THEN** the row stays one line, ends the title with an ellipsis and keeps the age visible

#### Scenario: Long id stays whole
- **WHEN** a task id is longer than the pane can show with its title
- **THEN** the id renders whole and the title is shortened or dropped, never the id

#### Scenario: Reason line is selective
- **WHEN** four tasks are listed and one is selected and one failed
- **THEN** exactly two reason lines are shown

### Requirement: Failed count stays visible in the header

The TUI header SHALL keep the failed count visible at every width that shows counts, dropping the done, review and running counts first. At 120 cols the counters SHALL keep glyph plus short label where they fit, falling back to compact glyph+number only as the last resort. (R-K12 F7; DW-024; ADR-020)

#### Scenario: 100 columns
- **WHEN** the header is rendered at 100 columns with a failed task
- **THEN** it contains the failed count

#### Scenario: 120 columns keep short labels
- **WHEN** the header is rendered at 120 columns
- **THEN** each counter shows its glyph with its short label (for example `◐ run`), not a bare glyph+number

## ADDED Requirements

### Requirement: Footer hints fit whole at 120 cols

Footer hint rows SHALL never clip a hint mid-word: at any width the hint groups that fit are shown whole and the lowest-priority groups drop entirely, keeping `q quit` discoverable and the received counter intact. (DW-021, DW-022; ADR-020)

#### Scenario: 120-col footer drops whole hints
- **WHEN** the footer renders at 120 columns
- **THEN** every visible hint is a complete `key word` pair and no hint ends in a clipped fragment

#### Scenario: q quit survives at narrow widths
- **WHEN** the footer renders at 80 columns
- **THEN** the `q quit` hint and the received counter are still shown whole

### Requirement: Provider placeholder carries its reason

A provider row with no reading yet SHALL show `--` together with a short reason such as `no reading yet`, never a bare `--`; the inspector PROVIDERS and Providers panes agree. (DW-024; ADR-020)

#### Scenario: No reading yet is labelled
- **WHEN** the dashboard has no provider rows
- **THEN** both the Providers pane and the inspector show `--` with `no reading yet`

### Requirement: Project picker lists projects

The palette switch-project action SHALL present the projects returned by the loopback client as a picker; choosing one SHALL switch the board to that project, and cancelling SHALL leave the current project unchanged. (DW-024; ADR-018, ADR-020)

#### Scenario: Picker switches the board
- **WHEN** the user picks project `beta` from the switch-project picker
- **THEN** the board shows only `beta` tasks and the header names `beta`

#### Scenario: Picker cancel keeps the project
- **WHEN** the user cancels the switch-project picker with Esc
- **THEN** the board keeps the previously selected project
