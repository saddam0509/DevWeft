# Close two gaps in the acceptance gate

## Why
- A worker that exits cleanly with new commits and no `task_complete` goes to review without the project's checks. This includes a worker whose checks just failed and which then quits.
- The model report groups by the model chosen on the task. Most tasks have none, so their results show as `unknown`, although the living spec asks each run record to store agent and model.

## What changes
- Confirmed checks also run before unreported work goes to review.
- Each run record stores the agent and model that actually ran, and the model report groups by that model.

## Traceability
PRD DW-010, DW-022, DW-024. ADR-014, ADR-017, ADR-041. GitHub issue: none yet. EXECUTION.md scenarios 3 and 9.

## Out of scope
Showing agent and model on each run in the UI; using the report for router ranking; backfilling old run records.

## Owner approval
None required. No new dependency, spend, install or ADR change.
