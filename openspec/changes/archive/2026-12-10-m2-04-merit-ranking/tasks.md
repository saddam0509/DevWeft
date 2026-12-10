# Tasks: M2-04 merit ranking

## Approval and dependencies

- [x] Lead architect reviews and approves the fixture-backed scope. M1 integrated (`eligible()` in `packages/devweft/src/models/index.ts`) is the implementation prerequisite; M2-08 wiring is downstream.

## Implementation and evidence

- [x] Tests first (`packages/devweft/src/ranking/rank.test.ts`, `node:test`): every `merit-ranking` living-spec scenario plus the `provider-eligibility` "Merit ranking runs only on the eligible set" scenario — ineligible exclusion, empty set, deterministic ties and repeat identity, capability fit, pass rate, headroom, contributions sum, explain without calls, single-model ranking, no paid fallback.
- [x] Implement `packages/devweft/src/ranking/index.ts` (`rank()`, `explain()`, types): pure scoring over the five declared inputs, canonical tie-break (score → preference index → `provider/model` key → candidate id), models imported only via `../models/index.ts`, Node built-ins only.
- [x] Run `npm run check` and `openspec validate m2-04-merit-ranking --strict`; tick this file as each item completes.
- [x] Lead architect reviews the actual changes, archives the change after verification and updates the project status and session handover.
