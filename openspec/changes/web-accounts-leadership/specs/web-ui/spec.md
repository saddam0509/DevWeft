## ADDED Requirements

### Requirement: Providers Accounts tab over accounts and quota
The Providers area SHALL include an Accounts tab listing accounts from `GET /v1/accounts` joined with `GET /v1/quota` by id (provider, account id, signed-in/paused status with reason, quota with local reset time and UTC tooltip, source, verified age) with Sign in, Sign out, Pause and Clear pause actions, an Add-account form that never takes secrets, and explicit loading, empty, stale and error states. (DW-006, DW-024; ADR-018, ADR-019)

#### Scenario: Accounts render with quota
- **WHEN** accounts and quota return rows
- **THEN** each account shows provider, status, and quota (reported figure, paused reset in local time with a UTC tooltip, or an honest unknown reason), never a guessed number

#### Scenario: Empty, error and denied states
- **WHEN** the list is empty, the request fails, or the controller answers 403
- **THEN** the view shows contextual empty copy, the server message with retry, or "Needs local access" respectively

### Requirement: Architect leadership section
Agents › Workers SHALL show the current holder, epoch, state and acquired time, next candidate, last probe and last handover refusal (`—` "not reported" when the API provides none), and a Leadership history table (epoch, holder, from→to, time, reason) from the stored leadership events. (DW-007, DW-010, DW-024; ADR-018, ADR-019)

#### Scenario: Lease and history render honestly
- **WHEN** leadership data loads
- **THEN** holder, epoch, state and acquired time show, missing fields read `—` with "not reported", and history rows render as inert text

### Requirement: Choose architects editor
The Architect section SHALL offer an ordered editor over the saved architect candidates (move up/down buttons, add/remove) with candidates from `GET /v1/models` and the roles preview, a confirmation explaining the change takes effect at the next handover, and one save through `POST /v1/projects/:id/leadership`; refusals show the server message with the draft kept. (DW-007, DW-010; ADR-018)

#### Scenario: Reorder is keyboard-operable and confirmed
- **WHEN** a user moves a candidate up or down, adds or removes one, and confirms
- **THEN** the draft reflects button-only reorder, confirmation names the next-handover effect, and exactly one leadership POST is sent

#### Scenario: Save refusal keeps the draft
- **WHEN** the leadership POST is refused
- **THEN** the server message is shown verbatim and the edited order remains, unsaved

### Requirement: Leadership read carries lease times and history
`GET /v1/projects/:id/leadership` SHALL additionally return `acquiredAt`, `renewedAt` and a bounded newest-first `history` derived from stored `leadership.*` events, as additive fields only (see the `client-api` delta for the bounded-history contract). (DW-007, DW-010; ADR-018)

#### Scenario: Extended read is additive
- **WHEN** an admitted client reads leadership for a project with a lease
- **THEN** the response carries the existing fields plus acquired/renewed times and history entries, unchanged otherwise
