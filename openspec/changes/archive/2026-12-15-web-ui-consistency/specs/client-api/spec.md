# Spec Delta: client-api

## Purpose

One shared contract for paginated lists and global search, consumed identically by the Web UI and the TUI (UF-05, UF-09, UF-14).

## ADDED Requirements

### Requirement: Paginated list contract

Every list endpoint SHALL accept `?limit=` and `?offset=` with its existing filters and return `{ rows, total }` (`total` = filtered count before slicing), replacing its current named-key envelope — a breaking change landed atomically with every in-repo client (Web UI, TUI host adapters, CLI commands). Default limit is 25, maximum 100 (larger values clamp to 100); malformed values are refused in the error envelope. (UF-05; DW-003; ADR-018).

#### Scenario: Page slice and total agree
- **WHEN** a read client requests `GET /v1/tasks?project=p&limit=2&offset=2` for a project with 5 tasks
- **THEN** the response carries 2 rows and `total: 5`, and offset 4 returns 1 row with `total: 5`

#### Scenario: Offset past the end returns an empty page
- **WHEN** a client requests an offset at or beyond the filtered total
- **THEN** the endpoint returns an empty `rows` array with the true `total`, never an error and never the last page's rows

#### Scenario: Malformed paging is refused
- **WHEN** `limit` or `offset` is negative or non-numeric
- **THEN** the request is refused with the standard error envelope and no rows are returned

#### Scenario: Existing filters compose with paging
- **WHEN** a client combines an existing filter (task state, skill status) with `limit`/`offset`
- **THEN** `total` counts only filtered rows and pages slice the filtered set

#### Scenario: Limit above the maximum clamps
- **WHEN** a client requests `limit=500`
- **THEN** the endpoint serves at most 100 rows (clamped, no error) and `total` still reports the full filtered count

#### Scenario: No paging params returns the default page
- **WHEN** a client omits `limit` and `offset`
- **THEN** the endpoint returns the first 25 rows with the true `total`

### Requirement: Global search endpoint

The system SHALL expose `GET /v1/search?q=&project=&limit=` (read scope, admitted) returning grouped, project-scoped, case-insensitive results for tasks, specs/changes, files, agents and providers; the default limit is 20 and the maximum 50 per kind (larger values clamp); an absent seam answers 501 for that kind, never fabricated rows. (UF-09; DW-003, DW-013; ADR-018, ADR-025).

#### Scenario: One query returns every kind
- **WHEN** an admitted read client searches a term present in a task title and a provider name
- **THEN** the response groups both hits under `tasks` and `providers` with per-kind counts

#### Scenario: Search never crosses projects
- **WHEN** the same term exists in two projects' files
- **THEN** only the requested project's files are returned

#### Scenario: Empty query is refused, not a full dump
- **WHEN** `q` is empty or whitespace
- **THEN** the request is refused in the error envelope

#### Scenario: Markup in snippets stays data
- **WHEN** a file snippet contains HTML-like text
- **THEN** it is returned as a plain string value for inert rendering by every client

#### Scenario: Search limit defaults and clamps
- **WHEN** a client omits `limit`, or requests `limit=100`
- **THEN** each kind group carries at most 20 results by default and at most 50 when clamped, with no error
