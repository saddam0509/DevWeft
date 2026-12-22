## Why
Live M01 rerun on build 9fdb765: the first task still had no eligible candidate. The candidates join dropped the recipe-written overlay entry for `omniroute/coding-free-fallback` as `provider-attestation-stale`: a provider row `omniroute` is registered, and recipe apply wrote the entry without the `attestedOrigin` stamp that `POST /v1/overlay/entries` adds, while the row had no stamp either.

## What Changes
- Recipe apply stamps each confirmed overlay entry with its registered provider's current origin and keeps the provider-row stamp in step, exactly as the overlay route does (shared helpers).

## Impact
`packages/devweft/src/cli/serve.ts` (stamping helpers used by both write paths), test in `serve-recipes-routes.test.ts`.
