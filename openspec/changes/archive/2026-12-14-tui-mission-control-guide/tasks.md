# Tasks

## 1. Pure layout functions

- [x] 1.1 Add layout-calculation tests in `packages/devweft/src/tui/model.test.ts` covering widths 80, 100, 120, 160 (pane visibility, tree 28–36 cols, inspector 28–34 cols at ≥120, truncation never breaks alignment) and verify they fail against the current layout before the fix
- [x] 1.2 Implement/adjust pure layout functions in `packages/devweft/src/tui/model.ts` so all 1.1 tests pass
- [x] 1.3 Add/run RESPONSIVE tests: inspector hidden at 80–119, single view below 80 with tree overlay on `T`, resize preserves selection — verify via `node --test packages/devweft/src/tui/model.test.ts`

## 2. Header wordmark and strip

- [x] 2.1 Add header tests: `DevWeft / Mission Control` wordmark (no letter-spaced title), project · branch, connection state, lease holder + epoch, clock/counts right-aligned; verify NO_COLOR plain rendering
- [x] 2.2 Implement header changes in `packages/devweft/src/tui/model.ts` (headerRow / TUI_THEMES wordmark colours) so 2.1 tests pass

## 3. Project tree and views 1–8

- [x] 3.1 Add tree-model tests: Architect · state, Workers (n) expandable, Waiting (n), Archived (n) collapsed, §03 status symbols, selection preserved across refresh and resize; view-switching tests for keys 1–8
- [x] 3.2 Implement tree grouping and the 8 view row-builders (Overview feed + NEXT ACTION, Tasks table reuse, Agents fields, Providers reset local+UTC/source/age, Review diff navigation, Activity searchable log, Setup doctor, Settings read-only) in `packages/devweft/src/tui/model.ts`; verify 3.1 tests pass
- [x] 3.3 Implement right inspector (NEXT ACTION, PROVIDERS, RESOURCES with Temp `--`, LAST UPDATE) shown only at ≥120 cols; verify inspector tests in `model.test.ts`

## 4. Keymap and rendering

- [x] 4.1 Add keymap tests: Tab/Shift+Tab cycle, `/` search, `:` palette, `?` help lists real bindings, `f` focus mode (with verdict-fail conflict kept), `q` exits UI only, `r` review in navigation mode; help/keymap consistency check
- [x] 4.2 Implement keymap changes in `packages/devweft/src/tui/model.ts` + `app.ts` (`tuiActionForKey`, `helpText`, footer strip) so 4.1 tests pass; keep existing `a`/`i`/`R`/`p`/`n` actions working
- [x] 4.3 Add rendering tests: state-driven only, no idle repaint, SSE batch ≤4 fps seam, ASCII fallback under `DEVWEFT_ASCII=1`; implement in `app.ts`/`model.ts`

## 5. Live PTY verification

- [x] 5.1 Build (`npm run sea` with the v26 Node PATH), link `node_modules` from the main checkout, serve a copy of the test home under /tmp/opencode/, and capture PTY text at 160×48, 120×30, 80×24 with every view opened once, a mid-session 160→100 resize, NO_COLOR=1 and DEVWEFT_ASCII=1 — save to /tmp/opencode/R-I06/
- [x] 5.2 Compare captures against the brand-guide `#tui` mock layout and record remaining differences in the finish report

## 6. Checks and validation

- [x] 6.1 Run `npm run check` from the repo root — all tests pass, exit 0
- [x] 6.2 Run `openspec validate tui-mission-control-guide --strict` — valid, exit 0

## Workflow follow-up

- Architect review, archive, and integration are the lease holder's steps (WORKER-PROCEDURE); the worker does not commit, push, or archive.

## Architect review corrections (2026-12-14)

- [x] R1 Tree task rows at 160: symbol + id + state + age; title admitted only whole, never `……`
- [x] R2 Inspector deduped to NEXT ACTION / PROVIDERS / RESOURCES / RUNS / LAST UPDATE, shortened units
- [x] R3 80-col compact counters, full connection label, abbreviated view bar, tree VIEWS hidden when bar shows
- [x] R4 Single `…` ellipsis everywhere (no double ellipsis from truncation seams)
- [x] R5 Fresh PTY captures at 160×48, 120×30, 80×24 after corrections
