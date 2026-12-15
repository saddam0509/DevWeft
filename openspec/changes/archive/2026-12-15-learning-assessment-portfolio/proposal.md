# Proposal

## Why

The `learning-paths` mission engine verifies chapters on the learner's evidence, and the flagship slice (`apartment-maintenance-mission`) specifies the reference solution and its acceptance suite — but neither says how a learner's competency is assessed or how a portable portfolio is produced. The owner brief (§3 LX-14, §8.1 "Assessment / portfolio", §8.3) requires rubric-based assessment from real artefacts, explain-back and observed tests, with learner work separated from AI-generated contribution and a privacy-reviewed local export. This change specifies that layer; it builds on the unarchived `learning-paths` change and the merged `apartment-maintenance-mission` change, and adds requirements to the same capability without repeating theirs.

## What Changes

- **Rubric levels.** Competencies are recorded at one of `not-evidenced`, `developing`, `demonstrated` or `independently-demonstrated`, each linked to evidence records and documented criteria. No numeric scores, certificates or accreditation claims are produced (brief §8.3).
- **Product evidence is not competency.** Passing product checks alone never raises a competency above `developing`. If the AI wrote the implementation and the learner cannot explain or test it, the product evidence may pass while the competency stays `not-evidenced` or `developing` with the gap named (QA-14).
- **Explain-back.** The learner explains the problem, permissions, architecture and tests in their own words. Deterministic checks run first; a model may comment only when eligible under the spend policy, and its comment is labelled as model-generated with the learner's text unchanged.
- **Contribution attribution.** Learner work, AI-generated work and tool results are shown separately in the assessment and the portfolio; AI-generated implementation is never presented as learner work.
- **Portfolio export.** Local Markdown and JSON containing only the learner-selected artefacts. A review and redaction step blocks secrets and private source by default (QA-16). Nothing is uploaded and nothing is shared publicly; the learner may decline GitHub entirely.
- **Optional sign-off.** Instructor or mentor sign-off is optional, shown separately from deterministic checks, and never overrides a failing check.

This is a spec-only change: no product code is created here. Implementation follows after `learning-paths` is implemented.

## Capabilities

### New Capabilities

- None. This change extends the capability created by the sibling change.

### Modified Capabilities

- `learning-paths`: adds assessment and portfolio requirements (rubric levels, product-evidence/competency separation, explain-back, contribution attribution, redacted local export, optional sign-off) as ADDED requirements. The capability's living spec is created by the unarchived `learning-paths` change; this change adds to it and does not restate its requirements.

## Impact

- **Code:** none in this change. Future implementation touches the mission progress/evidence surface in the existing Store and reuses the EvidenceStore check results, the shared redactor, `models.eligible()` and the learning layer's labelled explanation records. No new DevWeft module is introduced.
- **No new dependency** is introduced by this spec. Export is Markdown/JSON written locally; redaction reuses the existing shared redactor.

## Traceability

- **PRD:** DW-022, DW-023, DW-026.
- **ADRs:** ADR-026 (evidence), ADR-035 (no telemetry / no unconfigured network calls).
- **Source requirements:** owner brief `docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md` §3 LX-14, §8.1 ("Assessment / portfolio"), §8.3 (rubric levels, review/redact before export, optional sign-off), QA-14, QA-16.
- **Plan:** `docs/planning/LEARNING-EXPANSION-PLAN.md` §3 row R-P06.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** 4 (free-only work — explain-back comments only on eligible models), 10 (a real task demonstrates useful output).

## Sequencing and approvals

- **Sequence:** specify now; implement after `learning-paths` is implemented (Phase P implementation also waits for owner acceptance of the Web UI and TUI).
- **Owner:** no approval is required for this spec-only change. Future approvals remain: any hosted deployment or public sharing of a portfolio, and any new dependency.

## Out of scope

- Product code (assessment records, explain-back UI, export writer) — specified here, built in the follow-on implementation work.
- Mission-engine behaviour already specified by `learning-paths` (pack loading, chapter gating, mentor contract, presets, offline behaviour) and flagship-slice behaviour specified by `apartment-maintenance-mission`.
- Certificates, accreditation claims, leaderboards and numeric competency scores.
- Uploading or publicly sharing a portfolio, and holding the learner's GitHub or hosting credentials.
- Instructor rubric authoring tools and third-party mission packs (LX-16, a later change).
