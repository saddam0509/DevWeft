# Design: M1-04 Store module

## Context

Implements the store slice of the living `task-lifecycle` ("Store schema", "Leases with fencing tokens", "Checkpoints") and `controller-recovery` ("Stale-writer refusal") specs as the `store` module of `packages/devweft` (ADR-029), over `node:sqlite` behind a Store port (ADR-017). The archived `2026-12-09-task-lifecycle-controller` design fixed the schema outline (its "Store schema" table) and left open questions; Q1 (events retention) is settled below for M1, Q2/Q3/Q4 are not touched by the store. Ported techniques and cases come from `docs/research/evidence/sqlite_gate.mjs` (Point 1 gate, 14/14 on this machine). Task M1-04, GitHub #20.

## Goals / Non-Goals

**Goals:**

- `openStore(path)` — one WAL `node:sqlite` file, single writer, `synchronous=FULL`, `foreign_keys=ON`, busy timeout, file mode 0600, forward-only migrations recorded in `schema_version` (and `PRAGMA user_version`).
- The designed tables (`tasks`, `task_deps`, `leases`, `checkpoints`, `reviews`, `integrations`, `events`) with `project_id` on every project-scoped row; append-only AUTOINCREMENT events for the future SSE id (ADR-018).
- Fenced leases: compare-and-set acquire, per-task strictly increasing tokens, renew/release, and a guard refusing stale/released/expired-token writes while recording an events row and a counter.
- Checkpoint save under the guard; explicit `BEGIN IMMEDIATE` transactions.
- Crash safety proven by a SIGKILL test ported from the gate.

**Non-Goals:**

- Task state machine / scheduler transitions and attempt accounting (M1-06). `saveCheckpoint` never touches `tasks.status`.
- HTTP API, SSE streaming, `Last-Event-ID` replay (M1-07) — only the id sequence and `afterId` reads exist now.
- Restart reconciliation logic (M1-12) — the store exposes the current lease view only.
- CLI commands, `--home` wiring, platform path resolution (M1-11/M1-03) — the store takes a file path.
- Events retention/deletion policy (see D6).

## Shared contracts (owned here)

Module port is `packages/devweft/src/store/index.ts` (ADR-029). Other modules import only that file. All operations are synchronous (the controller is single-process; `node:sqlite` is sync).

- `openStore(path, options?) -> Store`. `path` is a caller-supplied database file; `':memory:'` is allowed for tests. Options: `now?: () => number` (injectable clock, epoch ms; default `Date.now`) and `migrations?: Migration[]` (test seam for migration behaviour; defaults to the shipped list).
- `Store.schemaVersion(): number` — recorded migration version.
- `Store.withTransaction<T>(fn): T` — `BEGIN IMMEDIATE`; commits on success, rolls back on throw; nested calls throw.
- `Store.appendEvent({ projectId, taskId?, kind, actor, payload? }): number` — returns the AUTOINCREMENT event id.
- `Store.listEvents({ projectId?, afterId?, limit? }): StoredEvent[]` — id order; `afterId` is the SSE resume cursor.
- `Store.acquireLease({ taskId, owner, ttlMs }): Lease | null` — compare-and-set; `null` when a live lease exists. Lease: `{ id, taskId, projectId, owner, token, acquiredAt, renewedAt, expiry }`.
- `Store.renewLease(taskId, owner, token, ttlMs): Lease | null` — current token only; extends expiry, token unchanged.
- `Store.releaseLease(taskId, owner, token): boolean`.
- `Store.currentLease(taskId): Lease | null`; `Store.assertFenced(taskId, owner, token): void` — throws `StaleTokenError` (and records the refusal) when the token is not the current live lease token.
- `Store.saveCheckpoint({ taskId, owner, token, attempt, state, progress?, evidenceRef? }): StoredCheckpoint` — fenced; never changes `tasks.status`.
- `Store.latestCheckpoint(taskId): StoredCheckpoint | null`.
- `Store.insertTask(row)`, `Store.getTask(id)`, `Store.listTasks(projectId)`, `Store.updateTaskStatus(id, status)` — the Task contract row and project-scoped reads. Deeper state-machine writes are M1-06.
- `Store.refusedWriteCount(): number`; `Store.close(): void`.

Errors: `StoreError` (open/migration/closed), `StaleTokenError extends StoreError`, `MigrationError extends StoreError`.

## Decisions

### D1. WAL single writer, secure file, explicit transactions (ADR-017)

