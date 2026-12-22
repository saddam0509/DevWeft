# Tasks

## Progress note (worker session 50949e3d, context ~80% — stopped per architect instruction)

**Root cause (as far as established):** Under a real PTY, `devweft tui` renders the full frame (status bar, panes, footer hint `: palette`, clock, `160×70`, `truecolor`) but after sending `:` the `palette:` header never appears; `paletteOpen` stays false at render time, so `commandLineRow` renders `› Enter a command, or focus a session…` instead of `› palette: …`.

**Evidence (manual PTY reproductions via pty-drive.py, rows 70 / cols 160, `main.ts tui`, `DEVWEFT_HOME=/tmp/opencode/r-v02-dbg/home`):**
- `ready_ok` = True (`DevWeft` marker appears) — TUI boots and connects under PTY.
- After sending `:`, `wait_for: "palette:"` fails: `wait_ok=False, missing=[], unexpectedly_present=[]` — screen unchanged, no `palette:`.
- Manual capture after `:` with no wait target shows screen unchanged: footer still `Enter a command, or focus a session…`; hint `:new-task  :approve  :spec`. So `paletteOpen` is false at render time.
- The `:` keypress path exists: `tuiActionForKey` (model.ts ~1037) maps `:` → palette open; `app.ts` `useInput` (line 1042) handles `:` → `setPaletteOpen(s, true)`; `commandLineRow` (model.ts line 4481) renders `› ${state.paletteText}` when `paletteOpen`.

**Suspects not yet eliminated:**
- Commit 3721130: added `incrementalRendering: true` to Ink render (`renderTui` app.ts ~2255, tui.ts line 1435). May defer/drop the first palette frame under PTY.
- Commit a8e8023: request-storm coalescer on list requests (tui.ts). May delay initial data that gates palette population.
- PTY helper env (`TERM=xterm-256color`, `COLUMNS`/`LINES` set, winsize set) — appears fine.
- No TUI startup crash (frame renders). Controller reachable (status bar data present, `ready_ok` true).

**Files touched so far (this change only):**
- `openspec/changes/r-v02-tui-learn-pty/proposal.md` (ADDED)
- `openspec/changes/r-v02-tui-learn-pty/design.md` (ADDED)
- `openspec/changes/r-v02-tui-learn-pty/tasks.md` (this file, ADDED)

**Next step:** Compare with other passing real-PTY tests (if any), examine `cli/tui.ts` `runTuiCommand`/`renderTui` and `tui/app.ts` `useInput` `:` handling + `renderTui` Ink options; test whether removing `incrementalRendering: true` restores palette open; trace `:` path `tuiActionForKey` → `useInput` → `setPaletteOpen` → `paletteCandidates`; then create the delta spec in `openspec/specs/tui`, implement the fix, run test 3× consecutive, `npm run check`, `npm run typecheck`, `openspec validate r-v02-tui-learn-pty --strict`.

**Debug process cleanup:** the debug `devweft serve` (PID 3027351, `DEVWEFT_HOME=/tmp/opencode/r-v02-dbg/home`) was killed. No other debug processes started by this worker remain.

## 1. Investigation and root cause

- [ ] 1.1 Compare with other passing real-PTY TUI tests to isolate the difference
- [ ] 1.2 Examine `cli/tui.ts` `runTuiCommand`/`renderTui` and PTY/stdout interaction
- [ ] 1.3 Examine `tui/app.ts` `useInput` `:` branch (line ~1042) and `renderTui` Ink options (`incrementalRendering`, `alternateScreen`, `patchConsole`)
- [ ] 1.4 Test removing `incrementalRendering: true` to see if palette open restores
- [ ] 1.5 Trace `:` path: `tuiActionForKey` (model.ts ~1037) → `useInput` → `setPaletteOpen` → `paletteCandidates` (model.ts ~4586)
- [ ] 1.6 Record confirmed root cause + evidence in this tasks.md

## 2. OpenSpec delta spec

- [ ] 2.1 Add MODIFIED/ADDED delta spec in `openspec/specs/tui` capturing real-PTY palette-open behaviour and acceptance

## 3. Implement fix

- [ ] 3.1 Apply smallest fix where the fault lives (app.ts and/or model.ts; no new packages)
- [ ] 3.2 Keep erasable TypeScript, relative `.ts` imports, cross-module via `index.ts` only
- [ ] 3.3 Do not skip or loosen `tui-learn-pty.test.ts`

## 4. Verify

- [ ] 4.1 `node --test --test-concurrency=1 packages/devweft/src/cli/tui-learn-pty.test.ts` passes 3 consecutive runs in isolation
- [ ] 4.2 `npm run check` green
- [ ] 4.3 `npm run typecheck`
- [ ] 4.4 `openspec validate r-v02-tui-learn-pty --strict`
- [ ] 4.5 Update this tasks.md with results

## Out of scope

- New dependencies, network beyond loopback, credentials, paid services.
- Commits, pushes, archive, or edits to status/ADR/handover files.

## Traceability

ADR-036, ADR-039, ADR-020; MASTER-PROGRAMME MM-15; GitHub issue: none yet.
