# knowledge-index Specification

## Purpose
Defines the built-in per-project SQLite FTS5 knowledge index: what it contains, what it excludes, how it stays incrementally in sync, and how it is rebuilt and isolated per project (DW-013, DW-004, DW-023; ADR-025, ADR-017).

## Requirements

### Requirement: One rebuildable index file per project
The system SHALL store one SQLite FTS5 index file per project, separate from the durable store, containing only that project's rows (DW-013, DW-004; ADR-025, ADR-017).

#### Scenario: Index lives apart from the store
- **WHEN** a project has knowledge indexed
- **THEN** the index is in its own file under that project's data directory and deleting it does not affect the main store

#### Scenario: Corrupt index file is detected
- **WHEN** the index file fails its integrity check on open
- **THEN** it is treated as empty, reported, and rebuilt from source before any search

### Requirement: Indexed content classes
The system SHALL index project documentation, specs, ADRs, task history, run summaries, and code files (DW-013; ADR-025).

#### Scenario: Indexed classes are searchable
- **WHEN** a doc, a spec, an ADR, a task record, a run summary, and a code file each contain a unique term
- **THEN** a search for that term returns a result of the corresponding kind

#### Scenario: Unknown content is not indexed
- **WHEN** a file matches no indexed class
- **THEN** it is not added to the index

### Requirement: BM25 word index always on, trigram opt-in
The system SHALL always maintain a BM25 word index (porter + unicode61) and SHALL maintain a trigram substring index only when enabled for that project (DW-013; ADR-025).

#### Scenario: Word search without trigram
- **WHEN** trigram is disabled for a project
- **THEN** whole-word BM25 queries return ranked results and no trigram table exists for that project

#### Scenario: Trigram finds a substring fragment
- **WHEN** trigram is enabled and a query is a mid-identifier fragment
- **THEN** the file containing that fragment is returned

### Requirement: Incremental sync by content hash
Sync SHALL compare each candidate file's content hash with the stored hash and SHALL re-index only added or changed files (DW-013; ADR-025).

#### Scenario: Unchanged files are skipped
- **WHEN** sync runs over a tree with no edits since the last sync
- **THEN** it reports zero added, zero updated, and zero removed, and leaves every row untouched

#### Scenario: One edit re-indexes one file
- **WHEN** one indexed file's content changes and sync runs
- **THEN** exactly that file is re-indexed, the sync counts are `updated: 1`, and the new term is searchable

#### Scenario: New file is added
- **WHEN** a new indexable file appears and sync runs
- **THEN** it reports `added: 1` and the file is searchable

### Requirement: Deletions leave the index
Sync SHALL remove from the index every file that no longer exists or is no longer indexable (DW-013; ADR-025).

#### Scenario: Deleted file leaves the index
- **WHEN** an indexed file is deleted and sync runs
- **THEN** the sync reports it as removed and its unique term no longer returns it

#### Scenario: Newly excluded file leaves the index
- **WHEN** a file becomes excluded (for example it grows secret-named or exceeds the size cap) and sync runs
- **THEN** its row is removed and it is counted as removed, not skipped

### Requirement: Secrets are never indexed
The system SHALL exclude secret patterns (`.env*`, private keys, certificates) from indexing and SHALL NOT store their content in the index (DW-023; ADR-025).

#### Scenario: Secret-pattern files are excluded
- **WHEN** a project contains `.env`, a `.pem`, and a `.key` file holding unique markers and sync runs
- **THEN** none of their markers are found by search and their paths are counted as skipped

### Requirement: Repository-noise exclusions
The system SHALL exclude `.git`, dependency folders, and files ignored by `.gitignore` (DW-023, DW-013; ADR-025).

#### Scenario: .git and dependency folders are excluded
- **WHEN** sync runs over a tree containing `.git/` objects and a `node_modules/` tree with unique markers
- **THEN** those markers return no results and their paths are counted as skipped

#### Scenario: Gitignored files are excluded
- **WHEN** a file matches a `.gitignore` pattern and sync runs
- **THEN** it is not indexed and its unique term returns no result

### Requirement: Oversize files are skipped
The system SHALL NOT index any file larger than 512 KB and SHALL count it as skipped (DW-013, DW-023; ADR-025).

#### Scenario: File over the cap is skipped
- **WHEN** sync encounters a file larger than 512 KB containing a unique marker
- **THEN** the marker returns no result and the file is counted as skipped

#### Scenario: File at the cap is indexed
- **WHEN** a file is exactly 512 KB of indexable content
- **THEN** it is indexed and its marker is searchable

### Requirement: Permission errors are reported, not fatal
Sync SHALL skip files it cannot read, report them, and complete the remaining files (DW-023; ADR-025).

#### Scenario: Unreadable file is skipped
- **WHEN** an indexable file has no read permission for the sync process
- **THEN** sync completes, counts that file as skipped, and indexes the remaining files

