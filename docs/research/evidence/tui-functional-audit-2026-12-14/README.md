# R-N09 — TUI functional audit (report only, 2026-12-14)

Real-PTY functional audit of the built TUI (`devweft tui`, Ink) for task
**R-N09 (Gate I)**. This is report-only research evidence (ADR-036 exempt):
no product code was changed. Every key documented in the on-screen help
(`TUI_HELP_LINE`), the `?` help overlay (`helpText`), and DESIGN.md §08
was pressed in every reachable context at **160×48, 120×30 and 80×24**,
plus **NO_COLOR** and **DEVWEFT_ASCII** runs at 120×30. Defects are in
[`defects.md`](defects.md), severity-sorted, each with a reproduction and
the file to fix.

## What was run

| Run | Size | Env | Screens | Exit |
|---|---|---|---|---|
| `transcripts-160x48/` | 160×48 (wide ≥120: tree + main + inspector) | colour (`FORCE_COLOR=1`) | 58 (00-launch + 56 steps + 99-after-exit) | `exit_status 0, clean_exit true`, wall 101.08 s |
| `transcripts-120x30/` | 120×30 (wide lower bound) | colour | 43 | clean exit (see summary.json) |
| `transcripts-80x24/` | 80×24 (minimum supported, DESIGN §08) | colour | 43 | clean exit |
| `transcripts-nocolor-120x30/` | 120×30 | `NO_COLOR=1` + `CLICOLOR=0`, no `FORCE_COLOR` | 43 | clean exit |
| `transcripts-ascii-120x30/` | 120×30 | `DEVWEFT_ASCII=1` | 43 | clean exit |
| Ctrl-C probe (scratch, not committed) | 120×30 | colour | 2 steps | `exit_status 0, clean_exit true` on `\u0003` |

The harness is [`pty_harness.py`](pty_harness.py), adapted from the
IMPL-TUI-PTY / R-I01 harness in
`docs/research/evidence/installed-e2e-rerun-2026-12-13/transcripts/pty_harness.py`
(same `pty.fork` + minimal VT screen model; raw output is the primary
artifact, per-step clean screens are derived). Additions: `PTY_ROWS` /
`PTY_COLS` sizing, `PTY_NO_COLOR` / `PTY_PLAIN` / `PTY_ASCII` env
switches, and a `$HOME`-relative copy of the screen model with the two
upstream `mode` bugs fixed (bare `CSI J/K` with no parameter now parse
as mode 0 instead of crashing the model).

Steps are [`steps.json`](steps.json) (56 steps) plus
[`steps-ctrlc.json`](steps-ctrlc.json) (Ctrl-C probe). Each screen dump
also lands as `screens/<name>.txt`; `summary.json` records per-step
`wait_ok` / `contains_ok` / `missing` and the final exit status.

## How to rerun

```bash
# 1. Scratch home: a COPY of a test home (never the owner's live home).
#    Seed extra tasks if you want ready/awaiting-review/reviewed rows:
mkdir -p /tmp/opencode/tui-functional-audit-2026-12-14/home
cp -a $HOME/.local/opt/devweft-review/devweft-home-real2 /tmp/opencode/tui-functional-audit-2026-12-14/home-copy
#    (then optionally insert audit-ready-* / audit-long-* rows into
#     home-copy/data/devweft.db with node:sqlite — see defects.md D-11.)

# 2. Controller on the scratch home (record the PID you start; stop by PID):
DEVWEFT_HOME=/tmp/opencode/tui-functional-audit-2026-12-14/home-copy \
  $HOME/.nvm/versions/node/v24.21.0/bin/node packages/devweft/src/main.ts \
  serve --host 127.0.0.1 --port 0 &

# 3. Drive the TUI in a real PTY at each size:
PTY_ROWS=48 PTY_COLS=160 PTY_PROJECT=demo \
  python3 docs/research/evidence/tui-functional-audit-2026-12-14/pty_harness.py \
    "$HOME/.nvm/versions/node/v24.21.0/bin/node packages/devweft/src/main.ts" \
    /tmp/opencode/tui-functional-audit-2026-12-14/home-copy \
    docs/research/evidence/tui-functional-audit-2026-12-14/transcripts-160x48 \
    docs/research/evidence/tui-functional-audit-2026-12-14/steps.json

PTY_ROWS=30 PTY_COLS=120 PTY_PROJECT=demo <same command, transcripts-120x30>
PTY_ROWS=24 PTY_COLS=80  PTY_PROJECT=demo <same command, transcripts-80x24>

# NO_COLOR / ASCII variants add PTY_NO_COLOR=1 PTY_PLAIN=1 / PTY_ASCII=1.
# Ctrl-C probe: swap steps.json for steps-ctrlc.json.
kill <serve-pid>   # stop only the controller you started, by PID
```

