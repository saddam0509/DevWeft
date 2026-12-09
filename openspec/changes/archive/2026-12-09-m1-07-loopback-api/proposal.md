# Proposal

## Why

M1-07 implements the loopback API module (GitHub #23) from the living `client-api` spec and the `task-lifecycle` requirement "Loopback HTTP/JSON and SSE task endpoints" (ADR-018, ADR-027 local mode, DW-003, DW-024): one `admit()` admission function in front of every route, the shared error envelope, `GET /v1/version`, read-only task endpoints backed by the store, an SSE event stream resumed by `Last-Event-ID`, and the one-time UI cookie bootstrap. The archived `client-api-admission` design left four open questions (421 status wording, version-endpoint admission, terminal-input route, provider route prefix); this change settles each for the M1 module without contradicting any accepted ADR.

## What Changes

- New module `packages/devweft/src/api/` (ADR-029 layout): `createApiServer(options)` over `node:http`, bound to `127.0.0.1` only (ephemeral or configured port); a single `admit()` gate (Host → Origin → credential → scope) before every handler with the fixed status mapping (400 malformed, 401 unauthenticated, 403 forbidden/insufficient scope, 421 bad Host); the shared error envelope `{ error: { code, message } }` with redacted messages; `GET /v1/version` returning `{ api: "1.x.y", devweft }`.
- Read-only task endpoints backed by the store port (`GET /v1/tasks`, `GET /v1/tasks/:id`); write endpoints that need the controller take an injected `TaskCommandHandler` interface, so this task does not import the controller module being built in parallel (M1-06).
- SSE event stream (`GET /v1/events`) from the store's events table: event `id` is the events-table id, replay resumes by `Last-Event-ID`, headers flushed on open, every payload redacted before sending.
- Bearer token in an owner-only token file (created 0600, constant-time compare) for CLI principals; one-time UI token exchanged for an `HttpOnly; SameSite=Strict` session cookie stored only as a SHA-256 hash (hashed `ui_sessions` in the store, so sessions survive controller restarts).
- **`client-api` capability modified:** module mechanics settled (admission order and statuses, token file, session hash storage, route prefix retained for existing provider routes), every existing scenario copied unchanged.
- **`task-lifecycle` capability modified:** the loopback-endpoint requirement gains module mechanics (route names, SSE tailing, read shapes); every existing scenario copied unchanged.
- **`provider-catalogue` capability modified (route prefix only):** the catalogue endpoints move to the versioned `/v1/` prefix as the archived design directed ("The M1 API change must put every route under one versioned prefix (`/v1/`)" and amend `provider-catalogue` by a MODIFIED delta); behaviour otherwise unchanged.

## Capabilities

### New Capabilities

None. The `client-api` behaviour already exists as a living spec; this change implements it as the `api` module.

### Modified Capabilities

- `client-api`: module-level mechanics for admission, the error envelope, the version endpoint, UI session bootstrap and SSE resume; every existing scenario copied unchanged, with deferred behaviour (remote access M7, web UI M5, CLI M1-11, controller wiring M1-11, static asset serving) listed in the design.
- `task-lifecycle`: "Loopback HTTP/JSON and SSE task endpoints" gains the route table and read shapes; every existing scenario copied unchanged.
- `provider-catalogue`: the three read endpoints' paths move under `/v1/` (prefix amendment only, scenarios copied unchanged); the endpoints themselves remain unimplemented in M1-07 (M2 catalogue) and are not registered by this module.

## Impact

- New code only under `packages/devweft/src/api/**`, Node built-ins only (`node:http`, `node:fs`, `node:crypto`), no packages.
- Consumed by M1-11 (CLI wiring, controller wiring, token/`--home` paths) and later by the web UI (M5); remote access (M7) extends the same `admit()` gate.
- No change to `openspec/specs/` until archive (ADR-036).

## Traceability

- PRD: DW-003 (loopback client contract), DW-024 (resumable SSE id).
- ADRs: ADR-018 (loopback HTTP/JSON + SSE admission), ADR-027 (local mode only in M1; listener stays on 127.0.0.1), ADR-038, ADR-039. ADR-029 for module layout, ADR-033 for the redactor.
- GitHub issue: #23.
- EXECUTION.md scenarios: 9 (controller restart reconciles and resumes SSE with no gap/duplicate).

## Out of scope

- Remote access, pairing and remote sessions (M7, ADR-027): local mode only; the listener binds `127.0.0.1` and admits only local principals.
- Web UI assets and static serving (M5): M1 serves no files; the bootstrap exchange and cookie admission are implemented, the page is not.
- CLI commands (M1-11): `devweft ui` printing the one-time URL is M1-11 wiring; the exchange endpoint and `createUiBootstrapToken` exist here.
- Controller wiring (M1-11): write endpoints call an injected handler interface; the controller module is never imported.
- Provider catalogue endpoints (M2): route prefix amended in `provider-catalogue`, endpoints not registered here.

## Owner approval required

None: no new dependency, ADR change, spending, install or GitHub setting.

## Acceptance criteria

1. Every in-scope `client-api` / `task-lifecycle` loopback scenario is covered by a `node:test` test against a real server on an ephemeral loopback port; requests with a bad token, bad `Host` or foreign `Origin` are refused with the error envelope.
2. `npm run check` and `openspec validate m1-07-loopback-api --strict` pass.
