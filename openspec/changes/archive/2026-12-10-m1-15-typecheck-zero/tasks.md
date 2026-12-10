# Tasks: M1-15 TypeScript typecheck to zero

- [x] Create OpenSpec change `m1-15-typecheck-zero` (proposal, design, tasks; `skip_specs: true`) and confirm `openspec validate --strict` plan
- [x] Fix type errors module by module with `npm run check` after each: scripts (release), store, sandbox, device, plugins, onboarding, leadership, knowledge, accounts, skills, platform/doctor, models, gateway, execution, controller, mcp, browser, ranking tests, localmodels, api, checkout tests, cli (candidates, catalogue, client, doctor, device, knowledge, leader, logs, onboard, quota, remote, skill, supervision, serve, index)
- [x] `npx tsc --noEmit -p .` reports 0 errors (2026-12-10)
- [x] CI: remove `continue-on-error` from the `typecheck` job; add `npm run web:test` to the `check` job
- [x] Update `docs/operations/TYPECHECK-BASELINE.md` to record zero errors and the date
- [x] `npm run check` green with the same test count (1242 tests, 1238 pass, 4 skipped) and `openspec validate m1-15-typecheck-zero --strict` green
- [x] Lead architect reviews, archives and updates status
