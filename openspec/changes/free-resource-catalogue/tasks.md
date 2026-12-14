# Tasks

Implementation is deferred until after Web UI and TUI acceptance (plan R-P04: spec now, build later). Tasks 1.x are this spec change; tasks 2.x+ are the future implementation change and must not start from this change's archive alone — each needs its own approved proposal if scope grows.

## 1. Specification (this change)

- [x] 1.1 Create proposal.md with traceability (DW-005/012/023/024, ADR-021/031/035, brief §7 FR-01..FR-06 + QA-11/QA-12, issue none yet) — verified by `openspec validate free-resource-catalogue --strict`
- [x] 1.2 Write ADDED delta spec for new capability `free-resource-catalogue` (cost classes, records, estimates, preflight, approval, alternatives, refresh, §7.2 seeds) — verified by `openspec validate free-resource-catalogue --strict`
- [x] 1.3 Write design.md settling D1–D8 (new capability justification, closed cost-class set, non-secret records, forecast estimates, preflight gate, opt-in refresh, seed strategy, conservative staleness) — verified by review against living specs `provider-catalogue`, `provider-eligibility`, `specialist-integrations`
- [x] 1.4 Run `openspec validate free-resource-catalogue --strict` and `openspec validate --all --strict` — both pass clean (57 passed, 0 failed)
- [ ] 1.5 Lead architect reviews the change, then archives it and updates PROJECT-STATUS.md and SESSION-HANDOVER.md (architect-owned files; worker does not edit them)

## 2. Record model and seeds (future implementation change)

- [ ] 2.1 Add resource record types + validation (closed cost-class set, §7 field list, no-secret rule) in a new `resources/` module under `packages/devweft/src/`, with co-located `*.test.ts` covering every spec scenario for cost classes and record trust — verify with `node --test` on the new test file
- [ ] 2.2 Persist records behind the Store port (ADR-017; migration strategy per that change's design) — verify with store tests proving records round-trip and secrets are refused
- [ ] 2.3 Ship §7.2 seed entries with verified source URLs and `last_verified_at`; unknown limits read "verify at implementation" — verify with a seed-validation test asserting every entry has ≥1 source URL, a review date, and no invented numeric limit without a source

## 3. Estimates and preflight (future implementation change)

- [ ] 3.1 Implement cost estimates (amount optional, assumptions, confidence, quota status, forecast labelling) — verify with tests for the FR-03 scenarios, including unknown price showing no number
- [ ] 3.2 Implement preflight gate with named block reasons (`terms-uncertain`, `approval-missing`, `quota-exhausted`, `paid-fallback-possible`, `evidence-stale`, `trial-expired`) — verify with tests for each FR-04/QA-11/QA-12 scenario using fixtures only (no network, no credentials)
- [ ] 3.3 Implement alternatives-on-exhaustion (manual/local alternative always present; pause only affected work; no account cycling) — verify with tests for the FR-05 scenarios

## 4. Refresh (future implementation change)

- [ ] 4.1 Implement opt-in refresh through the running controller with config gate (ADR-031), change warnings, and no silent migration (ADR-035) — verify with tests for the FR-06 scenarios plus a no-network-by-default test
- [ ] 4.2 Expose read-only catalogue views (CLI/API) following the `provider-catalogue` precedent — verify the documented command runs as written and returns records without credentials

## 5. Verification (future implementation change)

- [ ] 5.1 Run `npm run check`, `openspec validate <change> --strict` and `openspec validate --all --strict` — all clean, summary lines recorded in that change's tasks.md
- [ ] 5.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect-owned step at integration)

## Workflow follow-up

- Archive this spec change after lead-architect review; implementation opens a new change after Web UI and TUI acceptance.
- Verify the archived main spec `openspec/specs/free-resource-catalogue/spec.md` carries the Purpose from the delta, then rerun `openspec validate --all --strict`.
