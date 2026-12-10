# Tasks

Implements the living spec `openspec/specs/knowledge-index/spec.md` (no delta; `skip_specs: true`). Each task names its files and the check that proves it.

## 0. Approval

- [x] 0.1 Lead architect approves this change for implementation (the living spec is already approved; no new dependency, ADR change, spend or install — `node:sqlite` FTS5 was accepted in ADR-025).

## 1. Module core: types, classification, gitignore

- [x] 1.1 `packages/devweft/src/knowledge/types.ts`: the `KnowledgeIndex` port (`search`, `sync`, `rebuild`, `close`), result/count/document types, `KnowledgeError`. Pure types; no test needed beyond compilation.
- [x] 1.2 `packages/devweft/src/knowledge/classify.ts`: pure kind classification (ADR/spec/doc/code rules from design.md) and secret-pattern / noise-directory exclusion predicates. Tests in `classify.test.ts` for every classification branch and exclusion case.
- [x] 1.3 `packages/devweft/src/knowledge/gitignore.ts`: `.gitignore` subset matcher (root+nested files, negation, dir-only, anchored, `**`). Tests in `gitignore.test.ts` for each pattern form, including negation and nested override.

## 2. Index file and search

- [x] 2.1 `packages/devweft/src/knowledge/indexfile.ts`: per-project file resolution under the data root (project-id sanitisation), layout creation (`files`, `words`, optional `grams`, `meta`), pragmas, 0600/0700 modes, `quick_check` corruption detection + rebuild, `WORD`/`user_version` layout versioning (constant, never pinned by tests). Tests in `indexfile.test.ts`: file lives apart from the store path, corrupt file detected and reported, newer layout version treated as corrupt.
- [x] 2.2 `packages/devweft/src/knowledge/search.ts`: bound-parameter FTS5 queries; BM25 word search always; trigram phrase search merged when enabled; `snippet()` excerpts; limit handling; empty results (never errors) for empty/missing queries. Tests in `search.test.ts`: ranked results with contract shape `{ path, kind, snippet, score }`, trigram substring fragment, limit bounds count, no-match returns `[]`.

## 3. Sync

- [x] 3.1 `packages/devweft/src/knowledge/sync.ts`: deterministic walk with exclusions in order (secrets → noise dirs → `.gitignore` → classification → size cap → unreadable), SHA-256 incremental compare, redacted-body insert/update, removal sweep (including newly-excluded files counted `removed`), virtual-document provider seam, one transaction per sync, trigram backfill on enable. Tests in `sync.test.ts` covering the living-spec scenarios: unchanged skipped (zero counts, rows untouched), one edit (`updated: 1`), new file (`added: 1`), deleted file removed, newly-excluded removed, secrets never indexed and never read, `.git`/dependency dirs and gitignored files excluded, oversize skipped and at-cap indexed, unreadable skipped (root/Windows-aware), manual counts `{1,1,1,1}`, injected virtual documents searchable by kind.
- [x] 3.2 Rebuild equivalence: `sync.ts` `rebuild()` discards the file and rebuilds from source. Tests in `sync.test.ts`: rebuilt index returns the same paths and snippets as incremental for a fixed query set; rebuild after corruption restores search with no cross-project rows.

## 4. Port assembly and isolation

- [x] 4.1 `packages/devweft/src/knowledge/index.ts`: `createKnowledgeIndex` assembling the port (`search`, `sync`, `rebuild`, `close`); lazy per-project open; construction options (`dataRoot`, `projectRoot`, `trigram`, `documents`, `redactor`, `onCorrupt`); imports other modules only via their `index.ts`. Tests in `knowledge.test.ts`: every `knowledge-index` scenario has a named test (indexed classes searchable by kind, unknown content not indexed, cross-project term not leaked, index file deletion leaves a supplied untouched), plus `reason: 'task-completed'` accepted (controller trigger deferred to serve wiring — see design.md).

## 5. Validation

- [x] 5.1 `npm run check` green (boundary check + full `node:test` suite); paste the summary line in the report.
- [x] 5.2 `openspec validate m3-01-knowledge-index --strict` green; paste the line in the report.

## 6. Lead architect

- [x] Lead architect reviews, archives and updates status
