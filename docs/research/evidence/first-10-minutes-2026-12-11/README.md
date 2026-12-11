# M11-03 first-10-minutes — screenshot evidence

Playwright captures of the setup wizard (Detect step) and the
dashboard at 390 px and 1440 px in both themes (dark = default
indigo-night, light), used by
[`docs/operations/FIRST-10-MINUTES.md`](../../../operations/FIRST-10-MINUTES.md)
and the README. See `manifest.txt` in this folder for the per-file
viewport/theme/page/commit list.

- Naming: `<view>-<width>-<theme>.png` (e.g. `setup-detect-1440-dark.png`,
  `dashboard-390-light.png`).
- 8 PNGs total; `manifest.txt` gives viewport, theme, page and commit
  SHA for each file (the manifest equals the files on disk).
- Captured 2026-12-11 against a LIVE `devweft serve` (auto port picked
  via `--port 0`) started from this worktree with a scratch
  `DEVWEFT_HOME` holding only project `demo` (a scratch repo). The
  command palette (Ctrl+K → “Setup”) drove navigation, so the same
  path works at 390 px (bottom bar) and 1440 px (sidebar); a fresh
  one-time `dw ui` bootstrap URL was minted per browser context
  (each is single-use); none is recorded here. Theme was seeded via
  `localStorage["devweft-theme"]` before boot; `prefers-reduced-motion`
  was emulated. The discovery cache was warmed with `dw setup detect`
  and each wizard shot waits for the agent cards to render (no
  skeleton in frame).
- **All data in these shots is real**: the discovery scan probed this
  machine's actual agents, gateways and local servers, so versions,
  model lists, the device line and the scan timestamp are
  machine-local and vary if re-captured elsewhere. No fixture server
  was used. No keys were typed, no recipe applied and no plugin
  install confirmed during capture.

Re-capture recipe (same shape as the `ui-m10-03` evidence): build the
web UI (`npm ci --ignore-scripts && npm run web:build`), start
`devweft serve --port 0` under a scratch `DEVWEFT_HOME`, register a
scratch project as `demo`, warm discovery with `devweft setup detect`,
then per context: seed `devweft-theme`, open a fresh `devweft ui` URL,
screenshot the dashboard, press Ctrl+K → “Setup”, wait for
`AGENTS DETECTED`, and screenshot again. Check every frame for
key-looking strings before committing.
