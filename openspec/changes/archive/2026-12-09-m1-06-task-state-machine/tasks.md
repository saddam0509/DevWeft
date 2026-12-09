# Tasks: M1-06 Controller — task state machine and scheduler

## 1. OpenSpec change

- [x] 1.1 Proposal, design (settles archived Q2 slug detail, store-port gaps D6–D8, tick order, caps), delta specs for `controller` (new) and `task-lifecycle` (modified requirements), this task list under `openspec/changes/m1-06-task-state-machine/` — proven by `openspec validate m1-06-task-state-machine --strict`

## 2. Tests first (RED, `node:test`)

- [x] 2.1 `packages/devweft/src/controller/controller.test.ts`: contract validation, draft creation, incomplete-draft exclusion, legal/illegal transitions (refusal event, unchanged status) — proven by failing against the absent module (RED: ERR_MODULE_NOT_FOUND)
- [x] 2.2 `packages/devweft/src/controller/fenced.test.ts`: markRunning/checkpoint/completeTask/blockTask/limitPause fencing, checkpoint keeps running / stops to checkpointed, stale token refuses with no state change — proven by failing against the absent module (RED)
- [x] 2.3 `packages/devweft/src/controller/scheduler.test.ts`: tick promotion, eligibility-gated leasing, no-eligible-candidate event, global/per-project caps, expiry edges, retryable→failed, work without architect — proven by failing against the absent module (RED)
- [x] 2.4 `packages/devweft/src/controller/review.test.ts`: review queue on completeTask, pass/fail verdicts, integrate, human-only approveMerge, terminal readability — proven by failing against the absent module (RED)

## 3. Implement (GREEN)

- [x] 3.1 `packages/devweft/src/controller/index.ts` (port), `types.ts`, `controller.ts`: `createController`, transition chokepoint, fenced worker calls, scheduler tick, review recording — Node built-ins only, erasable TypeScript, store/models imported only via `index.ts`
- [x] 3.2 Rerun the filtered controller tests until green; refactor without changing behaviour

## 4. Checks

- [x] 4.1 `npm run check` passes (boundary check + full test suite)
- [x] 4.2 `openspec validate m1-06-task-state-machine --strict` passes
- [ ] 4.3 Architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at review (worker does not edit them)
