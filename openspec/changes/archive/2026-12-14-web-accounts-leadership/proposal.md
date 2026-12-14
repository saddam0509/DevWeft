# Proposal

## Why

The controller exposes full provider-account, quota and architect-leadership APIs (`GET/POST /v1/accounts`, `/v1/accounts/:id/commands`, `GET /v1/quota`, `GET/POST /v1/projects/:id/leadership`) that the Web UI never calls, so the owner cannot see or manage the authorised accounts behind each provider, choose which models may act as architect (or their order), or see the lease, epoch and handover history (DESIGN §06 "Agent and provider pages"). R-N02 wires those APIs into the existing Providers and Agents surfaces.

## What Changes

- **Providers › Accounts tab**: a table (Provider, account label/id, signed-in/paused status with reason, quota with local reset time and UTC tooltip, source and verified age, actions) backed by `GET /v1/accounts` joined with `GET /v1/quota` by account id; Sign in / Sign out / Pause / Clear pause through the existing account commands; an Add-account form (provider, account id/label, optional initial sign-in) following the account API contract and never taking secrets; explicit loading, empty, error and stale states.
- **Agents › Workers, Architect section**: current holder, epoch (token), state and acquired time from `GET /v1/projects/:id/leadership`; next candidate in order and last successful probe `—` "not reported" (the API provides neither); the reason for the last handover refusal (none exists — honest empty copy); a Leadership history table (epoch, holder, from→to, time, reason) from the stored `leadership.*` events; and a "Choose architects" ordered editor over the saved `candidateIds` (move up/down buttons, add/remove) with a confirm step explaining the change takes effect at the next handover, saved through `POST /v1/projects/:id/leadership`.
- **One additive controller read**: `GET /v1/projects/:id/leadership` gains `acquiredAt`, `renewedAt` (from the lease row) and `history` (bounded, newest-first, derived from stored `leadership.*` events) — additive fields only, reported to the architect before editing per the task rule.
- Palette entries for both surfaces (new `accounts` section id in the Providers area; the leadership editor has no new section).

Out of scope: any account/leadership write semantics, quota readers, probes, ownership/role fields the API does not provide, editing ADRs/`openspec/specs/`/status files, commits, pushes and archiving.

## Capabilities

### New Capabilities
- (none)

### Modified Capabilities
- `web-ui`: ADDED requirements for the Accounts tab, the Architect leadership section and the additive leadership read fields.

## Impact

- Affected: `packages/web/src/accounts-model.ts`, `accounts-view.ts` (new), `leadership-model.ts`, `leadership-view.ts` (new), `api.ts` (accounts/quota/models/leadership clients), `sections.ts` + `palette.ts` (Accounts section/labels), `providers-hub.tsx` (tab switch), `projects-agents-pages.tsx` + `agents-view.ts` (Architect section wiring), `main.tsx` + `shell.tsx` (section plumbing), `styles.css` (one `.acc-` block), `packages/web/test/*`.
- Additive-only change in `packages/devweft/src/api/api.ts` (leadership GET fields) with a controller test; no existing field changes meaning.
- No new npm dependency, no paid service, no telemetry.

## Traceability

- **PRD**: DW-006 (provider accounts and quota), DW-007 (architect leadership), DW-010 (leadership recovery), DW-024 (status legibility).
- **ADR**: ADR-018 (same-origin client), ADR-019 (React/Vite UI).
- **GitHub issue**: none yet (lead architect opens at integrate time).
- **EXECUTION.md**: no scenario text changes; the surfaces are read/write through existing routes.

## Owner approval

None required: no new dependency, spend, install or protected setting. The one controller-file touch is reported to the architect before editing.
