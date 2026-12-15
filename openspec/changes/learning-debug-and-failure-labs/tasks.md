# Tasks

## 0. Traceability (EDU/AC ids → requirements)

| ID | Requirement in this delta |
|---|---|
| EDU-05 (Debug Lab), AC-24 | Debug Lab proves failure before and pass after the fix; Labs run disposable, fenced, and resettable |
| EDU-07 (Architecture Lab), AC-27 | Architecture Lab records assumptions and labels every figure |
| EDU-08 (Failure Academy), AC-26 | Failure Academy injects only labelled, reversible faults; Secret leaks stay synthetic; recovery is verified |
| AC-19 (isolation admission) | Labs run disposable, fenced, and resettable |
| AC-31 base (secret fixtures) | Secret leaks stay synthetic |
| ECO-09/ECO-10 (via R-Q03/ADR-021) | Sandbox floor inherited; simulated outage contacts no provider |
| OA-33 (decided 2026-12-14, Groups A–D), R-N19 | Third-party runtimes follow OA-33 groups, never silently fetched |
| §7 lab/event primitives, §7.2 assistance | Composed by all requirements (R-Q04); composed, never restated |

PRD trace: DW-026 (interactive learning paths, extended with the lab layer), DW-025
(host-reviewed operations), DW-022 (audit trail), DW-023 (cost/privacy fences), DW-021
(assistance levels). ADRs: ADR-013, ADR-017, ADR-021, ADR-022, ADR-023, ADR-026, ADR-028,
ADR-033, ADR-035, ADR-041.

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design (incl. the predecessor overlap table) and
  the ADDED-requirements delta on `learning-paths` covering the Debug Lab evidence order, the
  Architecture Lab assumption/labelling rules, Failure Academy fault families with verified
  recovery, synthetic-only secret leaks, the disposable/fenced/resettable fence and honest
  assessment labelling and OA-33-grouped runtimes (Group A optional packs behind R-N19,
  Group B detect-only, Group C sandbox-only, Group D refused); verify `openspec validate
  learning-debug-and-failure-labs --strict` passes
- [x] 1.2 Verify at most 10 requirements, every requirement cites a PRD/ADR id, is at most 500
  characters, and carries at least one deterministic scenario; verify
  `openspec validate --all --strict` passes

## 2. Debug Lab (implementation, after `learning-primitives-and-progress`)

- [x] 2.1 Seeded-defect lifecycle over the disposable instance: seed/snapshot/reset, evidence
  steps (logs → reproduce → isolate → fix → regression), failed-before/passed-after ordering
  rule; verify unit tests cover AC-24, the missing-failure-evidence refusal and the
  `challenge` no-reveal-without-attempt rule, all against a temporary Store and lab copy
- [x] 2.2 Hint discipline per assistance level incl. `independent` (zero provider calls,
  deterministic checks only); verify tests with a counting fake model — `debug-hints.ts`
  over the 2.1 lifecycle + settled assistance/mentor seams: per-level policy derived from
  `policyFor` (`debugHintPolicyFor`), pre-model `independent` refusal + scripted
  deterministic hints, `challenge` walkthrough withheld until a recorded attempt (2.1
  no-reveal rule); 8 scenarios green incl. counting-fake zero-call proofs at `independent`
  and the full lab completing on deterministic checks only

## 3. Architecture Lab (implementation)

- [x] 3.1 Topology document model (components, connectors, constraints, workload assumptions)
  and variant/decision records; measured-or-labelled figure rule with refusal of unlabelled
  capacity claims; verify AC-27 scenario plus the unlabelled-figure refusal
- [x] 3.2 Structure validator (bounded graph, assumptions present, per-figure basis) with
  field-path errors; verify tests for cyclic/oversized graphs and missing assumptions

## 4. Failure Academy (implementation)

