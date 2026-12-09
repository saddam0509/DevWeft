# Design: M1-07 Loopback API module

## Context

Implements the `client-api` capability and the `task-lifecycle` "Loopback HTTP/JSON and SSE task endpoints" requirement as the `api` module of `packages/devweft` (ADR-029), over `node:http` on `127.0.0.1` (ADR-018). The archived `2026-12-09-client-api-admission` design fixed the shared contracts (admission order, error envelope, version endpoint, SSE resumption, scope model, route table) and left open questions; this design settles each one it touches and records the reuse of the Point 1 gate `docs/research/evidence/ipc_gate.mjs` (16/16, 7/7 mutants on this machine). Task M1-07, GitHub #23.

## Goals / Non-Goals

**Goals:**

- One `admit()` admission function before every route: Host (421) → Origin (403) → credential (401) → scope (403, incl. route-declares-none refusal), emitting the single error envelope.
- Bearer-token file (owner-only, 0600, constant-time compare) for `cli` principals; one-time UI token exchanged for an `HttpOnly; SameSite=Strict` cookie, sessions stored hashed in the store so they survive restarts.
- `GET /v1/version`; read-only task endpoints backed by the store; SSE from the events table resumed by `Last-Event-ID` with flushed headers and redacted payloads.
- Write endpoints behind an injected handler interface (no controller import); every behaviour proven against a real server on an ephemeral loopback port.

**Non-Goals:**

- Remote access / pairing / remote sessions (M7, ADR-027): local mode only.
- Web-UI static assets and CSP serving (M5); the bootstrap exchange exists, the page does not.
- `devweft ui` printing the one-time URL, CLI commands, controller wiring (M1-11).
- Provider catalogue endpoints (M2): only their prefix is amended here.
- Importing the controller module (M1-06, built in parallel).

## Shared contracts (owned here)

Module port is `packages/devweft/src/api/index.ts` (ADR-029). Other modules import only that file. Node built-ins only (`node:http`, `node:fs`, `node:crypto`); erasable TypeScript; relative imports with `.ts`; other modules only via their `index.ts` (`store`, `log`).

- `Scope = 'read' | 'approve' | 'local'`; `local` covers every scope and is granted only to `cli`/`ui` principals on the local host, never to `remote` (M7).
- `Principal = { kind: 'cli' | 'ui' | 'remote', id: string }`.
- `admit(request, route) -> AdmitResult`: `{ ok: true, principal, scopes } | { ok: false, status, code }`. `request` is the gate's own shape `{ method, headers: { host?, origin?, authorization?, cookie? }, path }`; `route` is `{ scope?: Scope }` — a route declaring no scope is refused before its handler runs. Status mapping is fixed: 400 malformed (`bad-request`), 401 unauthenticated, 403 forbidden (`bad-origin` / `insufficient-scope` / `ui-origin-required` / `no-scope-declared`), 421 `bad-host`. This settles the archived design's first open question: the proposal wins, `421` for bad Host.
- `createApiServer(options) -> ApiServer` (`listen()`, `close()`, `address()`): options `{ store, tokenFile, redactor?, now?, uiBootstrapToken?, devweftVersion?, apiVersion?, host?, port? (default 0 ephemeral), handlers? }`. The server binds `127.0.0.1` only; `listen()` resolves with the bound address so tests and M1-11 learn the port.
- Error envelope: `{ "error": { "code": "<kebab-case>", "message": "<redacted text>" } }` with the matching HTTP status; the redactor runs over every message before sending.
- `GET /v1/version -> { api: "1.x.y", devweft }`, admitted with `read` scope through the same gate (settles the archived second open question: discovery passes the Host check and credential like every route, then needs `read`; the gate's own `api`/`devweft` version constants are injectable for tests).
- `requireBearerToken(tokenFile) -> string`: reads the token file if present (trimmed, non-empty); otherwise generates 32 random bytes (base64url), creates parent dirs 0700, writes the file 0600, then reads it back to prove contents. On POSIX a pre-existing file with a wider mode is tightened to 0600; refusals raise `ApiError` (`bad-token-file`). Windows relies on profile-directory ACLs (ADR-018 evidence; ADR-023).
- UiSessionStore (internal): `ui_sessions(id_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL)` in the same store file, created by the api module over `node:sqlite` behind the port — the store module is not edited (files-allowed scope); only the SHA-256 hash of the session id is stored, so a leaked database reveals no usable session. `createUiBootstrapToken` (internal state on the server options): `devweft ui` (M1-11) mints a one-time token; `GET /ui?t=<token>` exchanges it once for the cookie (303 to `/`, `dw_session=<id>; HttpOnly; SameSite=Strict; Path=/`); reuse is refused 401 `bootstrap-token-reused`.
- `TaskCommandHandler` (injected, controller-owned later): `handleCommand(req: { method: 'POST', path, principal, scopes, body }) -> { status, body }`. Routes: `POST /v1/tasks` (create/plan) and `POST /v1/tasks/:id/commands` (generic command dispatch). When no handler is injected the routes return 501 `not-implemented` in the envelope — never a silent success.

## Decisions

### D1. One admission gate before every route (ADR-018)

`admit()` is the only entry check, mirroring the gate's `admit(req, url)` (ipc_gate.mjs:42-56) and the archived design's decision:

1. **Host** — must equal DevWeft's own loopback authority for the bound port (`127.0.0.1:<port>`, `localhost:<port>`, `[::1]:<port>`); anything else returns 421 `bad-host`. The gate compares the header (including port) exactly; so do we (the gate's `hosts` set, ipc_gate.mjs:25).
2. **Origin** — when present must be DevWeft's own origin (`http://<authority>` for any admitted authority); a foreign Origin returns 403 `bad-origin` — even with a valid bearer token (the gate refuses foreign Origin before credentials, ipc_gate.mjs:45).
3. **Credential** — `Authorization: Bearer <t>` compared in constant time against the token file (`crypto.timingSafeEqual` with a length guard, gate-proven `eq` at ipc_gate.mjs:40) → `cli` principal with `local` scope. Else `dw_session` cookie looked up by SHA-256 hash in `ui_sessions` → `ui` principal with `local` scope. Else 401 `unauthenticated`.
4. **Cookie mutation CSRF** — a cookie-authenticated non-GET without DevWeft's own Origin returns 403 `ui-origin-required` (the gate's csrf check, ipc_gate.mjs:52). Bearer-authenticated mutations are exempt (no ambient credential).
5. **Scope** — the route's declared scope must be covered by the principal's scopes (`local` covers all); a route declaring none is refused 403 `no-scope-declared` before its handler runs (living-spec scenario).

