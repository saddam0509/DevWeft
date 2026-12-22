## Why
Coverage wave 3 found that a retry or request-changes follow-up was created without the original task's `changeName`/`specItemId`, so the follow-up looked unlinked and finishing it could never tick the change's tasks.md line.

## What Changes
- `insertFollowUp` copies `changeName` and `specItemId` from the task it replaces; no second tasks.md line is appended.

## Impact
`packages/devweft/src/controller/controller.ts` (`insertFollowUp`), test in `spec-link.test.ts`. No schema change.
