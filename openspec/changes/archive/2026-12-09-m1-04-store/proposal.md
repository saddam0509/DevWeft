# Proposal

## Why

M1-04 implements the durable Store module (GitHub #20) over `node:sqlite` (ADR-017): one WAL database file behind a DevWeft Store port holding tasks, dependencies, leases, checkpoints, reviews, integrations and append-only events. The living `task-lifecycle` and `controller-recovery` specs name the in-scope requirements; the archived task-lifecycle-controller design left mechanics open (its Q1 events retention and the exact module shape) and this change settles them for the store without contradicting any accepted ADR.

## What Changes

- New module `packages/devweft/src/store/` (ADR-029 layout): `openStore(path)` opening a database file in WAL mode as the single writer, `DatabaseSync` with a busy timeout, file created mode 0600.
- Forward-only numbered migrations recorded in a `schema_version` table (mirrored to `PRAGMA user_version`); opening a newer-than-known database is refused; a failed migration rolls back.
- The tables the living "Store schema" requirement names — `tasks`, `task_deps`, `leases`, `checkpoints`, `reviews`, `integrations`, `events` — with `project_id` on every project-scoped row; events use AUTOINCREMENT ids never reused (the future SSE id, ADR-018).
- Leases with fencing tokens: compare-and-set acquire (per-task token strictly increasing, never reused), renew with the current token extends expiry, release; a fenced-write guard refuses any write carrying a stale, released or expired token and records an events row (controller-recovery "Stale-writer refusal").
- Checkpoint save under the fenced guard, keeping the task status unchanged (the state machine itself is M1-06).
- Explicit `BEGIN IMMEDIATE` transactions (`withTransaction`) and schema-version introspection.
- **`store` capability created**, plus mechanics settled on the named living requirements (see delta specs).

## Capabilities

### New Capabilities
- `store`: the durable-store port — open/migrate, schema tables, append-only events, fenced leases, checkpoints, transactions.

### Modified Capabilities
- `task-lifecycle`: "Store schema", "Leases with fencing tokens" and "Checkpoints" gain module-level mechanics (schema_version, explicit lease/checkpoint operations); every existing scenario is copied unchanged, with later-task scenarios listed as deferred in the design.
- `controller-recovery`: "Stale-writer refusal" wording pinned to the store guard (refused counter, events row); existing scenarios copied unchanged.

## Impact

- New code only under `packages/devweft/src/store/**`, Node built-ins only (`node:sqlite`, `node:fs`, `node:path`), no network calls, no packages.
- Consumed later by M1-06 (state machine/scheduler), M1-07 (HTTP API/SSE), M1-12 (restart reconciliation) and M1-11 (CLI wiring).

## Traceability

- PRD: DW-009, DW-010, DW-024.
- ADRs: ADR-017 (durable store), ADR-033, ADR-038, ADR-039. ADR-029 for module layout.
- GitHub issue: #20.
- EXECUTION.md scenarios: 3 (resume from checkpoint), 9 (crash restart reconciliation reads).

## Out of scope

- The task state machine and scheduler transitions (M1-06).
- HTTP API, SSE streaming and `Last-Event-ID` replay (M1-07) — the store only exposes the append-only id sequence they will read.
- Restart reconciliation logic (M1-12) — the store exposes open leases only.
- CLI commands and `--home`/path wiring (M1-11) — the store takes a file path as a parameter.
- Events-table retention policy (archived design Q1: retained append-only in M1, no deletion path).

## Owner approval required

None: no new dependency, ADR change, spending, install or GitHub setting.

## Acceptance criteria

1. Every in-scope scenario of the named requirements is covered by a `node:test` test; stale fencing tokens are refused in a test; the SIGKILL crash test (child writer killed mid-loop, only whole batches survive) passes, ported from `docs/research/evidence/sqlite_gate.mjs`.
2. Migrations are forward-only and recorded; opening a newer database is refused.
3. `npm run check` and `openspec validate m1-04-store --strict` pass.
