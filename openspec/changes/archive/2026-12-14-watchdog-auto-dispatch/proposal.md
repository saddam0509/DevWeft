## Why

**The owner asked (2026-12-14):**
- "Create a list of tasks for opencode so that you can implement them based on the laptops resource availability."
- "Make it in a way so that even opencode agents will continue their tasks even if you hit a time limit."
- "Make sure that idle sessions should not consume and occupie the resources."

**How it works today:**
- The architect starts every OpenCode worker by hand. When the architect is out of quota or time, ready work waits.
- Workers that ran out of context stall while holding their claim.
- Finished workers keep running OpenCode processes, about 0.6 GB each, until the architect integrates their work.

## What Changes

- **Dispatch list:** a machine-local, architect-authored dispatch list in the watchdog state directory. Each entry names an existing Agent Manager IMPL task plus its slug and branch; the task body is the full brief.
- **Commands:** `devweft_watchdog.py dispatch add|list|remove|pause|resume`.
- **Resource-gated auto launch.** Each active-mode check launches at most one worker for the oldest eligible entry when all of these hold:
  - the IMPL task is `pending` and its dependencies are done;
  - memory level is `normal` and free memory minus a per-worker reserve stays above the reduce threshold;
  - the 1-minute load is below the CPU count;
  - live OpenCode workers number fewer than `max_workers`.

  It creates the worktree from `docs/foundation` when missing, then spawns OpenCode on `omniroute/coding-free-fallback` with the standard worker prompt. No other tool or model is ever launched.
- **Continuation.** A dispatched task that returns to `pending` after a worker released it is relaunched with a continuation prompt that reuses the saved progress.
  - A worker session that ended while still holding its claim is revived instead, so the claim stays with the same session. The watchdog never changes claims.
  - There are at most 2 relaunches or revives per task, then it escalates to the lease holder (WORKER-PROCEDURE § Recovery).
- **Idle worker release.** A worker session whose IMPL task its worker has finished, or that ended without a claim, is stopped (process killed, not archived) after a grace period. The worktree, conversation and claims are preserved, and it can be revived for corrections. Archive stays an architect action after integration.
- **Works without the architect.** Dispatch and cleanup keep running while the holder is unavailable; reviews accumulate for the architect.
- **Status:** `status` reports the dispatch queue, the launch decision and the reason for each deferral.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `development-architect-lease`: adds the dispatch, continuation and idle-release requirements, and MODIFIES "Worker cleanup requires completion evidence" so a finished worker's process may be stopped (never archived or deleted) while it awaits review.

## Impact

- **Code:** `scripts/ops/devweft_watchdog.py` and its tests. Standard library only; no new dependency.
- **Docs:**
  - ADR-039 note: concurrency remains the architect's decision, expressed as the dispatch list plus `max_workers`.
  - WORKER-PROCEDURE: the continuation prompt.
  - ARCHITECT-HANDOVER: dispatch commands.
- **Safety:**
  - Launches only tasks the architect put on the list.
  - Never claims, finishes, releases or approves tasks; never commits, merges or pushes.
  - Never kills a session that holds an unfinished claim and is working.
  - Never launches when the lease is invalid or the watchdog is paused.

**Traceability:** owner instruction 2026-12-14; ADR-036, ADR-039, ADR-040; WORKER-PROCEDURE § Recovery.
