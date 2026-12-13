# Design — TUI Mission Control (R-I01, MM-15)

## Inventory (before)

### Panes (existing)

| Pane | Content | Notes today |
|---|---|---|
| `tasks` (tree) | Projects → tasks; `◆ needs you` lane floats to top; per task: glyph+status word, bold id, model/role/attempt, age, objective (`❯`), latest event (`↳`) | 3 lines/task; unknown model/role omitted |
| `detail` | Selected task: `[status]` chip, metadata (project/branch/checkout/model/role), started, learning rows, timeline, worker log | Right column at wide; overlay on Enter |
| `log` | Selected task's own worker log, events-stream fallback | Tab pane |
| `events` | Bounded recent event sentences; scheduler noise folded | Tab pane |
| Header (line 1) | `D E V W E F T v<version>`, glyph counts (running/review/done/failed), project, connection pill (glyph+word), clock, `(fixtures)` when dashboard 404 | Connection pill never dropped |
| Footer | Contextual hints (2 rows wide, 1 row medium/narrow), `received N` protected | Mid-confirm/palette/filter/detail/help variants |
| Machine box (wide bottom-left) | cpu/mem/swap/disk gauges (`—` when unknown), workers cap, events sparkline | Sampled ≤ every 2 s |
| Runs box (wide bottom-right) | free/paid/agent-time; provider chips (`?`/`—` when unknown) | Dashboard-derived fixtures when 404 |
| Tab bar (non-wide) | `tabs: [tasks] detail log events` | Shown at medium `<140` and narrow |

### Layouts (before)

`layoutForCols`: `wide` ≥140 (tree+detail side-by-side, machine/runs bottom band); `medium` 80–139 (default stacked tree-over-detail; non-default tab replaces body); `narrow` <80 (single pane + tab bar; Enter opens detail overlay). Frame is exactly `rows` lines, each ≤ `cols` display columns; header line 1, footer last.

### Keys (before, actual)

`TUI_KEYS`: `q` quit (+Ctrl-C), `1` Tasks / `2` Detail / `3` Log / `4` Events tab jumps (labelled `paneAgents` in code), `Enter` detail, `a` approve · `i` integrate · `r` review · `R` retry · `p` pause (tree actions, two-step confirm for a/i/r), `↑`/`k` `↓`/`j` move-or-scroll (board moves selection; log/events scroll), `PageUp/PageDown` scroll, `t` theme, `?` help, `/` filter, `:` palette (+Ctrl-K), `Tab`/`Shift-Tab` cycle. Modals keep their keys (palette query, filter text, help/detail swallow move keys, confirming swallows all but y/Enter/Esc/p/f).

### States (before)

Connection `connecting/connected/reconnecting/unreachable` as glyph+word pill; task lifecycle via `statusDot`/`statusWord`/`statusTone` (glyph+word+colour); unknown quota/machine/provider renders `?`/`—`, never 0; task groups `Running/Awaiting review/Reviewed/Queued/Blocked/Failed/Rejected/Done/Other` (`TASK_GROUP_ORDER`) — finished (`integrated`/`approved-merge`) currently group as `Done` interleaved with active order.

### §08 target vs gaps

| §08 item | Status | Gap → this change |
|---|---|---|
| Wide ≥120: header (project/branch/controller/lease), tree 28–36, main panel, right inspector 28–34, bottom keys+resources | Mostly present | Breakpoint is 140, not 120 → move to ≥120; branch/lease holder are not in the model (no source) — keep project+connection+clock, do not fabricate lease/branch |
| 80–119 hide inspector | Present (as medium) | Rename threshold to standard = 80–119 |
| <80 single-view navigation | Present | Keep; tab switcher already exists |
| Min 80×24, verify 120×30 & 160×48 | Partial | PTY evidence at 140×40 / 100×30 / 70×24 (task brief) |
| Finished workers → archive view, not active list | Missing | Add separate `Archived` group for `integrated`/`approved-merge`, rendered after active groups |
| Unknown `--`, never optimistic healthy | Present | Lock in with tests (quota/machine/provider unknown) |
| Status glyph+label+colour; ASCII fallback | Present (glyph+word) | Add ASCII fallback: at narrow widths status words are already textual; provide `statusAscii` (`> + v ? ! x - ?` per §03) used when narrow so width-1 glyphs suffice |
| Proposed keymap (Tab, ↑↓/j/k nav, Enter, Esc, /, :, ?, 1–8, f focus, r review nav-only, q exit) | Mostly present | `1–8`: only 1–4 exist (4 panes) — keep 1–4, document as such; `f`: free key (outside confirmation `f`=verdict-fail) → adopt as focus-mode toggle; `r`: already review (not nav-only, kept); all others already match |
| Help lists actual bindings | Broken | `helpText` says `↑↓/hjkl scroll` (wrong for board) and `Tasks·Agents·Log·Events` (pane 2 is Detail, agents are not a tab); `TUI_HELP_LINE` omits Shift-Tab, 1–4, Page keys, Ctrl-K/Ctrl-C, R/p detail → rewrite both from the actual `TUI_KEYS` map |
| NO_COLOR / 16/256/truecolor / high-contrast | Present | Keep; assert in tests |
| Motion §09: state-driven, no idle animation | Present (1 s clock repaint; reduced-motion freezes ticker) | Unchanged |

