# tui delta (tui-focus-chat-mode)

## ADDED Requirements

### Requirement: Focus Chat Mode center pane
The TUI center pane SHALL offer a Focus Chat Mode that turns the focused task's conversation into a visible, scrollable chat: task context header at top, conversation history (owner/worker entries) in the middle, and a visible chat input field at the bottom. Chat Mode activates on the `c` key or double-Enter on a focused task, and exits on `Esc`/`Ctrl-c` or task completion. (DW-003, DW-024; ADR-020, ADR-041; tui-focus-chat-mode)

#### Scenario: Enter chat mode on focused task
- **WHEN** a task is focused (single Enter) and the user presses Enter again (or `c`)
- **THEN** `chatMode` becomes true, `chatTaskId` is set to the focused task, `chatInput` is empty, `chatScroll` is 0

#### Scenario: Exit chat mode
- **WHEN** chat mode is active and the user presses Esc (or Ctrl-c)
- **THEN** `chatMode` becomes false, `chatTaskId` is null, `chatInput` is cleared, `chatScroll` is 0

#### Scenario: Chat input submits a steer note
- **WHEN** chat mode is active, the user types a non-empty note and presses Enter
- **THEN** `submitChat` returns a send payload `{ taskId, text }`; the input is cleared; scroll resets to 0

#### Scenario: Empty chat input sends nothing
- **WHEN** chat mode is active and the user presses Enter with empty/whitespace input
- **THEN** `submitChat` returns `send: null`; no request is posted

#### Scenario: Chat input is capped and sanitized
- **WHEN** the user types text longer than 2000 characters or containing control characters
- **THEN** `setChatInput` slices to 2000 characters (oneLine) and strips control characters

#### Scenario: Chat rows render owner/worker entries
- **WHEN** `chatRowsFor` is called with entries of kind `note` (owner) and `progress`/`checkpoint` (worker)
- **THEN** each entry renders with `accent` tone for notes and `plain` tone for worker entries, prefixed by actor, within pane width

#### Scenario: Empty conversation shows hint
- **WHEN** the task has no conversation entries
- **THEN** chat rows show "No conversation yet · Start typing to steer"

#### Scenario: Chat scroll clamps at zero
- **WHEN** `scrollChat` is called with a negative delta that would go below 0
- **THEN** `chatScroll` remains 0
