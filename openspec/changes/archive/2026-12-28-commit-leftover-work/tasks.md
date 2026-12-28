# Tasks

- [x] 1.1 `cli/serve.ts`: `commitLeftoverWork(checkoutPath, taskId)` (status --porcelain, add -A, commit with hardened git args, DevWeft identity, commit.gpgsign=false); call it on a `completed`, unreported exit with no commits ahead, then recompute `commitsAhead`; proof: `cli/serve-attempt-exit.test.ts` (dirty → DevWeft commit + awaiting-review; clean → retryable) 4/4
- [x] 1.2 Targeted serve dispatch/exit tests still pass; typecheck; lint (dispatch, lifecycle, project-e2e, scheduler: 58 pass / 0 fail / 15 skip; typecheck 0; oxlint 0; boundaries ok)
- [x] 1.3 `openspec validate commit-leftover-work --strict`; update PROJECT-STATUS.md and SESSION-HANDOVER.md
- [x] 1.4 Live Windows check (2026-12-28): task td's worker exited without committing or reporting; DevWeft committed `greet.txt` and the spec edits ("DevWeft: commit work task td left uncommitted (no task_complete)") and the task went to `awaiting-review` on attempt 2 (before: retried; tb exhausted 3 attempts into `failed`). Review still caught an out-of-scope edit to another task's proposal. CI `check` green.
