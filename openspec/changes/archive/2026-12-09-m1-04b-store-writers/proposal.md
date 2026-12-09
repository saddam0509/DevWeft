# Proposal

## Why

M1-04b closes the store-port gaps that M1-06 and M1-07 documented but could not fix inside their files-allowed scope: the controller records the review queue and attempt counts only as events, tracks issued leases in memory (so a restarted controller cannot sweep expired leases), and the api keeps UI sessions in a sidecar `<tokenFile>.sessions.db` instead of the durable store. This change adds the missing store writers through a new forward-only migration and switches both consumers to them (GitHub #30), so restart reconciliation (M1-12) can read expired leases, persisted attempts and reviews from the store and no sidecar database remains.

## What Changes

- New store migration (version 2): `ui_sessions` table in the durable store; `reviews` gains nothing (rows/columns exist from migration 1) but gains a writer/reader on the port.
- Store port additions: `insertReview`/`getReview`/`listReviews` (writer + reader for `reviews` rows), `incrementAttempt(taskId)` (persisted `tasks.attempt`, advancing only when a lease is acquired), `listExpiredLeases(now?)` (expired leases readable after restart, optionally project-filtered), and hashed UI-session operations `addUiSession(idHash, createdAt)` / `hasUiSession(idHash)` storing only SHA-256 hashes.
- Controller switches to the store: `completeTask` inserts a `reviews` row in the same transaction as the transition (keeping the `review-queued` event for traceability), `recordReview` updates that row's verdict and stamps it null→value, attempt accounting reads/writes the persisted `tasks.attempt` counter (no event counting), and the scheduler expiry sweep + live-lease caps read leases from the store (in-memory lease tracking removed).
- Api switches to the store: the sidecar `UiSessions` file class and the `storePath` option are removed; admission and bootstrap use `store.addUiSession`/`store.hasUiSession` with SHA-256 hashes computed in the api module.
- Existing tests updated where they asserted the old substitutes (event-only queue/attempts, sidecar sessions); all other tests keep passing unchanged.

## Capabilities

### New Capabilities

None. The `store`, `controller`, `task-lifecycle` and `client-api` behaviours already exist as living specs; this change implements their deferred store-backed halves.

### Modified Capabilities

- `store`: adds the reviews writer/reader, persisted attempt increment, expired-lease read and hashed UI-session operations (migration 2); the "Forward-only numbered migrations" scenario gains the version-2 expectation.
- `controller`: review queue is row-backed (`reviews` row created on `task_complete`, verdict recorded on the row), scheduler expiry/caps read leases from the store, attempts are persisted; existing scenarios copied unchanged.
- `task-lifecycle`: "Store schema" gains the `ui_sessions` table (version 2); "Migrations are forward-only and recorded" scenario version expectation updated; other scenarios copied unchanged.
- `client-api`: UI sessions are stored hashed in the durable store (no sidecar database); scenarios copied unchanged.

## Impact

- Code under `packages/devweft/src/store/**`, `packages/devweft/src/controller/**`, `packages/devweft/src/api/**` only. Node built-ins only (`node:sqlite`, `node:crypto`), no packages, no network calls.
- Consumed by M1-12 (restart reconciliation reads expired leases from the store), M1-11 (CLI wiring no longer passes a session-database path).
- No change to `openspec/specs/` until archive (ADR-036).

## Traceability

- PRD: DW-009 (durable task/review state), DW-010 (attempts, leases, expiry recovery).
- ADRs: ADR-017 (durable store, forward-only migrations), ADR-018 (hashed UI sessions in the store), ADR-038, ADR-039. ADR-029 for module layout.
- GitHub issue: #30.
- EXECUTION.md scenarios: 3 (resume from checkpoint after rescheduling reads persisted state), 9 (crash restart reconciliation reads expired leases).

## Out of scope

- Checkout (M1-09, running in parallel): this change does not touch `packages/devweft/src/checkout/**`.
- CLI commands and `--home` wiring (M1-11): no new flags; the api `storePath` option is deleted, nothing replaces it.
- Restart reconciliation logic (M1-12): the store gains the expired-lease read; deciding what to do with expired leases on startup stays M1-12. The controller tick sweep becomes store-backed, which is the in-life behaviour M1-06 specified.
- `integrations` writes, `task_deps` reads: unchanged (D8 of M1-06 stays as-is).

## Owner approval required

None: no new dependency, ADR change, spending, install or GitHub setting.

## Acceptance criteria

1. The living-spec scenario 'reviews row is created' passes against the store: `completeTask` with a valid token creates a `reviews` row (queued, verdict null) and `recordReview` stamps pass/fail on that row.
2. No sidecar database remains: `grep -r "sessions.db" packages/devweft/src` finds nothing.
3. Controller restart can read expired leases from the store: a fresh controller over a reopened store sweeps expired `leased`/`running` leases and counts live leases from store rows, not memory.
4. Persisted attempts: `tasks.attempt` advances by 1 on each lease acquisition and is unchanged on `leased→running`; the retry bound compares the persisted counter.
5. `npm run check` and `openspec validate m1-04b-store-writers --strict` pass.
