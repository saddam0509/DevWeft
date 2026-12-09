# Design

## Context

See proposal.md for motivation. This design owns only the cross-cutting client contract: transport, versioning, the error envelope, SSE resumption, admission, UI sessions, remote mode and pairing (ADR-018, ADR-027). Feature endpoints stay owned by their capabilities (`task-lifecycle`, `provider-catalogue`, ...). M0 is documentation only; no code is written by this change.

Constraints: loopback HTTP/JSON + SSE (ADR-018); `events` table id is the SSE id, AUTOINCREMENT and never reused (ADR-017); one shared redactor applied before anything is sent to a client stream (ADR-033); no remote-access settings in any config file (ADR-031). Platform differences (ADR-023): none for the HTTP contract itself; the owner-only token file relies on OS file permissions (mode `0600` on Linux/macOS; ACL-restricted on Windows) — see Risks.

## Goals / Non-Goals

**Goals:**

- One admission function and one error envelope in front of every route, with scope declared per route.
- Deterministic, testable admission outcomes (status + code) for every failure the proposal lists.
- SSE resumption with no gap and no duplicate across a controller restart, via the durable `events` id.

**Non-Goals:**

- The feature endpoints themselves (owned by each capability; listed here only for scope).
- ACP exposure to editors (deferred, ADR-018).
- Wider per-device remote grants (a later decision, ADR-027).

## Shared contracts

Copied verbatim from proposal.md; this design does not change them.

- `admit(request) -> { ok: true, principal: { kind: cli|ui|remote, id }, scopes: Scope[] } | { ok: false, status: 400|401|403|421, code }`. `Scope` is one of `read`, `approve` or `local`. `local` covers everything, is granted only to cli and ui principals on the local host, and is never granted to remote principals.
- Error envelope: `{ "error": { "code": "<kebab-case>", "message": "<redacted text>" } }` with the matching HTTP status.
- Contract version: `GET /v1/version -> { api: "1.x", devweft }`. Clients refuse a major mismatch.
- Every route declares the `Scope` it requires. A route that declares none is refused.

Consumed contracts (referenced by name only, owned elsewhere): `redact()`, `log()`, `Config.get()` and `Platform.paths()` (change `config-platform-logging`), and the `events` table (capability `task-lifecycle`). Future `Api` and `admit()` module (TECHNICAL-ARCHITECTURE.md §2); tables `ui_sessions` and `remote_sessions` (§3); the token file in `<config>`.

## Decisions

### One admission function before every route

`admit()` is the only entry check: Host (421 on mismatch) → Origin (403) → credential (bearer token for `cli`, session cookie for `ui`/`remote`; 401 on failure) → scope for the route (403, and refusal when the route declares none). Rationale: a single fail-closed gate means no route can forget admission, and every failure maps to one status + kebab-case code in the shared envelope. Alternative considered — per-route middleware — rejected: it drifts, and a route that forgets its middleware is silently open.

### Credential handling

- CLI bearer token: read from the owner-only token file in `<config>`, compared in constant time, never accepted from a remote host (ADR-027).
- UI session: `devweft ui` prints a one-time URL token; exchange sets an `HttpOnly; SameSite=Strict` cookie. Only a SHA-256 hash is stored (`ui_sessions`), so sessions survive controller restarts (ADR-018).
- Remote session: pairing code issued locally, single-use, 5-minute validity, redeemed for a `__Host-` `Secure` `HttpOnly` `SameSite=Strict` cookie; hash stored in `remote_sessions`, 12 h expiry (ADR-027).

### Scope model

`Scope` is `read | approve | local`. `local` covers everything and is granted only to `cli`/`ui` principals on the local host — never to `remote`. Remote defaults are `read` + `approve`; terminal input, settings, accounts, secrets, skill approval and pairing require `local`. Every route declares its required scope; a route declaring none is refused before its handler runs.

### Route-to-scope table

Existing task and provider endpoints, listed from `openspec/specs/task-lifecycle/spec.md` and `openspec/specs/provider-catalogue/spec.md` (behaviour unchanged; this change adds only admission + envelope). “Task endpoints” are as specified there (POST commands, GET reads, SSE progress); provider reads are the three GET endpoints it names.

