# Proposal

## Why

DevWeft must prove its architect failover and quota-continuation behaviour end-to-end against the real `devweft serve` loopback with a stand-in agent. The F02–F09 and M03 scenarios in `docs/acceptance/SCENARIO-CATALOGUE.md` already state pass criteria but no E2E test file exercises them against a live controller. This change adds that test file plus the OpenSpec acceptance-delta requirement that states the evidence the product must show.

## What Changes

- **New E2E test file** `packages/devweft/src/cli/acceptance/failover-continuation-e2e.test.ts`: real-process `devweft serve` on a temp `--home`, stand-in agent scripts on a private PATH, loopback API/CLI assertions for F02–F09 and M03.
- **New OpenSpec change** `openspec/changes/r-v04-failover-continuation-e2e/`: proposal, design, tasks, and an **ADDED** requirement delta in `openspec/specs/architect-leadership/spec.md` stating the acceptance evidence each F-scenario must produce.
- No product code is changed. Where the product lacks a behaviour, the test asserts the catalogue pass criterion and marks the case `test.todo` with a named product gap.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `continuous-scheduling`: an E2E acceptance test for architect failover, reset continuation and no-paid-fallback behaviour.

## Impact

- **Code:** one new test file; no product source changes.
- **Tests:** `packages/devweft/src/cli/acceptance/failover-continuation-e2e.test.ts` (E2E, real serve + stand-in agent, loopback).
- **Docs:** `openspec/specs/architect-leadership/spec.md` delta; acceptance catalogue traceability.
- **No new dependency**, no network, no real provider calls, no credentials (ADR-028, ADR-035).
- **No owner-only item.** The test uses free routes only and a stand-in agent.

## Traceability

- **PRD:** DW-006, DW-007, DW-008, DW-009, DW-010, DW-011, DW-025.
- **ADRs:** ADR-036 (OpenSpec), ADR-039 (queue/operations), ADR-040 (architect failover/handoff), ADR-021 (no unexpected paid call).
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** E2 (architect failover, deputy takes leadership, epoch increments), MM-06 (mid-journey architect provider stop → deputy → reset → primary returns).
- **Research:** scenario catalogue pass criteria in `docs/acceptance/SCENARIO-CATALOGUE.md` §F.

## Owner approval

None required. Free routes only; a stand-in agent; no paid service.

## Out of scope

- Changing product code (another worker R-V01 may be editing it).
- Installing the product on the owner's machine (A-scenarios).
- The watchdog drill F10 and real-agent E10 scenarios (they need real credentials/agents).
