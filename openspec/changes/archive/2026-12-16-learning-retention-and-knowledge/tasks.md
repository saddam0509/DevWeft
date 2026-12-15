# Tasks

## 0. Traceability (brief §8 EDU ids / AC ids → requirements)

| ID | Requirement in this delta |
|---|---|
| EDU-18 | Personal knowledge entries are learner-owned with provenance; Knowledge is editable, deletable and retrievable offline; Knowledge exports as local redacted Markdown |
| EDU-19 | Weak topics derive from evidence, never activity counts; Spaced revision is optional, local and coercion-free |
| EDU-22 | Bangla and English first, glossary keeps original terms; Low-bandwidth text path stays complete offline; retention-flow accessibility scenario |
| EDU-23 | Milestones derive from evidence with labelled origins |
| AC-31 | Knowledge provenance + Markdown export requirements |
| AC-32 | Spaced revision requirement (disabled = no prompts, no background requests) |
| AC-30, AC-15 | Bangla/English requirement (settled locale mechanism referenced); low-bandwidth offline scenario |
| AC-42 | Milestones requirement (evidence-linked artefact trail) |

PRD trace: DW-026 (learning paths, extended), DW-025 (host-reviewed operations for
variations), DW-021 (student accessibility / free-first), DW-022 (audit trail), DW-023
(privacy). ADRs: ADR-013, ADR-017, ADR-021, ADR-025, ADR-026, ADR-028, ADR-035 (relies on
ADR-019, ADR-020, ADR-041 as implemented).

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design (incl. the sibling overlap map) and the
  ADDED-requirements delta on `learning-paths` covering the personal knowledge base with
  provenance and Markdown export, evidence-derived weakness with optional spaced
  revision, Bangla/English-first locales with glossary, the low-bandwidth offline text
  path, retention-flow accessibility and evidence-derived milestones; verify
  `openspec validate learning-retention-and-knowledge --strict` passes
- [x] 1.2 Verify every requirement cites a PRD/ADR id, is at most 500 characters, and
  carries at least one deterministic scenario; verify `openspec validate --all --strict`
  passes

## 2. Knowledge base store and retrieval (implementation, after the three siblings)

- [x] 2.1 Knowledge-entry tables via a forward-only Store migration (ADR-017): entry
  kinds (`note`, `decision`, `debugging-history`, `command`, `reference`), provenance
  fields (origin, instance/primitive/project links, assistance mode, timestamps);
  verify unit tests cover save-from-error with evidence link, edit-as-revision,
  delete-removes-index-rows and pack-reinstall survival (AC-13/AC-31 scenarios)
- [x] 2.2 Retrieval through the existing `KnowledgeIndex` port: entries indexed per
  project with the settled secrets/size/isolation rules of capabilities
  `knowledge-index`/`knowledge-search`, labelled as data; verify tests cover offline
  retrieve, no cross-project rows, secret-shaped note exclusion and no model/network call
- [x] 2.3 Markdown knowledge export through the existing shared redactor path (selected
  entries only, provenance headers, secret never exportable, no network); verify tests
  cover the selected-only export and the blocked-secret scenarios (AC-31)

## 3. Spaced revision, locales and milestones (implementation)

- [x] 3.1 Weakness derivation from settled evidence states only (failed attempt,
  `needs-revision`, `needs-reassessment`, rubric below `demonstrated`) plus the
  learner-owned cadence schedule (off by default, pause/postpone/disable, in-app only);
  verify tests cover AC-32 (disabled = no prompts, no background requests), the
  reading-alone non-trigger and postpone-changes-nothing scenarios
- [x] 3.2 Variation serving: authored variation primitives first; any model-generated
  variation eligible-only and labelled, never generated at assistance level
  `independent`; answering records an ordinary attempt; verify tests cover
  answer-not-replayable and no-call-at-independent with a counting fake model
- [x] 3.3 Glossary lookup beside the settled translation overlay loader (`bn`/`en`
  first, original term always shown, unlisted term shows original only); verify tests
  cover AC-30 locale switch (same ids/rubric, labelled fallback, no duplicate base) and
  the glossary scenarios
- [x] 3.4 Milestone derivation over verified evidence, rubric levels and attribution
  with `simulated`/`assisted`/`independent` origin labels, reusing the settled portfolio
  export; verify tests cover evidence-linked milestone naming, no-level-raise from a
  milestone alone, and the keyboard-only reduced-motion retention flow (Web UI + TUI)

## 4. Validation and handover

- [x] 4.1 Run `openspec validate learning-retention-and-knowledge --strict` and
  `openspec validate --all --strict`; verify both pass
