## 1. Build

- [x] 1.1 Tests first: `task-templates/user.test.ts`, `cli/serve-task-templates.test.ts`, `cli/templates.test.ts`, `web/test/user-templates.test.ts`.
- [x] 1.2 `task-templates/user.ts`; routes and audit events in `api/api.ts`; seam in `cli/serve.ts`.
- [x] 1.3 `devweft templates` in `cli/templates.ts`; dialog controls in `web/src/task-dialog*`; `web/src/template-api.ts`.

## 2. Verify

- [x] 2.1 Focused tests, typecheck, lint, boundary check pass.
- [x] 2.2 `validate custom-task-templates --strict`, archive, `validate --all --strict`.
