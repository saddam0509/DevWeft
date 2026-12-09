# Tasks: M1-04 Store module

## 1. OpenSpec change

- [x] 1.1 Proposal, design (settles archived Q1 retention and the store module shape), delta specs for `store` (new), `task-lifecycle` (Store schema / Leases / Checkpoints) and `controller-recovery` (Stale-writer refusal), this task list under `openspec/changes/m1-04-store/` — proven by `openspec validate m1-04-store --strict`

## 2. Tests first (RED, `node:test`)

- [x] 2.1 `packages/devweft/src/store/store.test.ts`: open/WAL/0600, reopen persistence, `:memory:`, transaction commit/rollback/nested-refusal, project-filtered task reads — proven by failing against the absent module (RED: ERR_MODULE_NOT_FOUND)
- [x] 2.2 `packages/devweft/src/store/migrations.test.ts`: fresh version 1 (`schema_version` + `user_version`), reopen no-op, newer-database refusal, failed-migration rollback — proven by failing against the absent module (RED)
- [x] 2.3 `packages/devweft/src/store/leases.test.ts`: CAS acquire, token monotonicity (incl. same-owner re-lease, ported from `sqlite_gate.mjs`), renew extends expiry, stale renew refused, release, expired-lease refusal — proven by failing against the absent module (RED)
- [x] 2.4 `packages/devweft/src/store/checkpoints.test.ts` + events/refusal assertions: checkpoint keeps status, latest checkpoint, stale checkpoint refused with events row + counter, events ids monotonic/never-reused/`afterId` replay, `project_id` NOT NULL + FK refusals — proven by failing against the absent module (RED)
- [x] 2.5 `packages/devweft/src/store/crash.test.ts`: SIGKILL writer child (test file re-invoked as `writer`), reopen integrity ok, no partial batch — ported from `sqlite_gate.mjs`; proven by failing against the absent module (RED) then passing on this machine

## 3. Implement (GREEN)

- [x] 3.1 `packages/devweft/src/store/types.ts`, `store.ts`, `index.ts` (port): `openStore` (WAL, 0600, parent 0700), migrations, tasks/leases/checkpoints/events helpers, `assertFenced`, `withTransaction` — Node built-ins only, erasable TypeScript
- [x] 3.2 Rerun the filtered store tests until green; refactor without changing behaviour

## 4. Checks

- [x] 4.1 `npm run check` passes (boundary check + full test suite)
- [x] 4.2 `openspec validate m1-04-store --strict` passes
- [ ] 4.3 Architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at review (worker does not edit them)
