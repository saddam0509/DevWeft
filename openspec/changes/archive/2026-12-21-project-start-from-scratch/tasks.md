## 1. Build

- [x] 1.1 Tests first: `serve-project-create.test.ts` (5 tests; 3 fail with the flag disabled), `project.test.ts`, `web/test/projects.test.ts`.
- [x] 1.2 `prepareNewRepository` in `cli/serve.ts`; `--create` in `cli/project.ts`; checkbox in `web/src/shell.tsx`; `create` in `registrationBody`.

## 2. Verify

- [x] 2.1 Focused tests, typecheck, lint, boundary check pass.
- [x] 2.2 `validate project-start-from-scratch --strict`, archive, `validate --all --strict`.
