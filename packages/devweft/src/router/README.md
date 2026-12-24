# router — DevWeft free-model router (ADR-045)

One loopback OpenAI-compatible endpoint (`/v1/chat/completions`, `/v1/models`) that sends each request to the best free source and fails over on limits or errors. Spec: `openspec/changes/free-model-router`. User guide: `docs/user/FREE-ROUTER.md`.

## Module map

| File | Role | I/O |
| --- | --- | --- |
| `types.ts` | Shared contracts. Architect-owned: workers import, never edit. | none |
| `sources.ts` | Source catalogue (auth kind, limits, terms, URLs, `verifiedOn`). Array order is the tie-break order. | none |
| `classify.ts` | Upstream response → `Outcome` (see `types.ts`: ok, rate-limited, quota-exhausted, auth, region, model-unavailable, …). | none |
| `ratelimit.ts` | Rate-limit header parsing; clock passed in. | none |
| `health.ts` | Per-candidate EWMA success/latency, cooldowns, locks; clock injected. | none |
| `usage.ts` | Per-source counters per UTC day. | none |
| `rank.ts` | Automatic and manual candidate order. | none |
| `consent.ts` | Consent digests and checks (Kilo and other terms-gated sources). | none |
| `models.ts` | Model-list normalisers per source. | none |
| `signals.ts` | Bundled quality snapshot (`signals.snapshot.json`) and name lookup. | none at load |
| `snippets.ts` | Config snippets for OpenCode, OpenAI clients, OpenDesign. Refuses non-loopback URLs. | none |
| `sse.ts` | Streaming relay; holds events back until first content so fail-over stays possible. | stream only |
| `service.ts` | Wires the pure modules to the store, vault and `fetch`. | store, vault, network |
| `server.ts` | HTTP listener: loopback only, its own bearer token, 8 MiB body cap, Host check. | network |
| `index.ts` | Module surface. Other modules import from here only (ADR-029 boundary check). | — |

API routes for the web/TUI/CLI live in `api/router.ts`; the listener is started by `cli/serve.ts`.

## Rules for workers

- Pure modules stay pure: no `fetch`, no `Date.now()`, no file or network access. Pass the clock and `fetch` in.
- No new dependency. Node built-ins only.
- Import shared types from `types.ts`; do not edit it. Ask the architect if a contract must change.
- Secrets: keys come from the vault through `service.ts`. Never log, return or persist a key or the router token.
- Consent: never mark a source consented in code or tests that model a user. Consent is a human action through the API.
- Each pure module has a colocated `*.test.ts` with fixtures; keep it that way.
