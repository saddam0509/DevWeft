## MODIFIED Requirements

### Requirement: UI session bootstrap
`devweft ui` SHALL bootstrap the web UI with a one-time URL token exchanged for an `HttpOnly; SameSite=Strict` cookie; the token is single-use and UI sessions are stored hashed in the durable store (no sidecar database file) so they survive controller restarts (ADR-017, ADR-018; DW-003).

#### Scenario: One-time token exchanged for cookie
- **WHEN** the browser presents a fresh one-time UI token from `devweft ui`
- **THEN** it receives an `HttpOnly; SameSite=Strict` session cookie and a hashed `ui_sessions` row is stored

#### Scenario: Reused one-time token refused
- **WHEN** an already-exchanged one-time UI token is presented again
- **THEN** admission refuses it with 401 and no session is created

#### Scenario: UI session survives controller restart
- **WHEN** the controller restarts and the browser presents its existing UI session cookie
- **THEN** admission admits it from the hashed stored session without a new bootstrap
