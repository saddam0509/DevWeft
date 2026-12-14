## Context

`learning-paths` (unarchived) creates the `learning-paths` capability: versioned mission packs with registered checks, evidence-gated chapter progress in the existing Store, local completion without accounts, the mentor contract, presentation-only presets and offline behaviour. `apartment-maintenance-mission` (merged) adds the flagship slice (AM-01..AM-10, simulations, restore) to the same capability. Neither specifies how competency is assessed or how a portfolio is exported. Sources: the owner brief (`docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md`) §3 LX-14, §8.1, §8.3 and QA-14/QA-16, and `docs/planning/LEARNING-EXPANSION-PLAN.md` §3 row R-P06.

Existing seams this change builds on (verified in source):
- **EvidenceStore** (`packages/devweft/src/evidence/`, ADR-026): SHA-256 content-addressed artefacts, `checkResult()` with exactly `passed`/`failed`/`unsupported`, and `verify()` returning `ok`/`tampered`/`missing`.
- **Shared redactor** (`packages/devweft/src/log/redactor.ts`, ADR-033): registered secrets plus built-in token shapes, `[REDACTED:<kind>]`.
- **Learning layer** (`packages/devweft/src/learning/`): `eligible()`-gated labelled explanation records (`label: 'generated'`, model identity, timestamp); no-inference stubs in tests.
- **Store** (ADR-017): controller-owned, transaction-safe writes; progress and evidence rows survive restart.

## Goals / Non-Goals

**Goals:**
- Settle the assessment contract: the four rubric levels, the product-evidence/competency separation (QA-14), explain-back, contribution attribution, the redacted local export (QA-16), no-upload/no-GitHub-required behaviour, optional sign-off distinct from deterministic checks, and restart/tamper behaviour — as ADDED requirements on `learning-paths`.
- Fix the boundaries implementation must reuse (EvidenceStore check results and hashes, the shared redactor, `models.eligible()`, labelled explanation records) so assessment cannot drift into mentor self-evaluation, numeric scoring or silent upload.

**Non-Goals:**
- No product code and no mission content files in this change (spec only).
- No restatement of `learning-paths` engine requirements or `apartment-maintenance-mission` flagship requirements.
- No numeric competency scores, certificates, accreditation claims or leaderboards (brief §8.3 forbids uncalibrated scores and certification claims).
- No hosted/public portfolio sharing, no credential custody, and no choice of signing mechanism (a name + date record suffices for the optional sign-off).

## Decisions

### D1. Delta on `learning-paths`, all ADDED

The requirements land as ADDED requirements in `specs/learning-paths/spec.md` of this change, following the sibling changes. Assessment and portfolio are behaviour of the mission capability, not a separate durable system; implementation reuses the same Store-backed progress and evidence. Because the capability's living spec does not exist until `learning-paths` archives, all three changes archive in order: `learning-paths`, then `apartment-maintenance-mission`, then this change.

Alternative considered: a new capability (e.g. `learning-assessment`). Rejected: task instructions name `learning-paths`, and the two sibling spec changes set the precedent of composing onto it.

### D2. Competency is a record over evidence, capped without explain-back

An assessment record holds: competency id, rubric level, criterion id, linked evidence hashes, the explain-back record ref (when any), contribution attribution per artefact, and the failing/gap reasons. The level is a judgement pointer, never a score: `not-evidenced` (no linked evidence), `developing` (product evidence exists but explain-back/test demonstration is missing or partial), `demonstrated` (product evidence plus a learner explain-back and observed tests), `independently-demonstrated` (the same, repeated on a learner-directed change without AI implementation). The cap rule — product evidence alone cannot exceed `developing` — is enforced when the record is written: a `demonstrated` record without a linked explain-back is refused. `independently-demonstrated` additionally requires evidence of a learner-authored change (QA-14's "cannot explain/test" case stays `developing`).

Alternative considered: mentor/model self-evaluation as the level source. Rejected: brief §3.2 requires rubric and deterministic checks "not mentor self-evaluation alone"; the model may only comment (D3).

### D3. Explain-back is learner text first, model comment second and labelled

The learner's explanation covers problem, permissions, architecture and test evidence (brief §14 "Understanding"). Deterministic checks (the chapter gates and this change's check results) are computed and shown before any model involvement. A model comment is requested only through the existing eligibility path (`models.eligible()` under the effective spend policy, ADR-021); when none is eligible the comment step is skipped with its reason shown, exactly as the learning layer already reports `no-eligible-model`. The stored learner text is immutable by the comment path — the existing learning layer's record shape (`label: 'generated'`, model, timestamp) is reused for the comment, stored separately from the learner's record. Empty/whitespace explanations are refused before any level change.

