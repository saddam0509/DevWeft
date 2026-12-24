# Proposal: DevWeft free-model router

## Why

DevWeft is free-AI-first (PRD DW-021, DW-023). Today a person must install and
wire their own gateway (OmniRoute, FreeLLMAPI) before any free model works, and
only OpenCode benefits from the owner's `model-failover` plugin. Students and
professionals need one local endpoint that uses every free source they have
connected and moves to the next one when a source is rate-limited, down or out
of quota. The same endpoint serves OpenCode workers, DevWeft's own chat and
other OpenAI-compatible tools such as OpenDesign.

Owner decisions (2026-12-24): a router, not a plugin; DevWeft ships its own
router; every free provider is in scope; the person may order sources or let
DevWeft order them; Kilo's free gateway is built in and on by default after
consent; OpenCode Zen's free models are used only through OpenCode itself; DSH
stays an opt-in external upstream.

## What Changes

- **New capability `free-router`:** a loopback OpenAI-compatible endpoint on a
  stable port with its own narrow token: `GET /v1/models`,
  `POST /v1/chat/completions` (streaming and tool calls passed through).
- **Source catalogue:** a reviewed, data-driven table of free sources. Each
  entry carries base URL, auth kind, sign-up and key pages, free limits,
  data-use and restrictions such as age, region and non-commercial use.
  - Built in: Kilo (keyless), OpenRouter (`:free` models), Google AI Studio,
    Groq, NVIDIA NIM, Cloudflare Workers AI, Z.ai free GLM models, SambaNova,
    Cohere trial and Mistral (live-probed).
  - Optional upstreams: OmniRoute, FreeLLMAPI, DSH (opt-in, warned).
  - Low-trust and opt-in: LLM7 and Pollinations.
  - Local: Ollama and LM Studio.
- **Connect flow:** the person pastes a key (stored in the existing vault),
  follows a create-account link, or uses OpenRouter's OAuth PKCE sign-in. Key
  changes stay human-only (key-vault spec).
- **Consent gate:** a source whose terms say prompts may be used for training,
  or that has age, region or commercial limits, is unusable until the person
  accepts its stated terms.
- **Failover:** health per source and model, cooldown from `Retry-After` and
  rate-limit headers, and per-day usage counters. A request fails over only
  before the first answer byte is sent.
- **Ordering:** manual priority, or automatic. The automatic score combines
  measured success and latency, reported quota headroom, tool and context fit,
  accuracy (LMArena dataset) and popularity (OpenRouter rankings). Both come
  from a bundled dated snapshot; refresh is opt-in. Every order is explained.
- **Surfaces:**
  - Web: Connections › Free router.
  - TUI: router view.
  - CLI: `devweft router …`.
  - Setup: a "Free models" step.
  - Copyable endpoint and token snippets for OpenCode, OpenDesign and any
    OpenAI client.
- **ADR-045 (new):** "DevWeft owns a local free-model router". It records the
  rules: no client impersonation, no pooled or rotated accounts, no telemetry.

## Out of scope

- Proxying OpenCode Zen free models or any traffic that impersonates another
  client. DSH's OpenCode lane is never reimplemented.
- Several accounts for one provider, or key sharing or rotation to evade limits
  (DW-006).
- Paid models. Unknown price is paid (ADR-021), so they are never routed.
- Editing the person's global OpenCode, OmniRoute or DSH configuration. DevWeft
  shows snippets and may write a project-level config only on request.
- Hosted or remote access to the router. It is loopback-only.

## Owner approval

- Recorded 2026-12-24: router approach, own router, all free sources,
  manual/automatic ordering, Kilo built in and on by default after consent.
- No new npm dependency: Node built-ins only (`http`, `fetch`, streams).
- The bundled LMArena and OpenRouter ranking snapshot needs the data licences
  recorded in THIRD-PARTY notices: OpenRouter rankings are CC BY 4.0, and the
  LMArena dataset licence is to be confirmed before bundling (task 9.1).

## Traceability

- PRD: DW-005, DW-006, DW-011, DW-021, DW-023, DW-024
- ADR: ADR-017 (store), ADR-018 (loopback API), ADR-021 (eligibility, unknown =
  paid), ADR-023 (platforms), ADR-028 (licences), ADR-031 (configuration),
  ADR-035 (no telemetry), ADR-041 (guided setup), new ADR-045
- GitHub issue: none yet
- EXECUTION.md scenarios: provider setup and connection test, worker on free
  route, quota stop and recovery
