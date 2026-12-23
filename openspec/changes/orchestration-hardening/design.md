# Design

## Decisions
- Pause key is the lease owner, `provider/model[/account]`, persisted as `candidate-paused` events and re-read on restart. An active pause takes `max(existing, new)` and does not grow the backoff streak.
- Stop detection skips a JSON line whose `type` is a string other than `retry`, `error` or `turn.failed` (unless `is_error` is true). Plain-text lines and untyped JSON bodies keep the narrow line rules.
- An accountable route pauses only its own account; an accountless route keeps the family-wide account pause.
- The sweep saves `git diff origin/<target>...HEAD` to `<checkouts>/<project>/.diffs/<task>.diff` before removing a merged clone; a failed diff keeps the clone. `taskBranchDiff` reads that file when the clone is gone. No schema change.
- Retention is timed from the latest `transition` event to `cancelled`/`rejected`; with no such event nothing is deleted.
- "Commits ahead" is measured from the checkout HEAD read just before the worker starts.
- Config writes over HTTP are allowlisted; spend, sandbox, egress and gateway keys stay CLI-only.

## Limits
- A future exit timestamp (clock skew) counts as "just now", so the retry waits until the clock passes it plus the backoff.
- Plain-text agent prose from a non-structured CLI can still match a limit rule.

## Platform differences
- `devweft upgrade` relinks a symlink on Linux and macOS and refuses on Windows (ADR-023).
