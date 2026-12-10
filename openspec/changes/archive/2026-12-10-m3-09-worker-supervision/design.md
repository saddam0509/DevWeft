## Decisions

1. **Activity.** The dispatcher records `lastActivityAt` per running attempt, updated on any worker stdout/stderr chunk, checkpoint or MCP tool call. It is kept in memory. After a controller restart, the reconciliation's start time counts as activity.
2. **Check.** On each dispatcher tick, attempts idle beyond `stallMinutes` are stopped through the backend's existing stop (whole process tree). The exit is then mapped as `stalled`, so the task moves `running -> retryable`, or `failed` when the budget is used. `attempt-stalled { attempt, idleMs }` is recorded.
3. **Escalation.** At the transition to `failed`, the controller appends `supervision.escalated { reasons }` from the task's attempt events. It is emitted once, because the transition happens once.
4. **View.** `buildSupervisionView(store, activity, now)`: running attempts with idle time, plus the last 50 `attempt-stalled`, crash `attempt-exit` and `supervision.escalated` events. `GET /v1/supervision`, `devweft supervise [--json]`.
5. **Trust.** A repository file may raise `stallMinutes` (more lenient) but never lower it below the user value. A malicious repository must not be able to make the controller kill healthy workers early.

## Architect review (2026-12-10)

Accepted as written. Activity = attempt output, MCP calls and restarts; a stall records `attempt-stalled` before the backend whole-tree stop and consumes the attempt; `supervision.escalated` once per task on `failed`, inside the transition; `stallMinutes` is min-number trust (a repository file may only raise it). shortcut: the supervision view scans all events per request; page it when stores grow large.
