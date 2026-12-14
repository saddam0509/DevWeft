## ADDED Requirements

### Requirement: Leadership is configured through the controller by a human
Per-project leadership configuration SHALL be read through `GET /v1/projects/:id/leadership` and changed only through `POST /v1/projects/:id/leadership` by a local human principal; `devweft leader show|set|auto` SHALL use these routes and never open the store (ADR-017, ADR-018; DW-007).

#### Scenario: Human sets named candidates
- **WHEN** a human runs `devweft leader set --project p1 A B`
- **THEN** the stored configuration for `p1` lists `A` then `B`, and a leadership event is recorded

#### Scenario: Non-human principal cannot change leadership
- **WHEN** an agent or remote principal posts to `/v1/projects/p1/leadership`
- **THEN** the request is refused and the stored configuration is unchanged

#### Scenario: Leader CLI without a controller
- **WHEN** `devweft leader show` runs while no controller is running
- **THEN** it reports the controller unreachable without opening the store

### Requirement: Leadership read carries lease times
The leadership read SHALL additionally return `acquiredAt` and `renewedAt` from the lease row (`null` when no lease exists) as additive fields: no existing field is renamed or removed, and the read scope, admission and error envelopes are unchanged. (DW-007, DW-010; ADR-017, ADR-018)

#### Scenario: Extended read is additive
- **WHEN** an admitted client reads leadership for a project with a lease
- **THEN** the response carries the existing fields plus `acquiredAt` and `renewedAt`, unchanged otherwise

### Requirement: Leadership history is bounded and newest-first
The leadership read SHALL return a `history` array derived only from stored `leadership.*` events (`leadership.acquired`, `leadership.transferred`, `leadership.vacant`), newest first, default 20 entries with an optional `?limit` hard-capped at 50. Each entry carries `{ at, event, holder, epoch, reason }` read defensively from the event payload; raw payloads and credentials never ride along. (DW-007, DW-010; ADR-017, ADR-018)

#### Scenario: History is bounded newest-first
- **WHEN** an admitted read-scope client calls `GET /v1/projects/:id/leadership` for a project with more than 20 stored leadership events
- **THEN** `history` carries the 20 newest events first, each `{ at, event, holder, epoch, reason }`; `?limit=500` returns at most 50, and an invalid limit falls back to 20
