# Design: M3-01 KnowledgeIndex module

Implements the living spec `openspec/specs/knowledge-index/spec.md` and the contracts settled in the archived `2026-12-09-knowledge-index` design. ADRs relied on: ADR-025 (backend choice), ADR-017 (controller-only writer; separate rebuildable file), ADR-035 (no network/telemetry), ADR-033 (shared redactor), ADR-032 (data roots via `Platform.paths()`).

## Settled implementation decisions

### Port and construction

```ts
interface KnowledgeIndex {
  search(input: { projectId: string; query: string; limit?: number }): KnowledgeSearchResult[];
  sync(projectId: string, options?: { reason?: 'manual' | 'task-completed' | 'rebuild' }): SyncCounts;
  rebuild(projectId: string): SyncCounts;
  close(): void;
}
// KnowledgeSearchResult: { path, kind: 'doc'|'spec'|'adr'|'task'|'code', snippet, score }
// SyncCounts: { added, updated, removed, skipped }
```

- Constructed by `createKnowledgeIndex({ dataRoot, projectRoot, trigram?, documents?, redactor?, onCorrupt? })`. `dataRoot` comes from `Platform.paths()` in the caller (serve wiring, later); the module reads no host paths or env itself.
- `projectRoot(projectId)` resolves the project's checkout/root directory. Unknown project (resolver returns `undefined`) throws `KnowledgeError` on sync/rebuild; search on a never-synced project returns `[]`.
- Only the controller process constructs this port (ADR-017): the module opens only its own index file, never the main store, and exposes no CLI/API. M3-02 wires it behind `admit()` read scope.
- This settles the archived open question on the writer: sync writes happen in-process in the controller; a future worker-process writer would need an ADR note and is out of scope here.

### File location and layout

