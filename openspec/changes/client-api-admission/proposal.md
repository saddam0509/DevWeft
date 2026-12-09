# Proposal

## Why

The CLI, TUI, web UI and remote clients all reach the controller through one loopback API (ADR-018, ADR-027). The task and provider specs already define their own endpoints, but the cross-cutting contract has no functional spec: admission, versioning, error format, SSE resumption, UI sessions, remote mode and pairing. Without it each module would invent its own.

## What Changes

- **client-api:**
  - HTTP/JSON on `127.0.0.1` only, with one versioned contract and a version check on connect. Commands are `POST`, reads are `GET`.
  - One error envelope for every route.
  - SSE streams use the `events` id, resume with `Last-Event-ID`, and flush headers on open.
  - One admission function runs before every route:
    - `Host` must be DevWeft's own loopback authority.
    - `Origin`, when present, must be DevWeft's own origin.
    - The CLI presents a bearer token from the owner-only token file, compared in constant time.
    - The web UI is bootstrapped by `devweft ui` with a one-time URL token, exchanged for an `HttpOnly; SameSite=Strict` cookie. UI sessions are stored hashed.
  - Every stream passes through the shared redactor.
- **remote-access:**
  - Remote mode is off by default; the listener stays on loopback.
  - Transports: SSH same-port forward, or a private VPN plus an HTTPS proxy. DevWeft bundles neither.
  - `remote.allowedHosts` lists exact hosts. Changes require an `https://` Origin of that host.
  - Pairing codes are issued locally, single use and valid for 5 minutes, and are redeemed for a `__Host-` `Secure` cookie. Remote sessions are stored hashed and expire after 12 h.
  - The bearer token is never accepted from a remote host.
  - Default remote scopes are read and approve/reject gates. Terminal input, settings, accounts, secrets, skill approval and pairing stay local.
  - Revoking a session (one or all) closes its live streams. Remote sessions and their actions are written as events. `doctor` and the UI show the remote state.

## Capabilities

### New Capabilities

- `client-api`: transport, versioning, error envelope, SSE contract, admission, token file, UI session bootstrap.
- `remote-access`: remote mode, allowed hosts, pairing, remote sessions, scopes, revocation, status display.

### Modified Capabilities

- (none). The task and provider endpoints in existing specs keep their behaviour. This change defines the admission and envelope they all run behind.

## Shared contracts

Owned here:

- `admit(request) -> { ok: true, principal: { kind: cli|ui|remote, id }, scopes: Scope[] } | { ok: false, status: 400|401|403|421, code }`. `Scope` is one of `read`, `approve` or `local`. `local` covers everything, is granted only to cli and ui principals on the local host, and is never granted to remote principals.
- Error envelope: `{ "error": { "code": "<kebab-case>", "message": "<redacted text>" } }` with the matching HTTP status.
- Contract version: `GET /v1/version -> { api: "1.x", devweft }`. Clients refuse a major mismatch.
- Every route declares the `Scope` it requires. A route that declares none is refused.

Consumed: `redact()`, `log()`, `Config.get()` and `Platform.paths()` (change `config-platform-logging`), and the `events` table (capability `task-lifecycle`).

## Impact

- Future `Api` and `admit()` module (TECHNICAL-ARCHITECTURE.md §2). Tables `ui_sessions` and `remote_sessions` (§3). The token file in `<config>`. No dependency.
- M0: documentation only.

## Traceability

- PRD: DW-003 (CLI and local web UI), DW-019 (optional remote access), DW-022 (security gates), DW-024 (observability and control).
- ADRs: ADR-018, ADR-027, ADR-031 (no remote settings in config files), ADR-033 (redacted streams), ADR-017 (events id).
- GitHub issue: #3.
- EXECUTION.md scenarios: 8 (human approval gate reachable remotely only with the approve scope), 9 (SSE resume after controller restart).

## Out of scope

The individual feature endpoints (owned by each capability). ACP exposure to editors (deferred, ADR-018). Wider per-device remote grants (a later decision, ADR-027).

## Owner approval required

None.

## Acceptance criteria

1. Admission scenarios cover a bad Host, a foreign Origin, a missing or wrong bearer token, a bearer token arriving via a remote host, a reused one-time UI token, an expired remote session, and a missing scope.
2. Pairing scenarios cover issue, single use, the 5-minute expiry, the 12 h session expiry, and revoke closing streams.
3. An SSE scenario resumes after a controller restart with no gap and no duplicate.
4. The error envelope and `admit()` appear verbatim in design.md, with a route-to-scope table for the existing task and provider endpoints.
5. `openspec validate client-api-admission --strict` passes.
