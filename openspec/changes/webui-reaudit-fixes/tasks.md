# Tasks

## 1. Target-size floors (RD-01, RD-02, RD-04, RD-05)

- [x] 1.1 `packages/web/src/styles.css`: `.lc-menu-button` ≥40×40px
  hit area; `.prj-open-link` ≥40px tall padded hit area; widen both
  to 44px in the ≤430px block. Verify: CSS-guard tests in
  `packages/web/test/webui-audit-fixes.test.ts` pass.
- [x] 1.2 `packages/web/src/styles.css`: `.kn-input`/`.kn-select`
  `min-height` 36px → 40px. Verify: CSS-guard test passes.
- [x] 1.3 `packages/web/src/history-view.ts` +
  `styles.css`: timeline rows ≥40px tall at desktop, 44px at 390;
  stacked readable layout at ≤430px with no inner horizontal scroll
  (WD-01). Verify: `history-render.test.ts` + CSS-guard tests pass;
  re-probe rows for RD-04/WD-01.

## 2. Focus return after inline cancel (RD-03, WD-17/18)

- [x] 2.1 `packages/web/src/projects-agents-pages.tsx` (leadership
  container): capture the opener on Edit/Save, restore on
  `onCancelEdit`/`onCancelConfirm` via `deferredRestoreReturnFocus`.
  Verify: render test pins capture-on-open/restore-on-cancel.
- [x] 2.2 `packages/web/src/vault-view.ts` (container): capture the
  Remove opener, restore on `onCancelRemove`. Verify: render test
  pins capture-on-remove/restore-on-cancel.

## 3. Race-free project loading and remote 404 (WD-19/RD-07, RD-06)

- [x] 3.1 `packages/web/src/projects.ts`: `loadProjects` rides
  `getJsonShared('/v1/projects', signal)`. Verify: stubbed-fetch
  test — two concurrent loads share one fetch; aborted waiter gets
  network failure without cancelling the other.
- [x] 3.2 `packages/web/src/project-detail.ts`: pin that 404
  `not-found` from `getRemote` is `{ ok: true, value: null }` with no
  failure surfaced. Verify: `project-detail.test.ts` passes.

## 4. Verification and evidence

- [x] 4.1 Run `npm run typecheck`, `node --test
  packages/web/test/*.test.ts`, `npm run check`,
  `openspec validate webui-reaudit-fixes --strict`.
- [x] 4.2 Fresh `npm run web:build`; serve from a scratch controller;
  re-run `probe.mjs`/`audit.mjs` from
  `docs/research/evidence/webui-functional-audit-2026-12-14b/`;
  record before/after rows per defect in
  `docs/research/evidence/webui-reaudit-fixes-2026-12-14/`.
- [x] 4.3 Screenshots at 1440 dark/light and 390 per fixed surface
  (tasks menu, projects open, knowledge search, workers history,
  leadership/vault cancel) under
  `docs/research/evidence/webui-reaudit-fixes-2026-12-14/`, each
  <300KB.
- [x] 4.4 `openspec validate webui-reaudit-fixes --strict`; tick
  tasks; finish task `b342cbb7` and report to the architect.
