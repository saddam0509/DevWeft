# Design

## Context

See proposal.md for motivation and the specs for requirements. ADR-025 accepted a built-in per-project SQLite FTS5 index behind a `KnowledgeIndex` port, tested by `docs/research/evidence/knowledge_gate.mjs` (Node 24 `node:sqlite`, no installs, network, or model calls). This design records how the two owned contracts are realised, the FTS5 layout the gate exercised, and the trust boundaries hardware-adjacent code must respect. M0 is documentation only; code lands in a later M2 change.

## Goals / Non-Goals

**Goals:**
- Realise both owned contracts with one rebuildable FTS5 file per project (DW-013; ADR-025).
- Keep the default path offline, zero-install, and free of model calls (DW-013, DW-023; ADR-021, ADR-025).
- Keep every query project-scoped at the file level, so cross-project leakage is structurally impossible (DW-004; ADR-025).

**Non-Goals:**
- Installing XERJ or Graphify adapters; embeddings or vector search; agents' own code search (proposal Out of scope).
- Changing the durable store schema or the `Store` port (ADR-017).

## Decisions

### Owned contracts (verbatim from proposal.md)

Owned here:

- `KnowledgeIndex.search({ projectId, query, limit }) -> [{ path, kind: doc|spec|adr|task|code, snippet, score }]`. It never returns rows from another project.
- `KnowledgeIndex.sync(projectId, { reason: task-completed|manual|rebuild }) -> { added, updated, removed, skipped }`.

Consumed contracts are referenced by name only (proposal Shared contracts): `redact()`, `Config.get()`, `Platform.paths()` (capabilities `logging`, `configuration`, `platform`); `admit()` with the `read` scope (change `client-api-admission`); the MCP host and fencing token (change `worker-execution-sandbox`, capability `controller-recovery`). The `Store` port and `node:sqlite` behind it come from ADR-017; loopback HTTP/JSON + SSE and MCP from ADR-018.

### FTS5 table layout

One file per project at `<data>/projects/<id>/knowledge.db` (resolved via `Platform.paths()`), separate from the main store so the single store writer (ADR-017) is never contended and the file can be deleted and rebuilt at any time.

| Table | Kind | Columns | Purpose |
|---|---|---|---|
| `files` | `STRICT` rowid table | `path TEXT PRIMARY KEY`, `kind TEXT`, `hash TEXT NOT NULL` | Content-hash ledger for incremental sync; `kind` in `doc|spec|adr|task|code` |
| `words` | FTS5 virtual table | `path UNINDEXED`, `body`, `tokenize='porter unicode61'` | Always-on BM25 word index (ADR-025) |
| `grams` | FTS5 virtual table | `path UNINDEXED`, `body`, `tokenize='trigram'` | Opt-in substring index, off by default because it cost ~9× source size in the gate (ADR-025) |

- `hash` is the SHA-256 hex digest of the file bytes, as exercised by `knowledge_gate.mjs`; sync re-indexes only when it differs from the stored value.
- Settings mirror the store's posture (ADR-017): `journal_mode=WAL`, `foreign_keys=ON`, `PRAGMA user_version` for layout migrations. The index is disposable, so corruption is handled by rebuild, not repair.
- Search uses `snippet(words, …)` for a highlighted excerpt and `bm25(words)` ordering, bounded by `limit`, matching the gate's verified queries.

### Indexing pipeline

1. Walk the project tree (files only), applying exclusions in order: secret patterns (`.env*`, `*.pem`, `*.key`, key/cert names), `.git`, dependency folders, `.gitignore` matches, size > 512 KB — each counted as `skipped`.
2. Hash remaining candidates; `SELECT hash FROM files WHERE path = ?` decides skip / update / add; paths in `files` absent from the walk are `removed`.
3. Wrap the walk in one transaction per table set, as the gate does, so a crash mid-sync cannot leave a half-indexed file; unreadable files are counted `skipped` and reported, never fatal.
4. Trigam content is written only when the project has opted in (config via `Config.get()`); enabling it later backfills `grams` on next sync.

### Trust boundaries (security-and-hardening)

- **Untrusted file content:** indexed bodies are data, never instructions. Snippets returned to agents are labelled data; injected imperatives inside a file cannot reach task state because search is read-only and admission-gated (`admit()` `read` scope). All SQL is parameterised (`prepare(...).run/get/all`); FTS5 `MATCH` strings are bound parameters, never concatenated.
- **Project scope:** the unit of isolation is the file itself — one `knowledge.db` per project. A query opens only its own project's file, so rows from another project cannot match even under a buggy query (DW-004). The MCP tool additionally requires an explicit project and the `read` scope.
- **Secrets:** secret-pattern files never enter `files`, `words`, or `grams` (DW-023). Error/log output passes through `redact()` (capability `logging`); paths and counts may be logged, file bodies never are.
- **Destructive actions:** rebuild deletes only that project's own `knowledge.db` (paths from `Platform.paths()`), never the main store; the target is resolved under the project's data directory before removal.

### Platforms (ADR-023)

No behavioural difference is expected across Linux, macOS, and Windows: `node:sqlite` is the stdlib module on all three (ADR-016/017), paths are built with `node:path` via `Platform.paths()`, and `.gitignore` matching uses forward-slash relative paths normalised before matching. Windows file-locking and macOS power-loss behaviour for the index file are unverified (ADR-017 Consequences), but the index is rebuildable, so a lock or corruption surfaces as "needs rebuild", not data loss.

### Alternatives considered

- **One shared index file with a `project_id` column** — rejected: a query bug could leak across projects, and ADR-025 requires no cross-project retrieval; per-project files make isolation structural (DW-004).
- **FTS5 inside the main store** — rejected by ADR-025/ADR-017: it would contend with the single store writer and make rebuilds touch orchestration state.
- **Embeddings or an external engine by default** — rejected by ADR-025 (downloads, paid calls, CPU cost); adapters stay opt-in behind the port (ADR-021).

## Risks / Trade-offs

- [Trigram index balloons (~9× source size, per the gate)] → off by default, enabled per project, backfilled on next sync.
- [`.gitignore` semantics untested in the gate (ADR-025 Consequences)] → specified and scenario-tested in the spec; M2 must cover nested `.gitignore` files and negation patterns.
- [Very large repositories (>1 GB) and non-English ranking unverified (ADR-025)] → 512 KB cap bounds per-file cost; ranking quality is observed, not assumed, in M2 gate runs.
- [Index file deleted or corrupt mid-session] → integrity-checked on open; failure yields "needs rebuild" and an empty result rather than wrong-project rows.

## Migration Plan

None for M0 (documentation only). In M2: ship the `Knowledge` module writing `<data>/projects/<id>/knowledge.db`; rollback is deleting the index file — no store migration is involved (ADR-025 Reversal).

## Open questions

- **ADR conflict check:** no conflict found with ADR-025 or ADR-017. One latent tension for the lead architect: ADR-017 requires controller-only writes to the store via read-only connections elsewhere; the knowledge index is a *separate* file written by sync, so it sits outside that rule — but if the M2 module writes it from a worker process rather than the controller, that needs an ADR note. Recorded here per the design rules; not resolved in this change.
- Whether enabling trigram per project should also be offered on demand only, or persist as a project setting (spec allows either; M2 decides).