- Open sets `PRAGMA journal_mode=WAL; synchronous=FULL; foreign_keys=ON; busy_timeout=5000` (gate-proven). The store is the single writer (ADR-017); `busy_timeout` tolerates a briefly-held lock, never a second writer.
- `withTransaction` uses `BEGIN IMMEDIATE` (acquires the write lock up front, matching the gate) and refuses to nest (`db.isTransaction` check) so writers cannot silently join another transaction.
- For file paths the parent directory is created (`mkdirSync recursive`, mode 0700 where supported) and the database file is created/opened with mode `0o600` when absent; an existing file's mode is tightened to 0600 on POSIX when it is wider (the store holds orchestration state only, but 0600 is cheap defence in depth). WAL sidecar files (`-wal`, `-shm`) inherit default perms; the M1-03a platform module creates the data root user-only, which covers them.
- `:memory:` paths skip file handling (tests only).

Alternatives: deferring transaction control to callers (rejected — inconsistent `BEGIN IMMEDIATE` discipline is exactly what the gate proved necessary), separate read connections (rejected for M1 — single-writer port, HTTP/SSE readers are M1-07).

### D2. Forward-only numbered migrations in `schema_version` (task body; ADR-017)

- The store keeps an ordered `MIGRATIONS: { version, sql }[]` list (version 1 here, creating all tables). On open: create `schema_version(version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)` if absent; read the max applied version (0 if none); refuse with `MigrationError` when the recorded version exceeds the latest known migration. Each unapplied migration runs in its own `BEGIN IMMEDIATE` transaction (DDL + version insert), commits, then mirrors `PRAGMA user_version = version`.
- Forward-only: there is no down-migration path; a database newer than the code is refused rather than guessed at (living-spec honest failure).
- A migration that throws rolls back its transaction; the recorded version stays at the previous number, and open fails loudly.
- ADR-017 says "migrations tracked with `PRAGMA user_version`"; the task body requires a `schema_version` table. Both are kept: the table is the source of truth, `user_version` mirrors it for tooling.

Alternatives: `user_version`-only tracking (rejected — the task requires the table, and a table leaves room for timestamps/names later), auto-applying downgrades (rejected — destructive and unverifiable).

### D3. Schema from the archived design outline (ADR-017)

Version 1 creates, in `STRICT` tables:

| Table | Columns | Keys |
|---|---|---|
| `schema_version` | `version INTEGER PK`, `applied_at INTEGER NOT NULL` | — |
| `tasks` | `id TEXT PK`, `project_id TEXT NOT NULL`, `title TEXT`, `objective TEXT`, `source_requirement TEXT`, `scope_in TEXT`, `scope_out TEXT`, `acceptance_criteria TEXT`, `expected_tests TEXT`, `dependencies_json TEXT`, `selected_skills_json TEXT`, `status TEXT NOT NULL`, `branch TEXT`, `base_ref TEXT`, `cost_ceiling_json TEXT`, `attempt INTEGER NOT NULL DEFAULT 0`, `created_at INTEGER NOT NULL`, `updated_at INTEGER NOT NULL` | PK id |
| `task_deps` | `project_id TEXT NOT NULL`, `task_id TEXT NOT NULL REFERENCES tasks(id)`, `depends_on_task_id TEXT NOT NULL REFERENCES tasks(id)` | PK (task_id, depends_on_task_id) |
| `leases` | `id INTEGER PK`, `task_id TEXT NOT NULL REFERENCES tasks(id)`, `project_id TEXT NOT NULL`, `owner TEXT NOT NULL`, `token INTEGER NOT NULL`, `expiry INTEGER NOT NULL`, `acquired_at INTEGER NOT NULL`, `renewed_at INTEGER NOT NULL` | PK id; `UNIQUE(task_id, token)` |
| `checkpoints` | `id INTEGER PK`, `task_id TEXT NOT NULL REFERENCES tasks(id)`, `project_id TEXT NOT NULL`, `attempt INTEGER NOT NULL`, `state_json TEXT NOT NULL`, `progress TEXT`, `evidence_ref TEXT`, `created_at INTEGER NOT NULL` | PK id |
| `reviews` | `id INTEGER PK`, `task_id TEXT NOT NULL REFERENCES tasks(id)`, `project_id TEXT NOT NULL`, `reviewer TEXT`, `verdict TEXT`, `notes TEXT`, `created_at INTEGER NOT NULL` | PK id |
| `integrations` | `id INTEGER PK`, `task_id TEXT NOT NULL REFERENCES tasks(id)`, `project_id TEXT NOT NULL`, `branch TEXT`, `merged_at INTEGER`, `approved_by TEXT` | PK id |
| `events` | `id INTEGER PRIMARY KEY AUTOINCREMENT`, `project_id TEXT`, `task_id TEXT`, `kind TEXT NOT NULL`, `actor TEXT NOT NULL`, `payload_json TEXT`, `created_at INTEGER NOT NULL` | PK id |

