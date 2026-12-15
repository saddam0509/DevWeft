# Tasks: tui-mission-control-v2

Build task (follow-up IMPL, applies this spec; spec task itself is code-free).

- [x] 1. Palette tokens: add mockup truecolor tokens to `packages/devweft/src/tui/model.ts` palette + 256/16-colour mapping tables; test each token mapping and `NO_COLOR`/`--no-color` zero-colour output (`node --test packages/devweft/src/tui/model.test.ts`).
- [x] 2. Layout: header/tabs/KPI strip/3 panes/command line/footer at 160×44 in `model.ts` render + `app.ts`; test region order, tab counts, 7 KPI tiles from `overview`, honest `—` when unsourced.
- [x] 3. Responsive: 120–159 right-pane toggle, 100–119 single pane + switcher, <100 degradation; tests at 160/120/100/70 cols assert exact fit, footer whole-hint dropping, counter intact.
- [x] 4. Worker state history: segment assembly from consumed events in `dashboard.ts`/`model.ts`; axis/legend/right state word, idle gaps, drill-down to source events, text data-table; tests with fixture event streams.
- [x] 5. Keymap: 1–7 views, `/` global search (`GET /v1/search`), `f` filter, `n` new-task change picker (R-U03), `r` review, Enter focus/steer, modal inertness; update `TUI_KEYS`/`TUI_HELP_LINE`; keymap-per-view tests.
- [x] 6. Data binding: consume `overview` verbatim (no derivation), fixture fallback labelled derived; tests for live, 404-fixture, and unwired-search-kind paths.
- [x] 7. Motion/perf: token durations in the frame scheduler, event coalescing/bounded buffer, reduced-motion env+config, idle-CPU check; tests for instant reduced motion and burst bounding.
- [x] 8. Acceptance: tmux PTY captures at 160×44, 120×36, 100×30 vs the mockup into `docs/research/evidence/tui-mission-control-v2-2026-12-15/`; run `npm run -s typecheck`, TUI tests, `npm run -s check`.
- [x] 9. `openspec validate tui-mission-control-v2 --strict` and `openspec validate --all --strict` clean; architect updates PROJECT-STATUS.md/SESSION-HANDOVER.md at review.
