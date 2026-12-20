# Design: ideation-sync-linked-result

## Architecture
In the ideation seam, when `specSync` returns `noop` and the sync created or updated linked controller tasks, report `sync.status: "linked"` with a message naming created and updated counts. Other specSync statuses pass through unchanged.

## Platform notes
- Windows/macOS/Linux: same behaviour everywhere.