- `project_id` is `NOT NULL` (except `events`, where controller-global events have no project — the archived outline has it nullable there). `tasks` carries the Task contract columns from the living spec (objective/scope/acceptance/expected tests/skills/branch/cost ceiling/status/attempt); JSON-ish fields are stored as JSON text (`dependencies_json`, `selected_skills_json`, `cost_ceiling_json`, `state_json`, `payload_json`) — the port exposes typed values and serialises at the boundary.
- FKs enforce referential integrity (`foreign_keys=ON`); `UNIQUE(task_id, token)` backstops the fencing invariant.
- Timestamps are epoch-ms integers from the injectable clock (deterministic tests; matches the gate's numeric expiry handling).

### D4. Leases: CAS acquire, monotonic tokens, one live lease per task (ADR-017, ADR-018)

- Acquire runs inside `BEGIN IMMEDIATE`: read the task's current lease; if a live (`expiry > now`) lease exists, return `null` (compare-and-set refusal — the gate's `UPDATE ... WHERE owner IS NULL OR expires < now RETURNING` technique, expressed over the leases table with an explicit expiry check so `released_at` rows never block). Otherwise insert a new lease row with `token = (SELECT COALESCE(MAX(token),0) FROM leases WHERE task_id=?) + 1`, `expiry = now + ttlMs`. Release is logical: `releaseLease` sets `expiry = now` (row kept for token history and audit) — tokens are never reused because the max is over all rows ever inserted.
- Renew: `UPDATE leases SET expiry=?, renewed_at=? WHERE id=? AND owner=? AND token=? AND expiry > now`; zero changes ⇒ refused (stale or released/expired).
- The gate kept lease fields on the `tasks` row; the designed schema (living spec) has a separate `leases` table, so CAS is expressed there. The gate's two fencing scenarios (stale holder fenced; same owner re-leased, old attempt fenced by token) are ported as tests (D5).

### D5. Fenced guard (`assertFenced`) and stale-writer refusal (controller-recovery)

- Every fenced write (checkpoint now; MCP/state writes later) first calls `assertFenced(taskId, owner, token)`: it looks up the task's live lease and requires owner + token + `expiry > now` to match. On mismatch it (a) increments the in-process refused counter, (b) appends a `stale-writer` events row (project from the task if known, `taskId`, actor = owner, payload `{ attemptedToken, currentToken }`), and (c) throws `StaleTokenError` — in that order, and the refusal event is written in its own tiny transaction so it survives even when the caller aborts. If the caller is already inside `withTransaction`, the event insert joins that transaction only when the guard passes; on refusal the guard's event is written after rollback (implemented by recording the refusal and flushing it in the `catch` of `withTransaction` — simpler: `assertFenced` never runs inside a caller transaction for the refusal path, see Risks).
- Simpler and safe: `assertFenced` does the check and, on refusal, writes the events row in a fresh transaction (refusing to run nested — callers must fence before opening their write transaction, which `saveCheckpoint` does internally). The counter is a plain in-process `number` on the store (reset on reopen is acceptable: it is a diagnostics signal, durable truth is the events log).
- `saveCheckpoint` fences first, then inserts; it never updates `tasks.status` (M1-06 owns transitions).

### D6. Events: append-only, never reused, no retention in M1 (settles archived Q1)

