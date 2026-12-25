# Proposal: Fix Branch Detection in `devweft project add`

## Summary
Fix `devweft project add` branch detection so it records the repository's actual default branch instead of defaulting to 'main'.

## Problem
Currently, when `devweft project add` is invoked without an explicit `--target-branch` flag, the code hardcodes `'main'` as the default. This is incorrect for repositories that use different default branches (e.g., `'master'`, `'trunk'`, or project-specific defaults configured in git).

## Solution
Implement automatic detection of the repository's default branch using `git symbolic-ref --short HEAD`, with fallback to `origin/HEAD` and finally to `'main'` when detection fails.

## Scope
- `packages/devweft/src/cli/serve.ts`: `handleProjectAdd` method
- `packages/devweft/src/cli/serve-project-create.test.ts`: Add test case

## Acceptance Criteria
1. When `--target-branch` is provided, it is used as before
2. When `--target-branch` is not provided but the repo has a detectable HEAD branch, that branch is recorded
3. When HEAD cannot be determined, fallback to 'main'
4. All existing tests continue to pass
5. New test verifies correct branch detection