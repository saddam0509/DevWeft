# Design: OmniRoute gateway route-evidence adapter (M2-05)

## Port and module

`packages/devweft/src/gateway/` holds the read-only `Gateway` port (ADR-015,
as amended by ADR-038): `resolveRoute(alias): Promise<GatewayRouteRequest>`.
The port's only job is evidence: it returns the alias and, when the gateway
states complete topology, the members. It never decides eligibility — that
stays with `resolveGatewayRoute` (M2-02). Other modules import only
`gateway/index.ts`; the port types re-export `GatewayRouteRequest` and
`GatewayMemberEvidence` from `models/index.ts` so callers have one import
surface.

## OmniRoute contract (derived read-only)

Derived 2026-12-10 from the installed package `omniroute@3.8.54`
(`$(npm root -g)/omniroute`):

- `GET /api/combos` — "List routing combos" and `GET /api/combos/{id}` —
  "Get combo by ID" (`dist/docs/openapi.yaml`, tags `Combos`). The list
  endpoint is the read surface this adapter uses; it matches
  `normalizeCombosResponse` in `dist/open-sse/mcp-server/server.js` (array,
  or `{ combos: [...] }`), and the MCP internal fetch's
  `omniRouteFetch("/api/combos")` (`open-sse/mcp-server/internalFetch.ts`,
  source in the installed package).
- Combo shape: `ComboCreate` requires `name` and `models[]`; each item is a
  `"provider/model"` string or a structured step
  (`src/shared/validation/schemas/combo.ts`: `comboModelEntry`,
  `comboModelStepInputSchema`, `comboRefStepInputSchema`). Normalized steps
  are `model | combo-ref | provider-wildcard`
  (`src/lib/combos/steps.ts`: `ComboModelStep`, `ComboRefStep`,
  `ComboProviderWildcardStep`; `normalizeComboRecord` stamps `version: 2`).
  A model step's provider is `providerId` || `provider` || the
  `provider/` prefix of `model` (`getComboModelProvider`,
  `getComboModelString`); the full model string is `provider/model`.
- Canonical provider: OmniRoute resolves provider aliases
  (`opencode` → `opencode-zen`, `xiaomi` → `xiaomi-mimo`, `llamacpp` →
  `llama-cpp`, `aq` → `amazon-q`, …) via `resolveProviderAlias`
  (`open-sse/services/providerAlias.ts`). The combo API states the
  `providerId` it stores but does not expose `resolveProviderAlias` on the
  read endpoints, so the adapter sets `canonicalProvider` only when the step
  carries an explicit `providerId` distinct from the member provider prefix;
  otherwise it is left absent, and the M2-02 resolver blocks the route
  (`gateway-member-canonical-provider-missing`) until catalogue/overlay
  evidence supplies it. Provider ids are never guessed or re-aliased here.
- Base URL default `http://localhost:20128`
  (`src/shared/utils/resolveOmniRouteBaseUrl.ts`); management auth accepts a
  Bearer API key / access token with manage scope
  (`src/lib/api/requireManagementAuth.ts`, `extractApiKey` in
  `src/sse/services/auth.ts`). The adapter takes base URL and an optional
  token as injected values (config wiring is M2-08) and sends
  `Authorization: Bearer <token>` only when a token is injected.
- Routing strategies (`src/shared/constants/routingStrategies.ts`):
  `priority`, `weighted`, `round-robin`, `fill-first`, `least-used`,
  `p2c`, `random`, `strict-random`, `context-relay`, `cost-optimized`,
  `expiry-first`, `headroom`, `reset-aware`, `reset-window`,
  `quota-weighted`, `context-optimized`, `cache-optimized` enumerate authored
  steps. `auto`, `lkgp` and `fusion` select members dynamically (candidate
  pools / panels / judge), so their topology is unknown to a static read.

## Evidence rules (fail-closed)

Anything that prevents stating the complete member set yields
`members: undefined` (unknown topology), never an empty or partial list:

- alias not a non-empty string, alias absent from the list, duplicate combo
  names, or the combo has no `models` array;
- unreachable host, timeout, non-2xx status, non-JSON or malformed payload;
- a step that is a combo-ref, a provider-wildcard (model contains `*`), a
  model without a derivable provider or model, or any unrecognized shape;
- strategy `auto`, `lkgp` or `fusion` (dynamic selection);
- `routes` capability plans present: member sets differ per endpoint, and
  the port resolves chat-route evidence only, so the alias is unknown here.

An explicitly empty `models: []` is stated topology: members `[]`, which the
resolver blocks as `gateway-route-empty` (distinct from unknown).

Members keep combo order. `provider` is the step's provider id,
`model` the model id after the prefix, `canonicalProvider` set only from an
explicit step `providerId` that differs from the member provider.

## Transport and security

- Loopback only: the base URL host must be `localhost`, `127.0.0.1` or
  `::1`; anything else (including a hostname that merely looks local) is
  refused before any fetch. `http` and `https` only.
- Built-in `fetch` with an `AbortSignal.timeout` (default 10 s, following
  OmniRoute's own MCP management timeout); GET only; credentials never in URL.
- The destination (`GET <base>/api/combos`) is registered through platform
  `registerOutboundDestination` at construction; the returned unregister is
  exposed via `close()`.
- No OmniRoute files are read (`~/.omniroute`, `~/.config/omniroute`,
  databases, keys, env files are never touched) and no mutating endpoint is
  ever called. Config wiring is M2-08.

## Tests

Recorded JSON fixtures plus an in-process loopback stub server (no live
OmniRoute, no non-loopback network). Fixture cases cover: string and
structured steps, explicit `providerId` canonicalisation, combo-ref /
wildcard / dynamic-strategy / capability-routes unknowns, missing or
duplicate alias, empty models, malformed payloads, non-2xx, timeout,
unreachable, non-loopback refusal, GET-only and Bearer header behaviour,
and destination registration/unregistration.

- Architect review: fetch uses `redirect: 'error'`, so a loopback gateway cannot redirect the adapter off loopback; a redirect yields unknown topology (test: redirects are refused).