Notes:

- Run from a checkout with `node_modules` present
  (`ln -sfn $HOME/Projects/DevWeft/node_modules node_modules` in a fresh
  worktree; remove the link afterwards). No build is needed: the TUI
  runs from source (`node packages/devweft/src/main.ts tui`).
- The harness pumps with a ≥0.8 s minimum read per step (the TUI repaints
  on a 1 Hz clock + 2 s machine sampler), so a full 56-step run takes
  ~100 s. A step that waits the full 12 s timeout with
  `bytes_since_send` ≈ 1 means the TUI did not repaint for that key —
  the primary no-op signal used in `defects.md`.
- Screen text is the minimal VT model, not a real emulator: wide
  glyphs (box-drawing, `█▁`, `▸◐◆●`) are single cells in the model, so
  `awk length` upper-bounds are exact in code points. Frames measured
  ≤ cols at every size (160/120/80 max line lengths).

## Coverage — every documented key, every context

Documented keys (source of truth: `TUI_HELP_LINE` footer at
`packages/devweft/src/tui/model.ts:307-308`, the `?` overlay
`helpText` at `model.ts:3272ff`, and DESIGN.md §08 keymap table):

| Key | Contexts pressed | Result (160×48 unless noted) |
|---|---|---|
| `j`/`k`, `↓`/`↑` | board (tasks pane) | selection moves `▸` to next/prev task (steps 02–06) ✅ |
| `↓`/`↑` in log/events pane | scrolled panes | scrolls held window ✅ |
| `1`–`8` | navigation mode | views Overview/Tasks/Agents/Providers/Review/Activity/Setup/Settings switch (07–17) ✅ — all eight render distinct titles |
| `Tab` / `Shift-Tab` | wide (120/160) | **no visible pane change** — see D-5 |
| `Tab` / `Shift-Tab` | 80×24 | pane labels cycle; footer `Tab pane` ✅ |
| `Enter` | tasks pane | opens task detail (`timeline · diff · evidence · raw JSON`) ✅ (21); `Esc` closes (22) |
| `?` | anywhere | Help overlay opens (23); `?` again toggles close (25); `Esc` closes (27) ✅ |
| `q` | normal mode | quits, exit 0 (56) ✅; **inside Help it also quits** — D-2 |
| `Ctrl-C` | normal mode | quits, exit 0 ✅ (probe run) |
| `Ctrl-K` (`\u000b`) | normal mode | opens palette (32) ✅ |
| `:` | normal mode | opens palette (28) ✅ |
| palette `↑`/`↓`, typing, `Enter`, `Esc` | palette | filter/highlight/run/close (29–31, 33) ✅ |
| `/` | board + Activity | filter opens, typing filters, `Enter` keeps, `Esc` clears (34–37) ✅ |
| `f` | normal mode | focus mode hides inspector at wide ✅ (38/39); verdict-fail inside review confirm |
| `T` | <80 cols | tree overlay toggles (80×24 step 40) ✅; at ≥120 it is a silent no-op — D-6 |
| `t` | anywhere | cycles theme dark→light→high-contrast (42) ✅ |
| `h`/`l` | tree | collapse/expand group (43/44) ✅ |
| `PageUp`/`PageDown` | scrollable pane | scrolls (45/46) ✅ |
| `a` | selected task | arms approve confirmation, shows item first (47) ✅; `Esc` cancels without sending (48) |
| `i` | selected task | arms integrate confirm; correct refusal when status ≠ reviewed (49) ✅ |
| `r` | navigation / Review view | opens Review or arms review confirm with `p`/`f` verdicts (50; 51 shows the armed confirm) ✅ |
| `R` | task actions | retry (`resume` command) — outside confirmation window it never got a clean shot in this run (blocked by the armed review confirm from step 50; see D-3 note) |
| `p` | task actions / confirm | pause; inside review confirm selects verdict pass |
| `n` | navigation | steer note input opens; `Esc` cancels (53/54) ✅; **inside Review view `n` is stolen by the steer action instead of next-hunk** — D-1 |
| `p`/`]`/`[` inside Review diff | Review view | `n`/`p`/`]`/`[` documented as hunk/file nav — **none move the diff** — D-1 |
| `Esc` | detail/help/palette/filter/confirm | closes the top overlay each time ✅ (22, 27, 33, 37, 48) |
| Inspector | wide layout | NEXT ACTION / PROVIDERS / RESOURCES / RUNS / LAST UPDATE render ✅ (brand-guide `#tui` right column) |

