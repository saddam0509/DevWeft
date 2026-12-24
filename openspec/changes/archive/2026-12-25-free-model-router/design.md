# Design: DevWeft free-model router

## Context and ports

The controller already has:
- discovery (`discovery/detect.ts`);
- the provider registry (`store/store.ts` `providers`, `api/provider-agents.ts`);
- the vault (`vaultService.getSecret`, human-only mutation);
- eligibility and merit ranking (`models/index.ts`, `ranking/index.ts`);
- an OpenAI SSE reader (`ideation/index.ts` `readOpenAiSse`);
- stop/reset parsing of CLI text (`architect/profiles.ts`).

It has no chat-completions proxy, no HTTP rate-limit header handling and no
persisted provider priority.

ADRs relied on:
- ADR-017: the store port is the single writer.
- ADR-018: loopback HTTP with one admission gate.
- ADR-021: unknown price is paid; free tier needs consent.
- ADR-023: Linux, macOS and Windows.
- ADR-028: no unreviewed dependency.
- ADR-031: user-only config keys.
- ADR-035: no telemetry.
- ADR-041: guided setup.
- ADR-045 (new, task 1.1) records the router decision.

## Module layout (`packages/devweft/src/router/`)

Every module except `server.ts` and `service.ts` is pure: no I/O, clock and
fetch injected, unit-tested with fixtures. This lets the pure modules be built
in parallel by workers.

| File | Role |
|---|---|
| `types.ts` | Shared contracts (below). Owned by the architect; workers do not edit it. |
| `sources.ts` | `ROUTER_SOURCES`: the reviewed source catalogue (data only). |
| `classify.ts` | Upstream response → outcome (`ok`, `rate-limited`, `quota-exhausted`, `auth`, `region`, `model-unavailable`, `bad-request`, `server`, `network`). |
| `ratelimit.ts` | Parses `retry-after`, `x-ratelimit-*` (OpenRouter ms-epoch reset, Groq `reset-requests` durations), Kilo `x-should-retry` → `{ remaining?, resetAt?, retryAfterMs? }`. |
| `health.ts` | `HealthTracker`: per `source/model` EWMA success and latency, cooldown until, lock reason; clock injected. |
| `usage.ts` | Per source per UTC-day request and token counters; `withinLimits(source, limits)`. |
| `models.ts` | Per-source model-list normalisers → `RouterModel[]` with the free filter (OpenRouter `:free` or zero price, Kilo `isFree`, Z.ai flash allow-list, local all). |
| `rank.ts` | `orderCandidates(input) → { ordered, explain }`. Manual order wins; automatic score otherwise. |
| `signals.ts` | Loads the bundled snapshot `router/signals.snapshot.json` (accuracy and popularity per normalised model name) and the name-mapping table. |
| `sse.ts` | Stream passthrough: tees upstream SSE to the client, reports `firstByteSent`, normalises the final `[DONE]`. |
| `consent.ts` | Which sources need consent and why. Pure check of a consent record against a source's `restrictions` and `dataUse`. |
| `service.ts` | Wires store, vault, health and usage; `route(request)` returns a streamed response or a final error. |
| `server.ts` | `http.Server` on `routerPort` (loopback). Router-token admission, body limit 8 MiB, the two OpenAI paths. |

### Shared contracts (`types.ts`)

```ts
type AuthKind = 'none' | 'bearer-key' | 'account-and-token' | 'oauth-pkce' | 'upstream-key';
type SourceTier = 'builtin' | 'upstream' | 'low-trust' | 'local';
interface RouterSource {
  id: string; label: string; tier: SourceTier; auth: AuthKind;
  baseUrl: string;              // `{account_id}` placeholder allowed (Cloudflare)
  chatPath: string;             // usually '/chat/completions'
  modelsPath: string | null;    // null → static model list
  signupUrl: string | null; keyUrl: string | null;
  limits: { rpm?: number; rpd?: number; tpm?: number; tpd?: number; note: string; verifiedOn: string | null };
  dataUse: 'no-training' | 'may-train' | 'logged' | 'unknown';
  restrictions: Array<'adult-only' | 'no-eea-uk-ch' | 'non-commercial' | 'evaluation-only'>;
  defaultEnabled: boolean;      // true only for kilo and local servers
  staticModels?: string[];      // free model ids when no list endpoint can filter
  docsUrl: string;
}
interface RouterModel { source: string; id: string; context: number | null; tools: boolean | null; free: true }
type Outcome = 'ok' | 'rate-limited' | 'quota-exhausted' | 'auth' | 'region' | 'model-unavailable' | 'bad-request' | 'server' | 'network';
interface Candidate { source: string; model: string }
interface RankInput {
  candidates: RouterModel[]; manualOrder: string[] | null;   // source ids, highest first
  health: (c: Candidate) => { successRate: number; latencyMs: number | null; coolingUntil: number | null; locked: string | null };
  headroom: (source: string) => number | null;               // 0..1, null unknown
  signals: (model: string) => { accuracy: number | null; popularity: number | null };
  need: { tools: boolean; minContext: number }; now: number;
}
```

## Request flow

1. The client sends `POST /v1/chat/completions` with the router token. The
   `model` field selects the route:
   - `devweft/auto` (default) or `devweft/coding`: all eligible candidates.
   - `<source>/<model>`: pins that candidate first, then the normal order
     follows.
