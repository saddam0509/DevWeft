## 1. Fix

- [x] 1.1 `commitLeftoverWork` refuses when checkout config defines a filter driver, and excludes activated skill copies (`cli/serve.ts`)
- [x] 1.2 Regression test in `cli/serve-attempt-exit.test.ts`: the filter never runs, skill copies are not committed, and skill-only changes are not committed