- [x] 4.1 Host fault-family catalogue (`db-corrupt-restore`, `secret-leak`,
  `provider-outage`, `bad-release`, `merge-conflict`, `storage-limit`) injected as seeded
  events at safe checkpoints into the disposable instance only, each labelled simulated;
  `db-corrupt-restore` uses only the authored backup fixture (never the real backup
  subsystem) and `provider-outage` is lab-local state only; verify AC-26
  restore-on-a-real-temporary-copy, simulated-outage (routing/`eligible()`/quota counters/
  provider config verified unchanged, no provider contact) and unknown-family refusal tests
- [x] 4.2 Verified recovery per family (restored-hash check, redaction + synthetic
  rotation records via the shared redactor, rollback verification); verify the
  claimed-but-unverified recovery refusal and the secret-echo-free leak scenario
- [x] 4.3 Host-generated secret-leak fake: one reserved non-vendor format generated at
  injection time (never pack-shipped), pattern added to `SECRET_PATTERNS` so the vault
  leak guard flags it by file/line and the shared redactor redacts it (design D9); verify
  the guard-fires scenario, the fake-never-in-exports/shared-evidence scenario, and that a
  pack containing a real-format secret is still refused at admission naming file/line/kind
- [x] 4.4 Fence tests: risky family below its sandbox floor refused unconditionally with the
  level named (no L0 fallback, no override), fault target outside the workspace refused,
  vault/real backups/real projects/ungranted host network excluded, no Store rows outside
  the lab scope, Windows L0-only refusal naming the missing level, and reset restoring only
  the lab snapshot (real project, other instances and shared evidence untouched)

## 5. Evidence, assessment labelling and surfaces (implementation)

- [x] 5.1 Lab evidence wiring into the EvidenceStore and the R-P06 assessment view as
  seeded/simulated evidence with learner/AI/tool attribution; verify the seeded-evidence
  label scenario and the viewing-advances-nothing scenario
- [x] 5.2 Presentation through the existing Web UI Learn area and TUI mission view (ADR-041):
  seeded/simulated labels, snapshot reset and recovery state; no new surface or route family
  — `debug-surface.ts` canonical view-model + TUI/Web mirrors in the existing
  Learn/mission seams (labelled rows, keyboard stops, live regions, reduced motion);
  labels from provenance only, claimed recovery never verified; verified by
  `debug-surface.test.ts`, `learn-mission.test.ts` (web + tui)

- [x] 5.3 OA-33 runtime admission: Group A fetched only when a profile needs it and after
  the R-N19 licence gate (nothing fetched on a clean Essential install), Group B
  detect-only with "install X to unlock" (DevWeft installs nothing), Group C Juice Shop
  sandbox-only for intentionally vulnerable variants (refused below its required level,
  unconditionally), Group D references refused by name with nothing sent; verify a named
  test per group, including the Group C below-floor refusal

## 6. Validation and handover

- [x] 6.1 Run `openspec validate learning-debug-and-failure-labs --strict` and `openspec
  validate --all --strict`; verify both pass
- [x] 6.2 Run `npm run check` and the lab runtime tests; verify green before archive
  Evidence (lead architect @ 127743a): `openspec validate <change> --strict` clean for all five changes; full `npm run check` green at 127743a (3821 tests, 3792 pass, 0 fail, 29 skipped) with no code change since the wave-20/21 integration; each change's targeted runtime tests re-verified green in the same run.
- [ ] 6.3 Archive in order: `learning-paths`, then `learning-primitives-and-progress`, then
  `learning-assessment-portfolio`, then this change, so the composed living spec validates;
  the lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md after integration

## Workflow follow-up

- Implement after `learning-primitives-and-progress` and `learning-paths` are implemented
  (Phase Q sequencing; brief §12 Wave B).
- OA-33 was decided by the owner on 2026-12-14 (Groups A–D, design D8) and is specified
  here, not open; R-N19 licence verification still gates each Group A fetch. OA-29..OA-32
  and OA-34..OA-36 remain owner decisions (design.md Open questions); none blocks this spec.
