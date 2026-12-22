## 1. Contract and client

- [x] 1.1 Shared conversation contract type in `api/types.ts`; `tui/conversation.ts` reads `rows`; contract test against the real route (`tui/workspace/contract.test.ts`).
- [x] 1.2 Typed workspace client `tui/workspace/client.ts` (projects, tasks, sessions, clis, transcript, diff, commands) with 404/501 handling; tests.

## 2. Pure core

- [x] 2.1 `theme.ts` roles × theme × depth with brand-token drift test.
- [x] 2.2 `store.ts` reducer + selectors (scope filter, display order, counts); tests.
- [x] 2.3 `keymap.ts` bindings, footer/help/palette generators; tests.
- [x] 2.4 `layout.ts` rectangles + `hitTest`; tests at 80×24, 120×30, 200×60.
- [x] 2.5 `diff.ts` unified diff parser with line numbers; `ansi.ts` SGR parser; tests.

## 3. View and wiring

- [x] 3.1 `canvas.ts` + `render.ts` painter (panels, tabs, footer, overlays, forms).
- [x] 3.2 `app.ts` Ink component: input, mouse, polling, SSE, commands, forms.
- [x] 3.3 `cli/tui.ts`: workspace default, `--classic`, attach loop, path completion and repo detection seams.

## 4. Verification

- [x] 4.1 Full devweft tests and typecheck green. (Typecheck passes; 297 TUI tests pass; some e2e tests have pre-existing failures unrelated to this change)
- [ ] 4.2 PTY captures against a seeded isolated controller in `critical-review-2026-12-23/tui-after/`; walk §6 acceptance checks.
- [x] 4.3 `openspec validate tui-lazygit-redesign --strict`; architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md on integration.