- `events.id` is `INTEGER PRIMARY KEY AUTOINCREMENT` (SQLite keeps `sqlite_sequence`, so ids are never reused even after deleting the max row — test-pinned). No delete/update API exists on the port.
- Retention: none in M1 (archived Q1). The events table grows append-only; a later task decides rotation (ADR-033's 14/30-day policy covers log files, not this table). Recording the decision here is the settlement: M1 ships no deletion path, and SSE replay needs the log intact.

### D7. Crash safety test ported from the gate (ADR-017 evidence)

- The gate's SIGKILL scenario is ported: a child process (the test file re-invoked with a `writer` argv role) opens the store's file with the same pragmas, loops `BEGIN IMMEDIATE` batches of 50 event rows + a counter bump on a raw table, and is killed with `SIGKILL` after ~1.5s; the parent reopens and asserts `integrity_check = ok` and every batch is whole (50 rows or absent, counter == batch count).
- Implementation note: the child writes through the raw pragmas + its own tables (not migration 1) because it must start before the parent's schema exists in gate order — actually the parent creates the schema first, closes, then spawns the child, so the child can use `openStore`-equivalent pragmas on the real file and write batch rows into a dedicated `gate_batches` table created by the parent test setup... To keep the child independent of store internals (and of test-file import side effects), the child uses `DatabaseSync` directly with the same pragma set and its own `events`/`meta` tables created idempotently (`CREATE TABLE IF NOT EXISTS`), exactly like the gate. The parent then verifies with a raw connection. This tests WAL+BEGIN IMMEDIATE crash safety on this machine's SQLite, which is the ADR-017 claim.

## Platform differences (ADR-023)

- `node:sqlite` ships with Node 24 on Linux/macOS/Windows; WAL locking semantics on Windows/macOS are unverified (ADR-017 consequences) — the port boundary is what makes a later engine swap possible.
- File mode 0600 enforcement is POSIX-only (`chmodSync` no-ops effectively on Windows); Windows relies on the data-root ACLs from M1-03a (D3 there). The store creates missing parent directories mode 0700 on POSIX.
- SIGKILL is POSIX; on Windows the crash test would use `TerminateProcess` — deferred (ADR-017: Windows locking unverified). The test skips on win32 with a comment.

## Deferred to later tasks (living-spec scenarios not covered here)

1. Task state machine transitions, attempt increments on lease, `draft→ready` gating (M1-06) — including the "Incomplete draft stays out of the scheduler" and all transition scenarios.
2. SSE streaming, `Last-Event-ID` replay over HTTP, header flush (M1-07) — the store's `listEvents({ afterId })` is the read they build on.
3. MCP `checkpoint`/`task_complete` surfaces and their fencing re-check (M1-07) — `assertFenced`/`saveCheckpoint` are the store half.
4. Crash reconciliation on controller restart (M1-12) — `currentLease`/`listEvents` are the reads it needs.
5. Review queue verdicts/integration writes (M1-06+) — the tables exist; the port's write helpers beyond tasks/leases/checkpoints/events land with their owners.
6. Per-task checkout creation/cleanup (M1-09).

## Risks / Trade-offs

- [`assertFenced` event write vs caller transaction] → `saveCheckpoint` fences before its own transaction; later fenced writes must follow the same order (documented in the port). A refusal inside a caller transaction would need the event written post-rollback — the port's contract says fence first.
- [Node 24 `node:sqlite` is release-candidate (ADR-017)] → contained by the Store port; `better-sqlite3` remains the documented fallback.
- [WAL sidecar permissions] → main file 0600; `-wal`/`-shm` covered by the 0700 data root created by platform `ensureRoots` (M1-03a). A caller passing a loose directory gets loose sidecars — recorded, M1-11 wiring passes platform roots.
- [SIGKILL test flakiness under load] → 1.5s writer window with batch completeness (not count) asserted; batches > 0 required. Gate ran 47k transactions in the same window on this machine.

## Migration Plan

Not applicable: no shipped installation exists. Version 1 is the first schema; future changes append numbered migrations (forward-only, D2). Rollback before M1 ships is deleting the module.

## Open Questions

Settled by this design (from the archived `2026-12-09-task-lifecycle-controller` design):

- **Q1 (events retention):** append-only with no deletion path in M1; rotation is a later decision. `AUTOINCREMENT` guarantees never-reused ids meanwhile (D6).
- **Store module shape** (openQuestions in the task body): the port in `index.ts` above; synchronous API; injectable clock; `schema_version` table + `user_version` mirror (D2).

Not touched: Q2 (task-id slug allocation — M1-06/allocator), Q3 (`ai/integration` remote policy — ADR-028), Q4 (no ADR conflict found; this design changes no fencing/eligibility semantics).

## Settled mechanics (moved from the spec deltas at review)

- acquiring a task with a live lease returns no lease (compare-and-set); the store computes the next token as one more than the highest token ever issued for the task; renewal/release require the current token so a released or expired holder cannot resurrect its lease.
- saving a checkpoint requires the current fencing token and does not itself change `tasks.status`; status transitions (`running` → `checkpointed`, `checkpointed` → `ready`) remain the state machine's job (M1-06).
- one `node:sqlite` WAL file (single writer, `synchronous=FULL`, `foreign_keys=ON`, `STRICT` tables), forward-only numbered migrations recorded in a `schema_version` table (version 1 in M1-04), `project_id` NOT NULL on every project-scoped row, tasks rows carrying the Task contract columns, and the database file created with mode 0600.

## Architect review note

`saveCheckpoint` checks the fence immediately before opening its write transaction, not inside it. This is safe under ADR-017's single-writer, synchronous `node:sqlite` connection, because no other write can run between the two. If the store ever gains a second writer, the check must move inside the transaction.
