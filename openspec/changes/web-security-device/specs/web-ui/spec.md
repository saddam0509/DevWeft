# Spec Delta: web-ui

## ADDED Requirements

### Requirement: Settings Security shows remote-access state and policy

Settings SHALL open a Security section (a real Settings-area tab, eyebrow `SETTINGS / SECURITY`, no in-section strip) showing remote-access state from `GET /v1/remote/access` (off by default, never public) and a read-only policy summary (spend, sandbox, approval), with explicit loading/failure/not-admitted states. (DW-019, DW-023; ADR-027, ADR-018, ADR-019)

#### Scenario: Remote state off by default
- **WHEN** an admitted user opens Settings › Security
- **THEN** remote mode, allowed hosts and the paired-device list render from the route (off with no hosts), and the policy summary shows the configured spend policy, sandbox level and approval default

#### Scenario: Unadmitted or remote session is refused
- **WHEN** the access route answers 403 (`insufficient-scope` / not-admitted)
- **THEN** the Security section shows the not-admitted state directing to `devweft ui`, renders no pairing or revoke control, and sends no mutation

### Requirement: Pairing code has a one-time lifecycle in the UI

"Create pairing code" SHALL send exactly one `POST /v1/remote/pairing` and show the issued code with an expiry countdown; the code SHALL leave the DOM on expiry, on Close, and on unmount, SHALL never be written to storage, logs or a URL, and a refusal SHALL show the server message with nothing shown. (DW-019, DW-022; ADR-027, ADR-018)

#### Scenario: Code shows with countdown, then is removed at expiry
- **WHEN** a scoped user creates a pairing code and the expiry passes
- **THEN** the code and countdown are visible before expiry and the code text is absent from the DOM after expiry

#### Scenario: Code removed on close
- **WHEN** a user closes the issued-code panel before expiry
- **THEN** the code text leaves the DOM immediately and cannot be re-shown without issuing a new code

#### Scenario: Issuance refusal shows the server message
- **WHEN** `POST /v1/remote/pairing` answers an error envelope
- **THEN** the view shows that message, shows no code, and focus stays usable

### Requirement: Paired devices revoke with confirmation

The Security section SHALL list paired sessions by hash prefix and expiry and SHALL send exactly one `POST /v1/remote/revoke` only after a confirmation naming the session; success refetches the list, failure shows the server message verbatim. (DW-019; ADR-027, ADR-018)

#### Scenario: Revoke confirms then sends one request
- **WHEN** a scoped user activates Revoke on a session row and confirms
- **THEN** a confirmation naming the session prefix is shown first, confirming sends exactly one revoke for that `idHash`, and the refreshed list no longer shows it

#### Scenario: Unscoped session sees no revoke control
- **WHEN** the session lacks `local` scope
- **THEN** no revoke or create-pairing control is rendered and no mutation is sent

### Requirement: Settings Device shows sourced readings and worker recommendation

The Device section — a real tab of the Settings area in the shell's single area tab strip, eyebrow `SETTINGS / DEVICE` — SHALL render `GET /v1/device` readings — CPU, RAM, GPU/VRAM, disk — with sample age, the recommended worker count and its reasons; a reading with no value SHALL render `--`, never a guess. The Refresh/Retry control SHALL be content-width and left-aligned, never full-width. (DW-016; ADR-023, ADR-019)

#### Scenario: Readings render with unknowns as --
- **WHEN** an admitted user opens Settings › Device and the snapshot returns null-valued readings
- **THEN** each unknown reading shows `--` beside its source, known readings show value plus age, and the worker recommendation with reasons renders

#### Scenario: Device failure is explicit, not blank
- **WHEN** `GET /v1/device` fails at the network level or with an error envelope
- **THEN** the Device section shows the classified failure with a retry control, never a blank panel

### Requirement: Settings Local models recommends only fitting eligible models

The Local models section (a real Settings-area tab, eyebrow `SETTINGS / LOCAL MODELS`) SHALL render the `GET /v1/local-models` table (model, fit, quantisation, context, tools, why); recommended only when it fits and is worker-eligible; no auto-install; text-only guidance requiring owner approval. (DW-018, DW-016; ADR-021, ADR-023, ADR-019)

#### Scenario: Recommended row requires fit and eligibility
- **WHEN** the route returns a fitting eligible model and a does-not-fit model
- **THEN** only the fitting eligible model is marked recommended, the other shows its fit and required memory, and neither carries an install control

#### Scenario: No stated sizes is an honest empty recommendation state
- **WHEN** no candidate states params/quantisation numbers wide enough to estimate
- **THEN** the table shows the explicit no-recommendation state with the text-only install guidance and no invented fit

#### Scenario: No local-access model remains
- **WHEN** the route returns no rows because no candidate has local access (gateway routes and non-local candidates excluded server-side)
- **THEN** the section shows "No local models found. Install one with your local server (for example Ollama or LM Studio), then it appears here." instead of an empty table, with the text-only install guidance below

### Requirement: Local-models route is read-only behind admission

The API SHALL expose `GET /v1/local-models` at read scope through the injected seam (501 unwired, 503 failing, no write/download). The serve seam SHALL list only locally runnable models: gateway-route candidates excluded, included only on overlay `access: 'local'` evidence — by marker, never provider name. (DW-018; ADR-018, ADR-021)

#### Scenario: Unwired seam answers 501
- **WHEN** an admitted read-scope client requests the route with no seam wired
- **THEN** the response is the 501 error envelope and no state changes

#### Scenario: Unadmitted request is refused before the seam
- **WHEN** a request without a valid session hits the route
- **THEN** admission refuses with the error envelope and the seam is never called

#### Scenario: Gateway routes and non-local candidates are excluded
- **WHEN** the handler's candidates include a gateway-route alias, an api-key-access candidate and a local-access candidate
- **THEN** the route lists only the local-access candidate and no other row
