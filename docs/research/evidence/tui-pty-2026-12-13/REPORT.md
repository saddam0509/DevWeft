# IMPL-TUI-PTY — real-PTY evidence for the installed `devweft tui`

- **Task:** AM `815283c6` (IMPL-TUI-PTY: real PTY keyboard/navigation evidence
  for installed tui). Baseline `git reset --hard origin/docs/foundation`
  (`58e37d3`). Skills: graphify.
- **Binary (read-only use):** `/tmp/devweft-sea-reinstall-sadi/bin/devweft`
  (SEA, `devweft 0.1.0`), sha256
  `e06b9c3382217c85a0389090207885cd40165f1a457b97b0b99b1aedfd6083f2`.
  The live `:44851` serve was **not** restarted or touched.
- **Home under test:** disposable copy at `/tmp/devweft-tui-pty-sadi/home`
  (copied from the reinstall home, project path repointed to a copied repo,
  stale `livedata.json`/`ui-url.txt` removed). A **separate** serve ran on
  `127.0.0.1:35387` against that copy (`transcripts/serve-35387.log`). The
  live home was never mutated; the `api-token` was copied but never printed
  (presence/length only were verified).
- **Fixture:** the single `draft` task `t1` (no title, missing
  `acceptanceCriteria`) was replaced in the *copy* by three draft tasks
  `pty-a/pty-b/pty-c` ("Alpha/Bravo/Charlie …", objectives
  "Objective for pty-X") so board-cursor movement is observable. The board
  renders all three (screens `01-initial`).

## Method

`transcripts/pty_harness.py` drives `devweft tui` under a genuine
pseudo-terminal (`pty.fork`, 40×120, `TERM=xterm-256color`), sends scripted
keystrokes, keeps a minimal clean-screen model (CSI cursor/erase/scroll) and
per-step screen dumps, and records the raw byte stream as the primary
artifact. Runs 1–3 were harness bring-up (stale-snapshot / charset-sequence /
step-encoding defects, fixed in the harness); **run 4 is canonical** —
full assertions, deterministic result.

| artifact | path |
|---|---|
| harness | `transcripts/pty_harness.py` |
| canonical raw transcript (656,531 bytes) | `transcripts/raw-run4.log` |
| canonical summary (per-step assertions) | `transcripts/summary-run4.json` |
| canonical screens | `transcripts/run4/screens/*.txt` |
| bring-up runs 1–3 (defect trail) | `transcripts/run{1,2,3}/` |
| foundation-source model probe | `transcripts/foundation-model-probe.mts` |
| disposable serve log | `transcripts/serve-35387.log` |

Reproduce:

```bash
DEVWEFT_HOME=/tmp/devweft-tui-pty-sadi/home \
  /tmp/devweft-sea-reinstall-sadi/bin/devweft serve --host 127.0.0.1 --port 35387 &
python3 docs/research/evidence/tui-pty-2026-12-13/transcripts/pty_harness.py \
  /tmp/devweft-sea-reinstall-sadi/bin/devweft \
  /tmp/devweft-tui-pty-sadi/home /tmp/out
```

## Results (run 4)

| step | key(s) | documented behaviour | result |
|---|---|---|---|
| launch | — | mission-control frame, `● connected`, `received 9` | ✅ PASS — `00-launch`/`01-initial`: header, tabs, 3-task board, detail column, live log, machine strip |
| 02–03 | `j`, `j` | board cursor `pty-a → pty-b → pty-c` | ❌ **FAIL — selection never moves** (see Finding) |
| 04 | `k` | cursor back to `pty-b` | ❌ FAIL (same) |
| 05 | `↓` | `↑/k ↓/j move` (footer) | ❌ FAIL — scrolls event pane only; `▸` stays on `pty-a` |
| 06–09 | `Tab` ×4 | cycle `[detail] [log] [events] [tasks]` | ✅ PASS — tab bar marker tracks each press |
| 10 | `Enter` | task detail | ✅ PASS — detail block `task: pty-a`, branch, raw events (opens the *selected* = first task) |
| 11 | `Esc` | close detail | ✅ PASS — back to `[tasks]` board |
| 12–13 | `?` / `Esc` | help overlay open/close | ✅ PASS — full help incl. `: / Ctrl-K command palette (… setup)` |
| 14 | `:` | command palette | ✅ PASS — `palette:` + 9 actions, `▸ Approve task` highlighted |
| 15 | type `setup` | palette filters to `▸ Setup wizard (setup)` | ✅ PASS — single candidate, `Approve task` gone |
| 16 | `Enter` | setup wizard walk in-overlay | ✅ PASS — `Discovery: 4 agent(s) installed · 2 gateway(s) · 2 local server(s) · Key vault: unavailable · locked · Recipes: 5 recip…` (truncated at 120 cols; identical to `tui --setup`) |
| 17 | `q` | clean exit | ✅ PASS — process exit **0**, not killed (`summary-run4.json`: `exit_status 0, clean_exit true`) |

Non-TTY contrast (already-proven path, re-confirmed on the copy):
`devweft tui` piped prints the bounded plain-lines replay and exits 0;
`devweft tui --setup` prints the one-line wizard walk above. The PTY path is
the only one exercised interactively here.

## Finding: board cursor cannot move (j/k/arrows unreachable)

The `▸` selection never leaves the first task under `j`, `k`, `↓` or `↑`
(steps 02–05, ~80–115 KB of repaint per keypress — pure scroll churn, zero
selection change; reproduced identically in runs 3 and 4). This contradicts
the footer's `↑/k ↓/j move` hint and the help overlay's `↑↓ / hjkl scroll`
line. Root cause, verified in current foundation source (not just the older
SEA binary — the binary's feature set matches `39c32a2`, and `58e37d3` did not
touch the TUI):

- `tuiActionForKey` maps `j`/`k`/↓/↑ to `{type:'scroll'}` (`model.ts:371-372`;
  asserted by `model.test.ts:152-153`).
- The board-cursor block requires `action.type === 'none'`
  (`app.ts:652-655`, blame `efe9506` M9-06) — unreachable for `j`/`k`.
  Arrows scroll the event pane by design; `moveTaskSelection`
  (`model.ts:1320`) is therefore dead code from the keyboard.
- Foundation probe (`transcripts/foundation-model-probe.mts`, Ink-free pure
  model): all four keys → `scroll`; cursor gate reachable: `false`;
  `moveTaskSelection(+1)` itself works (`pty-a → pty-b`).

Consequence: Enter/detail, approve/review/integrate and the palette action
seams always target the first task. **No fix was made** — this is an evidence
task (no commit/push); the fix belongs to an IMPL task (either route
`j`/`k` in Tasks/Detail focus to `moveTaskSelection`, or correct the
footer/help text). The task list in the report should not be read as
"navigation verified" — Tab, Enter, Esc, `?`, `:`, typing, Enter-on-palette
and `q` are verified; cursor movement is a proven defect.

## Boundaries

- No live-home mutation, no `:44851` restart, no commit/push, no M10-06.
- `transcripts/run{1,2,3}/` are kept as the harness-defect trail; only run 4
  is asserted. Harness screen model is a minimal VT interpreter — the raw
  `raw-run4.log` is the ground truth if a screen dump is questioned.
- Secrets: `api-token`/`ui-url.txt` contents were never copied into this
  directory.
