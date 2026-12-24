## ADDED Requirements

### Requirement: Router management routes

The API SHALL serve `/v1/router/sources`, `/v1/router/sources/{id}` (enable, priority, consent, connect by key id), `/v1/router/order`, `/v1/router/test/{id}`, `/v1/router/explain`, `/v1/router/usage` and `/v1/router/endpoint` behind the existing admission gate. Changes SHALL need local scope; key attachment a human principal. (DW-024; ADR-018, ADR-045)

#### Scenario: Read-only session lists sources

- **WHEN** a read-scoped session calls `GET /v1/router/sources`
- **THEN** it receives every source with status, consent need, limits and usage, and no key value or key id

#### Scenario: Endpoint info never leaks the token to read scope

- **WHEN** a read-scoped session calls `GET /v1/router/endpoint`
- **THEN** it receives the base URL and port but not the router token; a local-scope human session receives the token
