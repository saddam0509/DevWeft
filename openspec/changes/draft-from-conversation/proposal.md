# Proposal: draft-from-conversation

## Why

Found on the 2026-12-24 fresh-install journey: **Draft OpenSpec** writes a fixed template whatever was agreed in the chat. The proposal and design repeat the last message; the spec has one placeholder requirement; `tasks.md` always holds the same three lines ("Review the drafted requirements…", "Implement the change with targeted tests.", "Run openspec validate…"). The linked controller tasks therefore carry no objective or acceptance criteria and sit as drafts ("needs an objective"), and the product's core promise — spec → small, clear tasks a free model can finish — is not met.

## What Changes

- Draft OpenSpec asks the chat's own route (same adapter, model, free-only policy and key-by-reference as the chat) for a structured draft of the conversation: a one-paragraph why, 1–8 requirements each with 1–4 WHEN/THEN scenarios, and 2–12 small tasks each with a title, an objective and acceptance criteria.
- The reply is parsed as JSON, bounded (sizes, counts) and rendered into `proposal.md`, `design.md`, `specs/requirements/spec.md` and `tasks.md`; strict validation runs as today before anything is committed.
- Synced controller tasks get the drafted objective and acceptance criteria, so they are ready (not held drafts) when complete.
- When the model call fails, is refused by policy, or returns output that does not parse or validate, the existing template is used and the result says `drafted: "template"` with the reason; a model draft says `drafted: "model"`. The web and TUI show which one was used.

## Capabilities

### Modified Capabilities

- `client-api`: drafted OpenSpec content comes from the conversation; tasks carry objective and acceptance criteria; template fallback is explicit.

## Impact

- Code: `packages/devweft/src/ideation/seam.ts` (draftOpenSpec), `packages/devweft/src/ideation/index.ts` (renderer, parser, bounds), task sync (objective/acceptance), web `ideation-panel.tsx` result line, TUI chat result line.
- Tests: parser/renderer units (valid, malformed, oversized, injection of path-like or HTML text), seam test with a fake reply (model draft → valid change + tasks with objective; failing reply → template + reason), web/TUI label tests.
- No new dependency; no paid call (free-only refusal still applies before any call); no network beyond the chat's own route.

## Traceability

- PRD: DW-015, DW-022 (ideation to OpenSpec to tasks), DW-021 (no unexpected paid call)
- ADRs: ADR-036 (OpenSpec workflow), ADR-021, ADR-017
- GitHub issue: none yet
- EXECUTION.md: WEB-ONLY-JOURNEY, FIRST-10-MINUTES

## Out of scope

- Multi-change drafts, editing the draft in the browser, and re-drafting an already committed change (existing overwrite rules stay).

## Owner approval

None required: no dependency, spend, install or protected setting.
