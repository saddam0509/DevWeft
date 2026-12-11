# Proposal

## Why

New owners and students still meet DevWeft through a long MANUAL-TEST-GUIDE and scattered runbooks. Wave 11 needs a short “first 10 minutes” path (setup wizard → first safe task) plus README screenshots so the premium shell is discoverable without a paid subscription or prior agent experience (ADR-041 delivery note).

## What Changes

- Add `docs/operations/FIRST-10-MINUTES.md` with exact commands from a scratch `DEVWEFT_HOME` through discovery/setup wizard, dashboard, and one safe first task (fake-runner or documented equivalent).
- Capture phone (≈390) and desktop (≈1440) screenshots for wizard and dashboard (light/dark where the shell already supports themes) under `docs/research/evidence/first-10-minutes-2026-12-11/`, with a manifest and no secrets.
- Link the guide and 2–4 representative screenshots from `README.md`; keep MANUAL-TEST-GUIDE as the full walkthrough.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none — `skip_specs: true`; documentation and evidence only; no product behaviour change)

## Impact

- Docs: `docs/operations/FIRST-10-MINUTES.md`, `README.md`, evidence folder.
- Code/APIs/deps: none.
- Owner approval: none (no new dependency, spend, install or protected settings). Screenshots must not show keys, tokens, private paths beyond `~`, or customer code.

## Out of scope

- Accessibility audit (M11-02 / #99).
- Learning panels (M11-01 / #98).
- Changing setup-discovery or web-ui behaviour.
- Replacing MANUAL-TEST-GUIDE or RELEASE-0.1-RUNBOOK.

## Traceability

- PRD: DW-003, DW-005, DW-021
- ADRs: ADR-041, ADR-036, ADR-019
- GitHub: #100
- EXECUTION.md: student onboarding / first-run adjacency
