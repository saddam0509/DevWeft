## MODIFIED Requirements

### Requirement: Worker cleanup requires completion evidence

The watchdog SHALL flag running workers with architect-verified integration or preserved audit evidence for cleanup. Finished status alone SHALL NOT authorise archiving. A worker whose IMPL task is done, or that holds no claim, MAY have its process stopped after an idle grace period while its claims, worktree and conversation are preserved and revivable (ADR-039, ADR-040).

#### Scenario: Integrated worker remains running

- **WHEN** a running worker has matching architect-recorded completion evidence and no outstanding work claim
- **THEN** the watchdog alerts the holder to verify and stop then archive the worker

#### Scenario: Finished worker still has pending work

- **WHEN** a worker is finished but awaiting review or has no matching completion evidence
- **THEN** the watchdog preserves it for review or supported recovery

#### Scenario: Finished worker awaiting review is stopped, not archived

- **WHEN** a dispatched worker's IMPL task is done and the session has not been working for the idle grace period
- **THEN** the watchdog stops the session's process without archiving it, and the worktree and conversation remain for review and revival

## ADDED Requirements

### Requirement: Architect-authored dispatch list

The watchdog SHALL keep a machine-local dispatch list of existing IMPL tasks with slug, branch and worktree under the configured worktrees root, editable only through validated `dispatch add|list|remove|pause|resume` commands. It SHALL launch nothing that is not on the list (ADR-039).

#### Scenario: Invalid entry is refused

- **WHEN** `dispatch add` names an unknown or done task, a worktree outside the worktrees root, or a malformed slug or branch
- **THEN** the command exits non-zero and the list is unchanged

### Requirement: Resource-gated automatic launch

In active, unpaused mode with a valid lease, each check SHALL launch at most one OpenCode worker on `omniroute/coding-free-fallback`, for the oldest dispatch entry whose IMPL task is pending with dependencies done. It SHALL launch only when memory is normal after the per-worker reserve, the 1-minute load is below the CPU count, live workers are below `max_workers`, and the launch spacing has elapsed.

#### Scenario: Low memory defers launch

- **WHEN** free memory minus the worker reserve is below the reduce threshold
- **THEN** no worker is launched and status records the memory deferral reason

#### Scenario: Eligible task launches with the fixed route

- **WHEN** all gates pass and an eligible entry exists
- **THEN** the watchdog creates the worktree from `docs/foundation` if missing and spawns exactly one OpenCode worker on the free route with the standard worker prompt

### Requirement: Worker continuation without the architect

The watchdog SHALL relaunch a dispatched task that returned to pending and revive a session that ended while holding its unfinished claim, at most twice per task, then escalate to the lease holder. It SHALL never claim, release or finish tasks, and SHALL continue while the holder is unavailable (WORKER-PROCEDURE § Recovery).

#### Scenario: Released task continues

- **WHEN** a worker released its task with a progress note and its session ended
- **THEN** a new worker is launched in the same worktree with the continuation prompt

#### Scenario: Recovery limit escalates

- **WHEN** a task has used two relaunches or revives and stalls again
- **THEN** the entry is marked escalated and the holder is notified once

### Requirement: Idle sessions release resources

The watchdog SHALL stop worker sessions named `impl-*` that hold no unfinished claim and have not been working for the idle grace period. It SHALL never stop architect sessions, terminals or a working session holding an unfinished claim.

#### Scenario: Architect sessions are never stopped

- **WHEN** an architect or backup-architect session is idle
- **THEN** idle release does not stop it
