# Spec Delta: tui

## ADDED Requirements

### Requirement: Detail shows the task conversation

The detail column SHALL show a bounded conversation block for the selected task, loaded on selection and on the existing task refresh, one line per entry prefixed owner, worker or ctrl, with undelivered notes marked "pending" and control characters removed. A failed load SHALL show "conversation unavailable" and never crash the view.

#### Scenario: Entries render safely

- **WHEN** the selected task has a pending owner note containing an escape sequence
- **THEN** the block shows `owner <text> · pending` with no control characters, within the pane width

#### Scenario: Load failure

- **WHEN** the conversation request fails
- **THEN** the block reads "conversation unavailable"

### Requirement: Owner can steer a task from the terminal

The key `n` SHALL open a one-line `steer <id> ›` prompt; Enter SHALL post the trimmed text as a note, Esc SHALL cancel, and empty input SHALL send nothing. For done, integrated, approved-merge, rejected or failed tasks it SHALL report the task can no longer be steered. API refusals SHALL show inline; success SHALL read "note queued — delivered when the worker next calls the controller".

#### Scenario: Note sent

- **WHEN** the owner presses `n`, types a note and presses Enter
- **THEN** one note is posted and the queued message is shown

#### Scenario: Terminal task

- **WHEN** the selected task is done and the owner presses `n`
- **THEN** no prompt opens and "task is done; it can no longer be steered" is shown
