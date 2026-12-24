# ADR-045: DevWeft owns a local free-model router

Status: **Accepted**, 2026-12-24. The owner gave these directions that day:
- a router, not an OpenCode plugin;
- DevWeft ships its own router;
- every free provider is in scope ("We have to think big");
- the person orders sources, or DevWeft orders them;
- "go with Kilo built in" — Kilo is built in and on by default after consent, OpenCode Zen is used only through OpenCode, and DSH is an opt-in upstream.

It extends ADR-018 (loopback API), ADR-021 (eligibility, unknown price = paid), ADR-031 (user-only config) and ADR-035 (no telemetry). OpenSpec change: `free-model-router`.

## Context

DevWeft is free-AI-first (DW-021, DW-023), but today a person must install and configure a gateway (OmniRoute, FreeLLMAPI) before any free model works. The owner's OpenCode `model-failover` plugin shows the value of failing over between free sources, but it serves only OpenCode.

Free quotas are small and differ by provider:
- OpenRouter allows 50 requests a day;
- Groq allows 100 a day, with 8K tokens a minute;
- SambaNova allows 20 a day;
- Kilo is anonymous and limited per IP.

Moving to the next source when one is limited is what makes free models usable.

DSH (dsh-our-free-model) offers a keyless lane by presenting itself as the official OpenCode client. That lane fakes the client identity, injects the client's prompt and tools, and rotates project ids around quota.

## Decision

1. **The router is a controller module** (`packages/devweft/src/router/`). It serves a loopback OpenAI-compatible endpoint on a stable port with its own token, covering `GET /v1/models` and `POST /v1/chat/completions`. Any client uses it: OpenCode workers, DevWeft chat, OpenDesign, or any OpenAI client.
2. **Sources come from a reviewed, data-only catalogue.** Each entry carries limits, data use, restrictions and terms.
   - Only Kilo (keyless) and local servers are enabled by default.
   - Every other source is enabled by the person, who connects with a key in the vault or with OpenRouter OAuth.
3. **Consent comes before restricted sources.** A source whose prompts may be trained on or logged, or that is restricted by age, region or commercial use, is unusable until the person accepts its stated terms. The acceptance is tied to a digest of those terms.
4. **Failover happens only before the first answer byte.** The router keeps health per source and model and follows `Retry-After` and rate-limit headers. Quota and lock states and daily usage are persisted.
5. **Ordering:** a manual order wins. Otherwise a deterministic score is used: availability 0.3, headroom 0.2, accuracy 0.2, popularity 0.1, fit 0.1 and speed 0.1, with unknown parts counted as neutral. The order is always explainable.
6. **Honesty rules:**
   - The router identifies itself as DevWeft and never impersonates another client.
   - It uses one account per provider, with no key pooling, sharing or rotation to pass limits (DW-006).
   - It routes free models only.
   - It sends no telemetry. Ranking snapshots are bundled, and refreshing them is opt-in.
7. **OpenCode Zen is not a router source.** Its free models stay available through OpenCode itself. DSH is an opt-in upstream that the person runs, shown with a warning.

## Alternatives

- **An OpenCode plugin**, like the owner's plugin: rejected because it serves one client only.
- **Bundling OmniRoute:** rejected because of its size (2.7 GB), because it is the person's own install, and because DevWeft must not edit it. It remains an optional upstream.
- **DSH on by default:** rejected. The OpenCode lane depends on client impersonation, and DSH downloads extensions and announcements from its own registry. The owner chose Kilo built in instead.
- **Several accounts per provider:** rejected, because it evades provider limits against their terms.

## Consequences

- One new loopback listener with its own token and scope. A security review is part of the change (task 5.4).
- The catalogue's limits and terms age, so every entry carries `verifiedOn` and the catalogue is reviewed each release.
- Free models are less reliable than paid ones. The router reports which source answered (`x-devweft-route`) so results can be traced.
- No new dependency: Node built-ins only.

## Reversal

Set `routerEnabled: false` to stop the listener; nothing else depends on it. Removing the module drops two tables and three config keys. The provider registry and vault are unchanged.