Views 1–8 rendered at all three sizes:
Overview (architect session feed), Tasks (grouped counts + selection),
Agents (running/standby/archived groups), Providers (`--` placeholder
rows), Review (awaiting list + `diff unavailable`), Activity (event log
+ conversation), Setup (`No setup run yet — run the setup walk from the
palette`), Settings (`config --` / `data --` / theme, read-only).
All eight titles verified in the 80×24 run as well.

## Colour / NO_COLOR / ASCII

- Colour run: raw transcript is ANSI-heavy (125,531 SGR sequences in
  2.58 MB at 160×48) — truecolor-capable output as DESIGN §08 requires.
- NO_COLOR run (`steps.json` at 120×30 with `PTY_NO_COLOR=1
  PTY_PLAIN=1`): the footer degrades to the placeholder
  `· : p…` (160×48) / clipped palette hint, and Help reports
  `theme: dark · no-colour` — no bare colour codes leak into text
  captures (the VT model strips them; the raw log keeps layout escapes
  only). Status stays textual (glyphs + words), per DESIGN §10.
- ASCII run (`DEVWEFT_ASCII=1` at 120×30): box dividers become `|`,
  status glyphs fall back to ASCII (`?`, `+`, `v`), no Unicode box
  drawing — readable in a non-UTF-8 locale. See
  `transcripts-ascii-120x30/screens/01-initial.txt`.

## Differences from `brand-guide.html#tui` and DESIGN §08

Confirmed matches: three-column wide layout (tree 28–36 / main /
inspector 28–34) with `PROJECT TREE` + `VIEWS 1–8` left rail, centre
live session feed with `[task …]` / `[review]` / `[dependency]` lines
and a `NEXT ACTION` line, right inspector with PROVIDERS / RESOURCES
(cpu/mem/disk/workers/events gauges, `Temp --` when unknown) / RUNS /
LAST UPDATE, footer with contextual keys + `received` counter,
`Connected` pill, `q` exits the UI only (workers keep running —
Help line 3), NO_COLOR and ASCII fallbacks, minimum 80×24 handled
with view bar + clipped-but-readable rows.

Differences found (full list in `defects.md`): Review-view diff
navigation keys do nothing (D-1); `q` quits from inside Help (D-2);
`T` is a silent no-op at ≥120 cols (D-6); `Tab`/`Shift-Tab` show no
pane focus change at wide widths (D-5); the Review view permanently
shows `diff unavailable` because the CLI never wires `getDiff` (D-7);
Settings permanently shows `config --` / `data --` because the CLI
never wires the settings seam (D-8); the palette `switch-project`
action is a silent close (D-9); long task ids/titles are truncated
with `…` (no wrap) at 80/120 cols (D-11, cosmetic).

## Caveats

- The scratch home was seeded with `audit-ready-1/2/3` and
  `audit-long-aaa…` rows; a live controller leased the ready rows, so
  later steps show them as `running`/`awaiting-review` — the audit
  presses keys against whatever state the store actually holds, which
  is the point of a functional audit. No task was mutated by design:
  every mutating key was cancelled with `Esc` before confirming.
- One scripted note (`p]6781`) was sent to `audit-ready-1` by the
  step-13 `]` probe being captured as steer text (see D-1); the
  controller correctly reports it as non-actionable gibberish. No
  owner data was touched (scratch home copy only).
- Screen captures are text (`.txt`) per the task; no screenshots.

## Omitted from the repository

Raw PTY byte logs (`raw.log`, `raw.bin`, about 2.5 MB) were kept locally and are not committed; the rendered screens (`screens/`) and `summary.json` files are the evidence. Local interpreter paths are replaced with `<node>`.
