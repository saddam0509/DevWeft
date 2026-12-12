# Tasks

## 1. Types and pure classification

- [x] 1.1 Add the `QueueClassification` type (`complete` | `inactivity` | `awaiting-review` | `recoverable-failure` | `quota` | `missing-decomposition` | `unresolved-dependencies` | `owner-only`) and the additive optional tick-result field in `packages/devweft/src/controller/types.ts`; verify with `openspec validate ops-continuous-scheduler-reliability --strict`.
- [x] 1.2 Implement the pure empty-queue classifier over task rows (per project, D1 precedence, payload groups all outstanding ids/reasons) in `packages/devweft/src/controller/controller.ts` (or a sibling module it imports); verify with unit tests in `packages/devweft/src/controller/scheduler.test.ts` covering every class and the precedence ties — no store or model calls in the classifier tests.

## 2. Tick wiring: work-conserving leasing + reconciliation events

- [x] 2.1 At end of `tick()` in `controller.ts`, run reconciliation when nothing leased and nothing is `leased`/`running`: emit the deduplicated `queue-reconciled` event per project (signature `classification + ids + reasons`, re-derived from the last stored event so restarts stay silent) and populate the additive tick-result field; verify repeated ticks emit exactly one event and changed conditions emit a fresh one (`scheduler.test.ts`).
- [x] 2.2 Record deduplicated blocker-reason events when phase 2/4 skips a task (unresolved-dependency naming dep ids+statuses, missing-decomposition naming absent fields, owner-only naming the human action), reusing the `no-eligible-candidate` dedup mechanism; verify a stuck dependent is visible while siblings lease and no event floods over repeated ticks (`scheduler.test.ts`, `controller.test.ts`).

## 3. Recovery leasing (different-provider)

- [x] 3.1 Derive the task's failed/limited provider from store evidence (last attempt-exit / limit-pause event or lease owner) and restrict recovery leasing to `recoveryCandidates` in `controller.ts` `leaseTask`; first-attempt and checkpoint-resume leasing keep today's full eligible pass; verify crashed/limit-paused tasks never lease to same-provider accounts and empty recovery sets stay `ready` with `quota` reasons (`scheduler.test.ts`).

## 4. Durable scheduler context (migration)

- [x] 4.1 Forward-only store migration persisting per-task eligibility context (`role`, `minContext`, `requireReasoning`) columns with today's defaults backfilled in `packages/devweft/src/store/store.ts` + `types.ts`; `createTask` writes them and `leaseTask` reads the row instead of the in-memory map in `controller.ts`; verify a restarted controller leases with stored non-default context and old-version files open/refuse exactly as ADR-017 requires (store + controller tests).

## 5. Dispatcher isolation and leadership failure isolation (serve)

- [x] 5.1 In `packages/devweft/src/cli/serve.ts` `dispatchLeased`/`dispatchOne`, guarantee per-task isolation: every leased id is attempted in one pass, a refusal/throw records `attempt-refused` with its reason and the loop continues; keep the serialized chain and the `running`-without-live-attempt refusal; verify missing-repository and coder-chain-blocked tasks refuse while a launchable sibling still launches (`serve.test.ts`).
- [x] 5.2 Failure-isolate `reconcileLeadershipPass()` in `controller.ts`: a throwing leadership reconcile is recorded and phases 1–4 still run that tick (vacancy/transfer never stalls expiry, promotion or leasing); verify with an injected throwing leadership seam (`leadership.test.ts`, `scheduler.test.ts`).

## 6. Regression scenarios (blocker isolation across the matrix)

- [x] 6.1 Add deterministic regression tests proving independent work continues while another task/worker is blocked, for each blocker class: dependency-blocked, quota/limit-paused, awaiting-review, missing-decomposition draft, owner-only, retry-exhausted sibling, stalled sibling, and cross-project isolation (`controller.test.ts` / `scheduler.test.ts` / `serve.test.ts` as appropriate).
- [x] 6.2 Add restart regression tests: tick identical outcomes after controller restart (expiry sweep, checkpoint resume, stored context leasing, single deduped classification/no-eligible emission, no duplicated interruption events) (`reconcile.test.ts` / `scheduler.test.ts`).

## 7. Verification and handover

- [x] 7.1 Run targeted tests for changed behaviour (`node --test` on the touched controller/serve/store test files), then `npm run lint`, then record the results in this change's tasks (tick boxes only with evidence).
- [x] 7.2 Run `openspec validate ops-continuous-scheduler-reliability --strict` and `openspec validate --all --strict`; both must be clean.
- [x] 7.3 Lead architect reviews the diff against the delta specs and ADRs, updates PROJECT-STATUS.md and SESSION-HANDOVER.md, refreshes Graphify, archives the change (`/opsx-archive`), and re-runs `openspec validate --all --strict` (architect items; worker does not tick).
