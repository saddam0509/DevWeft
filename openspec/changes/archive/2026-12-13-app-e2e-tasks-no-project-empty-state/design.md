# Design: Tasks no-project empty state

## Context

`packages/web/src/main.tsx`: `useTasks(projectId)` calls `listTasks(projectId)` in a `useEffect` unconditionally; `TasksView` renders `<FailureView>` when `failure` is set, before the `tasks.length === 0` branch that calls `tasksEmptyCopy(projectId)` (`packages/web/src/tasks-model.ts` / view helpers). With `projectId === ''` the API answers 400 ("project query parameter is required", `packages/devweft/src/api/api.ts`), so first-run users see a raw error.

## Approach

- Short-circuit in `useTasks`: when `projectId === ''`, set `{tasks: [], failure: null}` without fetching (and notify `onLoaded` with `[]` if the contract expects a load callback — check `App` consumers: dashboard counts must stay 0 with no projects, which already holds).
- Keep `TasksView` branches unchanged otherwise; the existing empty branch then renders `tasksEmptyCopy('')`.
- Palette/dashboard "New task" with no project already lands on Tasks without a dialog (`newTaskOpen && projectId !== ''` guard) — verify it still shows guidance, not a silent no-op.

## Alternatives rejected

- Server-side: accepting `GET /v1/tasks` without `project` and returning `[]` — weakens the API contract every other client relies on; the 400 is correct API behaviour, wrong UI timing.
- Catching and remapping the 400 in the view — still issues a doomed request and couples the view to one server sentence.

## Tests

- Web unit: `packages/web/test/` tasks-view model tests — render/hook test proving no fetch and empty copy for `''`; existing project-selected cases unchanged.
- E2E replay: Playwright first-run pass from `docs/research/evidence/app-e2e-2026-12-13/playwright-pass1.mjs` — Tasks section must show guidance, zero `/v1/tasks` requests.

## Platforms

No platform differences (web SPA). No ADR conflict (ADR-019/041 already require real empty states).