- One file per project: `<dataRoot>/projects/<segment>/knowledge.db`, segment derived from the project id (unsafe characters replaced; a short SHA-256 suffix disambiguates collisions). Parent created `0700`, file `0600` on POSIX (mirrors the store's posture, store.ts).
- `PRAGMA journal_mode=WAL; synchronous=FULL; foreign_keys=ON; busy_timeout=5000`.
- Own layout version via `PRAGMA user_version` (constant `INDEX_LAYOUT_VERSION = 1` in code; tests never pin the number — they read it back). A higher `user_version` is treated as corrupt/incompatible and rebuilt. No main-store schema version is involved.
- Tables:

  | Table | Kind | Columns | Purpose |
  |---|---|---|---|
  | `files` | `STRICT` | `path TEXT PRIMARY KEY, kind TEXT NOT NULL, hash TEXT NOT NULL` | SHA-256 content-hash ledger; `path` is the forward-slash relative path (or `task:<id>` / `run:<id>` for virtual documents) |
  | `words` | FTS5 | `path UNINDEXED, body`, `tokenize='porter unicode61'` | Always-on BM25 word index |
  | `grams` | FTS5 | `path UNINDEXED, body`, `tokenize='trigram'` | Opt-in substring index; created only when enabled |
  | `meta` | `STRICT` | `key TEXT PRIMARY KEY, value TEXT NOT NULL` | Records trigram on/off so enable/disable transitions reconcile |

- The index is disposable: corruption is handled by rebuild, never repair (ADR-025 Reversal).

### Corruption handling

On open (lazy, per project): run `PRAGMA quick_check`; `ok` plus a readable schema means healthy. Any failure (not a database, `quick_check` not `ok`, `user_version` newer than known) marks the project corrupt: the file (+`-wal`/`-shm`) is deleted, an empty index is created, `onCorrupt(projectId, message)` fires if provided, and the source is re-synced before the next search or sync result is served — so the spec's "treated as empty, reported, and rebuilt from source before any search" holds end to end. `rebuild()` is the explicit form: delete file, re-sync with reason `rebuild`.

### Trigram enable/disable

Settled here (archived open question): a per-project boolean from the injected `trigram(projectId)` callback, default `false` (off; ~9× size per ADR-025 gate). Reconciled on open/sync against `meta`: enabling creates `grams` and backfills bodies from `words` (FTS5 regular tables store their content); disabling drops the table. Persisting the setting as a `configuration` key is deferred: it needs a schema change outside this task's allowed files. Search merges both tables when enabled (see below).

### Kind classification (pure, `classify.ts`)

First match wins on the forward-slash relative path:

1. Any `specs` segment (`openspec/specs/**`, `specs/**`) → `spec`
2. `decisions/` segment with `.md`, or basename matching `^ADR-\d+-.*\.md$` → `adr`
3. `.md`, `.markdown`, `.rst`, `.txt`, `.adoc` → `doc`
4. Code extension allowlist (gate-proven set plus common sources: `ts tsx js jsx mjs cjs json toml yaml yml py rs go java kt c h cpp hpp cs rb php sh bash sql css scss html xml swift lua ex exs erl hs scala`) → `code`
5. Otherwise → not indexed (counted `skipped`)

Task history and run summaries have no file form, so they enter as virtual documents via `documents(projectId): { path, kind, content }[]` (paths `task:<id>`, `run:<id>`), hashed and size-capped like files. The default provider is empty; the store-backed provider is serve wiring (later task, needs `store/` access this task may not touch). This settles how the spec's indexed classes are realised without a store dependency.

### Sync pipeline (`sync.ts`)

One transaction per sync (crash mid-sync cannot leave a half-indexed file):

1. Load `files` ledger (`path → hash`) as the "before" set.
2. Walk the project tree deterministically (entries sorted; files only):
   - Excluded directories (`.git`, `node_modules`, `vendor`, `dist`, `build`, `target`, `__pycache__`, `.venv`, `venv`, `.next`, `.cache`, `.tox`, `.pytest_cache`, `.mypy_cache`) and `.gitignore`d directories are pruned: their files are counted `skipped` by name-walk (no reads), except paths already in the ledger, which fall through to removal counting below.
   - Per file, in order: secret pattern → `skipped`; `.gitignore` match → `skipped`; unclassified extension → `skipped`; size > 512 KB → `skipped`; unreadable (read error) → `skipped` and reported via the counts (sync continues). Secret-pattern files are never opened.
   - Readable candidates are SHA-256 hashed: same hash as ledger → untouched; different → delete old rows (`words`, `grams` if present, `files`) and re-insert, counted `updated` (or `added` if new). The indexed body is the UTF-8 text passed through the shared redactor first.
3. Virtual documents processed the same way (size cap applies; secret-path rules do not — they are trusted internal content).
4. Every ledger path not seen this sync is deleted and counted `removed` — including files that became excluded (renamed to a secret name, grew past the cap, newly gitignored), which are counted `removed`, never `skipped`, per the spec scenario. The `skipped` counter therefore only counts excluded paths that were never indexed.
5. Permission errors on individual files never abort the sync; a missing project root is treated as an empty tree (everything removed). Unknown project (no root resolver) throws `KnowledgeError`.

Symlinks: file symlinks are followed only when the real target stays inside the project root; directory symlinks are not descended (loop safety) and count `skipped`.

### `.gitignore` subset (`gitignore.ts`)

Root and nested `.gitignore` files are read during the walk (each directory's rules apply to its subtree; deeper files override shallower). Supported: comments, `!` negation, trailing-`/` directory-only patterns, anchored patterns (leading `/` or containing `/`), basename patterns matching any segment, `*`/`?`/`[...]` within a segment, `**` across segments. Last matching rule wins. Matching is case-sensitive (git semantics on Linux; see Platforms). Limitation, matching git: a file under an ignored directory cannot be re-included by a deeper negation, because the walk prunes that directory (git itself forbids re-including files whose parent directory is excluded).

### Search (`search.ts`)

- Word query: the user's terms are split on whitespace, each double-quoted (embedded quotes doubled) and AND-joined as a bound parameter — never concatenated into SQL. Porter stemming + unicode61 give ranked BM25 hits; `score` is `-bm25(words)` so higher is better, ordered descending, bounded by `limit` (default 10, clamped 1–100; `limit <= 0` returns `[]`). Empty/whitespace query returns `[]`.
- Trigram (only when enabled and the table exists): the whole query (trimmed, length ≥ 3) is one quoted phrase against `grams`. Word hits win per path; trigram-only hits are appended with their `-bm25(grams)` score, then the merged list is re-sorted by score descending and re-bounded by `limit`.
- `snippet(words, 1, '[', ']', '…', 8)` supplies the highlighted excerpt from the stored (redacted) body.
- No match returns `[]`, never an error. Search is read-only and parameterised throughout.

### Trust boundaries (security-and-hardening)

- **Untrusted file content:** bodies are data, never instructions. Everything indexed is redacted with the shared `createRedactor()` shapes before storage, so token-shaped secrets in ordinary files never enter the index; secret-pattern files are never even read. All SQL is parameterised; FTS5 `MATCH` strings are bound parameters.
- **Project scope:** the unit of isolation is the file. A query opens only its own project's `knowledge.db`, so cross-project rows cannot match even under a buggy query (DW-004). Search here is the port; admission (`admit()` read scope) and the data-labelled payload are M3-02.
- **Destructive actions:** rebuild/corruption recovery deletes only that project's own `knowledge.db` (+ WAL sidecars) under `<dataRoot>/projects/<segment>/`, resolved from the configured data root — never the main store, never a caller-supplied path. `projectId` is sanitised before use as a path segment (`..`, separators and absolute paths cannot escape).
- **No network/model calls (ADR-035/025):** the module imports only `node:sqlite`, `node:fs`, `node:path`, `node:crypto` and the log redactor. The no-model-call scenario is verified by exercising sync+search offline in tests and by this import audit; no fetch, spawn or socket exists in the module.

### Platforms (ADR-023)

- Linux/macOS/Windows: `node:sqlite` is stdlib on all three (ADR-016/017); filesystem paths are built with `node:path`; stored index paths are always forward-slash relative paths, normalised before `.gitignore` matching — so one index format serves every OS.
- POSIX-only chmods (`0700` dirs, `0600` file) are skipped on `win32`, exactly as the store does (OS-default ACLs). Windows WAL sidecar locking and macOS power-loss behaviour are unverified, but the index is rebuildable, so a lock or corruption surfaces as "needs rebuild", not data loss.
- `.gitignore` matching is case-sensitive on every platform. On case-insensitive filesystems (default macOS/Windows) a pattern differing only in case from a file name will not match; git behaves the same way there by default (`core.ignorecase`), so this is parity, not divergence.
- The unreadable-file test is skipped on Windows and for uid 0 (root ignores mode bits); the code path is identical.

### Deferred, with reasons

- **Scenario *Task completion triggers sync* (controller wiring):** the port-level half (accepting `reason: 'task-completed'`, returning counts, content searchable afterwards) is implemented and tested here. Actually invoking sync from the task-completion path needs edits to `cli/serve.ts`/controller code outside this task's allowed files; it lands with serve wiring / M3-02.
- **`knowledge-search` spec (MCP/CLI/UI, admission, labelled results):** M3-02, by task boundary. This change adds no MCP tool, CLI command or API route.
- **Trigram as a persisted config key, store-backed `documents()` provider:** need `configuration` / `store` changes outside the allowed files; seams (`trigram()`, `documents()`) are in place.
- **Optional adapters (XERJ/Graphify) behind the port:** ADR-025 parks them pending owner-approved installs.

### Alternatives considered

- **Shared index file with `project_id` column** — rejected (archived design): a query bug could leak across projects; per-project files make isolation structural.
- **FTS5 inside the main store** — rejected by ADR-025/ADR-017: contends with the single store writer and makes rebuilds touch orchestration state.
- **External-content FTS5 pointing at file bodies** — rejected: bodies must be redacted before storage and survive file deletion until the next sync; duplicated content in the index file keeps search independent of the checkout.

## Risks / Trade-offs

- [Trigram balloons to ~9× source size (ADR-025 gate)] → off by default, per-project opt-in, droppable by disabling.
- [`.gitignore` subset misses exotic patterns (escaped `#`, trailing-space escapes, `**` edge cases)] → tests cover the spec scenarios plus negation/nesting; misses fail toward indexing a noise file, never toward excluding real content silently (exclusions are counted).
- [Very large repositories (>1 GB) unverified (ADR-025)] → 512 KB per-file cap bounds per-file cost; walk is single-pass with one read per candidate.
- [Redactor shapes only catch known token forms] → secret-pattern files are excluded entirely; content-level secrets beyond the shared shapes are the logging capability's known limitation (ADR-033), reused deliberately for one consistent posture.

## Migration Plan

None. New module, new files; rollback is deleting the module and any `knowledge.db` files. No store migration (the index keeps its own `user_version`).

## Open questions

- None blocking. The two archived open questions are settled above (writer = controller process only; trigram = injected per-project callback now, persisted config key later).

- Architect review: a file symlink is indexed only when its resolved target lies inside the project root (separator-aware, via `path.relative`) and the target path is not a secret pattern. A link such as `notes.md -> .env` is never read (test: symlinks).
