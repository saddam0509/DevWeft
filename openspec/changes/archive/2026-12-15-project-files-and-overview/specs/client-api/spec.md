# Spec Delta: client-api

## MODIFIED Requirements

### Requirement: Setup discovery and dashboard endpoints
The loopback API SHALL expose `GET /v1/setup/discovery` (read, cached), `POST /v1/setup/discovery/refresh` (local), `GET /v1/dashboard` (read) and `POST /v1/providers/:id/test` (local) behind `admit()` with the shared envelope, 501 when a seam is absent; the dashboard SHALL additionally carry an additive server-computed `overview` (review age, first-pass, utilisation, quota headroom, integrations, trend), null when unsourced, never duplicating `taskCounts`. (ADR-018; DW-003, UF-10, UF-14)

#### Scenario: Discovery read returns the cached report
- **WHEN** an admitted read principal calls `GET /v1/setup/discovery` after a scan exists
- **THEN** the response is the cached `DiscoveryReport` and no rescan runs

#### Scenario: Refresh is local-only and rescans
- **WHEN** an admitted local principal posts to `/v1/setup/discovery/refresh`
- **THEN** a fresh scan runs and its report is returned; a principal without `local` scope is refused with 403 before any scan

#### Scenario: Dashboard read returns the summary shape
- **WHEN** an admitted read principal calls `GET /v1/dashboard`
- **THEN** the response carries running agents, task counts, provider rows, recent escalations, and free/paid run counts, with unknown values as `null`

#### Scenario: Overview KPIs come from stored controller data
- **WHEN** an admitted read principal calls `GET /v1/dashboard`
- **THEN** `overview.reviewQueue.oldestAgeMs` is the age of the longest-waiting `awaiting-review` task (null when empty), `overview.firstPassRate` carries `{passed, decided}` counts from recorded review verdicts (null when none), `overview.workerUtilisation` carries the active leased/running count and the live capacity or null (the tile stays visible either way), `overview.freeQuotaHeadroom` lists free-eligible accounts with reported remaining or null, and `overview.integrations` counts today's merges with a 14-day trend

#### Scenario: Unknown KPI stays null, never guessed
- **WHEN** no review verdict, capacity probe, quota reader, or integration record exists for a KPI
- **THEN** that field is `null` (or carries null members) and no zero, percent, or trend is fabricated

#### Scenario: Provider test delegates and validates its body
- **WHEN** an admitted local principal posts a valid body to `/v1/providers/:id/test`
- **THEN** the connection-test seam runs once and its `ConnectionTestResult` is returned; a malformed body is refused with the 400 envelope and no call is made

#### Scenario: Unwired seam answers 501
- **WHEN** a discovery, dashboard or provider-test route is called on a controller built without that seam
- **THEN** the response is the 501 error envelope, never a fabricated report

## ADDED Requirements

### Requirement: Project files endpoints are local-scope and confined
The API SHALL expose `GET /v1/projects/:id/files`, `GET /v1/projects/:id/files/preview?path=` and `POST /v1/projects/:id/files/open` behind `admit()` at LOCAL scope through the shared error envelope, honouring the `project-files` capability bounds: `git ls-files` membership, keyset pagination, root containment, text-only capped redacted preview, and no mutation of any file or project row beyond the audited editor spawn. (UF-12; DW-003, DW-004, DW-023; ADR-017, ADR-018)

#### Scenario: Files read is local-scope
- **WHEN** an admitted local principal lists files and previews a text file
- **THEN** both answer 200 with the envelope shapes, and the project work tree is byte-identical afterwards

#### Scenario: Remote principal never receives file content
- **WHEN** a remote principal (read scope, local stripped by admission) calls either files GET
- **THEN** the request is refused with 403 before any listing or read, and no path or content is returned

#### Scenario: Open is local-scope too
- **WHEN** a read-only or remote principal posts to `/files/open`
- **THEN** the request is refused with 403 and no process is spawned