`admit()` is a pure function of (request, route, credential state), exported for unit tests; the HTTP handler calls it before dispatching, and on failure writes the envelope and returns without running the handler. The one-time bootstrap path (`/ui`) is not a routed API route: `admit()` itself is bypassed there (the gate does the same, ipc_gate.mjs:46), but its Host and Origin checks still run first, and the exchange is its own one-time credential check.

### D2. Token file: create-if-absent, 0600, constant-time compare (ADR-018)

- `requireBearerToken` creates the file when absent: parent directories 0700, file 0600, contents 32 random bytes base64url, then reads back and returns the trimmed value. Existing files are read (trimmed); an empty or unreadable file raises `ApiError` rather than admitting blindly.
- On POSIX the existing file's mode is checked and tightened to 0600 when wider. On Windows mode-setting is skipped (profile ACLs, ADR-018 evidence).
- The token is never logged and never returned by any route; the redactor is given the token as a registered secret so an error message echoing it is redacted.
- Comparison uses `timingSafeEqual` on equal-length buffers after a length check (length is not secret-dependent in practice here; the gate's `eq` shape).

### D3. UI sessions hashed in the store (ADR-018)

- Session ids are 32 random bytes base64url; only `SHA-256(id)` hex is stored (`ui_sessions.id_hash`), with `created_at` from the injected clock. Lookup hashes the presented id and compares — a hash lookup leaks nothing about the secret (gate comment, ipc_gate.mjs:27), and rows survive controller restarts (gate scenario `cookie-survives-controller-restart`).
- The table lives in the same database file as the store, opened by the api module over `node:sqlite` with `CREATE TABLE IF NOT EXISTS` (the gate's table shape, ipc_gate.mjs:22). The store module is untouched (not in files-allowed); a later task fine with touching the store can fold this into a store migration.
- One-time bootstrap: the server holds the current unused token (injected via options by M1-11's `devweft ui`, or minted by the server and handed to the caller for printing). Presenting it at `GET /ui?t=…` consumes it (single-use in memory — the gate's `unused` variable, ipc_gate.mjs:39,64), stores a hashed session, and replies 303 `Location: /` with `Set-Cookie: dw_session=<id>; HttpOnly; SameSite=Strict; Path=/`. Presenting a consumed or wrong token returns 401 `bootstrap-token-reused` / `unauthenticated` in the envelope, creating no session.

### D4. Routes (task-lifecycle + client-api table)

Every route declares its scope; admission runs first (D1). "Task endpoints" routes from the living specs:

| Route | Scope | Backing |
|---|---|---|
| `GET /v1/version` | `read` | `{ api, devweft }` constants |
| `GET /v1/tasks?project=<id>` | `read` | `store.listTasks(projectId)` |
| `GET /v1/tasks/:id` | `read` | `store.getTask(id)` + live lease (`status`, `leaseToken`, `expiry`, `attempt`) — the living "Task status via GET" scenario shape |
| `GET /v1/events` (SSE) | `read` | store events table (D5) |
| `POST /v1/tasks` | `local` | injected `TaskCommandHandler`; 501 without one |
| `POST /v1/tasks/:id/commands` | `local` | injected `TaskCommandHandler`; 501 without one |
| `POST /v1/tasks/:id/approve-merge` / `approve-reject` | `approve` | injected `TaskCommandHandler`; 501 without one |

`GET /v1/tasks/:id` for an unknown id returns 404 `not-found` in the envelope (the gate's 404 shape, promoted to the envelope per ADR-018). `GET /v1/tasks` without `?project=` returns 400 `bad-request` (the store's list is project-scoped by design). Malformed JSON bodies return 400 `bad-request`; unknown paths 404 `not-found`; a known path with the wrong method 405 `method-not-allowed` — all in the envelope.

Reads are backed by the store port only. The provider catalogue routes (`/v1/catalogue`, `/v1/overlay`, `/v1/models`) are **not** registered in M1-07 (M2 owns them); the prefix amendment is spec-only in this change (settles the archived fourth open question for the catalogue; the terminal-input row is still unspecified by any capability and is deferred until its spec lands — the archived design's third open question, untouched here).

### D5. SSE: durable id resume, flushed headers, redacted payloads (ADR-017, ADR-018, ADR-033)

- Stream path `GET /v1/events`, `Content-Type: text/event-stream`, `Cache-Control: no-store`. `flushHeaders()` immediately after `writeHead` (Node buffers headers until the first write — the gate's flush mutant, ipc_gate.mjs:84).
- Replay and subscribe in one synchronous step (the gate's pattern, ipc_gate.mjs:86-88): read `store.listEvents({ afterId: Last-Event-ID })`, write each as `id: <n>\ndata: <json>\n\n`, then tail by polling the store every ~50 ms for events after the last sent id. Polling keeps one synchronous store connection (ADR-017 single writer) and avoids a second `node:sqlite` reader; a subscriber registry would need cross-connection notification the store port does not offer. The poll is stopped when the response closes; the interval is `unref()`'d so a forgotten stream never keeps the process alive.
- Every payload is redacted through the injected redactor (default `createRedactor()` from the `log` port, with the bearer token registered as a secret) before `data:` is written. The SSE data JSON is the stored event `{ id, projectId, taskId, kind, actor, payload, createdAt }`.
- Invalid `Last-Event-ID` (non-integer or negative) returns 400 `bad-request`; a missing header starts at 0. Resume after restart has no gap or duplicate because ids are AUTOINCREMENT and never reused (store port, ADR-017) — the gate's resume-after-kill scenario shape.

### D6. Error envelope everywhere (ADR-018)

Every failure — admission refusal, unknown route, malformed body, handler error, unexpected throw — is written as `{ error: { code, message } }` with the matching status, and the message passes through the redactor. Handler-thrown errors map by their `code`/`status` fields when present; otherwise 500 `internal`. The gate's bare-text refusals (`res.end('host')`, ipc_gate.mjs:61) are deliberately not ported: ADR-018 mandates the envelope and the living spec's "no route-specific error shape" scenario governs.

### D7. Loopback-only bind (ADR-018, ADR-027 local mode)

The server listens on `127.0.0.1` only (the gate's default bind, ipc_gate.mjs:101; the `bind` mutant to `0.0.0.0` guards it). The configured port defaults to 0 (ephemeral) so tests never collide; M1-11 passes the configured port. Remote principals, pairing and `remote.allowedHosts` are M7: in local mode `admit()` never grants scopes to a non-local principal, and no route accepts a remote Host (any non-loopback authority fails the Host check with 421).

## Platform differences (ADR-023)

- Token file 0600 enforcement is POSIX-only; on Windows the file relies on the user profile directory ACLs (ADR-018 evidence). The module creates parent directories with mode 0700 where the OS honours it.
- `127.0.0.1` binding and the Host/Origin checks are OS-independent; `[::1]` is admitted as an authority for consistency with the gate, though the listener itself binds IPv4 loopback.
- SSE header flushing behaves identically on Linux/macOS/Windows Node 24; verified on Linux here (gate-verified), not on Windows/macOS.

## Deferred to later tasks (scenarios not covered here)

1. Remote principals, pairing redemption, `remote_sessions`, revoke-closes-streams (M7, ADR-027; `client-api` "Local scope is local-only" remote scenario deferred — in local mode no remote principal exists to evaluate).
2. Web-UI static assets, CSP headers, the `/` page (M5, ADR-019): `GET /` returns 404 in the envelope here.
3. `devweft ui` printing the one-time URL and CLI token display (M1-11): the server accepts the token via options and exposes `mintUiBootstrapToken()` for its caller.
4. Controller-owned write behaviour behind the injected handler (M1-11 wiring; the handler itself is M1-06).
5. Provider catalogue read endpoints (M2): prefix amended in `provider-catalogue`, routes not registered.
6. Client-side major-version refusal (the client checks `GET /v1/version` and refuses mismatch): the endpoint is served and tested; the refusing clients are the CLI/UI (M1-11/M5).
7. Terminal-input route (archived design open question 3): no capability spec names it yet; added when its spec lands. No scope decision changes.

## Risks / Trade-offs

- [SSE polling instead of store-tail] → 50 ms poll latency and one list query per tick per stream; fine at M1 scale (a handful of local clients). A store-side change notification can replace polling later without changing the wire contract.
- [`ui_sessions` created by the api module, not a store migration] → schema ownership is split until a later store task folds it in; `CREATE TABLE IF NOT EXISTS` is idempotent, and files-allowed forbids editing the store module here.
- [Token file race on first creation] → two servers racing to create could both write; last write wins and the read-back returns the winner. M1 runs one controller; M1-11 serialises startup.
- [Host check compares including port] → an SSH same-port forward works (the ADR-027 supported case); a different local port is refused — intended (gate-proven).

## Migration Plan

Not applicable: no shipped installation exists. Rollback before M1 ships is deleting the `api` module and this change folder.

## Open questions settled

From the archived `2026-12-09-client-api-admission` design:

- **Q1 `421` vs ADR-018 wording:** the proposal fixes `421` for bad Host; recorded status-quo (proposal wins). Settled: `admit()` returns 421 `bad-host`.
- **Q2 version-endpoint admission:** `GET /v1/version` runs the full gate and requires `read` scope; discovery still passes the Host check and envelope (D1, D4). Settled.
- **Q3 terminal-input route:** still unspecified by any capability; deferred until its spec lands. No scope decision changes (listed under Deferred).
- **Q4 route prefix:** every route in this module lives under `/v1/`; the `provider-catalogue` capability is amended by a MODIFIED delta moving `/api/catalogue|overlay|models` to `/v1/catalogue|overlay|models` (scenarios copied unchanged). Settled — applies the archived design's own direction.

From the archived `2026-12-09-task-lifecycle-controller` design: Q1 events retention was settled by M1-04 (append-only, no deletion in M1); the M1-07 surface consumes that decision unchanged. Q2 (slug allocation), Q3 (`ai/integration` remote policy) and Q4 (no ADR conflict) are not touched by the api module.

## Settled mechanics (moved from the spec deltas at review)

- admission order Host → Origin → credential → scope, with statuses 421/403/401/403 and kebab-case codes `bad-host`, `bad-origin`, `unauthenticated`, `insufficient-scope`, `no-scope-declared`, `ui-origin-required`;
- bearer token file created 0600 under `<config>` (path passed in), compared in constant time; UI sessions stored only as SHA-256 hashes in `ui_sessions` in the store file; one-time bootstrap tokens single-use, exchanged for `HttpOnly; SameSite=Strict` cookies;
- `GET /v1/version` returns `{ api: "1.x.y", devweft }` behind `read` scope; task reads are `GET /v1/tasks` (project-scoped) and `GET /v1/tasks/:id` (status, lease token, expiry, attempt); the SSE stream is `GET /v1/events` with headers flushed on open and `Last-Event-ID` resume;
- write routes delegate to an injected `TaskCommandHandler` and return 501 `not-implemented` without one; every error uses the single envelope with a redacted message;
- the listener binds `127.0.0.1` only; the provider catalogue endpoints' paths move under `/v1/` by spec amendment (endpoints are M2).
