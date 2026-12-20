# Tasks: tui-mouse-support

- [ ] 1.1 Create pure SGR mouse parser and stream splitter in `packages/devweft/src/tui/mouse.ts` with unit tests.
- [ ] 1.2 Create idempotent mouse-mode enable/disable lifecycle helper in `packages/devweft/src/tui/mouse-mode.ts` with `--no-mouse` / `DEVWEFT_TUI_MOUSE=0` support and unit tests.
- [ ] 1.3 Add `mouseActionForEvent` hit-testing in `packages/devweft/src/tui/model.ts` (tabs, task rows, pane focus, scroll wheel, overlay close) and wire into `packages/devweft/src/tui/app.ts` and `cli/tui.ts`.
- [ ] 1.4 Verify click/scroll/cleanup behavior with synthetic SGR streams in tests and real interactive Windows Terminal instructions.
- [ ] 1.5 Run `openspec validate tui-mouse-support --strict` and update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md`.
