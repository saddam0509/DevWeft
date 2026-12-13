# Tasks

## 1. Size-aware layouts (§08)

- [x] 1.1 `layoutForCols` wide threshold 140 → 120 (standard 80–119, narrow <80); update `mcState` stored layout comment and any test asserting 140/medium boundary to the §08 widths (140 wide, 119 standard, 79 narrow).
- [x] 1.2 Focus mode `f`: add `focusMode` state + `toggleFocusMode`, `f` action mapping (outside modals/confirmation; `f` stays verdict-fail inside confirmation), wide hides inspector+bottom band (tree full width), standard/narrow shows single selected pane; preserve selection/scroll/connection across resize; exact `rows × cols` fit and received-counter invariants hold in focus mode.
- [x] 1.3 Wire focus mode in `app.ts` switch (`focus-toggle` → `toggleFocusMode`); export `toggleFocusMode`/`statusAscii` through `index.ts` and `pure.ts`.

## 2. Verified states: archived separation + ASCII fallback

- [x] 2.1 `taskGroupLabel`: `integrated`/`approved-merge` → `Archived`; `TASK_GROUP_ORDER` appends `Archived` after active groups; `treeRows` renders the `Archived` heading last (needs-you lane unchanged for active statuses); update `mcState`/board tests.
- [x] 2.2 `statusAscii` (§03 symbols) + unknown status word `unknown`; `treeRows`/`detailColumnRows` use the ASCII symbol at width <80 (Unicode glyph otherwise); glyph+word always present; no fabricated percents for unknown quota/machine/provider.

## 3. Keymap/help consistency

- [x] 3.1 `TUI_KEYS`: rename `paneAgents`→`paneDetail`, add `focus: ['f']`, `shiftTab`/`pageUp`/`pageDown`/`ctrlC`/`ctrlK` documentation entries; regenerate `TUI_HELP_LINE` to list every actual binding.
- [x] 3.2 Rewrite `helpText` to the actual bindings (Tasks·Detail·Log·Events, move-or-scroll board semantics, `f` focus, `R`/`p`, Page keys, Ctrl-K/Ctrl-C, Shift-Tab); drop the incorrect `hjkl scroll` claim; document `f` dual meaning in confirmation.

## 4. Tests and verification (done by worker 2026-12-13; counts in REPORT.md)

Progress recorded by the R-I01 worker; the lead architect re-runs every count at review (AGENTS.md §operating model).

- [x] 4.1 New `mission-control.test.ts`: layout selection at 140/120/119/100/80/79/70, focus-mode frame shape at wide/standard/narrow, archived-group ordering + summary, ASCII fallback glyph at 70 vs Unicode at 140, unknown stays unknown/?/—, help↔`TUI_KEYS` consistency (every entry documented, every documented token acts, `h`/`l` inert and undocumented), `f` confirmation verdict-fail preserved, existing bindings unchanged (q, 1–4, Enter, a/i/r/R/p, ↑↓/j/k, Page keys, t, /, :, ?, Tab/Shift-Tab, Ctrl-C/Ctrl-K).
- [x] 4.2 Real PTY runs at 140×40, 100×30, 70×24 against a scratch `DEVWEFT_HOME` + local loopback `serve` on 127.0.0.1 (never the owner's default data dir), seeded with running/review/integrated/archived tasks; transcripts + REPORT.md into `docs/research/evidence/tui-mission-control-2026-12-13/` reusing the `tui-pty-2026-12-13/transcripts/pty_harness.py` pattern.
- [x] 4.3 Run and record exact counts: `npm run typecheck`; `npx oxlint --deny-warnings <changed files>`; `node scripts/check-boundaries.ts`; `node --test packages/devweft/src/tui/*.test.ts`; `npm run check`; `openspec validate tui-mission-control --strict`.
