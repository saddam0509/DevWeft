# Tasks

Documentation only (M0). No code, install, network, commit or push in this change.

## 1. Traceability and contract checks

- [x] 1.1 Verify every requirement in `specs/browser-manager/spec.md` and `specs/test-evidence/spec.md` cites a PRD id (DW-017, DW-022, DW-023 or DW-024) or an ADR id (ADR-022, ADR-023, ADR-026 or ADR-033) in its text, and that each scenario is deterministic WHEN/THEN without model calls and covers its failure states (engine missing, crash mid-check, undeclared origin, tampered evidence, no qualifying engine) — checker: grep the spec files for `DW-`/`ADR-` per requirement block and confirm each failure scenario exists
- [x] 1.2 Verify the four contracts in `design.md` (Shared contracts) match `proposal.md` verbatim, and that the engine-capability matrix and routing decision table in `design.md` match the routing requirements in `specs/browser-manager/spec.md` — checker: text diff of the Shared contracts sections plus a manual cross-read of design tables against spec scenarios
- [x] 1.3 Verify the Lightpanda AGPL position is recorded as parked for the owner in `design.md` Open questions and that no ADR conflict is silently resolved — checker: read `design.md` Open questions against `proposal.md` Impact / Owner approval

## 2. Acceptance checks (proposal criteria 1-6)

- [x] 2.1 Criterion 1 — routing: confirm scenarios exist for cheapest qualifying engine, full engine for visual/layout/PDF, logged DOM fallback, and `unsupported` with no qualifying engine, in `specs/browser-manager/spec.md` — checker: requirement/scenario names "Cheapest qualifying engine is selected", "Visual and full-fidelity checks always use a full engine", "Fallback after error is DOM-only and logged", "No qualifying engine means unsupported"
- [x] 2.2 Criterion 2 — isolation: confirm scenarios exist for no cookie carry-over between tasks and aborted undeclared-origin requests, in `specs/browser-manager/spec.md` — checker: scenarios "Cookies do not carry over between tasks" and "Undeclared origin request is aborted"
- [x] 2.3 Criterion 3 — evidence: confirm scenarios exist for hashed, task/attempt-linked, verifiable evidence and a changed file failing its hash, in `specs/test-evidence/spec.md` — checker: scenarios "Recording evidence returns its hash", "Evidence is findable by task and attempt", "Changed file fails verification"
- [x] 2.4 Criterion 4 — no silent install: confirm scenarios exist for offering installation when no engine is installed, declining, and installing only after agreement, in `specs/browser-manager/spec.md` — checker: scenarios under requirement "No engine installed, no silent install"
- [x] 2.5 Criterion 5 — contracts verbatim in `design.md`: checker: diff the Shared contracts block in `design.md` against `proposal.md` (task 1.2)
- [x] 2.6 Criterion 6 — run `openspec validate browser-evidence --strict` in the change worktree and record its output in the task report — checker: command exits clean

## 3. Integration

- [ ] 3.1 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration — checker: both files name this change, its acceptance evidence and any open questions after integration
