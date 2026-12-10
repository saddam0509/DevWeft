# client-api Specification

## MODIFIED Requirements

### Requirement: Host must be DevWeft's loopback authority
Admission SHALL require the `Host` header to be DevWeft's own loopback authority — or, when remote mode is on, an exact allowed remote host (ADR-027) — and SHALL refuse any other `Host` with status 421 (403 for an unlisted host while remote mode is on) (ADR-018, ADR-027; DW-022).

#### Scenario: Foreign Host refused
- **WHEN** a request arrives with a `Host` that is not DevWeft's loopback authority
- **THEN** admission returns `{ ok: false, status: 421, code: "bad-host" }` in the error envelope and the handler does not run

#### Scenario: Own loopback Host admitted
- **WHEN** a request arrives with DevWeft's own loopback `Host`
- **THEN** the Host check passes

### Requirement: Origin must be DevWeft's own origin
When `Origin` is present it SHALL be DevWeft's own origin — or, on an allowed remote host, `https://<that exact host>` — otherwise admission refuses with 403; cookie-authenticated mutations additionally require DevWeft's own `Origin` (the remote https origin while remote) (ADR-018, ADR-027; DW-022).

#### Scenario: Foreign Origin refused
- **WHEN** a request carries an `Origin` that is not DevWeft's own origin
- **THEN** admission returns `{ ok: false, status: 403, code: "bad-origin" }` and the handler does not run

#### Scenario: Cookie mutation without own Origin refused
- **WHEN** a cookie-authenticated mutation arrives with a missing or foreign `Origin`
- **THEN** admission refuses it with 403 and no state changes

### Requirement: CLI bearer token
The CLI SHALL present a bearer token read from the owner-only token file under `<config>`, compared in constant time; a missing or wrong token refuses admission with 401. The bearer token SHALL never be accepted through a remote host, even when correct (ADR-018, ADR-027; DW-003, DW-022).

#### Scenario: Missing bearer token refused
- **WHEN** a CLI request arrives without a bearer token
- **THEN** admission returns `{ ok: false, status: 401, code: "unauthenticated" }`

#### Scenario: Wrong bearer token refused
- **WHEN** a CLI request presents a bearer token that does not match the token file
- **THEN** admission returns 401 with the error envelope and the handler does not run

#### Scenario: Correct bearer token admitted as cli principal
- **WHEN** a CLI request presents the token-file bearer token from the local host
- **THEN** admission returns a `cli` principal with the `local` scope

### Requirement: Local scope is local-only
The `local` scope SHALL cover everything, be granted only to `cli` and `ui` principals on the local host, and never be granted to a remote principal; a request lacking its route's scope is refused with 403 (ADR-018, ADR-027; DW-022).

#### Scenario: Missing scope refused
- **WHEN** an admitted principal lacks the `Scope` its route requires
- **THEN** admission returns `{ ok: false, status: 403, code: "insufficient-scope" }` and no state changes

#### Scenario: Remote principal never receives local scope
- **WHEN** admission evaluates a remote principal for a `local`-scoped route
- **THEN** the principal's scopes do not include `local` and the route is refused with 403

## ADDED Requirements

### Requirement: Remote session cookie admission
A `__Host-dw_remote` cookie SHALL admit a `remote` principal only on its allowed remote host, from a live hashed `remote_sessions` row within 12 h of creation; on any other host, or when expired or revoked, admission refuses with 401 (ADR-027; DW-019, DW-022).

#### Scenario: Remote cookie useless on loopback host
- **WHEN** a remote session cookie is presented with a loopback `Host`
- **THEN** admission refuses it with 401 and the handler does not run

#### Scenario: Revoked remote session refused
- **WHEN** a revoked remote session cookie is presented on its allowed host
- **THEN** admission refuses it with 401 and the handler does not run
