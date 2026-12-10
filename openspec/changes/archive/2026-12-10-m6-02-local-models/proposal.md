# Proposal: M6-02 — Local model fit (#53)

## Why

Wave 4 implements the approved living capability `openspec/specs/local-models/spec.md`
(fit estimate, catalogue compatibility display, eligibility interaction, download
consent). This change delivers the pure `localmodels/` module: no CLI, API or serve
wiring, no store access, no network — the device-profile probe and the download
itself arrive in later slices.

Traceability: PRD DW-016, DW-018, DW-021; ADR-017 (single writer — untouched),
ADR-021 (eligibility never bypassed), ADR-023 (unknown stays unknown), ADR-028
(no new packages); GitHub issue #53. EXECUTION.md scenarios: none textually
matching beyond the living-spec scenarios implemented here.

## What Changes

- `packages/devweft/src/localmodels/`: `estimateFit` (weights + KV cache + stated
  overhead), `classifyFit` (fits-gpu ≤ free VRAM, else fits-cpu-slow ≤ free RAM,
  else does-not-fit; unreadable VRAM never yields fits-gpu), `DeviceProbe`
  (injectable; `UNKNOWN_DEVICE_PROBE` aligns RAM with `node:os` and leaves VRAM
  unreadable), catalogue reads via `models/` and `catalogue/` public `index.ts`
  only, `recommendLocalModels` filtered through the existing `eligible()` — a
  does-not-fit model is shown with its `requiredMb` and never recommended locally.
- A download offer object (`downloadOffer`) showing size and licence, unknown
  stated as unknown. It never downloads anything and has no side effects.

## Capabilities

### Modified Capabilities
- None. The living spec `local-models` is implemented as written; `skip_specs` is
  set because no delta refines it.

## Impact

New files under `packages/devweft/src/localmodels/` (module + tests) and this
change directory. No edits to shared files, no schema change, no dependency.

## Out of scope

CLI, API and serve wiring; the device-profile detection task (M6-01 sibling) and
its probe implementation; any actual download, install or store write; presenting
the offer interactively (a later task).
