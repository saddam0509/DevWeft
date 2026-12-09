# Tasks

Documentation only (M0). No code, no dependencies, no commit or push by the worker.

## 1. Traceability checks

- [x] 1.1 Verify every requirement in `specs/architect-leadership/spec.md` and `specs/merit-ranking/spec.md` cites a PRD id (DW-007, DW-008, DW-010) or ADR id (ADR-021, ADR-017, ADR-015), and that the proposal Traceability section still lists DW-007, DW-008, DW-010, ADR-021, ADR-017, ADR-015, GitHub issue #9, and EXECUTION.md scenarios 2 and 4.
- [x] 1.2 Verify requirement text (between `### Requirement:` and the first scenario) is under 500 characters in both specs, that every scenario has a WHEN and a THEN, and that no requirement restates `eligible()`, fencing, or the task-lifecycle rules it consumes.

## 2. Acceptance criteria checks (proposal criteria 1-5)

- [x] 2.1 Criterion 1 — Handover scenarios: confirm `specs/architect-leadership/spec.md` covers leader limit pause with deputy takeover and stale-token refusal, no-deputy vacancy with the work-continues rule, and anti-flap after recovery.
- [x] 2.2 Criterion 2 — Ranking scenarios: confirm `specs/merit-ranking/spec.md` covers deterministic order, explained contributions, ineligible high-merit exclusion, and free-only single model.
- [x] 2.3 Criterion 3 — Stored state only: confirm the "New leader resumes from stored state only" requirement leaves no scenario where the new leader relies on unrecorded context.
- [x] 2.4 Criterion 4 — Verbatim contracts: diff the three shared-contract bullets in `proposal.md` against the "Shared contracts (from proposal, verbatim)" section of `design.md` and confirm they are identical.
- [x] 2.5 Criterion 5 — Validation: run `openspec validate architect-leadership --strict` from the worktree root and record its output in the task report; it must pass clean.

## 3. Integration

- [x] 3.1 Run `openspec validate architect-leadership --strict` one final time after any corrections from review, and record the output; do not apply or archive (planning only).
- [ ] 3.2 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration.