| Route | Capability | Required scope |
|---|---|---|
| `GET /v1/version` | client-api (this change) | `read` |
| Task endpoints — GET reads (status, list) | task-lifecycle | `read` |
| Task endpoints — POST commands (plan, checkout, resume, checkpoint, …) | task-lifecycle | `local` |
| Task endpoints — POST human approval gate (approve-merge / approve-reject) | task-lifecycle | `approve` |
| Task endpoints — SSE progress stream | task-lifecycle | `read` |
| `GET /api/catalogue` | provider-catalogue | `read` |
| `GET /api/overlay` | provider-catalogue | `read` |
| `GET /api/models` | provider-catalogue | `read` |

Notes: `approve` is the remote-reachable gate scope (EXECUTION.md scenario 8); `local` commands stay local-only. MCP task tools (`task_complete`, `checkpoint`) are not HTTP routes and are not admitted here — they keep their fencing-token check (ADR-014, ADR-018).

### SSE resumption

Stream `id` = `events` table id (AUTOINCREMENT, never reused, ADR-017). Clients resume with `Last-Event-ID`; the controller replays events with id greater than the cursor, then tails live. Headers are flushed on stream open so a client knows the stream is established before events flow. Every payload passes through `redact()` (ADR-033) before sending, and the cursor is durable in the client, so a controller restart yields no gap and no duplicate (EXECUTION.md scenario 9).

### Remote access

Listener stays on `127.0.0.1`; remote mode is off by default. Supported transports are documented only — SSH same-port forward, or a private mesh VPN plus an HTTPS proxy restricted to that network; DevWeft bundles neither (ADR-027). `remote.allowedHosts` holds exact host names; remote mutations require an `https://` Origin of that host. Remote principals get `read` + `approve` only. Local revocation (one or all) closes live streams immediately; sessions and their actions are written as events. `doctor` and the UI show remote state. Remote settings and pairing state never live in config files (ADR-031).

### Versioning and errors

One versioned contract; `GET /v1/version` returns `{ api: "1.x", devweft }` and clients refuse a major mismatch on connect (ADR-018). Every error, from admission or any handler, uses the single envelope with a kebab-case `code` and redacted `message` — there is no per-route error shape. Status mapping fixed by the shared contract: 400 malformed, 401 unauthenticated, 403 forbidden (including insufficient scope), 421 bad Host.

## Risks / Trade-offs

- [Token file permissions differ by OS] → Linux/macOS: write `0600`, verify on read. Windows: restrict ACL to the current user; where that cannot be confirmed, regenerate the token rather than admit (ADR-023).
- [DNS rebinding / Host spoofing against loopback] → mitigated by the exact own-authority Host check (421) and own-Origin checks; never trust the socket peer alone.
- [Cookie-authenticated CSRF] → `SameSite=Strict` plus own-Origin required on every mutation (ADR-018); remote mutations additionally require the `https://` allowed-host Origin.
- [Pairing-code brute force within 5 minutes] → codes are high-entropy, single-use, and issued only locally; failed redemptions are rate-limited by the single-use/expiry design and logged as events.
- [SSE replay after long offline gaps] → replay is by durable event id, so correctness does not depend on the client staying connected; very large backlogs replay in id order without duplication.

## Migration Plan

Not applicable — documentation only (M0). No listener, route or client exists yet; the future `Api`/`admit()` module implements this contract from scratch behind ADR-018/ADR-027. Rollback is removing this change's artifacts.

## Open Questions

- **Refinement — `421` vs ADR-018 wording:** ADR-018 says “Host must be own loopback authority” without naming a status; the proposal fixes `421` for bad Host. Recorded here; no spec change needed unless the lead architect wants an ADR amendment. (Status-quo: proposal wins.)
- **ADR conflict — version endpoint admission:** `GET /v1/version` must be callable before a client knows whether to trust the contract, yet every route runs admission. Whether version discovery is admitted with `read` scope only, or as a pre-admission probe that still passes the Host check, is left to implementation provided the Host check and envelope still apply; specs assume `read`.
- **Terminal input route not yet specified:** the proposal lists “terminal input” as local-only, but no owning capability spec names its route yet. The route-to-scope table therefore has no terminal-input row; add it when its spec lands. No scope decision changes.
- **Route prefix (lead architect):** `provider-catalogue` names `/api/catalogue`, `/api/overlay`, `/api/models`, while this change fixes `/v1/version`. The M1 API change must put every route under one versioned prefix (`/v1/`) and amend `provider-catalogue` by a MODIFIED delta; until then the table lists the routes as the living specs name them.
