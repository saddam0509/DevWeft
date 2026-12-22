# Tasks: Fix Branch Detection in `devweft project add`

## Tasks

### ✅ Task 1: Implement branch detection in `handleProjectAdd`
- [x] Add `getDefaultBranch` helper method to `ServeHandler` class
- [x] Modify `handleProjectAdd` to use detection instead of hardcoded `'main'`
- [x] Use `git symbolic-ref --short HEAD` as primary detection method
- [x] Use `git rev-parse --abbrev-ref origin/HEAD` as fallback

### ✅ Task 2: Add test case
- [x] Add test `"without --target-branch the repo's default branch is detected and recorded"`
- [x] Test creates repo with `develop` as default branch
- [x] Test verifies recorded branch is `develop`

### ✅ Task 3: Verify changes
- [x] All 6 tests in `serve-project-create.test.ts` pass
- [x] `npm run check` boundary check passes
- [x] TypeScript compiles without errors