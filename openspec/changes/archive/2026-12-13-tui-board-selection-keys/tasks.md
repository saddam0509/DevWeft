# Tasks

## 1. Model key mapping (`packages/devweft/src/tui/model.ts`)

- [x] 1.1 Add a `select-move` action type (`{ type: 'select-move'; delta: number }`)
  to `TuiAction` beside the existing `select` type.
- [x] 1.2 In `tuiActionForKey`, branch `↑`/`k` (-1) and `↓`/`j` (+1) on the
  effective focus (`mc.mcFocus ?? mcFocusOf(focus)`): board (`tasks`) →
  `select-move`, scrollable (`log`/`events`) → `scroll` (unchanged).
- [x] 1.3 Yield `none` for those keys when `mc.helpOpen || mc.detailOpen`
  (modals keep their keys); palette/filter/confirming precedence unchanged.
- [x] 1.4 Prove with: `node --test packages/devweft/src/tui/model.test.ts`
  (new board-vs-scroll assertions in task 3).

## 2. Renderer wiring (`packages/devweft/src/tui/app.ts`)

- [x] 2.1 Route `select-move` to `moveTaskSelection(s, action.delta)` in the
  `useInput` switch.
- [x] 2.2 Remove the dead `action.type === 'none' && (j|k)` selection
  fallback (the model no longer returns `none` for those keys).
- [x] 2.3 Prove with: `npm run typecheck` (workspace) — new action type is
  exhaustive in the switch.

## 3. Regression tests (`packages/devweft/src/tui/model.test.ts`)

- [x] 3.1 Board focus: `↓`/`j` and `↑`/`k` (arrow + vim, legacy `tasks` and
  `mcFocus: 'tasks'`) → `select-move` ±1; applying it via
  `moveTaskSelection` moves `selectedTaskId` and clamps at both ends.
- [x] 3.2 Scrollable focus: `log`/`events` mcFocus and legacy `events` →
  `scroll` ±1 (existing assertions stay green).
- [x] 3.3 Modals preserved: palette-open, help-open, detail-open and
  confirming cases still return their prior actions for j/k/arrows;
  PageUp/PageDown on the board still `scroll` ∓10; Tab/`1`–`4` unchanged.
- [x] 3.4 Prove with: `node --test packages/devweft/src/tui/model.test.ts`
  and `npm run typecheck`.

## 4. Validation

- [x] 4.1 `openspec validate tui-board-selection-keys --strict`
- [x] 4.2 `npm run typecheck` from the repository root
- [x] 4.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md — architect-owned,
  left to the reviewing architect per worker procedure (not done by worker)
