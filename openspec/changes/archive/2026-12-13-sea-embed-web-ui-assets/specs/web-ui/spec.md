# web-ui Specification Delta

## MODIFIED Requirements

### Requirement: Built assets served only when present
The controller SHALL serve the built web UI only when a complete asset set is present: the on-disk dist directory when configured and containing `index.html`, or — in the packaged single executable — the web UI assets embedded at build time. When neither source is present, non-API paths SHALL keep the existing 404 error-envelope behaviour. An explicitly configured on-disk dist SHALL take precedence over embedded assets. (DW-003; ADR-019)

#### Scenario: Built UI loads at the origin
- **WHEN** the dist directory exists and an admitted browser loads `/`
- **THEN** it receives `index.html` and the hashed assets it references

#### Scenario: No build, no change
- **WHEN** the dist directory is absent and an admitted client requests `/`
- **THEN** it receives the existing 404 error envelope, unchanged from API-only behaviour

#### Scenario: Packaged UI loads at the origin from embedded assets
- **WHEN** the controller runs in the packaged single executable, no on-disk dist is configured, and an admitted browser loads `/`
- **THEN** it receives the embedded `index.html` and the hashed assets it references, with no dist directory required beside the binary

#### Scenario: Configured dist wins over embedded assets
- **WHEN** an explicit on-disk dist directory is configured and embedded assets are also present
- **THEN** the on-disk dist is served and the embedded set is not consulted

## ADDED Requirements

### Requirement: Embedded assets carry the static-serving guarantees
Embedded web UI assets SHALL be served under exactly the same guarantees as on-disk assets: the consumed `admit()` gate at read scope before any byte is revealed, the strict CSP on every response, GET/HEAD only, the SPA fallback for extensionless paths, the immutable caching of hashed assets and no-cache for `index.html`, and refusal of any path that would escape the embedded set. (DW-003; DW-022; ADR-018; ADR-019)

#### Scenario: Unadmitted browser is refused embedded content
- **WHEN** a browser without a valid session requests `/` or an embedded asset path from the packaged executable
- **THEN** admission refuses with the error envelope and no asset bytes are served

#### Scenario: Embedded responses carry the strict CSP
- **WHEN** any embedded static response is inspected on the packaged executable
- **THEN** its Content-Security-Policy contains `default-src 'self'`, `script-src 'self'`, `connect-src 'self'` and `frame-ancestors 'none'`, with no `unsafe-inline` or `unsafe-eval`

#### Scenario: Path escaping the embedded set is refused
- **WHEN** a request path escapes the embedded asset set (e.g. encoded `..` segments) against the packaged executable
- **THEN** the controller refuses with the 404 error envelope and serves no bytes

#### Scenario: Missing embedded asset keeps the envelope
- **WHEN** an admitted client requests an asset path with a filename extension that is not in the embedded set
- **THEN** it receives the 404 error envelope, while an extensionless path still receives the embedded `index.html` shell

### Requirement: Source mode is unchanged by embedding
Source and npm runs SHALL serve the on-disk dist exactly as before and SHALL NOT require, consult, or fail on the absence of embedded assets; embedding is active only inside the packaged single executable. (DW-003; ADR-019; ADR-020)

#### Scenario: npm mode without a dist still answers the envelope
- **WHEN** the controller runs under npm with no dist directory present
- **THEN** `GET /` returns the existing 404 error envelope and startup is unaffected

#### Scenario: Packaged without assets does not break startup
- **WHEN** the packaged executable carries no embedded web assets and starts `serve`
- **THEN** it binds its listener and answers the authenticated API normally, with static serving disabled
