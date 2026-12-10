# client-api Specification

## MODIFIED Requirements

### Requirement: Contract version endpoint
The system SHALL expose `GET /v1/version` returning `{ api: "1.x", devweft }` so clients can detect contract and product versions before any other call (ADR-018; DW-003).

#### Scenario: Version endpoint response
- **WHEN** a client calls `GET /v1/version`
- **THEN** it receives JSON with `api` (1.x.y form) and `devweft` fields, where `devweft` is the package `VERSION` (the same value the CLI and MCP `serverInfo` report)

### Requirement: UI session bootstrap
`devweft ui` SHALL bootstrap the web UI with a fresh one-time URL token minted per call by the authenticated local-only bootstrap route, exchanged for an `HttpOnly; SameSite=Strict` cookie; the token is single-use and UI sessions are stored hashed in the durable store (no sidecar database file) so they survive controller restarts (ADR-017, ADR-018; DW-003).

#### Scenario: One-time token exchanged for cookie
- **WHEN** the browser presents a fresh one-time UI token from `devweft ui`
- **THEN** it receives an `HttpOnly; SameSite=Strict` session cookie and a hashed `ui_sessions` row is stored

#### Scenario: Reused one-time token refused
- **WHEN** an already-exchanged one-time UI token is presented again
- **THEN** admission refuses it with 401 and no session is created

#### Scenario: UI session survives controller restart
- **WHEN** the controller restarts and the browser presents its existing UI session cookie
- **THEN** admission admits it from the hashed stored session without a new bootstrap

#### Scenario: Spent bootstrap link shows a guidance page
- **WHEN** a spent or invalid one-time UI token is presented to `GET /ui`
- **THEN** the response is a small HTML page (strict CSP, no script) telling the user to run `devweft ui` again, not the JSON error envelope

#### Scenario: Bootstrap mint requires local admission
- **WHEN** a principal without the `local` scope requests a fresh UI bootstrap token
- **THEN** the request is refused and no token is minted

## ADDED Requirements

### Requirement: Project registry endpoints
The system SHALL expose `GET /v1/projects` (read scope), `POST /v1/projects` `{id, repositoryPath, targetBranch?}` and `DELETE /v1/projects/:id` (both local scope), returning and registering stored project rows through the standard envelope; removal SHALL be refused while the project has non-terminal tasks. (ADR-017, ADR-018; DW-009)

#### Scenario: Registered project is listed
- **WHEN** a local principal registers a project and a client lists projects
- **THEN** the response carries the stored id, repository path, target branch and creation time

#### Scenario: Non-git path refused
- **WHEN** registration names a path that does not exist or is not a git work tree
- **THEN** the request is refused with the error envelope and no project row is stored

#### Scenario: Removal with live tasks refused
- **WHEN** a removal names a project with a non-terminal task
- **THEN** the request is refused and the project row remains