## Decisions

**D1 — Breakpoints (§08):** `layoutForCols` becomes `wide` ≥120, `medium` (standard) 80–119, `narrow` <80. Mode names stay `wide|medium|narrow` (existing API); the standard band is what §08 calls 80–119. Existing tests at 160/140 stay wide; 110 stays medium; 72 stays narrow. PTY sizes 140 (wide), 100 (standard), 70 (narrow) prove each band.

**D2 — Focus mode (`f`):** New state `focusMode: boolean` (default off). `f` toggles it outside modals/confirmation (inside a review confirmation `f` keeps its verdict-fail meaning — checked first). Effect: at wide, the inspector (detail column + runs box) is hidden and the tree expands to full width; at standard/narrow, focus mode forces the single selected pane (the stacked tree-over-detail default becomes tree-only, like narrow). This is §08's "toggle focus mode" without new panes. Footer/help document `f focus`.

**D3 — Archived group:** `taskGroupLabel` maps `integrated`/`approved-merge` to `Archived` (was `Done`); `TASK_GROUP_ORDER` appends `Archived` last. `groupedTasks`/`boardSummaryLine` inherit it. Away-summary "finished" counting is unchanged. No filtering is added — separation is presentational (finished work sinks below active work under its own heading).

**D4 — ASCII fallback:** New pure `statusAscii(status)` returning the §03 symbol (`>` running, `+` ready, `v` verified/done, `?` review/unknown, `!` waiting/blocked, `x` failed, `-` idle/archived). Tree/detail rows use the Unicode glyph; at narrow widths (`width < 80`) `treeRows` uses the ASCII symbol in place of the dot so a 16-colour/ASCII terminal stays legible. Word always follows the symbol, so meaning never depends on the glyph set.

**D5 — Help/keymap single source:** `TUI_KEYS` gains `focus: ['f']` and `shiftTab`/page/ctrl entries as documentation; `TUI_HELP_LINE` and `helpText` are rewritten to list every actual binding (q/Ctrl-C, Tab/Shift-Tab, 1–4, ↑↓/j/k move-or-scroll, Page keys, Enter, a/i/r/R/p, f, t, /, :, Ctrl-K, ?, Esc). A test asserts every `TUI_KEYS` entry appears in Help and every documented token maps back to an action via `tuiActionForKey` — no binding can be added without Help coverage.

**D6 — No fabricated header data:** §08's header names branch and lease holder/epoch. The TUI model has no authoritative branch-read of the controller and no lease source; showing invented values would violate "verified states only". Header keeps project + connection pill + clock + counts; lease/branch display is recorded as an open question for the architect (needs a controller seam), not faked.

## Ports / ADRs

Rely on ADR-020 (bounded Ink view, pure model), ADR-029 (`pure.ts` Ink-free surface — new exports go through `index.ts`/`pure.ts`), ADR-041 decision 7 (mission-control UX), ADR-036 (this change). No ADR conflict: §08 breakpoints refine, not contradict, the M9-06 layout requirement (delta MODIFIED copies all scenarios).

## Platform differences

None behavioural: terminal width drives layout identically on Linux/macOS/Windows; Ink quantises truecolor to 256/16 the same way; `NO_COLOR` handling is env-based everywhere. PTY evidence is Linux (pty.fork) — the harness is POSIX-only evidence tooling, not shipped code.

## Open questions

- OQ1: Should the header show branch + lease holder/epoch (§08)? Needs a controller seam (no such field in `TuiDashboardRow`/tasks today). Deferred — not fabricated. Architect to rule whether a follow-on change adds the seam.
- OQ2: Should `1–8` grow to eight views (§08 Overview/Tasks/Agents/Providers/Review/Activity/Setup/Settings)? The TUI has four panes; inventing four more screens is out of MM-15 scope. Kept 1–4; Help says so.
