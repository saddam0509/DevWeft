## 1. Acceptance tests

- [x] 1.1 G01 dependency drain test in `packages/devweft/src/cli/acceptance/continuous-drain-e2e.test.ts`; fails with a dependency removed or `maxWorkers` 1
- [x] 1.2 G02 held-task isolation test in the same file; fails without the hold
- [x] 1.3 G03 restart test in the same file; fails without the restart

## 2. Validation

- [x] 2.1 `openspec validate wave6-continuous-drain-e2e --strict`; test file, typecheck and boundary check pass
- [x] 2.2 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration
