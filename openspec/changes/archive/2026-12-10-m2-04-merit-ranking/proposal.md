# Proposal

## Why

Scheduler assignment needs DW-008 merit ranking: a pure, deterministic order over the candidates `eligible()` already accepted (ADR-021), with declared inputs and an explanation per candidate. M1-08 ships `eligible()` only; without ranking there is no defined way to pick among eligible models, and any ad-hoc ordering would hide its inputs.

## What Changes

- New `packages/devweft/src/ranking/` module exposing `rank(candidates, ctx)` and `explain(entry)`: `rank()` filters its input through `eligible()` (imported via the models `index.ts` port), scores each surviving candidate from the five declared inputs in the living `merit-ranking` spec, orders by score with the documented canonical tie-break, and returns per-input contributions per candidate.
- No change to `eligible()`, the store, CLI or serve wiring (M2-08), and no network, clock or model calls: every input arrives in `ctx` or on the candidate.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `merit-ranking`: requirement text tightened to settle the mechanics the living spec left to design (internal eligibility filtering, the canonical tie-break sequence, explain's stored-input derivation); scenarios copied unchanged.
- `provider-eligibility`: no requirement text changes; the existing "'Merit ranking runs only on the eligible set'" requirement is covered by ranking tests proving a denied candidate is never ranked.

## Impact

- Code: new files under `packages/devweft/src/ranking/` only. Imports `Candidate`, `EligibilityContext` and `eligible()` from `../models/index.ts`; Node built-ins only, no new packages.
- Affected specs: `merit-ranking` (delta in this change), `provider-eligibility` (covered, unchanged).
- No ADR change, install, spend or configuration change; no owner approval required.

## Traceability

- PRD: DW-008 (DW-007 context).
- ADR: ADR-021 (merit ranks only the eligible set), ADR-038 (integration-first; M1 integrated first).
- GitHub issue: #35.
- EXECUTION.md scenario 4 (free-only single-model operation runs sequentially with no paid calls).
- Living specs: `merit-ranking`; `provider-eligibility` requirement "Merit ranking runs only on the eligible set".
- Archived designs consulted: `2026-12-09-architect-leadership` (ranking inputs and tie-break table) and `2026-12-09-m1-08-eligible` (merit deferred to a later change).
