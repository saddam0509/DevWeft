# Proposal

## Why

R-V11: overlay entry in allowedRunners is eligible on a real install (M01 blocker, P0).
After `recipe apply omniroute-gateway --confirm-overlay`, a new task stayed `ready`
with reasons `["not-listed","no-tool-calls"]`, `candidateCount 1`, role `coder` — even
after controller restart. The overlay entry in `allowedRunners` was not making the
candidate `listed`+`eligible`.

## What Changes

Fix `buildCandidates` in `packages/devweft/src/cli/candidates.ts` to:

1. **Overlay rescue only when gateway cannot evaluate members**: `overlayRescue =
   !result.eligible && routeMembers === undefined` — overlay evidence only rescues
   when the gateway threw/401 with no token, NOT when the gateway returned members
   and judged them ineligible (security critical: keeps `listed=false` for
   paid/ineligible members).

2. **Overlay entry lookup**: `overlayEntry = reviewByKey.get(\`${provider}/${model}\`)
   — look up the reviewed overlay entry by provider/model key.

3. **listed/listingSource derivation**: When `overlayRescue && overlayEntry?.toolCall=true`,
   candidate gets `listed: true` with `listingSource: 'overlay'`, preserving the
   overlay's evidence (cost, limit, toolCall) for the `eligible()` check.

4. **Empty-member-list bug fix**: When `overlayRescue && overlayEntry`, use the
   entry's data directly instead of `[].every()` / `Math.max()` which gives
   `-Infinity` with zero members.

5. **Gateway verdict stands when members present**: When the gateway has members
   and judges them ineligible, `listed` stays `false`.

## Traceability

- **PRD ids**: DW-xxx (see DEVELOPMENT-PLAN.md for mapping)
- **ADR ids**: ADR-021, ADR-036, ADR-037, ADR-041
- **GitHub issue**: task/r-v11-overlay-eligible
- **EXECUTION.md scenarios affected**: M01 blocker, P0, R-V11

## Out of scope

- No new dependencies
- No ADR changes
- No config file modifications
- No GitHub protected settings changes

## Owner actions required

None — this change is within the continuous-development mandate and does not
require owner approval for new dependency, install, spend, or GitHub setting.

## Execution scenarios affected

- R-V11 overlay entry in allowedRunners eligible on real install (M01 blocker, P0)
- Gateway 401 + overlay rescue
- Gateway ineligible member verdict stands
- (deferred) model list with no catalogue - separate follow-up
- OpenSpec change validate --strict