# M9-06 TUI evidence: real tmux captures (CORRECTION 1 + addendum, CORRECTION 2, CORRECTION 3)

Captured 2026-12-11 from the real controller path —

    DEVWEFT_HOME=/tmp/opencode/m9-06-evidence/home \
      node packages/devweft/src/main.ts tui --project demo

in tmux against a running `devweft serve` (same scratch home, project
`demo`, tasks `contrib`/`greet`/`showoff`), at three terminal sizes.
Each size has a colour capture (`capture-pane -p -e`, ANSI preserved)
and a plain-text capture (`capture-pane -p`):

- `wide-160x45.txt` / `wide-160x45.plain.txt`
- `medium-110x35.txt` / `medium-110x35.plain.txt`
- `narrow-72x30.txt` / `narrow-72x30.plain.txt`

Verified mechanically for every capture: exactly `rows` lines, header
on line 1, footer on the last row, no line wider than `cols`, colour
captures carry ANSI and plain captures carry none.

## What the captures prove

1. **Exact fit (item 1).** The segmented frame (`frameRows`) budgets
   every size exactly: header line 1, footer last, `rows` lines, each
   ≤ `cols`. Empty model rows still paint one blank `<Text>` in Ink
   (a childless `<Box>` measures height 0 in Yoga and would float the
   footer up — caught by these captures). At very narrow widths the
   header compacts to wordmark + connection pill + clock so the status
   stays glyph-plus-word, and the compact footer drops whole hint
   groups so `q quit` and the `received N` counter never slice
   mid-token.
2. **Human sentences (item 2).** Panes show readable sentences with a
   state icon and semantic colour, e.g. `↳ · contrib
   no-eligible-candidate`, `● · contrib no-eligible-candidate ·
   01:10 PM` in the timeline. Raw JSON appears only in the task-detail
   overlay (Enter, verified live at 72 cols: `transition 44
   {"from":"draft",...}` under `raw events (detail only):`).
3. **Folded scheduler noise (item 3).** The live scheduler's repeated
   `concurrency-changed` events collapse into the machine panel's one
   dimmed line: `workers cap 0↔2 · maxWorkers cap 2 binding · 52
   changes`, while the footer `received` total keeps counting every
   event (85 in these captures).
4. **Wide addendum layout (points 4–7 replaced).** 160x45: tree ≈45%
   left (three lines per task — glyph + bold id + status word +
   `· ? · ? · attempt 0` + right-aligned `1h 33m ago`; `❯` objective;
   `↳` latest event), detail column right (title + `[ready]` chip,
   project/branch/checkout/model/role metadata, `started 1h 33m ago`,
   timeline, `live log — contrib` with the task's own worker lines),
   `machine` box (cpu/mem/swap/disk gauges with percent + absolute
   values, workers cap line, events sparkline) and `runs` box
   (free/paid/agent-time `—` while unwired, `providers —`) below.
   Header: teal spaced wordmark `D E V W E F T v0.1.0`, right-aligned
   counts `◐ 0 running · ◆ 0 review · ● 0 done · ✖ 0 failed`, project,
   `● connected` pill, clock. Footer two rows: `Mission` chip +
   `Enter detail · a approve · r review · R retry · p pause · : palette`,
   then `↑/k ↓/j move · Tab pane · / filter · t theme · ? keys · q quit`.
5. **Medium (110x35).** Tree stacked over the detail column with the
   one-line status bar (`cpu 21% · mem 46% · workers cap 0↔2 · ◐ 0
   running · …`), tab bar `tabs: [tasks]  detail  log  events`, one-row
   footer. Pressing `4` (verified live) replaces the body with the
   Events pane (`events: · received 85` + bounded window); Detail/Log
   tabs likewise take the full width.
6. **Narrow (72x30).** Tree only with the same tab bar and one-row
   footer. Enter opens task detail full-screen (raw JSON there only)
   and Esc returns to the tree (both verified live in tmux).
7. **Sparkline (item 8).** The machine panel's `events` sparkline
   buckets by real event timestamps per minute over the last 30
   minutes (30 buckets).
8. **Machine stats.** Live readings come from the existing device
   profile plus `os.loadavg/totalmem/freemem` and `statfs` on the data
   root, sampled at most once every 2 s; swap has no source here and
   renders `—`. No new dependency.

## Notes

- The scheduler keeps flapping capacity on this host
  (`concurrency-changed` 0↔2) because CPU load oscillates around the
  cap; that is exactly the noise item 3 folds. Tasks stay `ready`
  because no eligible worker candidate is configured in the scratch
  home — `no-eligible-candidate` lines are the controller's real event
  sentences for that. Serve task rows carry no `createdAt`/model/role,
  so tree ages use `updatedAt` where present and model/role show `?`;
  the detail `checkout` path comes from the best-effort checkout probe.
- The colour captures contain Ink's ANSI sequences (teal wordmark and
  keys, green `●` connected, amber `◐`, violet `◆`, red `✖`); status
  is always glyph plus word, never colour alone, and `NO_COLOR` forces
  the same text shape without colour (covered by model/app tests).

