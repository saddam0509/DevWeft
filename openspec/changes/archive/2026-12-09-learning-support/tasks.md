# Tasks

Documentation only (M0). All tasks touch only `openspec/changes/learning-support/`.

## 1. Traceability checks

- [x] 1.1 Verify every requirement in `specs/learning-support/spec.md` cites at least one PRD id (DW-021, DW-003, DW-022) or ADR id, or VISION.md principle 11, in its text — run `grep -c "DW-0\|ADR-\|principle 11" openspec/changes/learning-support/specs/learning-support/spec.md` and confirm each `### Requirement:` block has a citation line — Result: 11/11 requirements cite DW/ADR/principle 11 (12 citation lines); confirmed per-block.
- [x] 1.2 Verify requirement descriptions stay under 500 characters — the strict validation in task 3.1 reports any over-length description — Result: all 11 descriptions 249–365 chars; under 500.

## 2. Acceptance criteria checks (proposal criteria 1–4)

- [x] 2.1 Criterion 1 — preset scenarios in `specs/learning-support/spec.md`: confirm scenarios exist for `student` setting free-only with learning on, every value overridable, no feature hidden, and a project file unable to widen spend through a preset — verify by reading the preset and tighten-only requirements and their scenarios — Result: confirmed present (student free-only+learning on; individually overridable; nothing hidden; project preset widening ignored and reported).
- [x] 2.2 Criterion 2 — explanation scenarios: confirm scenarios exist for generation only by an eligible model under the policy, labelled and linked record with no state change, skip with a reason when no model is eligible (including only-paid-under-free-only and no-diff), and non-model aids still working — verify by reading the explanation and non-model-aid requirements and their scenarios — Result: confirmed present (eligible-only via stub; labelled/linked record; no state change; skip reasons for no-model, only-paid-under-free-only, no-diff; non-model aids still work).
- [x] 2.3 Criterion 3 — free-first ordering scenarios: confirm scenarios exist for free/local ordered first, paid labelled, and unknown price never labelled free — verify by reading the ordering requirement and its scenarios — Result: confirmed present (free/local first; paid and unknown labelled; unknown never shown as free).
- [x] 2.4 Criterion 4 — contracts verbatim in `design.md`: diff the "Shared contracts" section of `proposal.md` against the contracts block in `design.md` under "Shared contracts (from the proposal, verbatim)" and confirm they match word for word — run `diff <(sed -n '/## Shared contracts/,/## Impact/p' openspec/changes/learning-support/proposal.md) <(sed -n '/### Shared contracts/,/### Preset table/p' openspec/changes/learning-support/design.md)` and inspect any differences (heading lines excepted) — Result: contract blocks identical byte-for-byte.

## 3. Validation

- [x] 3.1 Criterion 5 — run `openspec validate learning-support --strict` in the worktree and confirm it passes with exit code 0 — Result: "Change 'learning-support' is valid", exit 0.

## 4. Integration

- [ ] 4.1 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration
