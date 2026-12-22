# Terminal UI audit — 2026-12-22

Method: real PTY (`pty_harness.py`, adapted from the 2026-12-14 audit to use the real install and the running controller), live store (projects `alpha`, `m01`), keys 1–7, `?`, `:` palette (setup, settings), `q`, at 120×30, 80×24 and 160×48. Clean-screen captures in `screens/`.

| id | Area | Finding |
|---|---|---|
| T01 | Rendering | Every key press writes about 90 KB (a full-frame repaint); idle repaint too. Tracked separately: change `tui-idle-no-repaint`. |
| T02 | Tab bar | Tabs shift position between views (selected tab gets extra padding); the selection is colour-only; at 80 cols "7 Files" is cut to "7 F…". |
| T03 | Metrics | "FAILED 1 · retry 3 queued" for a task whose retries are used up; "IN REVIEW —/no data" and "WAITING 0/no data" contradict the header counts. |
| T04 | Overview | NEEDS ATTENTION says "No tasks need you" directly under NEXT ACTION "Inspect 1 blocked/failed task". |
| T05 | Tree | Mixed glyphs: `▾ > Workers`, `▸ ? Waiting`, `▸ v Archived` (ASCII fallback letters next to Unicode expanders). |
| T06 | Legend | Worker-history legend renders as `▢█ Running▢ …` and overruns the pane border at 80 cols. |
| T07 | Session pane | Raw event kinds (`[event] · knowledge.synced · 22:17 ×4`) and internal scheduler notes (`capacity 2↔1 · 132 changes · CPU load 7.79 on 8 CPUs`). |
| T08 | Providers view | "-- no reading yet" and tab count 0 while one provider is registered and reachable. |
| T09 | Palette | `:setup` + Enter left the Files view on screen; `:settings` + Enter showed Overview; the header line was replaced by a truncated setup summary ("… Recipes: 5 recip…"). |
| T10 | Quit | `q` did not exit after the palette steps (the harness had to kill the process). Possibly focus stuck in the command bar. |
| T11 | Header | "Project all projects · task/t1-t1" shows a task branch while no task is selected. |
| T12 | Tasks view | Summary line truncates ("Reject…") at 120 cols; it should wrap or abbreviate. |

## Result (tui-ux-pass-1)

Re-run with the same harness, one key per write (`steps-per-key.json`; the first audit sent `Esc 1` and `:settings Enter` as single chunks, which Ink reads as Alt+1 and as text without Enter, so part of T09 was a harness artefact). After captures in `after-out-*`, binary built from this change, live controller.

- T02 fixed: fixed tab cells, `[n Name]` marker, labels shorten to fit 80 cols.
- T03/T04 fixed: "retries used up", "none waiting"; NEEDS ATTENTION lists the failed task NEXT ACTION points to.
- T05/T06 fixed: one Unicode glyph set (ASCII only under DEVWEFT_ASCII); legend renders and wraps.
- T07 fixed: `22:41  knowledge synced ×2`; scheduler counter as a sentence.
- T08 fixed: Providers lists `omniroute · enabled`, tab count 1.
- T09 fixed: `:setup` and `:settings` open panels (they had no keyboard handling); Esc closes.
- T10: `q` exits cleanly at all three sizes (`clean_exit: true`); the original hang did not reproduce.
- T11/T12 fixed: task branch only for a focused task; summaries cut by whole items.
- Architect follow-up: Settings panel shows `~/` paths.
- Not in scope, noted: pane dividers draw as `│├──┤│` at 80 cols.
