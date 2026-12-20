# Proposal: ai-requirements-chat-and-spec-pipeline

## Problem
DevWeft currently has only task-scoped steering notes (`conversation.sendNote`) for an already-running worker. Users cannot open an interactive AI chat to brainstorm, refine ideas, discuss requirements with any free or paid provider (OmniRoute, OpenCode, Claude, Codex, Grok, Cursor, Antigravity, Gemini, Ollama, custom endpoints), save the outcome as a project BRS/PRD document, and generate a validated OpenSpec change ready for implementation.

## Traceability
- **PRD:** DW-003, DW-005, DW-006, DW-007, DW-011, DW-013, DW-015, DW-021, DW-022, DW-023
- **ADRs:** ADR-015, ADR-017, ADR-018, ADR-019, ADR-020, ADR-021, ADR-036
- **GitHub issue:** none yet
- **EXECUTION.md scenarios:** ideation-to-spec workflow without surprise spend
- **Evidence:** `docs/research/product-ux-benchmark-2026-12.md`, owner decision 2026-12-21 (dual adapter: native CLIs + OpenAI/Anthropic HTTP endpoints)

## Out of scope
- Credential scraping, MITM, or subscription pooling (`DW-006`, `ADR-015`).
- Built-in code editor/LSP/debugger (owner chose agent-first workspace).
- Paid calls without explicit user eligibility / free-only policy check.

## Owner approval required
- None for core module/routes/UI (zero new dependencies; uses built-in `node:http`/`fetch` and existing CLI runner ports). Live calls to paid providers remain strictly user-initiated and policy-gated.
