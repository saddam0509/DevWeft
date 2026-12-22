## Context

The controller received the scheduler candidates as a static array built in `ServeHandler.buildController()`. Account state inside it was a snapshot, refreshed only by `rebuildCandidates()` after controller-side writes (e.g. `account pause`). The dispatcher's `setLimitPause` on a provider stop bypasses that path, so the snapshot never saw it. The leadership pool already joined live state through `architectCandidates`.

## Decisions

- `ControllerOptions.candidates` may be an accessor, read once per lease attempt (mirrors `leadership.candidates`). Serve passes `() => architectCandidates(store, schedulerCandidates(...))`. Static arrays keep working for tests and other callers.
- The dispatcher marks an attempt `limitPaused` when it stored a pause with a named reset. A `completed` or `crashed` exit of such an attempt is applied as `limit` (`running→ready`, reason `limit-pause`). A stop with no reset pauses nothing and keeps today's retry path, so it cannot wait forever.
- `failedProviderFor` becomes `failedOwnerFor` (same evidence, returns the full owner). When the different-provider pool is empty, the pool is the failed owner's own candidate if it carries a recorded pause; `eligible()` still rejects it until `pausedUntil` passes.

## Risks / Trade-offs

- Account state is read from the store on each lease attempt (one indexed lookup per candidate); negligible against the tick.
- A stale expired pause row on the same account would also let a crashed (not limited) attempt resume on that account; it is the same account, never a different same-provider one.
