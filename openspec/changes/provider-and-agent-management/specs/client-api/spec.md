# client-api Specification

## ADDED Requirements

### Requirement: Provider and agent management routes

The loopback API SHALL expose `GET|POST /v1/providers`, `GET|PUT|DELETE /v1/providers/:id`, `POST /v1/providers/:id/enable|disable`, and the `agents` equivalents, listed under the same admission and error-envelope rules as existing `/v1/` routes. (UF-07, UF-08; DW-005, DW-006, DW-022; ADR-018)

#### Scenario: List returns records over the existing contract

- **WHEN** an admitted client reads `GET /v1/providers`
- **THEN** it receives `{ providers: [...] }` metadata records with no key material, under the loopback-only `/v1/` contract

#### Scenario: Unknown record is a not-found envelope

- **WHEN** a scoped client requests a provider id that does not exist
- **THEN** the API answers the standard `404 not-found` envelope and writes no audit event

### Requirement: Provider mutations require a human principal

Provider enable, create, update and delete SHALL require a human principal at the local CLI/TUI/UI; provider disable requires only `local` scope. Agent create and update SHALL require a human principal (they register an executable); agent enable/disable/delete require `local` scope. Remote or agent principals SHALL be refused before any write. (UF-07, UF-08; DW-022; ADR-018, ADR-041)

#### Scenario: Non-human principal cannot enable a provider

- **WHEN** an agent principal posts to `/v1/providers/:id/enable`
- **THEN** admission answers `403 insufficient-scope` and the provider stays disabled

#### Scenario: Local scope may disable a provider

- **WHEN** a local-scope principal (non-human) posts to `/v1/providers/:id/disable`
- **THEN** the provider is disabled, one audit event is appended, and the next scheduling pass withholds its candidates

#### Scenario: Bad Origin is refused before any mutation

- **WHEN** a request to a mutation route carries a foreign `Origin` header
- **THEN** admission refuses it before the human-principal check and no record changes
