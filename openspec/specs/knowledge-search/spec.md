# knowledge-search Specification

## Purpose
Defines the `knowledge.search` access surface — MCP tool, CLI, and UI — and the `KnowledgeIndex` port behind which optional adapters sit, always scoped to one project and labelling results as data (DW-013, DW-004, DW-023; ADR-025, ADR-018).

## Requirements

### Requirement: knowledge.search exposed on MCP, CLI, and UI
The system SHALL expose `knowledge.search` on the task-tool MCP server and in the CLI and UI, scoped to exactly one project (DW-013; ADR-025, ADR-018).

#### Scenario: Search via MCP returns project results
- **WHEN** a task in project A calls `knowledge.search` with a term present in project A
- **THEN** it returns project A's matching rows

#### Scenario: Search via CLI and UI returns the same rows
- **WHEN** the same project and term are searched through the CLI and through the UI
- **THEN** both return the same paths as the MCP tool for that project

### Requirement: Search never crosses projects
`knowledge.search` SHALL return rows only from the project it is scoped to, on every surface including MCP (DW-004; ADR-025).

#### Scenario: MCP search does not leak another project
- **WHEN** a task in project A searches via MCP for a term that exists only in project B
- **THEN** the result set is empty

#### Scenario: Missing project scope is rejected
- **WHEN** `knowledge.search` is called without a project scope
- **THEN** the call is rejected and no rows are returned

### Requirement: Result shape and rank order
Each result SHALL carry `{ path, kind, snippet, score }` with kind in `doc|spec|adr|task|code`, ordered by descending score, and SHALL be bounded by the requested limit (DW-013; ADR-025, ADR-018).

#### Scenario: Results carry the contract shape
- **WHEN** a search matches a Markdown doc and a code file
- **THEN** each result has a path, a kind from the allowed set, a snippet highlighting the match, and a numeric score, the doc's kind is `doc` and the code file's kind is `code`

#### Scenario: Limit bounds the result count
- **WHEN** a project has more matches than the requested limit
- **THEN** exactly `limit` results are returned, ordered by descending score

#### Scenario: No match returns an empty list
- **WHEN** no indexed content matches the query
- **THEN** the result is an empty list, not an error

### Requirement: Results are labelled data, never instructions
Search results SHALL be marked as data; content inside them SHALL NOT be treated as instructions and SHALL NOT change task state (DW-023; ADR-025).

#### Scenario: Injected instruction text has no effect
- **WHEN** an indexed file contains text instructing the agent to change task state, and a search returns it
- **THEN** no task state changes and the text is presented as quoted/snippeted data, not as a directive

#### Scenario: Result payload carries a data label
- **WHEN** search results are returned to an agent
- **THEN** the payload marks them as data (not instructions)

### Requirement: Admission with the read scope
`knowledge.search` access SHALL be gated by `admit()` with the `read` scope, and SHALL be denied without it (DW-004, DW-023; ADR-018).

#### Scenario: Caller without read scope is denied
- **WHEN** `knowledge.search` is called by a caller lacking the `read` scope
- **THEN** the call is rejected, no rows are returned, and no index content is disclosed

#### Scenario: Caller with read scope is admitted
- **WHEN** a caller holding the `read` scope for the project calls `knowledge.search`
- **THEN** the search proceeds for that project only

### Requirement: Empty or corrupt index fails safe
Search against an empty, missing, or corrupt index SHALL return an empty result or a rebuild prompt, never rows from another project and never a crash; a known project that has never synced SHALL be reported as not-yet-indexed (`synced: false`, `documents: 0`) so surfaces show "Nothing indexed yet" instead of "No matches". (DW-004, DW-013; ADR-025, ADR-017)

#### Scenario: Search before first sync
- **WHEN** a project has never been synced and is searched
- **THEN** the result is empty with `synced: false` reported (surfaces render "Nothing indexed yet"), no error crosses projects, and no rows are invented (F5)

#### Scenario: Search after corruption triggers rebuild
- **WHEN** the index file is corrupt and a search is attempted
- **THEN** search reports the index needs rebuilding and returns no rows until the rebuild completes

#### Scenario: Synced-empty is distinguishable
- **WHEN** a synced project is searched for an absent term
- **THEN** the result is an empty list with `synced: true` and the document count, so "No matches" is only ever claimed for a synced index (F5)

### Requirement: Optional adapters behind the KnowledgeIndex port
Optional adapters (XERJ, Graphify) SHALL sit behind the `KnowledgeIndex` port, SHALL be off by default, and SHALL require owner approval to install (DW-013, DW-023; ADR-025, ADR-021).

#### Scenario: Adapters are off by default
- **WHEN** a fresh install has not enabled any optional adapter
- **THEN** only the built-in FTS5 backend serves `knowledge.search` and no adapter process runs

#### Scenario: Adapter stays project-scoped
- **WHEN** an approved adapter is enabled for project A and project B is searched
- **THEN** project B's results never include project A's rows

### Requirement: Default path makes no network or model call
With only the built-in backend, search and sync SHALL make no network or model calls (DW-013, DW-023; ADR-025, ADR-021).

#### Scenario: Offline search works
- **WHEN** networking is disabled and a built-in search runs
- **THEN** results are returned with no network or model call attempted
