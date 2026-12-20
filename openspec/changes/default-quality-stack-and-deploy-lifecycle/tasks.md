# Tasks: default-quality-stack-and-deploy-lifecycle

- [ ] 1.1 Add pure `quality-stack.ts` helper and compose into `buildTaskPrompt` in `packages/devweft/src/execution/` with unit tests covering present/missing capabilities and size cap.
- [ ] 1.2 Add read-only `GET /v1/projects/:id/readiness` route and seam in `packages/devweft/src/api/api.ts` and `cli/serve.ts` with tests.
- [ ] 1.3 Add Release & Deploy Readiness view inside Project Detail (`packages/web/src/projects-agents-pages.tsx`) showing honest gates and human-approval rules.
- [ ] 1.4 Verify quality-stack prompt preview and readiness panel on Windows.
- [ ] 1.5 Run `openspec validate default-quality-stack-and-deploy-lifecycle --strict` and update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md`.
