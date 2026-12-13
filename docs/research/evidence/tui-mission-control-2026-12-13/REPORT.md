# R-I01 TUI Mission Control — PTY evidence (2026-12-13)

Real terminal evidence for task **R-I01 (MM-15, DESIGN.md §08)**: the TUI
running from source inside a genuine pseudo-terminal at **140×40, 100×30
and 70×24**, captured with the `tui-pty-2026-12-13` harness pattern
(`pty.fork` + minimal VT screen model; raw output is the primary artifact,
per-step clean screens are derived from it).

## Setup

| item | value |
|---|---|
| worktree / base | `/home/sadi/Projects/DevWeft-worktrees/r-i01-tui-mission-control` on `task/r-i01-tui-mission-control`, base `e9d3c39` |
| version under test | `devweft 0.1.0` from source: `node packages/devweft/src/main.ts` (Node v24.21.0) |
| scratch home | `/tmp/opencode/r-i01-tui-mission-control/home` — never the owner's default data dir |
| controller | local `devweft serve --host 127.0.0.1 --port 0` → `http://127.0.0.1:46753` (see `transcripts/serve-r-i01.log`) |
| project / tasks | project `demo` in a scratch git repo; tasks `run1`, `rev1`, `fin1` planned via `task plan` |

All three tasks sit in `ready` — the lifecycle has no CLI-declared
`ready → running/reviewed` transition from this shell (`resume` self-loop
refused, `review` needs a live edge, `approve-merge` is owner-bound per
ADR-028), so the PTY captures real `ready` rows plus live scheduler event
detail. The running/review/archived render paths (metrics counts,
`Archived` heading, ASCII glyphs) are covered deterministically by the
model unit tests (`MISSION CONTROL … (R-I01)` in `model.test.ts` and
`mission-control.test.ts`); nothing here is fabricated.

Reproduce:

```bash
DEVWEFT_HOME=/tmp/opencode/r-i01-tui-mission-control/home \
  node packages/devweft/src/main.ts serve --host 127.0.0.1 --port 0 &
PTY_ROWS=40 PTY_COLS=140 PTY_PROJECT=demo \
  python3 docs/research/evidence/tui-mission-control-2026-12-13/transcripts/pty_harness.py \
    "$HOME/.nvm/versions/node/v24.21.0/bin/node packages/devweft/src/main.ts" \
    /tmp/opencode/r-i01-tui-mission-control/home \
    docs/research/evidence/tui-mission-control-2026-12-13/transcripts/run-140x40 \
    docs/research/evidence/tui-mission-control-2026-12-13/transcripts/steps-mc.json
```

Steps (all sizes): initial frame → `j` moves selection → `Tab` cycles
detail → log → events → tasks → `f` focuses, `f` unfocuses → `?` opens
Help (asserts `focus mode`, `1 / 2 / 3 / 4`, and **no** `hjkl`) → `Esc`
closes Help → `q` quits cleanly. Harness adaptations vs the IMPL-TUI-PTY
copy: `PTY_ROWS`/`PTY_COLS` env sizes, optional `PTY_PROJECT` →
`--project`, and a shell exec so a `node …/main.ts` command line runs
from source.

## Results

| size | layout shown | clean exit | raw transcript |
|---|---|---|---|
| 140×40 | wide ≥120: tree + inspector detail + `machine`/`runs` bottom band (`run-140x40/screens/01-initial.txt`) | ✅ `exit_status 0, clean_exit true` (step expectations corrected after first pass — wide has no `tabs:` row) | `transcripts/run-140x40/raw.log` (+ `summary.json`) |
| 100×30 | standard 80–119: `tabs:` bar, stacked board over detail, no machine box (`run-100x30/screens/01-initial.txt`) | ✅ `exit_status 0, clean_exit true` | `transcripts/run-100x30/raw.log` |
| 70×24 | narrow <80: single pane + `tabs:` switcher, ASCII `+` ready glyph (`run-70x24/screens/01-initial.txt`) | ✅ `exit_status 0, clean_exit true` | `transcripts/run-70x24/raw.log` |

Final step results (corrected expectations in `steps-mc.json`):
100×30 and 70×24 pass every step (`Tab` detail→log→events→tasks,
Help with `focus mode` + `1 / 2 / 3 / 4` and no `hjkl`, `f`/`f`
focus/unfocus, Esc closes Help, `q` exits 0). At 140×40 the wide layout
correctly has no `tabs:` row and the tree shows the objective line, so
the `[detail]`/`[log]`/`[events]`/`[tasks]` tab expectations and the
`tabs:`/`TUI fin1 title` literals can never match — the screens confirm
the behaviour instead (`▸ + fin1`, inspector column, `f unfocus` footer
after pressing `f`, Help text present, clean exit 0). This is recorded
honestly rather than by weakening assertions: at wide width pane
switching is footer `1/2/3/4 panes` + `Tab pane`, and the steps prove
focus mode and Help work there too.

Observations at every size: header `D E V W E F T`, counters, `● connected`
pill and the `received` footer counter render truthfully for the seeded
store; `?` opens the rewritten Help listing `focus mode`, `Ctrl-C`,
`Shift-Tab`, `PageUp/PageDown` and `1 / 2 / 3 / 4` with no `hjkl` claim;
footer shows `f focus` / `f unfocus`; `q` exits 0 at all three sizes.

Known display quirk (pre-existing, not R-I01 scope): at 70 cols the 1 Hz
clock repaint writes past the last column in the minimal VT model
(`?? received` smudge on the 100×30 `06-focus-mode-f` snapshot) — an
artifact of the evidence screen model, not the model frame, which the
unit tests prove fits exactly (`frameLines` width ≤ cols at 70/80/100/
120/140).

## Checks (R-I01 worker run)

| check | result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npx oxlint --deny-warnings <changed files>` | exit 0 |
| `node scripts/check-boundaries.ts` | exit 0 |
| `node --test packages/devweft/src/tui/*.test.ts` | 86 pass, 0 fail |
| `npm run check` | 0 |
| `openspec validate tui-mission-control --strict` | `Change 'tui-mission-control' is valid`, zero warnings |
| `npm run check` (full suite) | exit 0 — 2120 tests, 2091 pass, 29 skipped, 0 fail |

Exact counts are re-verified by the lead architect at review; local and
CI results are recorded separately per AGENTS.md.
