# Tasks: tui-focus-chat-mode

Test-first per design.md. No commit; worker leaves tree for architect REVIEW.

## 1. Model: chat state (one worker)
- [x] 1.1 `model.ts` (TuiModelState): add `chatMode`, `chatTaskId`, `chatInput`, `chatScroll`; verify state initialization and transitions.
- [x] 1.2 `model.ts` (pure helpers): `beginChat`, `cancelChat`, `setChatInput`, `scrollChat`, `submitChat`; verify unit tests cover chat start, input capping, scroll clamping, and submission of non-empty notes (empty note refusal).
- [x] 1.3 `model.ts` (rendering): `chatRowsFor`; verify test renders history (prefixed notes/progress) plus bottom input line, or "No conversation yet" / "No task selected" state.

## 2. Wiring: app seam (one worker)
- [x] 2.1 `app.ts` (interaction): add keybindings (`c` or double-Enter to begin, Esc/Ctrl-C to cancel, Enter to submit); verify Focus Chat Mode activation/deactivation.
- [x] 2.2 `app.ts` (composer): wire submit to `conversation.sendNote`; verify note-sent/note-refused rendering in footer/chat pane.
- [x] 2.3 `app.ts` (renderer): integrate chat view into `render` switch (replace center pane body); verify layout preserves right-pane diff/files and bottom status.

## 3. Verify (architect)
- [x] 3.1 Targeted tests green: `npm run tui:test` (Lifecycle + new chat tests).
- [x] 3.2 `npm run check` clean; typecheck clean; `openspec validate tui-focus-chat-mode --strict` valid; lint clean in changed files.
- [x] 3.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect).
