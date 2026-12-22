## Why

Acceptance rows D02, D03, D04 and D07 (dependencies, lifecycle commands,
request-changes and merge gating, failed acceptance; DW-009, DW-010, DW-024;
ADR-014, ADR-028) had no end-to-end proof against the real `devweft serve`.

## What Changes

- Add `packages/devweft/src/cli/acceptance/task-lifecycle-e2e.test.ts`: real
  serve and CLI, a stand-in agent that reports through the real MCP
  `task_complete` tool.
- State the observed lifecycle guarantees as requirements of `task-lifecycle`.
- No product code changes.

Findings recorded, not fixed here:

- `task approve-merge` always answers 501 `protected-approval-unavailable`
  (M1, ADR-028), so the "merged after approval" half of D04 is a skipped test.
- No automatic acceptance check exists: `expectedTests` is only prompt text.
  D07 is proven with the reviewer's failing verdict.
- Owner pause does not hold a task: a later scheduler tick releases
  `checkpointed` to `ready` and it is leased again.

## Impact

Tests and specs only. Linux with git; other platforms skip.
