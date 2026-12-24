# Proposal: integration-conflict-redo

## Why

Found on the 2026-12-24 journeys (habit-streaks-1-3; pantry-planner-1-1). When integrating a reviewed task conflicts with `ai/integration`, the refusal is recorded, but:
- the web still lists the task under "Ready to integrate" with no sign of the conflict, and Integrate fails the same way again;
- there is no recovery. A retry reuses the old task branch, which still conflicts. The only way out is to reject the task and lose the work.

## What Changes

- **Conflict is visible.** The last refused integration (the `transition-refused` event with its conflict paths) shows on the task row in web Reviews, the task page and the TUI "Needs you". The wording is "Conflicts with ai/integration at <paths>", and the actions are "Redo on latest" and "Reject".
- **Redo on latest.** For a `reviewed` (or `awaiting-review`) task whose integration conflicted, the person can send it back: the old branch is kept as `task/<id>-<slug>-conflict-<n>` (never deleted), the task branch and checkout are recreated from the current `ai/integration` tip, the task returns to `ready` with an owner note naming the conflicting paths and the backup branch, and the next attempt rebuilds the work on the latest base. Local principal only, with a confirmation.
- The TUI gets the same action (key `r` on the conflicted item, with a confirmation).

## Capabilities

### Modified Capabilities

- `task-lifecycle`: redo a conflicted task on the latest integration branch.
- `web-ui`: conflict shown on the row, with Redo on latest.

## Impact

- Code: `packages/devweft/src/cli/serve.ts` (redo command, branch backup and recreate), the controller transition (reviewed or awaiting-review → ready, with a reason), the API route, web Reviews and task page, and the TUI store/app.
- Tests: real git (backup ref kept, new branch at the ai/integration tip, task ready with a note); refusal for a task that never conflicted; web and TUI show the conflict and send the command.
- No dependency, spend or protected setting.

## Traceability

- PRD: DW-009, DW-010, DW-014. ADRs: ADR-014, ADR-022, ADR-028. GitHub issue: none yet. EXECUTION.md: WEB-ONLY-JOURNEY.
