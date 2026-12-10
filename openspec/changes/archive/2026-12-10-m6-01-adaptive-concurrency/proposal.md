## Why

The owner asked (2026-12-10) that DevWeft use the laptop or PC to the full: run as many workers in parallel as the machine can sustain, and no more. Today the controller leases every ready task with an eligible candidate, with no machine-aware limit. The approved `device-profile` spec already defines a read-only device profile and a capped concurrency recommendation, but nothing implements it or applies it to dispatch.

Traceability: owner request 2026-12-10; DW-016, DW-021; ADR-023, ADR-031, ADR-017; living spec `device-profile`.

## What Changes

- Implement the `device-profile` module (read-only detection with source and confidence; unknown never zero; free disk on the data root; capped concurrency recommendation with reasons; available sandbox level). Install offers are out of scope here (no installer exists yet).
- New config key `maxWorkers` (hard cap; tighten-only from a repository file).
- The scheduler re-evaluates the recommendation on every tick from live free RAM, CPU count and load, and leases new tasks only up to the recommended count minus running attempts. It never stops a running worker to shrink.
- `devweft device` (CLI through the API) shows the profile and the current recommendation with reasons.

## Capabilities

### Modified Capabilities
- `device-profile`: live adaptive concurrency applied by the scheduler (ADDED).
- `configuration`: `maxWorkers` key (ADDED).

## Impact

New module `packages/devweft/src/device/`; small edits to the controller tick, `cli/serve.ts`, `api/api.ts`, `cli/index.ts`, config schema. No migration, no dependency.
