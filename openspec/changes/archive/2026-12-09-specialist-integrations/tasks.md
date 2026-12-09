# Tasks

Documentation checks only for this M0 change. No code tasks.

## 1. Traceability

- [x] 1.1 In `openspec/changes/specialist-integrations/specs/specialist-integrations/spec.md`, verify every requirement cites a PRD id (DW-xxx) or ADR id in its text and that no consumed capability (`plugin-host`, `plugin-intake`, `provider-eligibility`, `task-lifecycle`, `test-evidence`, `logging`) is restated, only referenced by name. Verify: grep for `DW-`/`ADR-` in each requirement block and review the spec against proposal.md Shared contracts. — Result: 10/10 requirements cite DW/ADR; consumed capabilities referenced by name only.
- [x] 1.2 In `openspec/changes/specialist-integrations/design.md`, verify both contracts from proposal.md Shared contracts appear verbatim, and that the matching rule plus lease-tied activation/deactivation sequence are present. Verify: diff the "Shared contracts" sections of proposal.md and design.md. — Result: both contracts verbatim in design.md; matching rule and lease sequence present.
- [x] 1.3 Verify proposal.md scope and its "Shared contracts" section are unchanged by this change. Verify: review the diff for `openspec/changes/specialist-integrations/proposal.md` (no edits). — Result: `git diff` on proposal.md is empty; scope and Shared contracts unchanged.

## 2. Proposal acceptance criteria

- [x] 2.1 Criterion 1 (matching): verify spec scenarios cover needs fully covered, partly covered with missing tags listed, no approved adapter (capability unavailable, no fallback), and unapproved or digest-mismatched adapter never activated — in `specs/specialist-integrations/spec.md` (Capability matching from task needs; Approval and digest gate, off by default; Deterministic adapter selection). — Result: all four matching cases have scenarios.
- [x] 2.2 Criterion 2 (activation): verify spec scenarios cover tools exposed only to the leased task's worker, removed when the lease ends, another task cannot call them, and a lease ending mid-call aborts the call — in `specs/specialist-integrations/spec.md` (Per-task activation scope; Deactivation at lease end). — Result: leased-only exposure, cross-task refusal, removal at lease end, and mid-call abort all have scenarios.
- [x] 2.3 Criterion 3 (model gate and origins): verify spec scenarios cover an adapter needing a model using only an eligible model, no eligible model reporting unavailable, and network use limited to declared origins (undeclared origin denied) — in `specs/specialist-integrations/spec.md` (Model eligibility gate; Declared origins only). — Result: eligible-only use, no-eligible unavailable, and undeclared-origin denial all have scenarios.
- [x] 2.4 Criterion 4 (contracts verbatim): verify both owned contracts appear verbatim in `design.md` "Shared contracts". Verify: task 1.2 diff is empty for the contract lines. — Result: contract lines identical between proposal.md and design.md.
- [x] 2.5 Verify every spec scenario is deterministic and testable without model calls (stub adapters, stub eligible model, held-in-flight stub call) and that failure states are covered, not only the happy path. Verify: read all `#### Scenario:` blocks in `specs/specialist-integrations/spec.md`. — Result: 24 scenarios, all stub-based and deterministic; failure states covered.

## 3. Validation and integration

- [x] 3.1 Run `openspec validate specialist-integrations --strict` from the worktree root and record its output in the task report. Verify: command exits 0 with no errors. — Result: `Change 'specialist-integrations' is valid` (exit 0), rerun at apply.
- [ ] 3.2 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration.

## Workflow follow-up

- Archive the change after lead-architect review passes, then run `openspec validate --all --strict` (per ADR-036; not part of this documentation task).
