# ADR-015 — Provider gateway: optional, replaceable, API-key/local only

Date: 2026-12-08 | Status: **Accepted** (resolves part of DW-ADR-010) | Decision owner: DevWeft product owner.

> **Amended 2026-12-09 by [ADR-038](ADR-038-INTEGRATION-FIRST.md)** (integration-first). Where this record conflicts with ADR-038, ADR-038 applies.

## Context

Under ADR-014 the DevWeft controller owns task-level failover and Ordewell runner accounts handle native CLI sign-ins. OpenCode already supports providers natively (models.dev catalogue, OpenRouter, Google, custom OpenAI-compatible `baseURL`, Ollama/LM Studio) and can allow/deny providers via `policies`; it documents no provider fallback on quota errors and no spend caps. A request-level gateway therefore adds only: other vendors' models for single-API harnesses (Claude Code, Codex), in-task request retry/fallback, and one point for API usage metering and spend caps. Evidence: [gateway evaluation](../research/FOUNDATION-EVALUATION.md#provider-gateway-evaluation-2026-12-08).

## Alternatives

- **Magpie** (MIT, Go): mature routing, persistent per-key spend limits, loopback default, headless `magpie serve`. Headline features (sharing ChatGPT/Copilot/Gemini plans across agents, same-provider account failover "so the agent never sees the error", subscription warm-up) conflict with DW-006.
- **OmniRoute** (MIT, Next.js): 423-provider catalogue with a ToS audit, but 39 consumer-web-session executors, a MITM module, and "caution"-rated providers routed by default. Heaviest footprint.
- **Free Claude Code** (AGPL-3.0-only, Python ==3.14.10): mostly official API-key providers and an explicit ToS-following stance; no spend caps found; copyleft limits reuse to an unmodified separate process.
- **No gateway at all**: loses the three capabilities above.

## Decision

1. A gateway is **optional** and sits behind a DevWeft contract (OpenAI Chat/Responses- and Anthropic Messages-compatible base URL, model list, health, usage). The controller owns eligibility, no-spend policy and task-level failover. **Default: no gateway** — OpenCode native providers plus Ordewell runner accounts.
2. **Magpie is the first supported gateway, restricted to API-key and local providers.** DevWeft never configures subscription pooling, cross-agent plan reuse, same-provider account failover or warm-up. If Magpie's provider list contains a subscription account, DevWeft marks the gateway ineligible for task routing.
3. **Free Claude Code is an optional second adapter**, run only as an unmodified separate process; DevWeft enforces spend limits for it.
4. **OmniRoute is not used at runtime.** Its MIT free-tier/ToS catalogue may seed DevWeft's provider catalogue (DW-005) with attribution and independent verification.

## Gate result

Passed 2026-12-08 on Magpie `003ea565e1e3097cc60c3c581a3c295c1b640778`, built from source (`CGO_ENABLED=0`, `-tags nogui`) with Go 1.26.11 (checksum-verified), run in a sandboxed HOME on `127.0.0.1` against a local mock OpenAI-compatible upstream; no real provider or paid call. [Test](../research/evidence/magpie_gate.py): 15/15 checks — Anthropic `tools` → OpenAI `function` with schema intact; `tool_calls` → `tool_use` with parsed input and `stop_reason: tool_use`; prior `tool_use`/`tool_result` → assistant `tool_calls` + `role: tool` with matching id; final text with `end_turn`; streaming tool arguments split across deltas reassembled as `input_json_delta`, with `message_delta`/`message_stop`. A mock returning wrong arguments failed 2 checks as expected. The real `~/.config/magpie` was not created.

## Open conditions (before Magpie is enabled by default anywhere)

Not tested at owner's request (scope limited to tool-call translation): spend-limit refusal and behaviour with unknown model prices; detecting subscription providers via `providers.json`/settings API; Windows/macOS runtime; real Claude Code client; image/thinking blocks.

## Consequences

Adds a Go binary (~100 MB) only for users who enable it. Magpie (created 2026-09, very fast release cadence) must be pinned and wrapped behind the DevWeft gateway contract. Terms enforcement stays in DevWeft policy, not in the gateway.

## Reversal

Swap or remove the gateway adapter; the contract and controller are unchanged. With no gateway, OpenCode native providers remain the default path.
