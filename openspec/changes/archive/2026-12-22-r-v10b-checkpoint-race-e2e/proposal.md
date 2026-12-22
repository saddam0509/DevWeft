## Why

Acceptance scenarios F07 (worker provider stop mid-task) and F08 (split-brain race) in `docs/acceptance/SCENARIO-CATALOGUE.md` had no end-to-end proof (PRD DW-010; ADR-017, ADR-021).

## What Changes

- Add `packages/devweft/src/cli/acceptance/checkpoint-race-e2e.test.ts`: a real `devweft serve`, a stand-in agent and git.
- No product code changes here. The F07 condition "no relaunch on the paused account before the reset" first recorded a product bug as a skipped test; it now runs and passes with the fix in change `runtime-limit-pause-respected`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `architect-leadership`: adds end-to-end proof requirements.

## Impact

Tests only; Linux only, skipped without git.
