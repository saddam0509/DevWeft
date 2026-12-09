# Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases

## Context

Implements the store-port follow-ups recorded by M1-06 (its design D6–D8) and M1-07 (its design D3, "fold this into a store migration") as the `store` module of `packages/devweft` (ADR-029), over `node:sqlite` (ADR-017), then switches the `controller` (M1-06) and `api` (M1-07) modules to the new writers. Task M1-04b, GitHub #30. The archived `2026-12-09-m1-04-store`, `2026-12-09-m1-06-task-state-machine` and `2026-12-09-m1-07-loopback-api` designs settle the port shape, the migration mechanism and the hashed-session shape; this design settles the remaining mechanics (review row lifecycle, attempt persistence point, expired-lease read semantics, session-hash ownership).

## Goals / Non-Goals

**Goals:**

- Store migration 2 (forward-only): `ui_sessions` table in the durable store. `reviews` already exists (migration 1) — this change adds its writer/reader to the port.
- Store port: reviews writer/reader, persisted attempt increment, expired-lease read, hashed UI-session operations.
- Controller: `task_complete` creates a `reviews` row; `recordReview` stamps the verdict on it; attempts are the persisted `tasks.attempt` counter; the tick expiry sweep and live-lease caps read the store (no in-memory lease map).
- Api: sidecar session file and `storePath` option removed; admission/bootstrap go through the store port with api-computed SHA-256 hashes.
- Every existing test keeps passing; tests that asserted the old substitutes are updated to assert the store-backed behaviour.

**Non-Goals:**

- Checkout (M1-09): untouched.
- Restart reconciliation decisions (M1-12): the read is added; startup policy is M1-12's.
- `integrations`/`task_deps` port additions: out of scope (M1-06 D8 stays).

## Shared contracts (owned here)

Module port is `packages/devweft/src/store/index.ts` (ADR-029). All operations are synchronous. The store computes nothing about sessions beyond storing the caller-supplied hash (hashing stays in the api module, D3).

- `Store.insertReview({ taskId, projectId, reviewer?, verdict?, notes? }): StoredReview` — inserts one `reviews` row; `projectId` required (schema NOT NULL); returns the stored row. `verdict` null ⇒ queued.
- `Store.getReview(id): StoredReview | null`; `Store.latestReviewForTask(taskId): StoredReview | null` — newest by insertion order; `Store.listReviews(projectId?): StoredReview[]` — id order, project-filtered when given.
- `Store.setReviewVerdict(id, verdict, reviewer?, notes?): StoredReview | null` — updates verdict/reviewer/notes on an existing row; `null` when the id does not exist.
- `Store.incrementAttempt(taskId): number` — `UPDATE tasks SET attempt = attempt + 1`; returns the new attempt; throws `StoreError` when the task does not exist.
- `Store.listExpiredLeases(filter?: { projectId?, now? }): Lease[]` — for each task, its newest-token lease row when that row has `expiry <= now` (store clock by default; an injected `now` overrides). Superseded rows (an older token whose task now holds a newer lease) are history and are never returned: a live newer lease means the task is not expired. Rows whose task has since moved to a non-leased status are still returned (the row is the newest for that task); callers key off current task status.
- `Store.addUiSession(idHash, createdAt?): void` — `INSERT OR IGNORE` into `ui_sessions`; `idHash` must be a 64-char hex SHA-256 (validated, `StoreError` otherwise); `createdAt` defaults to the store clock.
- `Store.hasUiSession(idHash): boolean` — hash lookup only.

Errors: existing `StoreError`/`MigrationError`/`StaleTokenError` unchanged.

## Decisions

### D1. Migration 2 adds only `ui_sessions`; reviews needs no schema change (ADR-017)

Migration 1 already created `reviews(id, task_id, project_id, reviewer, verdict, notes, created_at)` with nullable `reviewer`/`verdict`/`notes` — exactly the queue shape (verdict null = queued). Migration 2 is therefore small and safe:

```sql
CREATE TABLE ui_sessions (
  id_hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
) STRICT;
```

Forward-only per the M1-04 mechanism: numbered, recorded in `schema_version`, mirrored to `PRAGMA user_version`; a v1 database upgrades in place on open. Existing `store` spec scenario "Fresh database migrates to the latest version" updates its expected version from 1 to 2 (and the table list gains `ui_sessions`); `migrations.test.ts` already asserts against `LATEST_SCHEMA_VERSION` dynamically, so it passes unchanged except the version list now reads `[1, 2]` on a fresh file — the test asserts `[LATEST_SCHEMA_VERSION]` for a single-version list and must be updated to the full applied list.

### D2. Review queue: one row per completion, verdict stamped on the same row (DW-009)

`completeTask` fences, transitions `running → awaiting-review`, and inserts a queued `reviews` row (reviewer/verdict/notes null) in the same store transaction as the status write. The `review-queued` event is kept (it is the SSE-visible trace; events stay the broadcast log). `recordReview` transitions to `reviewed`/`rejected` and stamps the verdict on the task's latest queued row (`setReviewVerdict`): reviewer, verdict (`pass`/`fail`), notes. If no queued row exists (should not happen after completeTask), `recordReview` still transitions and records the event, and inserts a fresh row carrying the verdict — honest traceability over a silent gap. The `review-recorded` event is kept.

### D3. Attempts: persisted counter advanced on lease acquisition only (DW-010)

`tasks.attempt` (exists since migration 1, default 0) is the durable counter. The controller calls `store.incrementAttempt` when a lease is acquired (inside the lease transition transaction), never on `leased → running`. `attemptsFor` (event counting) is deleted; the retry bound compares `getTask(id).attempt`; `checkpoint` records the persisted attempt. The `transition` event payload keeps carrying `attempt` (now read from the row) so SSE consumers see no shape change. A task leased twice has attempt 2 even across a controller restart — the reader is the row, not memory or events.

