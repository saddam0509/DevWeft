# ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters

Date: 2026-12-08 | Status: **Accepted** (recorded as proposed while the owner was away; owner ratified 2026-12-08: "Ratify all"; resolves the knowledge-backend part of DW-ADR-011) | Decision owner: DevWeft product owner.

> **Amended 2026-12-09 by [ADR-038](ADR-038-INTEGRATION-FIRST.md)** (integration-first). Where this record conflicts with ADR-038, ADR-038 applies.

## Context

DW-013 requires task-specific context and shared indexes without duplicate work or routine model calls. The architecture's knowledge plane holds project standards, specs, task history, code graph and selective retrieval, with no cross-project leakage and no duplicated indexes. Students need it to work without GPUs, downloads or paid embeddings. Coding agents already search code with their own tools (grep, ripgrep, LSP) inside their checkouts.

## Evidence

- Candidates (GitHub API and READMEs, read 2026-12-08):
  - **XERJ** (Apache-2.0 source, Rust, single binary): BM25, vector and hybrid search, agent memory, MCP server; default embedder lexical and offline, neural embedder opt-in (~90 MB download). Its optional Query-1 model ships only in release binaries built from a private tree with proprietary crates; a build from public source lacks it.
  - **Graphify** (Apache-2.0, Python 3.11.5–3.14 via uv/pipx): code graph from local tree-sitter parsing with no LLM; docs, PDFs and media need a model pass (assistant's model or an API key); installs per assistant as a skill.
  - **TurboVec** (MIT, Rust with Python bindings): a vector index library, not a retrieval service.
  - **WeKnora** (Go): full RAG/agent platform; GitHub reports licence NOASSERTION.
- `node:sqlite` in Node v24.21.0 bundles SQLite 3.53.4 with FTS5 (porter, unicode61 and trigram tokenizers) and R-tree.
- [Knowledge gate](../research/evidence/knowledge_gate.mjs), 2026-12-08, no installs, no network, no model calls, corpus = Python 3.14 standard library (public source, 556 files, 10 MB): 10/10 checks, 4/4 mutants killed (trigram tokenizer, hash-based incremental sync, deletion sync, secrets denylist).
  - Full build 2.6 s; BM25 query p50 5.3 ms, max 9.7 ms.
  - Unchanged re-sync touched 0 files in 0.02 s; one edit re-indexed 1 file; a deleted file left the index.
  - BM25 found `urlsplit`'s defining file with a highlighted snippet; trigram found the fragment `plitResultBy`.
  - `.env` and `.pem` files never indexed; two projects' index files never returned each other's content.
  - Finding: word + trigram indexes together took 92 MB for 10 MB of source (trigram dominates).

## Alternatives

A. **Built-in per-project FTS5 index (BM25) exposed as an MCP tool; optional adapters behind a `KnowledgeIndex` port. Chosen.**
B. XERJ as the default backend. Rejected as default: an extra binary per platform, overlaps the store; good optional adapter for large or mixed corpora and hybrid search.
C. Graphify as the default. Rejected as default: Python toolchain, and non-code passes need model calls; good optional adapter for code-graph questions.
D. Embeddings/vector RAG by default. Rejected: model downloads or paid calls, CPU cost on low-end hardware, re-embedding on every change.
E. No index; agents grep. Rejected alone: fine for code, but specs, decisions and task history need ranked search shared across agents.

## Decision

- **Built-in index:** one SQLite FTS5 file per project, separate from the main store (rebuildable, no contention with the single store writer, ADR-017). Contents: project docs, specs, ADRs, task history and run summaries from the store, and code files.
  - BM25 word index (porter + unicode61) always on; trigram substring index **off by default** (size), enabled per project.
  - Incremental sync by content hash on task completion and on demand; deletions removed.
  - Excluded: secrets patterns (`.env*`, keys, certificates), `.git`, dependency folders, files over 512 KB; `.gitignore` respected (not yet tested).
- **Access:** a `knowledge.search` tool on DevWeft's task-tool MCP server (ADR-018) and in the UI/CLI, always scoped to the task's project. Agents keep their own code search; results are data, never instructions.
- **Optional adapters** behind a `KnowledgeIndex` port, off by default and installed only with the user's approval: XERJ (hybrid/vector, MCP; public-source build or official release with its licence terms shown), Graphify (code graph; non-code passes only on models passing ADR-021 eligibility). TurboVec and WeKnora are not adopted.
- **No cross-project retrieval**, no embeddings and no model calls in the default path.

## Consequences

- Zero-install, offline, fast search on any Tier 1–3 platform; semantic (meaning-based) retrieval only via opt-in adapters.
- Trigram search costs roughly 9× source size; off by default.
- Not verified: `.gitignore` handling, very large repositories (>1 GB), non-English text, ranking quality against agent needs, XERJ and Graphify adapters (parked: installs need approval).

## Reversal

The index is a rebuildable file behind the `KnowledgeIndex` port; replacing or adding a backend does not touch the store, scheduler or MCP tool contract.
