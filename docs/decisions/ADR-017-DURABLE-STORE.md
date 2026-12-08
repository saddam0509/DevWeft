# ADR-017 — Durable store: node:sqlite behind a DevWeft Store port

Date: 2026-12-08 | Status: **Accepted** (resolves the database part of DW-ADR-009) | Decision owner: DevWeft product owner.

## Context

The controller needs a durable local store for tasks, dependencies, leases with heartbeats and fencing tokens, checkpoints, the review queue and an event history, shared across projects by one scheduler and reconciled after restart (ARCHITECTURE.md control plane; EXECUTION.md lifecycle and scenario 9). It must be local-first with no separately installed database (DW-016) and fit the Node SEA distribution (ADR-016).

## Evidence

[Gate test](../research/evidence/sqlite_gate.mjs), 2026-12-08, Node v24.21.0 (bundled SQLite 3.53.4), no dependencies installed: 14/14 checks passed — WAL, `STRICT` tables, JSON functions, recursive CTE over the dependency graph, foreign keys, rollback, `isTransaction`, compare-and-set lease acquisition, fencing of a stale holder, fencing of the same owner's old attempt after re-lease, online `backup()`, `integrity_check` ok and no partial transaction after `SIGKILL` of a writer that had committed 47,653 transactions, and a concurrent read-only process seeing the last committed state during a write. Removing the token predicate made the re-lease check fail. No experimental warning was printed on Node 24.21. Node docs (v26.14.0): stability 1.2 Release candidate, unflagged since 22.13.0.

## Alternatives

A. **`node:sqlite` behind a Store port. Chosen.** Zero dependencies, nothing extra in the SEA, all requirements above verified.
B. `better-sqlite3` 13.2.0 (MIT, Node ≥22). Mature and fast, but a native addon: install-time prebuilt download or a compiler toolchain, and extraction plus `process.dlopen()` inside a SEA. Kept as the documented fallback implementation of the port.
C. Append-only JSONL log only (Ordewell `EventStore` style). Rejected as primary: no compare-and-set or cross-project queries; an event table in SQLite provides the same audit trail.
D. PGlite (Apache-2.0). Rejected: heavier, single connection, crash durability unverified.
E. libsql / SQLite-WASM. Rejected: no gain over A; WASM is slower and VFS-dependent.
F. Dolt / Beads (Gas Town). Rejected: separate binary or server requiring install approval; reference only.

## Decision

- The controller persists orchestration state with `node:sqlite` behind a DevWeft `Store` interface; no other module touches SQLite directly.
- Settings: `journal_mode=WAL`, `synchronous=FULL`, `foreign_keys=ON`, `STRICT` tables; migrations tracked with `PRAGMA user_version`.
- **Single writer:** the controller process. CLI and web UI use read-only connections or the controller API.
- Relational tables for tasks, dependencies, leases (owner, monotonically increasing fencing token, expiry), checkpoints and review queue; an append-only event table for audit and restart reconciliation.
- One database with a project id on every project-scoped row, so the shared scheduler can enforce cross-project limits while queries stay project-scoped.
- Git remains the source of truth for code; the store holds orchestration state only. Credentials are never stored in it (SKILLS-AND-SECURITY.md).

## Consequences

- API changes in a release-candidate module are contained by the Store port; `better-sqlite3` can replace it without controller changes.
- SQLite version follows the Node release; record it in diagnostics.
- Not verified: Windows and macOS locking and power-loss behaviour, Node 24 documentation stability label, throughput at scale, `better-sqlite3` behaviour.

## Reversal

Implement the Store port with `better-sqlite3` or another engine and migrate with an export/import of the event and task tables.