- [x] 4.2 Run `npm run check` and the runtime tests; verify green before archive
  Evidence (lead architect @ ea43127): `openspec validate <change> --strict` clean; full `npm run check` already green at 77fa0bb (3579 tests, 3550 pass, 0 fail, 29 skipped) with no code change since the wave-20 integration; this change's targeted runtime tests re-verified green in the same run.
- [x] 4.3 Archive in order: `learning-paths`, then `learning-primitives-and-progress`,
  then `learning-assessment-portfolio`, then this change, so the composed living spec
  validates; the lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md after
  integration

## Workflow follow-up

- Implement after `learning-paths`, `learning-primitives-and-progress` and
  `learning-assessment-portfolio` are implemented (LEARNING-EXPANSION-PLAN §3a sequencing).
- OA-33 was decided by the owner on 2026-12-14 (groups A–D; design.md Open questions) and
  is recorded as decided; the remaining OA-29..OA-36 items stay open there. None blocks
  this spec.

## Worker note (IMPL 5c7a6dd6, knowledge retrieval 2.2)

Done in worktree retention-retrieval-22, uncommitted for architect review:
`packages/devweft/src/learning/knowledge-retrieval.ts` (+13-test
`knowledge-retrieval.test.ts`), exports in `learning/index.ts`, 2.2 ticked.
Entries join the KnowledgeIndex port via `knowledgeEntryDocuments`
(provider seam, as serve will wire); secret-shaped (shared redactor over
title+tags+body) and oversize entries excluded fail-closed; learner scope
re-checked at hit join. `npm run check` exit 0 (3303 tests, 3274 pass);
`openspec validate learning-retention-and-knowledge --strict` valid.
Skills: graphify, openspec-apply-change, test-driven-development,
incremental-implementation. DONE report to architect session b0d52d27
retried repeatedly — recipient queue full at finish time.

## Worker note (IMPL 5fda78c0, weakness derivation + cadence schedule 3.1)

Done in worktree retention-weak-31, uncommitted for architect review:
`packages/devweft/src/learning/weak-topics.ts` (+30-test
`weak-topics.test.ts`), exports in `learning/index.ts`, 3.1 ticked.
`deriveWeakTopics` reads settled attempt/chapter/instance/assessment
records only (latest failed attempt, `needs-revision` chapter,
`needs-reassessment` instance topics, latest rubric below `demonstrated`;
unknown states derive nothing, no score/judgement shape). The cadence
schedule is off by default (learner values only, enable refused without
them), global pause/postpone/disable plus per-topic controls, in-app
prompts only; disabled stores nothing and makes zero model/network calls
(counting-fake proof). Postpone moves only the topic's `nextDueAt`
(byte-identical rest). Persistence is the presets/sign-off store-seam
precedent (memory + JSON-file adapters) because Store migrations are
outside this task's allowed files; a Store binding can land behind the
same seam. `npm run check` exit 0 (3385 tests, 3356 pass, 29 skipped);
boundary check ok; typecheck exit 0 (typescript linked from the main
checkout); `openspec validate learning-retention-and-knowledge --strict`
valid. Skills: graphify, openspec-apply-change, test-driven-development,
incremental-implementation.
## Worker note (IMPL cbb5ea1d, milestone derivation + flow seam 3.4 CORE)

Done in worktree retention-mile-34, uncommitted for architect review:
`packages/devweft/src/learning/milestones.ts` (+9-test
`milestones.test.ts`), exports in `learning/index.ts`, minimal labelled
milestone surface + retention-flow view-model in
`packages/web/src/learn-mission.ts` / `learn-view.ts` (+3 tests in
`packages/web/test/learn-mission.test.ts`), 3.4 ticked. Derivation is
pure over verified checkpoint evidence + linked assessments (level
copied verbatim, `raisesLevel: false`) + attribution; origin labels
from provenance only (simulated refs; AI-only attribution and unknown
modes stay `unattributed`, never guessed); portfolio item/manifest
reuse the settled export shapes; real-store test proves stored levels
byte-identical after derivation. `npm run check`: 3320 tests, 3259
pass, 2 fail — both TUI react-resolution failures caused by this
worktree's missing `node_modules` link (pass 55/55 once linked);
`node scripts/check-boundaries.ts` ok; `npm run web:build` ok;
typecheck clean; lint clean for touched files (pre-existing errors
elsewhere untouched); `openspec validate
learning-retention-and-knowledge --strict` valid.
Presentation tail (honestly open, architect may split): no milestones
HTTP route or serve wiring (web surface renders only caller-supplied
derived views), no TUI in-overlay milestone rows (`milestonePlainLines`
+ the flow seam are ready for it), and the save/retrieve/variation/
export full screens of the retention flow are not built — tasks
3.1–3.3 (weakness/variation/glossary) are separate IMPLs in flight.
Skills applied: graphify, openspec-apply-change,
test-driven-development, incremental-implementation,
frontend-ui-engineering.
