## Why

Catalogue scenarios G01, G02 and G03 (P0: continuous drain, blocked-task isolation, controller restart mid-run) have no end-to-end evidence against the real controller.

## What Changes

- Add `packages/devweft/src/cli/acceptance/continuous-drain-e2e.test.ts`: three tests against a real `devweft serve` with a stand-in agent that reports through the real MCP server.
- Record the drain, isolation and restart behaviour as `continuous-scheduling` requirements. No product code changes.

## Impact

- Adds about 2.5 minutes of Linux-only test time. No new dependency, spend or setting; no owner approval needed.

## Traceability

- PRD: DW-004, DW-008, DW-009.
- ADR: ADR-017 (durable store and restart reconciliation), ADR-039 (queue).
- GitHub issue: none yet.
- Scenarios: SCENARIO-CATALOGUE G01, G02, G03.

## Out of scope

Real agent CLIs, paid models, Windows and macOS runs, product fixes.
