# Tasks

Legend: **[W]** = OpenCode worker task (one worktree, edits only the listed files, never commits); **[A]** = lead architect (integration, security, review). Every [W] task is reviewed by the architect against its proof before it is ticked. All paths are under `packages/devweft/src/` unless stated.

## 1. Decisions and contracts [A]

- [x] 1.1 [A] ADR-045 "DevWeft owns a local free-model router": own router, Kilo built in after consent, OpenCode Zen never a source, DSH opt-in upstream, no impersonation, one account per provider, no telemetry; `docs/decisions/ADR-045-FREE-MODEL-ROUTER.md`, decision log entry
- [x] 1.2 [A] `router/types.ts` shared contracts exactly as design.md; proof `npm run typecheck`
- [x] 1.3 [A] `router/README.md` module map and worker rules (pure modules, injected clock/fetch, no new dependency)
  - Module map checked against each file header; the boundary rule (import via `index.ts`) added after the CI repair

## 2. Source catalogue (`router/sources.ts`) [W]

- [x] 2.1 [W] `ROUTER_SOURCES` entries for local servers (ollama, lmstudio) and upstreams (omniroute, freellmapi, dsh — dsh `defaultEnabled: false` with warning note); proof `router/sources.test.ts` (ids unique, URLs https except loopback upstreams/local, `defaultEnabled` true only for kilo/ollama/lmstudio)
- [x] 2.2 [W] Kilo entry (keyless, `may-train`, default enabled) — base URL from design; proof same test
- [x] 2.3 [W] OpenRouter entry (`oauth-pkce`, `:free` filter note, 20 rpm / 50 rpd); proof same test
- [x] 2.4 [W] Google AI Studio entry (`may-train`, `adult-only`, `no-eea-uk-ch`); proof same test
- [x] 2.5 [W] Groq entry (`no-training`, small TPM note); proof same test
- [x] 2.6 [W] NVIDIA NIM entry (`logged`, `evaluation-only`); proof same test
- [x] 2.7 [W] Cloudflare Workers AI entry (`account-and-token`, `{account_id}` in base URL, 10k neurons/day); proof same test
- [x] 2.8 [W] Z.ai entry (flash model allow-list in `staticModels`, path `/chat/completions` under `/api/paas/v4`); proof same test
- [x] 2.9 [W] SambaNova and Cohere entries (Cohere `non-commercial`, 1,000 calls/month); proof same test
- [x] 2.10 [W] Mistral entry shipped `defaultEnabled: false` with "free API tier unconfirmed" note; LLM7 and Pollinations as `low-trust`; proof same test
  - Worker fmr-w1 (OpenCode, free route): sources.ts + sources.test.ts, 11 tests; architect fix: LM Studio data use no-training

## 3. Pure core modules [W]

- [x] 3.1 [W] `router/ratelimit.ts` `parseRateLimit(headers, now)`: `retry-after` seconds and HTTP date, OpenRouter `x-ratelimit-reset` ms epoch, Groq `x-ratelimit-reset-requests` durations (`2m59.56s`, `7.66s`), Kilo `x-should-retry: false`; proof `router/ratelimit.test.ts` (≥10 fixtures incl. garbage values → undefined)
- [x] 3.2 [W] `router/classify.ts` `classifyUpstream(status, bodyText, headers)` → Outcome: 429 vs quota (`insufficient_quota`, `quota`, `credits`), 401/403 auth, region text, 404/"model is unavailable" → model-unavailable, 400/422 → bad-request, 5xx → server; proof `router/classify.test.ts`
  - Worker fmr-w2 (OpenCode, free route): ratelimit.ts, classify.ts, 63 tests; architect fixes: negative counts ignored, Groq 413 TPM fails over
- [x] 3.3 [W] `router/health.ts` `createHealthTracker({ now })`: record(outcome, latency, rl), EWMA over 20, cooldown rules from design (60 s doubling to 15 min, retry-after wins, quota to reset/next UTC day), lock for auth/region, `unlock(source)`; proof `router/health.test.ts` with an injected clock
- [x] 3.4 [W] `router/usage.ts` pure counters keyed `(source, utcDay)` + `withinLimits(counts, limits)`; proof `router/usage.test.ts` (UTC day rollover)
  - Worker fmr-w3 (OpenCode, free route): health.ts, usage.ts, 34 tests; architect review: accepted unchanged
