## ADDED Requirements

### Requirement: Router management routes

The API SHALL serve the `/v1/router/*` management routes (sources, one source, order, test, explain, usage, endpoint, endpoint token, token rotation) behind the existing admission gate. Changes SHALL need local scope; key attachment, consent, token reveal and token rotation SHALL also need a human principal. (DW-024; ADR-018, ADR-045)

#### Scenario: Read-only session lists sources

- **WHEN** a read-scoped session calls `GET /v1/router/sources`
- **THEN** it receives every source with status, consent need, limits and usage, and no key value or key id

#### Scenario: Endpoint info never leaks the token to read scope

- **WHEN** a read-scoped session calls `GET /v1/router/endpoint`
- **THEN** it receives the base URL, port, running state and a masked token but not the router token; only a local-scope human session receives the token, from `GET /v1/router/endpoint/token`

#### Scenario: Remote session cannot attach a key or accept terms

- **WHEN** a remote or read-only session sends `PUT /v1/router/sources/{id}` with a key id, an account id or consent
- **THEN** the change is refused and nothing is stored

#### Scenario: Endpoint reports why the router is off

- **WHEN** the router is turned off or its port is busy
- **THEN** `GET /v1/router/endpoint` reports `running: false` with a readable reason, and the controller keeps serving
