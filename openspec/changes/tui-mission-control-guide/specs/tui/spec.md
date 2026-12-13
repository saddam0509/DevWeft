## ADDED Requirements

### Requirement: Live log lines are readable

The live log pane SHALL render each OpenCode JSON event as one short tagged human line (text, tool name plus short target, step done, error) in the existing palette tones, SHALL drop pure bookkeeping events, SHALL fall back to the event type name for unknown shapes, and SHALL pass non-JSON lines through sanitised.

#### Scenario: Tool event is summarised
- **WHEN** the log contains a `tool_use` event for tool `read` with input path `src/a.ts`
- **THEN** the pane shows `[tool] read src/a.ts` and no raw JSON

#### Scenario: Error event is toned
- **WHEN** the log contains an `error` event
- **THEN** the pane shows its message in the failed tone

### Requirement: Task list rows are one line

Each tree task SHALL occupy one line showing glyph, bold id, state word, truncated title and age, the title truncating before the age; the reason line (model, role, attempt, latest event) SHALL appear only for the selected row and failed, rejected, blocked or escalated rows. Unknown values SHALL render as unknown, never invented.

#### Scenario: Long title truncates
- **WHEN** a task title is longer than the pane
- **THEN** the row stays one line, ends the title with an ellipsis and keeps the age visible

#### Scenario: Reason line is selective
- **WHEN** four tasks are listed and one is selected and one failed
- **THEN** exactly two reason lines are shown

## MODIFIED Requirements

### Requirement: Mission-control tree and detail semantics

The tree SHALL group by project and float user-action tasks under `needs you`; each task SHALL be one line showing glyph-plus-word status, bold id, title and age, with model/role/attempt and the latest event sentence on a reason line for the selected and failed rows. Detail SHALL show metadata, timeline and bounded log. Tree keys `a`/`r`/`R`/`p` SHALL route approve/review/retry/pause, with approval scoped and two-step. Reconnect SHALL show a `while you were away` summary. (DW-003, DW-024; ADR-020, ADR-041 decision 7).

#### Scenario: Needs-you lane floats to the top
- **WHEN** a task is awaiting review, escalated or otherwise needs user action
- **THEN** it appears under the `needs you` heading at the top of the tree with a violet review marker and glyph-plus-word status

#### Scenario: While you were away summary
- **WHEN** the stream disconnects and later reconnecting delivers a fresh task list
- **THEN** the frame shows a one-line summary of finished, review-needed and newly appearing tasks since the disconnect snapshot
