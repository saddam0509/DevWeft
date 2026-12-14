## ADDED Requirements

### Requirement: TUI lifecycle keys act on the selected task

The TUI SHALL bind `c` cancel, `h` hold/release-hold, `p` pause/resume,
`R` retry and `x` request-changes to the selected task, sending the
same local task commands (`POST /v1/tasks/:id/commands`) as the Web UI.
Each key SHALL have exactly one meaning in a given state (`r` stays
review; retry is `R` only). Only actions valid for the task's status
under the shared `taskActions(status, scope)` matrix SHALL act; an
invalid key SHALL send nothing. (DW-010, DW-022; ADR-020, ADR-041)

#### Scenario: Cancel a running task
- **WHEN** the selected task is running and the user presses `c` then confirms with `y`
- **THEN** a cancel command is sent for that task and no other

#### Scenario: Invalid key sends nothing
- **WHEN** the selected task is integrated and the user presses `c`
- **THEN** no command is sent and the frame shows the task offers no lifecycle action

### Requirement: Lifecycle actions confirm before sending

Every destructive lifecycle action (cancel) and every note-requiring
action (request-changes) SHALL show the task and action first and send
only on `y`/Enter; `Esc` SHALL cancel out sending nothing. Retry, hold,
release-hold, pause and resume SHALL also pass through the same
confirmation. (DW-022; ADR-041)

#### Scenario: Confirm-out sends nothing
- **WHEN** the user presses `c` on a selected task then `Esc`
- **THEN** no command is sent and the confirmation clears

#### Scenario: Empty note refuses locally
- **WHEN** the user confirms `x` request-changes with an empty or whitespace note
- **THEN** no command is sent and the refusal is shown in the frame

### Requirement: Key strip and help show only valid actions

The footer key strip and the `?` help SHALL list only the lifecycle
actions valid for the selected task's status, in a fixed order with no
key letter repeated; without `local` scope every lifecycle action
SHALL be disabled with the reason "Needs local access". (DW-022;
ADR-020)

#### Scenario: Ready task strip
- **WHEN** a ready task is selected
- **THEN** the key strip shows hold and cancel, and not retry or request-changes

#### Scenario: No key letter twice
- **WHEN** any status task is selected
- **THEN** no key letter appears twice in the strip, and `r` is never labelled retry

#### Scenario: No local scope
- **WHEN** the session lacks the `local` scope
- **THEN** lifecycle keys send nothing and the reason is shown

### Requirement: Lifecycle command refusals render verbatim

A refused lifecycle command (for example 409 or 403) SHALL render the
controller's message in the frame unchanged, clear the confirmation,
and send nothing further. (DW-022; ADR-020)

#### Scenario: 409 refusal shown
- **WHEN** a confirmed cancel is refused with 409 because the task changed state
- **THEN** the frame shows the refusal message and the confirmation is gone

## MODIFIED Requirements

### Requirement: Help lists the actual bindings

The `?` help overlay and the footer help line SHALL list every actual keybinding with no invented or inert bindings: `q`/Ctrl-C quit, Tab/Shift-Tab cycle, `1`–`4` jump to Tasks/Detail/Log/Events, ↑↓/`j`/`k` move-or-scroll, PageUp/PageDown scroll, Enter task detail, `a`/`i`/`r`/`R`/`p` tree actions, `c` cancel, `h` hold/release-hold, `x` request changes, `f` focus mode, `t` theme, `/` filter, `:`/Ctrl-K palette, `?` help. Existing bindings SHALL NOT be removed or rebound. (DW-021, DW-022; ADR-020).

#### Scenario: Documented bindings are exactly the acted-on bindings
- **WHEN** a consistency check compares `TUI_KEYS`/`TUI_HELP_LINE` against `tuiActionForKey` and the help text
- **THEN** every actual binding is documented, every documented key maps to a real action, and `h`/`l` are not documented as scroll keys

#### Scenario: Help/keymap consistency is enforced
- **WHEN** a user opens Help with `?`
- **THEN** every binding named in `TUI_KEYS`/`TUI_HELP_LINE` appears in the help text with a real action mapping, and `h`/`l` are not documented as scroll keys
