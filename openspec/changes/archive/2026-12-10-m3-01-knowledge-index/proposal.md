# Proposal

## Why

ADR-025 decided on a built-in, per-project SQLite FTS5 knowledge index behind a `KnowledgeIndex` port, and the archived M0 change (`2026-12-09-knowledge-index`) fixed both owned contracts and the FTS5 table layout in the living specs. No code exists yet. M3-01 (release 0.3, DEVELOPMENT-PLAN) builds the module so M3-02 can expose `knowledge.search` on MCP/CLI/API without touching index internals.

## What Changes

- New module `packages/devweft/src/knowledge/` implementing the `KnowledgeIndex` port over `node:sqlite` FTS5, realising every scenario of the living spec `openspec/specs/knowledge-index/spec.md`:
  - One rebuildable index file per project under the project's data directory, separate from the main store; integrity-checked on open, corrupt files rebuilt.
  - BM25 word index (porter + unicode61) always on; trigram substring index only when enabled per project, backfilled on enable.
  - Content-hash (SHA-256) incremental sync: only added/changed files re-indexed; deletions and newly-excluded files removed; `{ added, updated, removed, skipped }` counts.
  - Exclusions: secret patterns (`.env*`, private keys, certificates — never read, never stored), `.git`, dependency folders, `.gitignore`d files, files over 512 KB; unreadable files skipped and reported, never fatal.
  - Indexed bodies pass through the shared log redactor (`createRedactor`) before storage; snippets come from the stored redacted body.
  - Per-project isolation by construction: one file per project, a search opens only its own project's file.
  - Task history / run summaries enter through an injected `documents(projectId)` seam (virtual documents with explicit kind), empty by default.
- No capability or requirement changes: this change implements the living `knowledge-index` spec as-is, so `skip_specs: true` is set instead of a delta.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- (none — implements `knowledge-index` exactly as specified; the `knowledge-search` surface is M3-02)

## Shared contracts

Owned here (verbatim from the archived knowledge-index design):

- `KnowledgeIndex.search({ projectId, query, limit }) -> [{ path, kind: doc|spec|adr|task|code, snippet, score }]`. It never returns rows from another project.
- `KnowledgeIndex.sync(projectId, { reason: task-completed|manual|rebuild }) -> { added, updated, removed, skipped }`.

Consumed (by name, through their `index.ts` only):

- `Platform.paths()` / `DataRoots` (capability `platform`, ADR-032) — the caller resolves the data root and passes it in; the module never reads host paths itself.
- `createRedactor()` / `Redactor` (capability `logging`, ADR-033) — token shapes redacted from indexed bodies before storage.

## Impact

- Code: new files only under `packages/devweft/src/knowledge/` (`types.ts`, `classify.ts`, `gitignore.ts`, `indexfile.ts`, `search.ts`, `sync.ts`, `index.ts`, tests). No edits to `cli/`, `api/`, `store/` or any shared file in this change.
- Store: none. The index is its own file per project (`<dataRoot>/projects/<projectId>/knowledge.db`); no main-store migration (DEVELOPMENT-PLAN reserves store migrations 7–10 for other M3/M4 tasks).
- Dependencies: none. Node 24 built-ins only (`node:sqlite`, `node:fs`, `node:path`, `node:crypto`).
- Serve wiring (who constructs the port, task-completion trigger, MCP/CLI/API) is M3-02 and later; this change exposes only the port.

## Traceability

- PRD: DW-013 (task-specific context, shared indexes), DW-004 (project isolation), DW-023 (privacy / secrets) — as cited in the living spec.
- ADRs: ADR-025 (knowledge backend: built-in FTS5, trigram opt-in, no cross-project retrieval), ADR-017 (single writer: only the controller process opens the index file; it is separate from the store so rebuilds never touch orchestration state), ADR-035 (no telemetry or network in the default path).
- GitHub issue: #40.
- EXECUTION.md scenarios: 5 (no cross-project leakage).

## Out of scope

- `knowledge.search` over MCP, CLI loopback API and UI, read-scope admission, and the labelled-data result payload (M3-02).
- Wiring the `task-completed` sync trigger into the controller's completion path (port accepts the reason now; trigger lands with serve wiring).
- Optional adapters (XERJ, Graphify), embeddings and model calls (ADR-025, ADR-021; owner approval required to install anything).
- Persisting the trigram setting as a config key (needs a `configuration` schema change; this change uses an injected per-project callback seam).
- Agents' own code search (grep/LSP inside checkouts).

## Owner approval required

None: no new dependency, ADR change, spend, install or settings change. `node:sqlite` FTS5 is already accepted (ADR-025, ADR-016/017).

## Acceptance criteria

1. Every scenario in `openspec/specs/knowledge-index/spec.md` has a named `node:test` test, except *Task completion triggers sync*, whose port-level behaviour (reason accepted, counts, searchable afterwards) is tested here and whose controller wiring is deferred to serve wiring (see design.md).
2. `npm run check` is green and `openspec validate m3-01-knowledge-index --strict` passes.
3. `tasks.md` is ticked except the final lead-architect item.
