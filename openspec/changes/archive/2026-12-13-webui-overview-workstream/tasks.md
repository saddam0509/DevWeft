## 1. Model and view
- [x] 1.1 `workstreamRows` in tasks-model.ts with unit tests (test/workstream.test.ts)
- [x] 1.2 `WorkstreamPanel` (workstream-view.ts) with SSR render tests
- [x] 1.3 Wire into DashboardView after the flow panel; pass `projectId`; refresh with the dashboard poll/SSE reload

## 2. Removal
- [x] 2.1 Remove the state board, `boardColumnModel`, thread overlay (`threads.ts`), pair dots and styles; update tests

## 3. Styles and validation
- [x] 3.1 `/* R-H08 overview workstream */` block in styles.css (390 px card layout via existing table rules)
- [x] 3.2 typecheck, web tests, `npm run check`, `openspec validate webui-overview-workstream --strict`
