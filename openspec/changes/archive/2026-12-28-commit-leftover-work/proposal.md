# Proposal — commit-leftover-work

## Why

In every Windows run on 2026-12-28, the free-route OpenCode model never called `task_complete`. Workers that committed reached review through the ORC-15 rule, but workers that finished the work and left it uncommitted were treated as worker loss and re-run from scratch (one trivial task took three attempts, ~1 h). The owner approved on 2026-12-28 that DevWeft commit such leftover work and send it to review.

## What changes

- On a clean (`completed`) exit with no completion report and no commit from this attempt, DevWeft commits the checkout's uncommitted changes (`git add -A`, hooks off, DevWeft identity, no signing, message naming the task), then applies the existing ORC-15 path: `awaiting-review` with `completed-without-report`. The leak scan still applies, and a human still reviews before anything merges.
- A clean checkout, a crashed/killed/limit exit, or a failed commit keeps today's behaviour (worker loss → `retryable`).

## Out of scope

- Changing prompts to make models call `task_complete`; committing on crash or stall exits.

## Traceability

- PRD: DW-010. ADR: ADR-014 (worker execution), ADR-028 (review before merge). GitHub issue: none yet. EXECUTION.md: worker clean-exit scenarios.

## Owner approval

Approved by the owner on 2026-12-28 ("Yes").
