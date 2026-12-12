# Tasks

## 1. Tests first

- [x] 1.1 `packages/web/test/`: add coverage that Tasks with `projectId === ''` renders no-project guidance and issues no fetch; selected-project load/empty/failure unchanged. Verify: fails pre-fix. (`loadTasks` no-fetch + passthrough in tasks-model.test.ts; no-New-task-control render pin in tasks-view.test.ts. RED confirmed pre-fix.)

## 2. Implementation

- [x] 2.1 `packages/web/src/main.tsx` `useTasks`: short-circuit empty project (no `listTasks` call); keep callbacks consistent for dashboard counts. (Decision in `loadTasks` (tasks-model.ts), hook reads `onLoaded` via ref so the empty list still notifies; `App.openTask` palette path guarded identically.)
- [x] 2.2 Confirm palette/dashboard New-task entry with no project still lands on guidance. (Palette: verified by trace + live replay. Dashboard has no New-task entry — grep shows palette/Tasks-toolbar only.)

## 3. Verification

- [x] 3.1 `node --test` targeted web tests; `npm run lint`; `npm run typecheck`. (Full-deps /tmp copy: web 359/359, root 2031 pass/0 fail, lint clean, web build OK; typecheck has 4 pre-existing serve.test.ts errors, identical at base. In-worktree symlinked node_modules lacks deps: same 2 pre-existing file failures before/after.)
- [x] 3.2 Replay first-run Playwright pass against rebuilt SEA; assert zero `/v1/tasks` requests without a project. (Focused replay vs rebuilt SEA: guidance + hint shown, 0 /v1/tasks requests, palette New-task lands on guidance; with-project fetch confirmed. Full pass1 sweep not rerun — focused D1 assertions instead.)
- [x] 3.3 `openspec validate app-e2e-tasks-no-project-empty-state --strict` clean.
- [ ] 3.4 Lead-architect review before archive; update PROJECT-STATUS/SESSION-HANDOVER at integration (worker does not commit).
