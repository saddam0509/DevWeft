## 1. Learn chapter verify inputs
- [x] 1.1 Web helpers: check-to-field map, argv split, verify body (packages/web/src/learn-mission.ts) — test/learn-mission.test.ts
- [x] 1.2 Web inline verify form in the chapter card; container opens it for input checks and posts the body (learn-view.ts, main.tsx, styles.css) — render + submit test
- [x] 1.3 TUI model: verb keys b/c/o, key hint, verify input state, params, overlay/detail/frame footer lines (tui/model.ts) — tui/learn-mission.test.ts
- [x] 1.4 TUI renderer: confirm step and text input own the keyboard; one shared verb sender (tui/app.ts)
- [x] 1.5 `TuiLearnSource.chapterAction` params body; CLI source sends it (cli/tui.ts) — cli/tui.test.ts
- [x] 1.6 `openspec validate learn-verify-inputs --strict`
- [x] 1.7 Lead architect verifies live in Chrome and the TUI; updates PROJECT-STATUS.md and SESSION-HANDOVER.md

## Verification
- [x] Lead architect, live 2026-12-24: TUI — y confirm verified Problem discovery and R&D, a wrong path failed with the reason, README.md verified Product planning, b block hint shown; web — Specification verified with change name habit-streaks (add-habit-list failed honestly), Design verified with HABITS.md and the passed result shown (fixed postMissionChapterAction dropping passed/results).
