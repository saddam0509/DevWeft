## Why
Four small fixes the lead architect committed on 2026-12-22 during the R-V wave changed behaviour without an OpenSpec change (68e4ec1, 49a21d9, 9cb69b6, bba47f2). This change records them in the living specs (ADR-036).

## What Changes
- Watchdog: a nudge the agent manager refuses as a duplicate for a live holder is not a recovery attempt (68e4ec1).
- Watchdog: the provider-error wait also covers finished and idle holders, and searches only output lines of the screen (49a21d9, 9cb69b6).
- Recipes: apply reads `allowedRunners` from the config file, not a stale in-memory copy (bba47f2, found on the live M01 rerun).

## Impact
`scripts/ops/devweft_watchdog.py` (+ tests), `packages/devweft/src/cli/serve.ts` (+ `serve-recipes-routes.test.ts`). Already implemented and tested; no new dependency.
