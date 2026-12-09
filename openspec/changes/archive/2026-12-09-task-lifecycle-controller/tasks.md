# Tasks

Note: M0 is documentation-only, so this change lists documentation tasks only inside this change. Code implementation is a later M1 change.

## 1. Documentation completeness

- [x] 1.1 Traceability check: verify proposal.md cites PRD ids (DW-004, DW-007, DW-008, DW-009, DW-010, DW-011, DW-014, DW-022, DW-023, DW-024), ADRs (ADR-013, ADR-014, ADR-017, ADR-018, ADR-021, ADR-022, ADR-023, ADR-028, ADR-033, ADR-036), GitHub issue "none yet" and EXECUTION scenarios 2, 3, 5, 8, 9; verify with `grep -n "DW-\|ADR-" openspec/changes/task-lifecycle-controller/proposal.md` — Result: all ids, "none yet" and scenarios 2, 3, 5, 8, 9 present (proposal.md:43-46).
- [x] 1.2 Spec coverage check: verify every requirement in specs/task-lifecycle/spec.md and specs/controller-recovery/spec.md cites a PRD or ADR id and every scenario is deterministic WHEN/THEN testable without paid model calls; verify by inspection against openspec/config.yaml specs rules — Result: all 19 requirements cite PRD/ADR ids; all 52 scenarios are deterministic WHEN/THEN with no paid calls.
- [x] 1.3 Design review: verify design.md references ADR-014, ADR-017, ADR-018, ADR-021, ADR-022, ADR-028, ADR-033 and the Store/Api/CheckoutProvider ports, and records ADR conflicts under Open questions; verify by inspection — Result: all ADRs and ports present; Open questions item 4 records no ADR conflict (fixed lease-expiry wording to match spec: running→retryable, unstarted→ready).

## 2. Validation

- [x] 2.1 Run `openspec validate task-lifecycle-controller --strict` from the repository root and verify it exits cleanly with no errors or warnings — Result: `Change 'task-lifecycle-controller' is valid` (exit 0).
- [x] 2.2 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration (workers do not edit them)