- [x] 3.5 [W] `router/models.ts` normalisers: OpenAI `/models` (generic), OpenRouter (`:free` or zero prompt+completion price; `context_length`; tools from `supported_parameters`), Kilo (`isFree`, context, tools), static lists; proof `router/models.test.ts` with fixture JSON in `router/fixtures/`
- [x] 3.6 [W] `router/rank.ts` `orderCandidates(RankInput)` + `explain`: weights and neutral-unknown rule from design, manual order first, tools filter, deterministic ties; proof `router/rank.test.ts` (manual wins, healthier first, tools filter, stable ties)
- [x] 3.7 [W] `router/consent.ts` `consentNeeded(source)`, `termsDigest(source)`, `consentValid(record, source)`; proof `router/consent.test.ts` (terms change invalidates)
  - Worker fmr-w5 (OpenCode, free route): rank.ts, consent.ts, 35 tests; architect fix: only usable candidates count for the unknown-tools rule
- [x] 3.8 [W] `router/sse.ts` `relayStream(upstreamBody, clientWrite)` reporting `firstByteSent`, passing chunks unchanged, ensuring a final `data: [DONE]` on clean end and an error event on abort after first byte; proof `router/sse.test.ts` with Node streams
  - Two worker sessions (fmr-w6) stalled without writing a file; recovery limit reached, the architect implemented sse.ts (8 tests)
- [x] 3.9 [W] `router/signals.ts` loads `router/signals.snapshot.json` (shape: `{ date, sources[], models: { [normalisedName]: { accuracy?, popularity? } } }`) and `normaliseModelName(id)` (strip provider prefix, `:free`, date suffixes); ship a small placeholder snapshot with `date` and empty models; proof `router/signals.test.ts`
  - Worker fmr-w4 (OpenCode, free route): models.ts, signals.ts, fixtures, 15 tests; architect fixes: bare-array or `{data}` lists for every source, decimal zero prices

## 4. Store and configuration [A]

- [x] 4.1 [A] Migration: `router_sources`, `router_usage`; Store port methods (get/list/upsert source state, add usage, read usage by day); proof `store/router.test.ts`
- [x] 4.2 [A] Config keys `routerEnabled`, `routerPort`, `routerSignalsRefresh` (user-only) in `config/schema.ts`; proof config tests

## 5. Router service and server [A]

- [x] 5.1 [A] `router/service.ts` candidate build (enabled, connected, consent, cooldown, limits, free, need) and the try-in-order loop with honest headers; fake upstream servers in tests; proof `router/service.test.ts` covering every free-router scenario
- [x] 5.2 [A] `router/server.ts` loopback listener, router-token file (0600 / Windows ACL helper), 8 MiB body limit, 401 shape, port-in-use handling; proof `router/server.test.ts`
- [x] 5.3 [A] Wire into `cli/serve.ts` start/stop; status in `/v1/health`
  - There is no `/v1/health` route; the running state and the reason it is off are served by `GET /v1/router/endpoint` (6.1). `routerEnabled: false` or a busy port leaves the controller running with the router off
- [x] 5.4 [A] Security review of 5.1–5.3 (token scope, SSRF: only catalogue/registered URLs, no key in logs/errors) by an opus review subagent; fix findings
  - Opus review 2026-12-25: no critical/high. Fixed all 7: header-only timeout (long answers no longer cut, body read failures fail over), 400 bad-key → auth, refused requests relay only the upstream message, capped upstream reads, masked token shows last 4 only, account id charset, router request timeout, no 503 after client abort

## 6. Management API and CLI

- [x] 6.1 [A] `/v1/router/*` routes in `api/api.ts` + handlers `api/router.ts`; proof API tests (read scope hides token and key ids; human principal for key attach)
- [x] 6.2 [W] `cli/router.ts` `devweft router status|sources|enable|disable|order|consent|test|explain|token [--rotate]` over the API client; proof `cli/router.test.ts`
  - Worker fmr-w11; architect wired `devweft router` into cli/index.ts and help, made an off router explain itself on `token`, listed sources in your order in manual mode, fixed singular wording; live-checked against a disposable controller
- [x] 6.3 [A] OpenRouter OAuth PKCE: loopback callback route, code exchange, key into vault as human action; proof test with a fake token endpoint
  - `router/oauth.ts`: S256 verifier, one-time state (10 min, single use, max 8 pending), exchange via injected fetch, key never logged or returned; locked vault reported. `POST /v1/router/oauth/start` human-only; `GET /v1/router/oauth/callback` admitted by loopback Host + state only (the cookie is set for 127.0.0.1, the callback lands on localhost), static escaped page, strict CSP. Web: the connect dialog fetches the sign-in URL up front and shows a plain link (no popup blocker), reloads on return. Proof: `router/oauth.test.ts` (6) + `api/router.test.ts` callback/start tests. Live: dialog link checked (S256, localhost callback); forged state and foreign Host refused on a running controller. A real OpenRouter sign-in needs the owner's account (9.3)

