# Tasks: M6-04 learning support (student preset)

- [x] 1.1 `config/schema.ts`: `presetValues` table (student: `spendPolicy free-only`, `learning true`, `maxWorkers 1`; standard: `learning false` only); exported from `config/index.ts`
- [x] 1.2 `config/resolve.ts`: apply preset-derived values at the effective preset's layer through the tighten-only rule (preset resolved with its own approval verdict; derived entries re-checked defensively); directly-set layer values win. `config/preset.test.ts` proving the nine `configuration` preset scenarios (11 tests)
- [x] 2.1 `learning/` module (`index.ts`, `learning.ts`, `aids.ts`, `present.ts`): `explainDiff` gated by `eligible()` under the effective spend policy, labelled record, skip reasons (no model / spend / no-diff / layer-off), structure view over the search-only knowledge port, Git equivalents, checklists, free-first ordering
- [x] 2.2 `learning/learning.test.ts`: every `learning-support` scenario including the two cross-surface ones (shared presented shapes), with a stub explanation model recording calls (20 tests)
- [x] 3.1 `api/api.ts`: `LearningSeam` routes `GET /v1/learning/project/:projectId/aids`, `GET /v1/learning/explanations?taskId=`, `POST /v1/learning/tasks/:taskId/explain`; absent seam 501, failing seam 503; `api/learning.test.ts` (6 tests)
- [x] 3.2 `cli/serve.ts`: handler `learningModule()`/`learningSeam()` over config + knowledge index + store; explanation POST stores a labelled event, never a task-state transition, human-principal gate (403 for remote); `cli/serve-learning.test.ts` end-to-end via a stub model (6 tests)
- [x] 4.1 `cli/learn.ts` + `cli/index.ts` dispatch: `devweft learn status|explanation|explain|structure|aids` (loopback client only, no store/config open); `cli/config.ts` `config preset` write via `setConfigValue`; `cli/learn.test.ts` + `cli/config-preset.test.ts` with an injected client seam (11 tests)
- [x] 5.1 `npm run check` green (1292 pass, 0 fail, 4 pre-existing skips; boundary check ok) and `openspec validate m6-04-learning-support --strict` green
- [ ] 5.2 Lead architect reviews, archives and updates status
