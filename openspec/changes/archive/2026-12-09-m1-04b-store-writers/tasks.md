# Tasks: M1-04b Store writers for reviews, attempts, UI sessions, expired leases

## 1. OpenSpec change

- [x] 1.1 Proposal, design (settles M1-06 D6/D7, M1-06 D4 lease-tracking note, M1-07 D3 fold-in), delta specs for `store` (modified), `controller` (modified), `task-lifecycle` (modified), `client-api` (modified), this task list under `openspec/changes/m1-04b-store-writers/` — proven by `openspec validate m1-04b-store-writers --strict`

## 2. Tests first (RED, `node:test`)

- [x] 2.1 `packages/devweft/src/store/reviews.test.ts`: queued review insert/read, verdict stamp on the row, project_id carried/refused without it — fails against the v1 port (RED: `insertReview is not a function`)
- [x] 2.2 `packages/devweft/src/store/attempts.test.ts`: `incrementAttempt` persists across reopen, missing task throws — RED against the v1 port
- [x] 2.3 `packages/devweft/src/store/expired-leases.test.ts`: expired rows returned (project filter, injected now), live rows excluded, restart-visible — RED against the v1 port
- [x] 2.4 `packages/devweft/src/store/ui-sessions.test.ts`: hashed add/has, raw-id-shaped hash refused, survives reopen; migration 2 creates `ui_sessions` and records version 2 — RED against the v1 port
- [x] 2.5 Controller updates: `fenced.test.ts`/`review.test.ts`/`scheduler.test.ts` assert the `reviews` row, persisted `attempt`, and a fresh-controller-over-reopened-store expiry sweep — RED against the event/memory substitutes
- [x] 2.6 Api updates: `api.test.ts` no-`storePath` restart survival already covered by the existing restart test; add "no `.sessions.db` file is created next to the token file" — RED against the sidecar

## 3. Implement (GREEN)

- [x] 3.1 `packages/devweft/src/store/store.ts`, `types.ts`, `index.ts`: migration 2 (`ui_sessions`), `insertReview`/`getReview`/`latestReviewForTask`/`listReviews`/`setReviewVerdict`, `incrementAttempt`, `listExpiredLeases`, `addUiSession`/`hasUiSession` — Node built-ins only, erasable TypeScript
- [x] 3.2 `packages/devweft/src/controller/controller.ts`, `types.ts`: reviews row on `completeTask`, verdict stamp on `recordReview`, persisted attempts, store-backed sweep/caps; delete the `issued` map and `attemptsFor`
- [x] 3.3 `packages/devweft/src/api/api.ts`, `types.ts`: delete the sidecar `UiSessions` class and `storePath`; admission/bootstrap via `store.addUiSession`/`store.hasUiSession`
- [x] 3.4 Update existing tests that asserted the old substitutes; rerun the filtered store/controller/api tests until green; refactor without changing behaviour

## 4. Checks

- [x] 4.1 `npm run check` passes (boundary check + full test suite)
- [x] 4.2 `openspec validate m1-04b-store-writers --strict` passes
- [x] 4.3 `grep -r "sessions.db" packages/devweft/src` finds nothing
- [x] 4.4 Architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at review (worker does not edit them)
