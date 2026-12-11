# client-api Specification

## ADDED Requirements

### Requirement: Setup discovery and dashboard endpoints
The loopback API SHALL expose `GET /v1/setup/discovery` (read scope, cached report), `POST /v1/setup/discovery/refresh` (local scope, fresh scan), `GET /v1/dashboard` (read scope) and `POST /v1/providers/:id/test` (local scope, `{ model?, keyId? }` body) through the single `admit()` gate and the shared error envelope, serving discovery and dashboard data from injected controller-side seams and answering 501 when a seam is absent (ADR-018, ADR-041 decision 5; DW-003, DW-005, DW-022).

#### Scenario: Discovery read returns the cached report
- **WHEN** an admitted read principal calls `GET /v1/setup/discovery` after a scan exists
- **THEN** the response is the cached `DiscoveryReport` and no rescan runs

#### Scenario: Refresh is local-only and rescans
- **WHEN** an admitted local principal posts to `/v1/setup/discovery/refresh`
- **THEN** a fresh scan runs and its report is returned; a principal without `local` scope is refused with 403 before any scan

#### Scenario: Dashboard read returns the summary shape
- **WHEN** an admitted read principal calls `GET /v1/dashboard`
- **THEN** the response carries running agents, task counts, provider rows, recent escalations, and free/paid run counts, with unknown values as `null`

#### Scenario: Provider test delegates and validates its body
- **WHEN** an admitted local principal posts a valid body to `/v1/providers/:id/test`
- **THEN** the connection-test seam runs once and its `ConnectionTestResult` is returned; a malformed body is refused with the 400 envelope and no call is made

#### Scenario: Unwired seam answers 501
- **WHEN** a discovery, dashboard or provider-test route is called on a controller built without that seam
- **THEN** the response is the 501 error envelope, never a fabricated report