## 7. Web (packages/web)

- [x] 7.1 [W] `router-model.ts` pure view-model (status words, consent text, limit/usage strings, order list ops); proof `test/router-model.test.ts`
  - Worker fmr-w7 (OpenCode, free route): router-model.ts, 20 tests; architect review: accepted unchanged
- [x] 7.2 [W] `router-view.ts` Connections › Free router page markup (source cards: status badge, Connect / Create account / Paste key, consent card, enable toggle, usage bar; endpoint + token copy; auto/manual order with drag handles), props-driven; proof `test/router-render.test.ts`
  - Worker fmr-w9; architect restructured each row (status left, controls right, details below), made the endpoint card compact with collapsed per-tool snippets, guarded a missing endpoint, dropped the duplicate enable button
- [x] 7.3 [A] `router-page.tsx` container + `api.ts` calls + `sections.ts` tab; live check in Chrome
  - Live-checked in Chrome on a disposable controller: router on, snippets, consent dialog (closed with Not now), My order + move, turning a keyless source on shows Needs a key + connect dialog; no console errors. The OAuth label waits on 6.3 and opens the key dialog until then
- [x] 7.4 [W] Setup step "Free models" view (Kilo consent + top sources), `setup-view.ts`/`setup-model.ts`; proof setup render test
  - Worker fmr-w13 (pure model + view, tests); architect review restored the `profiles` alias, merged imports, wired `setup-wizard.tsx` (reads `/v1/router/sources` on the step; every action opens the Free router page, which owns consent/connect dialogs) and kept buttons content-width. Live-checked on a disposable controller 2026-12-25. Progress is index-based, so a half-finished Setup resumes one step earlier (harmless)
- [x] 7.5 [A] Chat model picker lists `devweft/auto` first; live check
  - `routerChatRoute` puts "DevWeft free router · auto" first, only while the router runs and a source is ready; the token never reaches the browser
- [x] 7.6 [A] Web "My order": drag-to-reorder with dnd-kit (OA-50; pointer + keyboard sensors, one save on drop), Move up/down kept; proof render test + live check
  - `router-sortable.ts` (dnd-kit 6.3.1/10.0.0/3.2.2, exact pins): drag handle per row, pointer + keyboard sensors, one PUT per drop, dropped order held until reload; Move up/down kept. THIRD-PARTY-NOTICES regenerated (release check ok, 147 components; tslib not bundled). Live: mouse drag and keyboard (Space, ArrowDown, Space) both saved; CLI shows the same order; no console errors
- [x] 7.8 [A] Connect dialog: paste the key in place (into the vault), list only this provider's saved keys; API refuses a foreign-provider key and a non-id Cloudflare account id. Found in 9.3: every source was linked to the OpenRouter key and a Cloudflare token sat in the account id field; proof `api/router.test.ts`, live dialog check
- [x] 7.9 [A] Per-project training consent (provider-eligibility "Consent is asked once at project setup", never built: every project was hard-set to false, so no worker could use Kilo). Migration 34 `projects.training_consent`; `POST /v1/projects` and `PUT /v1/projects/:id/quality` take `trainingConsent` (local human only, audited `training-consent-changed`); `devweft project add --allow-training`, `devweft project training <id> [allow|deny]`; web Quality stack checkbox; router workers read it. Proof serve-quality, project and quality-stack tests
- [x] 7.7 [W] Workers on the router need an explicit allow: Setup Free models "Allow for workers" adds `devweft/auto`/`devweft/coding` to `allowedRunners` (keeps entries); doctor/start/blocker hints name it first; proof setup-model + setup-render tests. Found in 9.3: a fresh install left the task at ready with an OmniRoute-only hint

## 8. TUI and clients

- [x] 8.1 [W] TUI router view (list, enable `space`, order `J/K`, consent `a`) in `tui/workspace/*` following the providers view; proof TUI test
  - Worker fmr-w12; architect review: keys aligned to the task (a accept, J/K move); attach key moved off `k`, which shadowed global up navigation (regression test added); test toast reports failures and singular wording; live-checked in a real terminal
