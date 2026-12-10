## Why

The owner asked (2026-12-10) for an option to show the providers' available quota. DevWeft stores account sign-in state and limit pauses, but has no view of them per provider, and no port for real remaining-quota figures.

Traceability: owner request 2026-12-10; DW-006, DW-008; ADR-021, ADR-015, ADR-017; living spec `provider-accounts`.

## What Changes

- A read-only quota view per account: provider, signed-in state, availability (available, or limit-paused until a reset time and its source), recent use by DevWeft (attempts in the last 24 hours), and remaining quota only when a quota reader reports it, with source and time. Otherwise the value is "unknown", never estimated.
- A `QuotaReader` port so official sources can be added per provider. None ships enabled in this change; the OmniRoute gateway reader is deferred until its quota endpoint is confirmed.
- `GET /v1/quota` (read scope) and `devweft quota` (CLI through the API, with `--json`).

## Capabilities

### Modified Capabilities
- `provider-accounts`: quota view (ADDED).

## Impact

New files in `packages/devweft/src/accounts/`; small additions to `api/api.ts`, `cli/serve.ts`, `cli/index.ts`, and a new `cli/quota.ts`. No migration, no dependency, no network call by default.
