# Tasks

## 0. Traceability (LX/QA ids → requirements)

| ID | Requirement in this delta |
|---|---|
| LX-14 (brief §3) | All requirements (competency assessment + portable, privacy-reviewed portfolio) |
| §8.1 "Assessment / portfolio" | Rubric levels are evidence-linked; Product evidence never proves competency alone; Explain-back; Contribution attribution; Portfolio never uploads |
| §8.3 rubric levels | Rubric levels are evidence-linked, never numeric |
| §8.3 review/redact before export | Portfolio export is local, selected and redacted |
| §8.3 decline sharing/GitHub | Portfolio never uploads and GitHub stays optional |
| §8.3 optional sign-off | Sign-off is optional and separate from checks |
| QA-14 | Product evidence never proves competency alone (scenario "AI-built product, unexplained learner") |
| QA-16 | Portfolio export is local, selected and redacted (scenario "Secret fixture blocks the export") |
| QA-13 (via §8.3 sign-off) | Sign-off is optional and separate from checks (scenario "Sign-off cannot override a failure") |
| QA-09 (decline GitHub) | Portfolio never uploads and GitHub stays optional (scenario "Learner declines GitHub entirely") |

PRD trace: DW-022 (assessment quality), DW-023 (cost/privacy, redaction), DW-026 (learning paths). ADRs: ADR-026 (evidence), ADR-035 (no telemetry / no unconfigured network calls).

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design and the ADDED-requirements delta for `learning-paths` covering rubric levels, product-evidence/competency separation, explain-back, contribution attribution, local redacted export, no-upload behaviour, optional sign-off and restart/tamper handling; verify `openspec validate learning-assessment-portfolio --strict` passes
- [x] 1.2 Verify every requirement names a PRD/ADR id, is at most 500 characters, and carries at least one deterministic scenario; verify `openspec validate --all --strict` passes

## 2. Assessment records and explain-back (implementation, after `learning-paths`)

- [x] 2.1 Assessment records in the existing Store: rubric level + criterion + evidence hashes, cap rule (no explain-back → at most `developing`), refusal of evidence-free levels; verify unit tests cover the cap, the refusal and the QA-14 scenario with product checks passed but no explain-back
- [x] 2.2 Explain-back flow: learner text stored verbatim (empty refused), deterministic checks first, optional model comment only via `models.eligible()` and stored labelled/separate; verify tests with a no-inference fake (no eligible model → comment skipped with reason, no provider call) and with an eligible fake (comment labelled, learner text unchanged)
- [x] 2.3 Contribution attribution per artefact (learner / AI-generated / tool-result) from task and evidence provenance, shown in the assessment view and copied into the export manifest; verify a purely AI-authored file attributes with learner contribution `none`

## 3. Portfolio export and sign-off (implementation)

- [x] 3.1 Local Markdown+JSON export of learner-selected artefacts only, with the pre-write review/redaction step (shared redactor): secrets/private source blocked by default and listed with reason, per-item override recorded in the manifest; verify QA-16 scenario (secret fixture blocks, nothing written) and the override scenario
- [x] 3.2 No-upload guarantee: export makes no network call and works with GitHub declined/absent; verify the export completes with network disabled and no GitHub connection
- [x] 3.3 Optional sign-off record (signer + date) displayed apart from deterministic results and unable to override a failing check or raise a level; verify the QA-13-adjacent scenario (sign-off recorded, check still failed, level unchanged)
- [x] 3.4 Restart/tamper behaviour: records restore with evidence links; a tampered/missing linked artefact flags the record and marks its level for revision; verify restart-resume and tamper-flag scenarios against the EvidenceStore `verify()` contract

## 4. Validation and handover

- [x] 4.1 Run `openspec validate learning-assessment-portfolio --strict` and `openspec validate --all --strict`; verify both pass — architect tail (2026-12-15): both pass; `--all --strict` 70/70 pre-archive.
- [x] 4.2 Run `npm run check` and the assessment/export tests; verify green before archive — architect tail (2026-12-15): `npm run check` green @ `4dcd268` (3290 tests, 3261 pass / 0 fail / 29 skipped, boundaries ok); learning glob 361/361 incl. assessment/explain-back/attribution/export/no-upload/sign-off/restart-tamper suites.
- [x] 4.3 Archive `learning-paths`, then `apartment-maintenance-mission`, then this change, so the composed living spec validates; update PROJECT-STATUS.md and SESSION-HANDOVER.md after integration — architect tail (2026-12-15): `learning-paths` and `apartment-maintenance-mission` archived earlier this session in mandated order (OA-27 gate carried in the living Purpose); this change archives now, last of the learning chain; status/handover updated in the same checkpoint.

## Workflow follow-up

- Implement after `learning-paths` is implemented and the Web UI/TUI owner acceptance gate clears (Phase P sequencing).
- Archive this change only after the lead architect reviews the implementation evidence against these requirements.
