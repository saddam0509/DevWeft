# Design: r-v02-tui-learn-pty

## Root cause (as far as established)

The symptom: under a real PTY, `devweft tui` renders the full frame (status bar with `0s ago`, panes, footer hint `Tab panes · / search · : palette · n new task · ...`, clock, `160×70`, `truecolor`), but after sending `:` the `palette:` header never appears; `paletteOpen` stays false at render time, so `commandLineRow` renders `› Enter a command, or focus a session…` instead of `› palette: …`.

Key evidence from manual PTY reproductions (`pty-drive.py --rows 70 --cols 160`, `main.ts tui`, `DEVWEFT_HOME=/tmp/opencode/r-v02-dbg/home`):

- `ready_ok` = True (the `DevWeft` ready marker appears), so the TUI boots and connects under PTY.
- After sending `:`, `wait_for: "palette:"` fails: `wait_ok=False, missing=[], unexpectedly_present=[]` — the screen does not change to show `palette:`.
- Manual capture after `:` with no wait target shows the screen unchanged: footer still `Enter a command, or focus a session…` and hint `:new-task  :approve  :spec`, i.e. `paletteOpen` is false at render time.
- The `:` keypress path exists: `tuiActionForKey` (model.ts ~1037) maps `:` → palette open; `app.ts` `useInput` (line 1042) handles `:` → `setPaletteOpen(s, true)`; `commandLineRow` (model.ts line 4481) renders `› ${state.paletteText}` when `paletteOpen`.
- Suspects not yet eliminated:
  - Commit 3721130: added `incrementalRendering: true` to Ink render (app.ts renderTui ~2255, tui.ts line 1435). Incremental rendering may defer/drop the first palette frame under PTY.
  - Commit a8e8023: request-storm coalescer on list requests (tui.ts). May delay the initial data that gates palette population.
  - PTY helper env: `TERM=xterm-256color`, `COLUMNS`/`LINES` set, winsize set — appears fine.
  - No TUI startup crash (frame renders).
  - Controller reachable (status bar shows data, `ready_ok` true).

## Fix target

Smallest change where the fault lives, most likely in `packages/devweft/src/tui/app.ts` (`renderTui` Ink options / `useInput` `:` handling) or `packages/devweft/src/tui/model.ts` (`setPaletteOpen` / `commandLineRow` / `paletteCandidates`). No new packages; Node built-ins + existing `pty-drive.py` only; relative `.ts` imports; cross-module via `index.ts` only.

## Delta spec

One MODIFIED/ADDED delta in `openspec/specs/tui` (capability `tui`) documenting the real-PTY palette-open behaviour and acceptance: sending `:` under a real PTY must show the `palette:` header with `Learn missions (learn)` candidate.

## Constraints

- Node built-ins only + existing python3 PTY helper; no new packages, no network beyond loopback, no credentials.
- Erasable TypeScript, relative `.ts` imports, cross-module imports via `index.ts` only.
- Do not skip or loosen the test.

## Traceability

ADR-036, ADR-039, ADR-020; MASTER-PROGRAMME MM-15; GitHub issue: none yet.
