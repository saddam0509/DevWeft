# Tasks

Documentation checks only. The code implementing this spec is a later M3 change; nothing here authorises implementation in M0.

## 1. Traceability checks

- [x] 1.1 Verify every requirement in `specs/skill-intake/spec.md` and `specs/skill-registry/spec.md` cites at least one PRD id (DW-012, DW-013, DW-022, DW-023) or ADR id (ADR-024, ADR-022, ADR-017) in its text; check: grep each `### Requirement:` block for a DW-/ADR- citation, zero uncited requirements — Result: 27 requirements (16+11), 0 uncited.
- [x] 1.2 Verify every requirement text is 500 characters or fewer and every scenario has a WHEN and a THEN step; check: `openspec validate skill-intake --strict` reports no warnings (run in 3.1) — Result: 0 over 500 chars; all 83 scenarios have WHEN+THEN; strict validate passes (3.1).
- [x] 1.3 Verify no requirement contradicts ADR-024, ADR-022 (L2), or ADR-017, and conflicts appear only under design.md `## Open Questions`; check: read each requirement against the three ADR Decision sections and list any mismatch — Result: no contradictions found; open items are Q1–Q6 in design.md only.

## 2. Acceptance-criteria checks (proposal criteria 1-6)

- [x] 2.1 Criterion 1: confirm scenarios exist for each inspector finding type (symlink escape, binary, install script, lifecycle hook, unparsable package.json, oversize file/total, invalid name, missing/oversize description, missing SKILL.md, executable, internal symlink, allowed-tools), an unknown licence, an incomplete scan, and each risk level (high blocked, high owner override recorded per digest with reason, medium human review, low one-click) in `specs/skill-intake/spec.md`; check: scenario titles listed per finding type, none missing — Result: all 21 named scenarios present, none missing.
- [x] 2.2 Criterion 2: confirm digest-mismatch re-quarantine and upgrade full re-intake scenarios exist in `specs/skill-registry/spec.md`; check: scenarios `Mismatch re-quarantines` and `Upgrade re-enters quarantine` present, old approval does not carry to the new digest — Result: both present; `Old approval does not approve the upgrade` confirms no carry-over.
- [x] 2.3 Criterion 3: confirm activation copies only selected, approved, digest-matching skills into one task's checkout with no global injection and no symlinks; check: scenarios under `Per-task activation copies selected skills only` and `Activation refuses unapproved or mismatched skills` present — Result: all 7 scenarios present including no-global-injection and never-symlink.
- [x] 2.4 Criterion 4: confirm a remote principal cannot approve, override, revoke, or roll back in both specs; check: scenarios `Remote principal cannot approve`, `Remote principal cannot override`, `Remote principal cannot revoke`, `Remote principal cannot roll back` present — Result: all four present (approve/override in skill-intake; revoke/roll back in skill-registry).
- [x] 2.5 Criterion 5: confirm `SkillScanner.scan`, `SkillRegistry.activate`, and the six event kinds appear verbatim in `design.md` D5, matching proposal.md §Shared contracts character for character; check: diff of the three lines in proposal.md vs design.md is empty — Result: diff empty (VERBATIM-OK).
- [x] 2.6 Criterion 6: confirm `design.md` names columns, keys, and indexes for `skills`, `skill_findings`, and `skill_approvals` (D8) and consumed contracts (`SandboxBackend.run(spec, 'L2')`, `redact()`, `log()`, `Config.get()`, `Platform.paths()`, `admit()` local scope) are referenced by name only; check: read D8 tables and D7, no consumed contract is restated in full — Result: D8 tables name all columns/keys/indexes; D7 names consumed contracts only.

## 3. Validation and handover

- [x] 3.1 Run `openspec validate skill-intake --strict` and confirm it passes; check: exit code 0 and output `Change 'skill-intake' is valid` — Result: `Change 'skill-intake' is valid`, exit 0.
- [x] 3.2 Confirm Open Questions Q1-Q6 in `design.md` are recorded for the lead architect and do not change the specs as written; check: each question names the decision needed and the artifact it affects — Result: Q1–Q6 present under `## Open Questions`, each naming its decision/artifact; none alters a requirement.
- [ ] 3.3 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration; check: both files name change `skill-intake`, GitHub issue #5, and the pending M3 implementation

## Workflow follow-up

- The code implementing this spec is a later M3 change under its own OpenSpec change; do not apply this change in M0.
- Archive this change only after lead-architect review passes and `openspec validate skill-intake --strict` succeeds; then confirm `openspec validate --all --strict` is clean (ADR-036).
