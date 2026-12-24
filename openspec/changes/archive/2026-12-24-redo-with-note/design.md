# Design: redo-with-note

- serve.ts: the redo-on-latest branch accepts body.note (trimmed, 1-2000 characters); the condition becomes conflict OR note. The note text is "Redo on latest (reviewer): <note>"; with a conflict, both the paths and the note are included. conflict-reject is unchanged (it still needs a conflict).
- Web: an approvals-view menu item "Redo on latest… <id>" opens a confirmation row with a required textarea (the same pattern as request-changes), and the task page gets the same. TUI: key R? No: use the existing note prompt pattern from request changes, if present; otherwise a modal input.
- Platform: no differences.
