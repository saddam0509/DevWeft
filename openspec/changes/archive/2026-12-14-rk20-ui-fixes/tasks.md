# Tasks

## 1. F4 leadership-history clipping (web-ui)

- [x] 1.1 `packages/web/src/styles.css`: `.gp-table.acc-history th, td`
  gain `overflow: hidden; text-overflow: ellipsis` (widths unchanged).
  Verify: CSS-guard assertions in a new/updated web test.
- [x] 1.2 `packages/web/src/leadership-view.ts`: Holder, From→to and
  Reason cells carry `title` with the full text. Verify: render test
  asserts `title` on those cells and unchanged text content.

## 2. F5 index on registration + completion sync (knowledge)

- [x] 2.1 `packages/devweft/src/knowledge/index.ts` (+ `types.ts`,
  `indexfile.ts`/`sync.ts` as needed): port gains
  `synced(projectId)` / `documentCount(projectId)`; `meta`
  `last-sync-at` written by sync. Verify: knowledge tests — fresh
  index `synced() === false`, after `sync()` true with count > 0.
- [x] 2.2 `packages/devweft/src/cli/serve.ts`: best-effort
  `sync(id, { reason: 'manual' })` in `handleProjectAdd` and in
  `registerProject`; failures append `knowledge.sync-failed` and
  never fail the request. Verify: serve test — register a fixture
  repo via the add handler, search its README word, hit returned.
- [x] 2.3 `packages/devweft/src/cli/serve.ts`: after each tick,
  sync (reason `task-completed`, once per project per tick) every
  project with a task that reached `awaiting-review` this tick;
  best-effort as above. Verify: serve/controller test — completion
  makes a newly-committed word searchable without manual sync.
- [x] 2.4 API search response carries `synced` + `documents`
  (additive) via the serve seam; `packages/web/src/api.ts`
  `searchKnowledge` returns them. Verify: serve-knowledge test
  asserts the new fields; existing search tests unchanged green.

## 3. F5 honest empty states (knowledge-search + web-ui)

- [x] 3.1 `packages/web/src/knowledge-search.ts`: outcome gains a
  never-synced state; `searchStateCopy` renders "Nothing indexed
  yet" (never-synced) vs "No matches for …" (synced-empty).
  Verify: knowledge-search tests for both branches.
- [x] 3.2 `packages/web/src/knowledge-search-view.ts`: wire the new
  state (loading shows "Indexing…" for a never-synced project).
  Verify: render test.

## 4. F6 draft-held marker + Mark ready (task-lifecycle)

- [x] 4.1 `packages/devweft/src/controller/controller.ts` (+ port
  methods): `holdDraft` appends the `draft-held` marker event and
  refuses non-draft; `markReady` clears it (draft only, else 409);
  tick phase 2 skips held drafts and records an `owner-only`
  blocker `draft-held`. Verify: controller tests — held complete
  draft unpromoted/unleased after N ticks; after `markReady` it
  promotes on the next tick; incomplete draft stays draft.
- [x] 4.2 `packages/devweft/src/cli/serve.ts`: `hold-draft` and
  `mark-ready` command cases; task-create honours `draftHeld: true`
  in the same request. Verify: serve-lifecycle-style test — created
  held draft survives ticks unleased; mark-ready then promotes.
- [x] 4.3 Edit availability pinned: controller `editTask` succeeds
  for draft/ready/blocked and refuses running (existing behaviour,
  regression-pinned); web `taskActions` offers Edit for the three.
  Verify: lifecycle-commands + web lifecycle-actions tests.

## 5. F6 web dialog + menu (web-ui)

- [x] 5.1 `packages/web/src/task-dialog-view.ts` / `task-dialog.tsx`:
  "Save as draft" secondary action sending `draftHeld: true`;
  primary "Create task" unchanged. Verify: render test asserts both
  actions; container test asserts the body flag.
- [x] 5.2 `packages/web/src/tasks-model.ts`: draft actions gain
  "Mark ready"; `packages/web/src/api.ts` command bodies gain
  `mark-ready` / `hold-draft`. Verify: lifecycle-actions test.

## 6. Verification and evidence

- [x] 6.1 Run `npm run typecheck`, the targeted new tests,
  `node --test packages/web/test/*.test.ts`, `npm run check`,
  `openspec validate rk20-ui-fixes --strict`.
- [x] 6.2 Screenshots at 1440 dark/light and 390 (leadership table
  no-overlap; knowledge search states; new-task Save-as-draft +
  Mark-ready) under `docs/research/evidence/rk20-ui-fixes-2026-12-15/`,
  each <300KB; record a short README with before/after notes.
- [x] 6.3 Tick tasks; finish task `b8bc20a5` and report to the
  architect (`92f67aac`) in WORKER-PROCEDURE format with
  `Skills applied:`.