### D4. Expired leases: a store read, expiry judged by the store clock (ADR-017)

For each task, the read returns its newest-token lease row when that row is expired (`expiry <= now`, store clock unless `filter.now` overrides). A superseded older-token row never counts — the task's newest lease decides, exactly as `currentLeaseRow` partitions live/expired inside the store. An optional `{ projectId, now }` filter scopes it. The controller's tick phase 1 and `liveLeaseCount` stop using the in-memory `issued` map:

- Sweep: for each expired lease, read the task; `leased → ready` (before start) or `running → retryable` (with its higher-token next lease), exactly as M1-06 specified. Checkpointed tasks: the sweep releases their live lease and moves `checkpointed → ready` — that is driven by task status, see D5.
- Caps: count live leases from the store (`currentLease` per known task, or equivalently live lease rows). The controller enumerates tasks per known project as before; liveness now comes from store rows, so caps still hold after a restart.

### D5. Checkpointed release reads task status, not memory (M1-06 D6 note)

A `checkpointed` task may still hold a live lease (the worker stopped after saving; `saveCheckpoint` never releases). Phase 1 of the tick moves `checkpointed → ready` and releases that lease via `currentLease`. This needs no `issued` map: iterate the known projects' tasks, and for each `checkpointed` task with a live lease, release it and transition. A fresh controller over a reopened store does the same — which is precisely the restart story M1-12 needs.

### D6. UI sessions: hash computed by the api, storage owned by the store (ADR-018)

- The store stores only the 64-hex SHA-256 hash (+ `created_at`). `addUiSession` validates the hash shape (defence in depth: a raw session id is 43-char base64url and fails validation loudly instead of being stored).
- The api module keeps `hashId` (SHA-256 hex, gate-proven) and calls `store.addUiSession(hashId(sid), now())` on bootstrap and `store.hasUiSession(hashId(sid))` in `admit` wiring. The `UiSessions` class, its `DatabaseSync` import, the sidecar path default (`<tokenFile>.sessions.db`) and the `storePath` option are deleted. `sessions.close()` goes away with it (the store owns the connection).
- Behaviour is unchanged: sessions survive restarts (now via the store file), single-use bootstrap tokens still live in server memory (M1-07 design), and no raw session id is ever stored.

### D7. No other port changes (ADR-017, ADR-023)

`integrations`, `task_deps` reads, checkpoint fencing and event APIs are untouched. POSIX file modes, WAL and single-writer behaviour are inherited from migration 1 unchanged. Windows/macOS inherit the store port's recorded caveats (M1-04 design).

## Platform differences (ADR-023)

None new: `ui_sessions` and the readers are plain `node:sqlite` rows; file-mode enforcement stays POSIX-only as in M1-04.

## Deferred to later tasks

1. Restart reconciliation policy on startup (M1-12): which expired-lease tasks go `ready` vs `retryable` at boot, and crash edges (`leased/running → ready`, no retry consumed). This change makes the tick sweep store-backed; startup replay is M1-12.
2. CLI (M1-11): no option replaces `storePath`; M1-11 wiring passes only the store it already opens.
3. Checkout (M1-09): the `completeTask` committed-changes guard stays deferred as in M1-06.

## Risks / Trade-offs

- [Migration 2 on a v1 file opened by older code] → the existing forward-only refusal fires (newer database refused), unchanged semantics.
- [Phase 1 also re-leases same-tick for `leased → ready`] → established M1-06 behaviour (the scheduler test suite pins it); `running → retryable` and checkpointed releases wait a tick (they are excluded from phase 4). No change.
- [Review row inserted outside the transition transaction] → avoided: `completeTask` inserts inside the same `withTransaction` as the status change, so a crash cannot leave `awaiting-review` without a queued row.

## Migration Plan

Forward-only SQL migration, applied on open by the existing mechanism (M1-04 D2). No data migration: v1 rows are untouched; `ui_sessions` starts empty (sidecar sessions do not carry over — M1 never shipped, so no user loses a session). Rollback before M1 ships is deleting the module/change.

## Open Questions

Settled by this design:

- **M1-06 D6 (reviews writer follow-up):** queued row on `completeTask`, verdict stamped on the same row by `recordReview` (D2). Event-only substitution retired.
- **M1-06 D7 (attempt persistence):** `tasks.attempt` advanced on lease acquisition via `incrementAttempt`; event counting retired (D3).
- **M1-06 D4 note (in-memory lease tracking):** expired-lease read + store-backed liveness (D4, D5). In-memory map removed.
- **M1-07 D3 (sessions fold into a store migration):** migration 2 owns `ui_sessions`; hashing stays in the api (D6). Sidecar removed.

Not touched: archived Q3 (`ai/integration` remote policy — ADR-028), events retention (settled append-only by M1-04 D6). Q4 honoured: no fencing or eligibility semantics change.

## Settled mechanics (moved from the spec deltas at review)

- `task_complete` creates a queued `reviews` row (verdict null) in the same transaction as `running → awaiting-review`; a review verdict stamps reviewer/verdict/notes on that row.
- `tasks.attempt` is persisted and advances by one when a lease is acquired (never on `leased → running`); the retry bound reads the persisted counter.
- expired leases are readable from the store (per task, when its newest-token lease has `expiry <= now` on the store clock); the scheduler sweep and concurrency caps judge liveness from store rows, including after a restart.
- UI sessions are stored only as SHA-256 hashes in the store's `ui_sessions` table (migration 2); the api holds no session database file.
