# Tasks

## 1. Tests first

- [ ] 1.1 `packages/web/test/`: add coverage that Tasks with `projectId === ''` renders no-project guidance and issues no fetch; selected-project load/empty/failure unchanged. Verify: fails pre-fix.

## 2. Implementation

- [ ] 2.1 `packages/web/src/main.tsx` `useTasks`: short-circuit empty project (no `listTasks` call); keep callbacks consistent for dashboard counts.
- [ ] 2.2 Confirm palette/dashboard New-task entry with no project still lands on guidance.

## 3. Verification

- [ ] 3.1 `node --test` targeted web tests; `npm run lint`; `npm run typecheck`.
- [ ] 3.2 Replay first-run Playwright pass against rebuilt SEA; assert zero `/v1/tasks` requests without a project.
- [ ] 3.3 `openspec validate app-e2e-tasks-no-project-empty-state --strict` clean.
- [ ] 3.4 Lead-architect review before archive; update PROJECT-STATUS/SESSION-HANDOVER at integration (worker does not commit).
