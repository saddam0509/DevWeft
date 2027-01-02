# Resume a task blocked by failed checks

## Why
A task whose automatic checks fail three times is blocked with `checks-failed`. The documented way out is Cancel task, then Retry task. That creates a new follow-up task with its own checkout, leaves the earlier work behind and blocks dependent tasks. The existing `resume` command does move the same task back to `ready`, but the failure count is never reset, so the next failed check blocks it again at once. The web UI also offers only Release hold, which the controller refuses for this reason, although the living `web-ui` spec already asks for Retry and Edit checks actions.

## What changes
- Resuming a task blocked with `checks-failed` returns the same task to `ready`, on the same branch and checkout, with its dependents untouched.
- The check failure count starts again from zero. Earlier run records are kept.
- Any worker still alive from the blocked attempt is stopped and its lease released before the task is queued.
- The next worker is told which checks failed, with a short output tail and an optional note from the person.
- The web UI shows **Resume task** and **Edit checks** for these tasks. The CLI and TUI keep using their existing resume action.

## Traceability
PRD DW-010, DW-022, DW-024. ADR-017 (fenced leases), ADR-018 (API), ADR-022 (per-task checkout), ADR-041 (guard point), ADR-046 (operate scope). GitHub issue: none yet. EXECUTION.md scenarios 3 and 9 (resume without losing work, restart reconciliation).

## Out of scope
Skipping checks or sending a blocked task straight to review; automatic resume; changing resume for other block reasons; resetting the worker-loss attempt budget; new task states or commands; the separate path where a worker that exits without `task_complete` reaches review unchecked.

## Owner approval
None required. No new dependency, spend, install or ADR change. The owner-approved limit of two retries before a person decides is unchanged; only a person can grant another round.
