# Tasks

- [x] 1. api.ts leadership-get: add acquiredAt/renewedAt/history (additive; default 20, `?limit` cap 50, entries `{at,event,holder,epoch,reason}` — architect constraint 2026-12-14, incl. `client-api` delta); controller tests in `packages/devweft/src/api/leadership-read.test.ts`.
- [x] 2. `accounts-model.ts` + `leadership-model.ts` (pure) and `packages/web/test/accounts-leadership-model.test.ts`.
- [x] 3. `api.ts` clients: listAccountsWithQuota, postAccount, postAccountCommand, getLeadership, postLeadership, listModels; tests in `packages/web/test/accounts-leadership-api.test.ts`.
- [x] 4. `accounts-view.ts` + `leadership-view.ts` (JSX-free) and render tests for every state incl. 403.
- [x] 5. Wiring: `sections.ts`, `palette.ts`, `projects-agents-pages.tsx`, `agents-view.ts`, `main.tsx` (`accounts-hub.tsx` container).
- [x] 6. `styles.css` `.acc-` block at end.
- [x] 7. `npm run check` green (2183 pass / 0 fail); `openspec validate web-accounts-leadership --strict` valid; web build; typecheck clean (lint has 4 pre-existing errors outside this change).
- [x] 8. Live screenshots (dark/light/390): `/tmp/opencode/r-n02-shots/` 01–06.
- [ ] 9. Remove node_modules symlink; finish task; report to architect.
