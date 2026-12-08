# ADR-018 — IPC and adapter protocol: loopback HTTP/JSON + SSE; MCP for agents and tools

Date: 2026-12-08 | Status: **Accepted** (resolves the IPC and adapter-protocol part of DW-ADR-009; frontend remains open) | Decision owner: DevWeft product owner.

## Context

The single-writer controller (ADR-016, ADR-017) must be driven by the CLI/TUI, the local web UI (DW-003) and external scripts, and must expose task tools to workers and consume tool, browser and knowledge adapters. Requirements: cross-platform (Windows included), loopback by default with remote access opt-in (DW-019, SKILLS-AND-SECURITY.md), resumable live progress after client drops and controller restarts, no unauthenticated terminal exposure.

## Evidence

- Ordewell (pinned, ADR-014) drives its daemon from CLI, TUI and desktop over HTTP + WebSocket on `127.0.0.1` (`packages/web/server/daemon.ts`, `app.ts`). One admission function (`security/admission.ts`) gates HTTP and upgrades: random 32-byte bearer token in a private file (`writePrivateFile`, random temp name + atomic rename), `Host` must be its own loopback authority (DNS-rebinding guard), any `Origin` refused because it has no browser client. On Windows the token file gets no explicit mode (`POSIX_MODES` false) and relies on profile-directory ACLs.
- [Gate test](../research/evidence/ipc_gate.mjs), 2026-12-08, Node v24.21.0, Linux, no dependencies: 17/17 checks — no/wrong token 401; bearer admitted; rebound `Host` 403; foreign `Origin` 403, own origin admitted; one-time bootstrap sets `HttpOnly; SameSite=Strict` cookie, cookie admitted, token not reusable; cookie POST without own `Origin` 403, with it 201; SSE replays only events after `Last-Event-ID`; SSE refused without credential; CLI stream receives live event; UI session cookie still admitted after controller `SIGKILL` and restart; resume returns exactly the missing event after the restart (`node:sqlite` event table); not reachable on the LAN address. 8/8 mutants killed (host, origin, one-time, CSRF, resume, header flush, in-memory session, bind address). Amended 2026-12-08 after the ADR-019 browser gate.
- Real-browser check (ADR-019 gate, Chromium): bootstrap, `HttpOnly` cookie, same-origin POST with the browser's own `Origin`, live SSE and `EventSource` auto-resume after controller `SIGKILL` all worked under a strict CSP.
- Finding: in-memory UI sessions strand open tabs after a controller restart; sessions must persist.
- Finding: Node buffers response headers until the first write, so an SSE stream with nothing to replay never opens for the client and live events are missed. `flushHeaders()` after `writeHead` is required; a mutant guards it.

## Alternatives

A. **Loopback HTTP/JSON for commands and queries, SSE for events. Chosen.** One transport for browser, CLI and any-language scripts; same on all OSes; Ordewell's admission pattern reused.
B. JSON-RPC over Unix socket / Windows named pipe. OS-level access control, but the browser still needs HTTP: two transports. Rejected.
C. gRPC. Browser needs a proxy (grpc-web). Rejected.
D. tRPC. Couples external callers to TypeScript. Rejected.
E. MCP as the primary client API. Designed for model–tool calls, not UI event streams. Rejected as primary; used for agents and tools below.
F. WebSocket for events. Kept for a later interactive terminal attach only if approved; SSE resumes natively with `Last-Event-ID`.

## Decision

- **Clients → controller:** HTTP/JSON on `127.0.0.1` (ephemeral or configured port) with one versioned, typed contract and a version/contract check on connect. Commands are `POST`; reads are `GET`; live progress is SSE whose `id` is the event-table id (ADR-017, `AUTOINCREMENT`, never reused) so clients resume with `Last-Event-ID`. Headers flushed on stream open.
- **Admission (one function for every route):** `Host` must be own loopback authority; `Origin`, when present, must be DevWeft's own loopback origin; CLI/scripts present a bearer token read from a private per-user file (constant-time compare); the web UI is served from the same origin and bootstrapped by `devweft ui` with a one-time URL token exchanged for an `HttpOnly; SameSite=Strict` session cookie, stored only as a SHA-256 hash in the store so it survives controller restarts; cookie-authenticated mutations require own `Origin`. Static UI assets are served behind the same admission with a strict CSP (ADR-019).
- **Agents → controller:** MCP via Ordewell's task-tool server (ADR-014).
- **Controller → tools, browsers, knowledge services:** DevWeft is an MCP client (stdio for local servers, HTTP for services), behind capability policy and security gating. ACP-speaking agents are reached through Ordewell's ACP connector; exposing DevWeft as an ACP agent to editors is deferred.
- Remote access (DW-019) is a separate later decision; nothing binds beyond loopback by default.

## Consequences

- One admission path to audit; a browser cannot reach the API cross-site or by DNS rebinding.
- Token file permissions on Windows need an explicit ACL check before release.
- Not verified: Windows and macOS, browsers other than Chromium, session expiry and revocation, proxies or antivirus that buffer event streams, throughput with many clients, current ACP and MCP spec versions.

## Reversal

Transport sits behind the controller's API layer: a named-pipe/socket JSON-RPC transport or WebSocket stream can be added alongside without changing the store or scheduler.
