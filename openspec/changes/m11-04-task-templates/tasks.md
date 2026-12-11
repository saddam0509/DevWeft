# Tasks

## 1. Catalogue and core

- [ ] 1.1 Add bundled JSON templates (`bugfix`, `feature`, `docs`, `investigate`) and a pure catalogue/fill module under `packages/devweft/src/task-templates/`. Verify: unit tests for list + fill + unknown id; no store writes on fill.
- [ ] 1.2 Wire `GET /v1/task-templates` (read scope) through serve/api with admission. Verify: serve or api route test for admitted list and unadmitted refusal.
- [ ] 1.3 Extend `devweft task plan` with `--template <id>` (overrides win). Verify: CLI test; help text updated; per-command help table still green.

## 2. Web New-task UI

- [ ] 2.1 Add client fetch for templates and a New-task dialog on the Tasks view (template picker, labelled fields, POST create, failure handling, a11y modal pattern). Verify: web tests for pre-fill, success path, refusal path; `npm run web:test` green for touched files.
- [ ] 2.2 Keep palette/nav discoverable (“New task” or equivalent) without breaking existing Tasks filters/sheet. Verify: existing tasks/dashboard tests still pass.

## 3. Validation

- [ ] 3.1 `openspec validate m11-04-task-templates --strict` and `npm run check`. Verify: exit 0.
- [ ] 3.2 Finish IMPL with WORKER-PROCEDURE report (`Skills applied:`). No commit/push/archive; do not edit ADRs/AGENTS/status/handover.

## Workflow follow-up

- Architect reviews, merges to `docs/foundation`, closes the GitHub issue.
