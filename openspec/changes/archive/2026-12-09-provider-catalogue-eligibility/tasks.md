# Tasks: provider-catalogue-eligibility (M0 — documentation only)

> **Note:** This change is M0 (documentation only). Code implementation is a later M1 change in a separate worktree and branch. Workers never edit PROJECT-STATUS.md or SESSION-HANDOVER.md.

- [x] **Traceability check** — Verify the proposal lists DW-005, DW-006, DW-007, DW-008, DW-011, DW-023; ADR-015, ADR-021, ADR-031, ADR-035; GitHub issue "none yet"; EXECUTION.md scenarios 1, 2, 4, 5 with the real descriptions. Touches `openspec/changes/provider-catalogue-eligibility/proposal.md`. Check: Traceability section matches. — Result: PASS (all ids + real scenario descriptions present; script verified 2026-12-09).
- [x] **Deterministic scenarios check** — Confirm every scenario is testable without paid model calls and covers failure states: catalogue missing, refresh failure, signed-out, paused, all ineligible. Touches `openspec/changes/provider-catalogue-eligibility/specs/provider-eligibility/spec.md`, `specs/provider-catalogue/spec.md`, `specs/provider-accounts/spec.md`, `design.md`. Check: each scenario has a deterministic WHEN/THEN form using mocked catalogue/account data only; canonical reason order is stated in `provider-eligibility`. — Result: PASS (24 requirements, 61 scenarios, one WHEN/THEN each, no citations missing, canonical order stated).
- [x] **OpenSpec validation** — Run `openspec validate provider-catalogue-eligibility --strict` in the repository root. Touches all artifacts under `openspec/changes/provider-catalogue-eligibility/`. Check: validation exits 0 with no errors. — Result: PASS (`Change 'provider-catalogue-eligibility' is valid`, exit 0).
- [x] **Conflict check** — Confirm the design contradicts no accepted ADR; open questions recorded in design.md (keychain access method per ADR-021, real overlay entries per ADR-021, Windows/macOS coverage, budget-amount/ceiling alignment, merit ranking as a later change). Touches `openspec/changes/provider-catalogue-eligibility/design.md`. Check: no unrecorded ADR conflicts. — Result: PASS (5 open questions recorded; no libsecret claim; no ADR contradictions found).
- [ ] **Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration** — Performed by the lead architect only, at integration/archive time; workers must not edit those files. Touches `PROJECT-STATUS.md`, `SESSION-HANDOVER.md`. Check: status/handover reflect the archived change.

## Out of scope for this change
- Implementation of `eligible()`, `recoveryCandidates()`, price class logic (later M1 change).
- CLI command implementations and HTTP endpoints (later M1 change).
- Database migrations for `catalogue_snapshot`, `overlay`, `limit_pauses`, `accounts`, `project_settings` (later M1 change).
- Magpie gateway integration (later M1 change).
- Keychain access method selection (owner decision required per ADR-021).
- Overlay entries verification (recurring reviewable task per ADR-021).
- Budget amounts and per-task cost ceilings (scheduler change `task-lifecycle-controller`).
- Merit ranking specification (DW-008) — a later change.