## CORRECTION 2 captures (2026-12-11)

Re-captured against a real `devweft serve` from this worktree with a
scratch `DEVWEFT_HOME` holding two projects with tasks (`alpha`/`beta`),
at 160x45 / 110x35 / 72x30, with and without `--project`, colour +
plain:

- `wide-160x45-allprojects.*` / `medium-110x35-allprojects.*` /
  `narrow-72x30-allprojects.*` — plain `devweft tui` (no `--project`)
  now lists every project (`GET /v1/projects` → per-project
  `GET /v1/tasks?project=`), groups tasks under project headers, and
  the needs-you lane spans both projects naming each row's project.
- `wide-160x45-alpha.*` / `medium-110x35-alpha.*` /
  `narrow-72x30-alpha.*` — the `--project alpha` single-project view.
- `wide-160x45-allprojects-sse.*` — a task inserted (`late-beta`)
  while the TUI was open appeared live in the needs-you lane (3)
  under beta without restart (SSE task-event refresh).

What they prove: all-projects loading works (no `(no tasks)` strand),
tree rows omit unknown model/role entirely (no `? · ?`; a model shows
only from an attempt-launched owner, e.g.
`build-beta … omniroute/coding-free-fallback · attempt 2`), long lines
end in `…` by display width (CJK/emoji count 2), and the wide frame
draws a dim `│` divider between tree/detail and machine/runs columns
(no more column collisions). The correction-1 captures above keep
their `? · ?` rows by design (historical).

## CORRECTION 3 captures (2026-12-11, 160x42)

Against a real `devweft serve` with scratch `DEVWEFT_HOME`
(`/tmp/opencode/m9-06-corr3/home`), `project add demo <repo>`, one
task planned (`first-task`), then `devweft tui` in tmux at 160x42:

- `corr3-160x42-before.txt` / `.plain.txt` — header shows
  `all projects ● connected` immediately (stream-open, HTTP 200) with
  `received 2` (the replayed task events); `first-task` in the tree,
  no `late-task` yet.
- `corr3-160x42-after.txt` / `.plain.txt` — after
  `devweft task plan --project demo --id late-task …` from another
  shell: `late-task` appears in the tree within ~2.2 s (plan command
  inclusive), header stays `● connected`, `received 3`.
- `corr3-160x42-poll.plain.txt` — a further store-only insert
  (`poll-task`, deliberately **no** SSE event) also surfaces live
  within ~3.7 s: that appearance can only come from the 5 s connected
  poll. Selection stays on the same task id across both refreshes
  (proved by the model/app tests); an unchanged poll returns the same
  state object, so idle ticks never repaint.

Verified mechanically for the corr3 captures too: exactly 42 lines,
header line 1, footer (`q quit · received N`) last, no line over 160
columns, colour capture carries ANSI, plain carries none.
