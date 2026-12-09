# Proposal

## Why

Workers need project context without each one re-reading the repository. ADR-025 decided on a built-in, per-project SQLite FTS5 index that makes no model calls. This change makes that decision testable before M2 builds it.

## What Changes

- **knowledge-index:**
  - One FTS5 file per project, separate from the main store and rebuildable at any time.
  - Indexes project docs, specs, ADRs, task history, run summaries and code files.
  - The BM25 word index (porter + unicode61) is always on. A trigram index is off by default and can be enabled per project.
  - Sync is incremental by content hash, on task completion and on demand. Deletions are removed from the index.
  - Exclusions: secret patterns (`.env*`, keys, certificates), `.git`, dependency folders, files over 512 KB, and `.gitignore`d files.
  - No embeddings, no model calls and no cross-project retrieval.
- **knowledge-search:**
  - `knowledge.search` is exposed on the task-tool MCP server and in the CLI and UI, and is always scoped to one project.
  - Results are marked as data, never as instructions.
  - Optional adapters (XERJ, Graphify) sit behind a `KnowledgeIndex` port. They are off by default and installed only with the owner's approval.

## Capabilities

### New Capabilities

- `knowledge-index`: index contents, exclusions, sync, rebuild, per-project isolation.
- `knowledge-search`: the search tool, scoping, result shape, the adapter port.

### Modified Capabilities

- (none)

## Shared contracts

Owned here:

- `KnowledgeIndex.search({ projectId, query, limit }) -> [{ path, kind: doc|spec|adr|task|code, snippet, score }]`. It never returns rows from another project.
- `KnowledgeIndex.sync(projectId, { reason: task-completed|manual|rebuild }) -> { added, updated, removed, skipped }`.

Consumed:

- `redact()`, `Config.get()` and `Platform.paths()` (capabilities `logging`, `configuration`, `platform`).
- `admit()` with the `read` scope (change `client-api-admission`).
- The MCP host and the fencing token (change `worker-execution-sandbox`, capability `controller-recovery`).

## Impact

- Future `Knowledge` module and `<data>/projects/<id>/knowledge.db`. No new dependency (`node:sqlite`).
- M0: documentation only.

## Traceability

- PRD: DW-013 (task-specific context), DW-004 (project isolation), DW-023 (privacy).
- ADRs: ADR-025, ADR-017, ADR-018, ADR-021 (non-code Graphify passes only on eligible models).
- GitHub issue: #7.
- EXECUTION.md scenarios: 5 (no cross-project leakage).

## Out of scope

Installing XERJ or Graphify adapters. Embeddings and vector search. Agents' own code search.

## Owner approval required

None.

## Acceptance criteria

1. There are scenarios for each exclusion class, for incremental sync (add, change, delete), and for a rebuild from scratch that gives the same result.
2. A query for project A never returns project B's rows, including through the MCP tool.
3. Search results are labelled as data. Injected text inside them cannot change any task state.
4. Optional adapters are off by default and need approval. Without them, the default path makes no network or model call.
5. Both contracts appear verbatim in design.md, with the FTS5 table layout.
6. `openspec validate knowledge-index --strict` passes.