- [x] 8.2 [W] Snippet builders `router/snippets.ts` (OpenCode `opencode.json` provider block, generic OpenAI env, OpenDesign); proof `router/snippets.test.ts`
  - Worker fmr-w8 (OpenCode, free route): snippets.ts, 16 tests; architect review: accepted unchanged (worker ran `npx oxlint` against the brief; local pinned binary, nothing downloaded)
- [x] 8.3 [A] Ideation chat route `devweft/auto` through the router
  - serve's ideation `resolveApiKey` returns the router token only for the router's own base URL. Live: a chat on `devweft/auto` was answered through the router by local Ollama and usage was recorded
- [x] 8.4 [A] Worker adapter: role route `devweft/*` passes the router via `OPENCODE_CONFIG_CONTENT` for that task only; proof execution test
  - `router/worker.ts`: built-in reviewed evidence for `devweft/auto|coding` only while the router runs with a ready/cooling source (free, tool-capable; `trainsOnPrompts` true if a usable source may train or logs, so project training consent still applies); never stored. Candidates rebuild on router start, source changes and OpenRouter sign-in. OpenCode gets `provider.devweft` (models `auto`, `coding`) merged with the MCP block in OPENCODE_CONFIG_CONTENT; no opencode.json written. A stopped router refuses the start before any state change (`router-off`). Proof: `router/worker.test.ts` (4), `execution.test.ts` 8.4 (2), `candidates.test.ts`. Live worker run on the router is part of 9.3
  - Not started: candidate eligibility and role routes must accept `devweft/*` before the adapter path can be reached; do that together with the adapter change

## 9. Signals, docs, acceptance

- [x] 9.1 [A] Confirm LMArena dataset licence; build the real snapshot (OpenRouter rankings CC BY 4.0 attribution + LMArena if licence allows) and THIRD-PARTY notice; opt-in refresh job behind `routerSignalsRefresh`
  - Done: opt-in refresh (`router/signals-refresh.ts`): LMArena `lmarena-ai/leaderboard-dataset` (HF tag CC BY 4.0), text/latest, overall category, latest date, rating scaled to accuracy; weekly at most, kept in the data folder, swapped in live; fail closed. Live fetch 2026-12-25: 378 models. OpenRouter rankings dropped (no licence, terms forbid scraping). Owner approved LMArena credit 2026-12-25 (OA-51). The release script lists the bundled snapshot as vendored `lmarena-leaderboard-dataset@<date>` (CC-BY-4.0, attribution notice) once it holds data; owner recorded the EXCEPTIONS.json entry 2026-12-25; 369-model snapshot (2026-12-23) bundled, notice regenerated, release check ok
- [x] 9.2 [W] User guide `docs/user/FREE-ROUTER.md` (connect each source, consent meaning, ordering, client snippets); proof doc check
  - Worker fmr-w10; architect corrected `devweft/coding` (same as auto today), the two 503 messages and the router-off advice
- [x] 9.3 [A] Live acceptance on the fresh install: Kilo after consent answers through OpenCode worker and chat; a forced 429 fails over; web/TUI/CLI agree
  - 2026-12-25 progress: Kilo answers via chat (pinned and devweft/auto); OpenCode worker on devweft/auto finished a task via Ollama. Live fixes: free audio/image-only models dropped by stated modalities; tool-only/audio-only 400s classed model-unavailable (fail over, model dropped); a gateway's shared-key daily limit on 403 is quota, not auth. Remaining: Kilo through a worker, a forced 429 failover live, web/TUI/CLI agreement
  - 2026-12-25 done: after `devweft project training hello allow` an OpenCode worker on devweft/auto finished add-license-note through Kilo (Kilo 4→19 requests; integrated 0fffe5d); without consent add-readme stayed on no-training sources (1a91c8f9). Web `routerRows`, TUI `routerSourceRows` and `devweft router sources` on the same live `/v1/router/sources`: 17 sources, 0 label differences, same order. Forced 429: not reproducible on demand against live free sources without abusing them; covered by `service.test.ts` ("a 429 with retry-after fails over and cools the first source") and the 2026-12-25 live auth/quota/model-unavailable failovers. Live fixes: 7.9 consent, local 5-min header timeout (365b9eee)
- [x] 9.4 [A] `openspec validate free-model-router --strict`; full suite; `graphify update .`; PROJECT-STATUS.md and SESSION-HANDOVER.md
  - 2026-12-25: validate --all --strict 76/76; full suite devweft 4501/0 (27 skip), web 966/0, site 93/0; test:e2e 27/0; graph refreshed; status and handover updated