2. **Need.** `tools` is true when the request carries `tools`. `minContext` is
   estimated as prompt characters ÷ 3.
3. **Candidates.** A candidate must pass all of these:
   - its source is enabled and connected (key present, or keyless);
   - consent is recorded when required;
   - it is not locked and not cooling down;
   - it is within its daily limits;
   - it is free;
   - it fits the need (tools true when required; unknown tools pass only
     when no known-tools candidate exists).
4. **Order.** `orderCandidates`, then try each candidate in turn.
   - Before the first answer byte, any non-`ok` outcome moves to the next
     candidate. `bad-request` stops instead: the request itself is wrong.
   - After the first byte, the stream is relayed to the end and errors are
     passed through. A half-sent answer is never retried.
5. **Response.** Every response carries `x-devweft-route: <source>/<model>`.
   - The `model` field in the body is left as the upstream sent it.
   - When every candidate failed: HTTP 503, an OpenAI-shaped error, and the
     list of tried candidates with their outcomes (no keys).
6. **Health and usage.** Health is updated from the outcome:
   - `rate-limited`: cooldown from `retryAfterMs`, else the reset time, else
     60 s doubling to 15 min.
   - `quota-exhausted`: cooldown to the reset time, else to the next UTC day.
   - `auth` and `region`: lock until the person reconnects.
   - `model-unavailable`: drop that model until the next list refresh.

   Usage counters add one request and the reported tokens.

## Automatic order

Score = 0.30·availability + 0.20·headroom + 0.20·accuracy + 0.10·popularity +
0.10·fit + 0.10·speed. Each part is normalised to 0–1, and an unknown part
counts as 0.5.

- **availability:** EWMA success over the last 20 requests, starting at 0.7.
- **headroom:** remaining ÷ limit from headers or usage counters.
- **accuracy and popularity:** from the snapshot.
- **fit:** tools known true, and context ≥ need × 1.5.
- **speed:** 1 − min(latency, 20 s) ÷ 20 s.

Ties keep the catalogue order. Manual order puts the listed sources first, in
that order, and orders models inside a source by score. The explanation lists
each part per candidate (CLI `devweft router explain`, web tooltip).

## Server, token and port

- **Port:** `routerPort` (user-only config, default 42107), bound to
  127.0.0.1 only. A busy port leaves the router off and shows a readable
  error. There is no random fallback, because clients store the address.
- **Token:** `<config>/router-token`, 32 random bytes in base64url, mode
  0600. It is rotated with `devweft router token --rotate`. Its only scope is
  the two OpenAI paths: it cannot reach `/v1/*` controller routes, and the
  controller token is not accepted by the router.
- **Management:** the controller API under `/v1/router/*` lists sources,
  connects, sets order, consents, tests, explains, and reads usage and
  endpoint info. It uses the existing admission gate and scopes. Key writes
  go through the existing vault routes (human principal).

## Store (ADR-017)

New tables, added by a migration:
- `router_sources(id PK, enabled INT, priority INT NULL, key_id TEXT NULL,
  account_id TEXT NULL, consented_at TEXT NULL, consent_terms TEXT NULL,
  updated_at)`.
- `router_usage(source, day, requests, tokens, PK(source, day))`.

Health stays in memory. A restart starts from neutral health, but usage
survives.

## Kilo, DSH and OpenCode Zen

- **Kilo:** keyless. Base `https://api.kilo.ai/api/gateway` is the verified
  listing host; the DSH source uses `ai-gateway.kilo.ai/api/v1`, so task 2.2
  confirms the chat host by a live keyless call.
  - Its models list gives `isFree`, `mayTrainOnYourPrompts`, context and
    parameters.
  - Default enabled; consent is required because free models may train on
    prompts.
  - DevWeft sends its own honest headers: `User-Agent: DevWeft/<version>`
    and `X-Title: DevWeft`. It never presents itself as another client.
- **DSH:** an `upstream` source pointing at a running DSH standalone forward
  port. The person supplies the URL and key. Default off, with a warning about
  its OpenCode lane, extension registry and terms.
- **OpenCode Zen:** not a router source.

## Clients

- **OpenCode:** a snippet for `opencode.json` (`provider.devweft`, OpenAI
  compatible, baseURL `http://127.0.0.1:42107/v1`, apiKey from the router
  token). Worker adapters may pass it through `OPENCODE_CONFIG_CONTENT` for a
  task when the role route is `devweft/*` (task 8.4). The global config is
  never edited.
- **OpenDesign and any OpenAI client:** base URL and token copy buttons.
- **DevWeft chat** (ideation): the route `devweft/auto` appears first in the
  model picker.

## Platforms

- Router-token file permissions: POSIX mode 0600; on Windows an ACL for the
  current user (reuse the vault's file helper).
- The loopback bind is the same on all three platforms.

## Open questions

- The LMArena dataset licence must be confirmed before bundling (task 9.1).
  Until then accuracy counts as unknown (0.5).
- Mistral's free API tier: only enabled by default in the catalogue if a live
  probe with a free key succeeds (task 2.10). It is shipped disabled.
- ADR-045 must state the no-impersonation and no-pooling rules explicitly
  (task 1.1).
