## Approval and dependencies

- [x] Architect reviews and approves the fixture-backed scope and opens its GitHub issue. Record M1-08 as the implementation prerequisite. Separate the M2 catalogue and gateway adapter as dependencies for runtime wiring.
- Required worker skills: API and interface design, test-driven development, security and hardening, OpenSpec apply. The worker uses the approved free model and a dedicated task checkout. Start with Graphify queries for `priceClass()`, ADR-021, and the provider catalogue OpenSpec design.

## Implementation and evidence

- [x] Add price, access and listing evidence resolution inside `packages/devweft/src/models/`, without changing the stable reason order. Tests cover documented eligibility rules and unsupported configured model metadata.
- [x] Add pure gateway-member eligibility fixtures. Cover paid or unknown fallback, unknown topology, training consent and canonical same-provider recovery. Use existing rules and no network, credentials or live provider probes.
- [x] Run targeted models tests, `npm run check`, and `openspec validate m2-priced-candidate-resolution --strict`. Report tests, affected files and any disagreement with the existing catalogue contracts. Evidence: `resolve.test.ts` 24/24 pass; `npm run check` 467 pass / 0 fail / 1 skipped; `openspec validate m2-priced-candidate-resolution --strict` valid.
- [x] Lead architect reviews the actual changes, archives the change after verification and updates the project status and session handover.
