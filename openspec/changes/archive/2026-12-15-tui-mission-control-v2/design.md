# Design: tui-mission-control-v2

Binding reference: `docs/brand/tui-mockup-2026-12-15/mission-control.html` +
`mission-control-160x44.png` (owner-approved 2026-12-15, decision 4) and
brand-guide §04/§05. PRD DW-003/021/022/024; ADR-018, ADR-020, ADR-041 d7.
Build reuses the existing Ink renderer/model (`packages/devweft/src/tui/model.ts`,
`app.ts`, `dashboard.ts`); no new dependency.

## D1 — Layout regions (160×44)

Top→bottom, exact fit (header line 1, footer last, existing living rule):

1. Header: `◆ DevWeft / Mission Control` · `Project <name> · <branch> · <integration branch> <short SHA>` · `● Connected · epoch N · <role> · <clock>`. Failed count keeps glyph+word priority at narrower widths (existing rule stays).
2. Tabs row: `1 Overview` … `7 Files` with muted counts (Tasks/Agents/Providers/Review/Specs), active tab raised+cyan underline, plus the `/ search tasks, specs, files, agents…` field at right (focuses global search).
3. KPI strip: 7 tiles (Running, In review, Waiting, Failed, Integrated today, First-pass rate, Free quota) — label over value over subtext.
4. Body grid `300px 1fr 330px` scaled to cols:
   - Left: PROJECT TREE (project, Architect·running, Workers (n) with glyph+age rows, Archived (n)), OPENSPEC CHANGES (n open; each name + progress bar + `a/b`, tick for archive-ready), VIEWS (1–7 list).
   - Centre (focused pane, inset focus ring): ARCHITECT SESSION · TASK-xxx header with `attached · steer with Enter`; message cards (who · time, body); `[review]`/`[dependency]`/`[integrated]` event lines; WORKER STATE HISTORY (D5); NEXT ACTION; NEEDS ATTENTION (count at right; glyph + kind + id + title + change·age).
   - Right: PROVIDERS (`free-only` tag; dot+name+state word, quota meter bar + %, reset/excluded/standby/disabled text); RESOURCES (CPU/RAM/Disk bars with % and absolute, Temp, launch policy); SANDBOX · LEASE (level, network, held token, renew countdown); LAST UPDATE (relative + event #).
5. Command line: `›` prompt with inline suggestions (`:new-task :approve UI-042 :spec ui-setup-wizard`); typing a palette command here routes like `:`.
6. Footer: key hints (`Tab panes · 1–7 views · / search · : commands · n new task · r review · Enter focus/steer · ? help · q exit`) + right-aligned mode line (`truecolor · reduced-motion off · 160×44`).

## D2 — Responsive breakpoints

| Cols | Layout |
|---|---|
| ≥160 | Full mockup (D1). |
| 120–159 | Right pane hidden; toggle `T`/Tab-target shows it as overlay/collapsed column; KPI tiles keep 7 (labels may shorten); tab counts stay. |
| 100–119 | Single pane + pane switcher (tree/session/inspector names); header/compacts per existing rules; footer hints drop whole groups, `q quit` survives. |
| <100 | One pane, switcher, ASCII glyph fallbacks (existing §03 rule); never clipped mid-word, never overflow. |

Height: panes scroll internally; KPI strip and tabs remain; below ~24 rows the worker-history block collapses to legend + current states. Resize preserves selection/scroll/connection/counter (living rule, unchanged).

## D3 — Colour tokens and fallbacks

Truecolor exactly as the mockup HTML (`:root`): canvas `#090E1C`, surface `#111A2C`, raised `#18243B`, border `#2A3852`, text `#F1F5FF`, muted `#8597B5`, secondary `#A9B7D0`; running `#60A5FA`, review `#C4B5FD`, ready/cyan/focus `#67E8F9`/`#22D3EE`, waiting `#FBBF24`, verified `#34D399`, failed `#FDA4AF`, violet `#8B5CF6`. (Identical to brand-guide `--dw-*` tokens.)

256-colour: nearest xterm-256 cube/gray per token (canvas→233, surface→234, raised→237, border→238, text→255, secondary→145, muted→103, running→75, review→183, ready/focus→81, cyan→45, waiting→221, verified→78, failed→210, violet→135) — tests pin the table. 16-colour (base+bright ANSI): canvas/surface/raised/border→40 (black bg family), text→97, secondary→37, muted→90, running→94, review→95, ready/focus→96, cyan→96, waiting→93, verified→92, failed→91, violet→35. `NO_COLOR`/`--no-color`: zero SGR colour sequences; glyph+word and focus text-marker carry all meaning (living rules). Unknown quota/status renders `— · unknown/reason`, never 0%/100% (living rule).

## D4 — Motion and performance

Tokens (brand-guide §05): hover/selection 120 ms, tab switch 180 ms, panel 240 ms, reveal 320 ms. Ink has no CSS transitions — implement as: state changes render immediately; animated transitions (tab underline slide, panel reveal) run at most the token duration via a bounded frame scheduler that stops when settled. No timers when idle. Redraw coalescing: max 1 frame per 50 ms under burst; event buffer bounded at the existing pane window (30-line gate) per pane; machine sampling ≤ every 2 s (existing). Idle CPU <5% measured in acceptance by sampling process CPU over 10 s idle. Reduced motion: `DEVWEFT_TUI_REDUCED_MOTION=1`, config `tui.reducedMotion`, or existing `reducedMotion` state → all durations 0. Footer mode line names the active values.

## D5 — Worker state history derivation

Source events only (store `events` + attempts via dashboard/SSE already consumed; no TUI-side inference beyond segment assembly): per worker/architect row, take events in window [now−window, now] sorted by `created_at`; state per span = task/attempt state from `transition`/attempt events (running, review, waiting, verified, failed, leader for architect lease holder shown cyan). Window default: session day-start→now, axis ticks hourly-ish (mockup 09:00–21:00). Gaps with no event ≥ staleness threshold (default 15 min, config-independent constant) render idle/unknown hatch. Right column = latest state word. Legend chips carry glyph+word. Drill-down follows the single Enter rule (architect decision): first Enter focuses the segment, second Enter opens its events list (existing events pane filtered to that actor+span, ids shown), Esc steps back. Text equivalent: `?`/data-table toggle lists `actor start–end state` rows (brand-guide §05 requirement). Colour per state from D3; segment boundaries snap to event timestamps, min width 1 col.

## D6 — Keymap resolutions vs existing living keys

Decision (architect-approved in review 2026-12-15): `n` = new-task picker (decision 1/UF-13, mockup footer) replaces `n` = steer-note. Single Enter rule (architect decision): Enter focuses the selected pane/item; Enter again on a focused task opens the steer composer; Esc steps back one level (matches footer `Enter focus/steer` and centre header “steer with Enter”). `/` = global search (UF-09) replaces filter; filtering moves to `f`. `f` focus-mode becomes Enter pane-expansion + `T` tree (existing narrow rule). Views renumber 1–7 (Specs=6, Files=7; Activity/Setup/Settings leave the number row; Setup stays via palette/`--setup`, Settings via palette). All other bindings (lifecycle `a i R p c h x`, theme `t`, palette `:`, Ctrl-K, `?`, `q`, Tab, arrows/jk, PageUp/Down, `]`/`[` in Review) unchanged. One meaning per key per view (test in `model.test.ts` style). Migration: help text + `TUI_KEYS` updated in the same build; no persisted keymap config exists to migrate.

## D7 — Data binding (no TUI derivation)

| Region | Source |
|---|---|
| Header project/branch/SHA, epoch, role | `GET /v1/dashboard` (+ project list, integration record) |
| Tab counts, KPI tiles, providers, next action, needs-attention | `overview` + `taskCounts`/`providers`/`architects` (R-U04, server-computed) |
| Tree, changes+progress | paginated `GET /v1/projects`, tasks; change list from `GET /v1/search?kind=change` / R-U03 seam (progress = task ticks per change, server/store) |
| Session cards, history, events | conversation seam + SSE `events` by Last-Event-ID |
| Search overlay | `GET /v1/search` (R-U01; 501 per unwired kind) |
| New-task flow | R-U03 change picker API (append tasks.md or stub change) |
| Resources/sandbox/lease | existing machine sampler + dashboard fields |

Fixture fallback: existing `dashboardFromTasks` derivation labelled “derived” when overview absent/404 (living rule); offline/unit tests inject the same fixture objects the R-U06 seeder produces. TUI never calls a model, never reads the store directly.

## D8 — Acceptance evidence

tmux PTY: start `devweft tui` against the R-U06 seeded demo home, `tmux capture-pane` at 160×44 / 120×36 / 100×30, render PNGs (existing evidence pipeline if present, else `capture-pane -e` + terminal-to-image in the test harness). Store under `docs/research/evidence/tui-mission-control-v2-2026-12-15/` beside the mockup; assert region presence and exact fit programmatically (row lengths ≤ cols, header/footer positions) in model tests at the three sizes. Screenshots contain only seeded fake data.

## Risks / open questions

- Q1: RESOLVED by architect review 2026-12-15 — `n`=new-task picker, single Enter rule (focus → steer composer → Esc steps back). See D6.
- Q2: 120–159 right-pane toggle key: `T` (existing tree key) vs palette-only — build picks `T`, spec scenario uses “toggle” generically.
- Q3: History staleness threshold 15 min and window = day-start — constants, tunable later.
- Platform differences: truecolor support varies (Windows Terminal/modern macOS fine; legacy conhost → 16-colour path); tmux capture is Linux-first, macOS/Windows evidence deferred (OA-25).