### Requirement: Sync triggers and counts
Sync SHALL run on project registration, on task completion, and on demand, and SHALL report `{ added, updated, removed, skipped }` counts; each sync SHALL record a durable last-sync marker in the index file so `synced`/`documentCount` can be reported honestly. Registration and completion syncs run in the controller process and are best-effort: a sync failure is recorded (`knowledge.sync-failed`) and never fails registration or completion. (DW-013; ADR-025)

#### Scenario: Manual sync returns counts
- **WHEN** a manual sync is requested after one addition, one edit, one deletion, and one oversize file
- **THEN** the result counts are `added: 1, updated: 1, removed: 1, skipped: 1`

#### Scenario: Registration indexes the project
- **WHEN** a project is registered with serve (add or startup seed) and its README/code contain a word
- **THEN** a search for that word returns the file without any manual sync, and the index reports synced with a positive document count (F5)

#### Scenario: Task completion triggers sync
- **WHEN** a task completes in a project
- **THEN** that project's index is synced with reason `task-completed` before the task is reported complete, and newly committed words become searchable (F5)

#### Scenario: Sync failure never breaks registration
- **WHEN** the registration sync throws (unreadable tree, index error)
- **THEN** the project is still registered, a `knowledge.sync-failed` event is recorded, and search fails safe to empty (F5)

### Requirement: Rebuild from scratch is equivalent
A rebuild SHALL discard the index file and rebuild it from source, producing the same searchable content as incremental sync (DW-013; ADR-025, ADR-017).

#### Scenario: Rebuild matches incremental result
- **WHEN** a project is rebuilt from scratch and also built by incremental sync
- **THEN** both indexes return the same paths and snippets for a fixed set of queries

#### Scenario: Rebuild after corruption recovers search
- **WHEN** the index file is corrupt and a rebuild is requested
- **THEN** search returns the project's content again and no rows from any other project appear

### Requirement: Per-project isolation
Each project's index SHALL contain only that project's content and SHALL never return another project's rows (DW-004; ADR-025).

#### Scenario: Cross-project term is not leaked
- **WHEN** a unique term exists only in project B and project A is searched for it
- **THEN** the result set is empty

### Requirement: No embeddings or model calls in the default path
The built-in index path SHALL make no model calls and SHALL use no embeddings (DW-013, DW-023; ADR-025, ADR-021).

#### Scenario: Default path makes no model call
- **WHEN** sync and search run with the default built-in backend
- **THEN** no network or model call is made, verifiable by running with networking disabled

### Requirement: Research imports join the indexed content classes

The system SHALL index imported Markdown, text and CSV research artefacts for their project; an imported image SHALL be stored as an artefact without OCR and SHALL NOT be text-indexed. (DW-013, DW-026; ADR-025; LX-04)

#### Scenario: Text and CSV imports are searchable

- **WHEN** a Markdown note, a text file and a CSV file with unique markers are imported into one project
- **THEN** each marker returns its artefact in that project's search

#### Scenario: Image import is stored without OCR

- **WHEN** an image with embedded text is imported
- **THEN** the image is stored as a retrievable artefact, its embedded text returns no text-search result, and no OCR is run

#### Scenario: PDF and URL imports wait for a supported parser

- **WHEN** a PDF or a URL is offered for import before a supported parser exists
- **THEN** the import is refused with the reason, and nothing is stored or indexed

### Requirement: Every import carries provenance and verification labels

Each research import SHALL record its source, date, confidence, assumptions and verification state — exactly one of `unverified`, `learner-verified` or `tool-verified` — shown with the artefact wherever it is listed or cited. (DW-013, DW-026; ADR-025; LX-04)

#### Scenario: Labels travel with the artefact

- **WHEN** a note imported with source, date, confidence and assumptions is later listed in search results
- **THEN** its labels and verification state are shown with it, and an `unverified` state is never displayed as verified

#### Scenario: Verification state changes only on verification

- **WHEN** the state is `unverified` and no learner or tool verification has run
- **THEN** the state stays `unverified` through re-indexing and restart

### Requirement: Research indexing is local only

Research artefacts SHALL be indexed only by the built-in local index; no artefact content SHALL be sent to a remote index or embedding service by default. (DW-023, DW-026; ADR-025, ADR-035; LX-04)

#### Scenario: No remote indexing by default

- **WHEN** a research import completes and indexing runs with networking disabled
- **THEN** the artefact is searchable locally and no network request was made

### Requirement: Unsafe or oversized imports are rejected before indexing

An import whose file is oversized, executable, matches a secret pattern, or escapes the project SHALL be rejected with the reason before storage or indexing, and no partial artefact SHALL remain. (DW-023, DW-026; ADR-025; QA-04)

#### Scenario: Unsafe import leaves nothing behind

- **WHEN** an executable or secret-pattern file is offered for import
- **THEN** the import is refused with the reason, no artefact is stored, and its marker returns no search result