Alternative considered: scoring the explanation with a model and folding the score into the level. Rejected: that reintroduces mentor self-evaluation as the judge and an uncalibrated numeric score (brief §8.3).

### D4. Contribution attribution is per-artefact provenance, kept separate end-to-end

Each assessed artefact records three disjoint origin sets: learner-authored (learner commits/edits, learner text), AI-generated (worker-authored files and model output, linked by task id), and tool results (test runs, check outputs, hashes). The attribution is stored at assessment time from the task/evidence records that already exist, shown in the assessment view, and copied verbatim into the portfolio manifest — never merged into a single "work done" claim. An AI-authored file the learner never edited attributes as AI-generated with learner contribution `none`.

Alternative considered: summarising contribution as a percentage. Rejected: a percentage is an uncalibrated numeric claim and would blur the QA-14 distinction this change exists to protect.

### D5. Export is a local, reviewed, redacted bundle — blocked by default

Export writes two local files (Markdown for reading, JSON for machines) plus the selected artefact copies, into a learner-chosen local folder. Before any write, a review step runs: every selected item is scanned by the shared redactor (registered secrets + built-in token shapes, ADR-033) and by the catalogue of private-source markers (credential fixtures, `.env` content, private keys). A hit blocks that item by default (QA-16); the learner sees the item, the matched kind and the reason, and may override per item — the override is recorded in the export manifest with the item and timestamp. The manifest lists included/excluded items, rubric levels, attributions and any sign-off, so the bundle is self-describing offline. No network destination exists in this flow (ADR-035): export completes identically with the network disabled, and GitHub connection is never a prerequisite.

Alternative considered: redaction-only (silently strip secrets and export). Rejected: brief §8.3 says "Review/redact before export" and QA-16 says unsafe export is blocked by default — silent stripping would hide that private source was nearly exported.

### D6. Sign-off is a separate, non-authoritative record

Sign-off stores signer identity (free text or local account name), date and an optional note, displayed beside — never merged into — deterministic check results. It carries no level-raising power: a failed check stays failed with its retest path (QA-13) regardless of sign-off. This keeps the optional human judgement distinguishable from machine evidence (brief §8.3).

### D7. Persistence and tamper handling reuse the evidence contract

Assessment records, explanation refs, attributions and export manifests live in the existing Store (controller-owned transactions, ADR-017), referencing EvidenceStore hashes. On read, a record whose linked evidence fails `verify()` (`tampered`/`missing`) is flagged as unverified and its level marked for revision — the same posture as chapter evidence (`needs-revision`) in `learning-paths`, without discarding the record. Nothing in assessment is telemetry (ADR-035): records stay local per learner/project and are removable with the mission reset already specified by `learning-paths`.

Alternative considered: embedding artefact copies in the assessment record. Rejected: duplicates the content-addressed evidence store and breaks tamper detection.

## Risks / Trade-offs

- [Explain-back becomes a formality learners paste AI text into] → The cap rule only promises `developing` without credible demonstration; `independently-demonstrated` requires a learner-authored change. Human/mentor judgement stays visible via optional sign-off (D6), and the attribution (D4) shows AI text as AI-generated.
- [Redaction misses a novel secret shape] → Blocked-by-default review (not silent strip) plus per-item listing means the learner sees every included item before writing; the shared redactor is the single maintained shape catalogue (ADR-033), so fixes land in one place.
- [This delta archives out of order with its siblings] → All three stay unarchived together; the lead architect archives `learning-paths`, then `apartment-maintenance-mission`, then this change (tasks §4).
- [Rubric criteria drift between missions] → Each level links to the documented criterion it was judged against (in the mission pack's rubric), so a level is auditable against its own pack version, which the enrolment pins.

## Migration Plan

Not applicable (spec-only change; no runtime behaviour ships). Implementation follow-on, after `learning-paths` is implemented: assessment records and explain-back in the mission progress surface over the existing Store/EvidenceStore, attribution from task/evidence provenance, and the reviewed local export writer reusing the shared redactor. Rollback of this spec change is reverting the change folder; nothing else depends on it yet.

## Platform behaviour

Exported Markdown/JSON are plain-text files written with the platform path rules already used by the evidence store (ADR-023); no OS-specific behaviour differs. Redaction shapes and hash verification are identical on Linux, macOS and Windows. No sandbox, network or shell behaviour is introduced.

## Open questions

- None blocking. Whether `independently-demonstrated` requires a second mission or can be earned within one mission via a learner-directed change is implementation-time guidance; the requirement fixes the observable contract (learner-authored change evidence + explain-back), not the counting rule.
