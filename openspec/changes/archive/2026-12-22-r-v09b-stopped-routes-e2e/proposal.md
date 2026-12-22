## Why

Acceptance scenarios F04 (all architects unavailable) and F09 (no paid fallback) in
`docs/acceptance/SCENARIO-CATALOGUE.md` have no end-to-end evidence. (DW-004, DW-007, DW-009; ADR-017, ADR-021)

## What Changes

- Add `packages/devweft/src/cli/acceptance/stopped-routes-e2e.test.ts` with a real `serve` and a stand-in agent.
- Record the two behaviours as continuous-scheduling requirements. No product code changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-scheduling`: behaviour with every architect or every free route limit-paused.

## Impact

Tests only. No GitHub issue is recorded for this change.
