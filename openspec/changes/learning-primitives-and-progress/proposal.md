# Proposal

## Why

Phase Q (§7 of the modular-learning & community-ecosystem brief) needs one shared
learning runtime before any Phase P feature (missions, labs, simulations, educator
workspace) can be built without inventing its own engine. Today `learning-paths`
(unarchived) specifies a mission engine only — versioned mission packs, chapter states,
registered checks, a mentor contract and presentation-only presets — and
`learning-assessment-portfolio` (unarchived) adds rubric assessment on top of it. Neither
specifies the **composable primitives** of brief §7 (story, content block, question,
challenge, lab, checkpoint, artefact, validator, event, persona, hint, rubric, dependency,
playground, action, reflection, translation), the **learning-instance lifecycle** (brief
§7.1), the **assistance levels** (brief §7.2), or **progress storage** beyond chapter state.
This change amends `learning-paths` with that shared layer so every later pack kind runs
on one engine, one lifecycle and one storage contract instead of parallel runtimes.

## What Changes

- **Shared primitives.** Every pack kind in R-Q01 (`mission`, `course`, `challenge`,
  `question-bank`, `lab`, `playground`, `simulation`, `incident`, `assessment`, …) is
  composed from the primitives of brief §7. Each primitive carries a stable object id
  independent of filenames or locale; content bodies are schema-validated; a primitive
  referencing an unknown primitive, an out-of-range id or an unhosted operation is refused
  with the field path. Data-only packs never execute code: the only runnable primitives
  are host-reviewed `validator` and `action` references resolved through the existing
  controller, sandbox and eligibility seams.
- **Instance lifecycle.** A learner's run over a pinned pack/version/digest is one
  learning *instance* with states `not-started → active → awaiting-evidence →
  checkpoint-complete → complete`, plus `paused`, `blocked`, `failed-attempt`,
  `needs-reassessment` and `archived`. The instance pins pack, version, digest, dependency
  lock (R-Q01), chosen locale, goals, assistance mode, project/branch references, attempt
  and hint history, rubric version and a recovery checkpoint. Amending a prerequisite
  marks only dependent primitives/chapters for revision (preserving `learning-paths`
  behaviour); updates never mutate a pinned instance without an explicit migration.
- **Assistance levels.** Five activity policies — `full-guidance`, `practice-with-hints`,
  `challenge`, `independent`, `professional-collaboration` — as configurable learner
  settings distinct from security roles and from the Learn/Build/Engineer presentation
  presets. `independent` disables generative assistance inside DevWeft and is labelled as
  such; no requirement claims external AI use can be detected or prevented. The assistance
  actually used is recorded per attempt and shown in assessment reports.
- **Progress storage.** Progress is computed from defined required evidence and
  milestones only — never from time spent, prompt counts or a model guess. Instances,
  attempts, hint events, notes and evidence references live learner-owned in the existing
  Store (ADR-017), separate from immutable pack directories, so they survive pack removal,
  reinstall, application update, quota exhaustion and project relocation. Learner edits
  never overwrite pack content: they are learner-owned drafts/forks. Reset, export and
  archive are explicit learner actions; a reset never touches project files.
- **Mentor and persona boundaries.** The mentor (brief §7.2) reuses `learning-paths`'
  mentor contract unchanged: teach, predict/explain prompts, graduated hints, no silent
  code changes, no execution authority, eligible-model-only inference (ADR-021) with
  deterministic/scripted fallbacks. Personas are authored dialogue or shared mentor
  inference, never persistent agents; persona output is labelled and advisory.
- **Offline determinism.** Deterministic activities (reading, questions with authored
  rubrics, deterministic validators, scripted events/personas) work with no network and
  no inference. Activities that need a model, a lab environment or a network pause at
  their checkpoint and resume later; progress is retained and the blocked activity is
  identified honestly.

Out of scope (later changes): the `pack.json` envelope, kinds, compatibility and lock
record (R-Q01); install/storage lifecycle and storage views (R-Q02); trust tiers,
signing and sandbox admission of executable packs (R-Q03); mission-pack bodies and the
flagship ten chapters (`learning-paths`); rubric levels, explain-back and portfolio
export (`learning-assessment-portfolio`); registry, hosting and publishing (R-Q06/R-Q07,
OA-29/OA-31/OA-35/OA-36); runtime packaging and disk budgets (R-Q05, OA-30/OA-34);
playground/lab/simulation *content* and third-party runtimes (R-Q08, OA-33).

## Capabilities

### New Capabilities

- None. This change extends the capability created by the unarchived `learning-paths`
  change, following the precedent of `learning-assessment-portfolio`.

### Modified Capabilities

- `learning-paths`: adds shared learning primitives, the instance lifecycle, assistance
  levels, progress-storage rules and the mentor/persona runtime boundaries as ADDED
  requirements. It does not restate or change the mission-engine requirements already in
  `learning-paths` (pack loading, chapter gating, mentor contract, presets, offline
  behaviour) or the assessment requirements in `learning-assessment-portfolio`.

## Impact

- **Code (later apply, not this spec):** the mission/learning runtime module in
  `packages/devweft/src/learning/` (existing `learning-support` implementation), mission
  progress in the existing Store via a forward-only migration (ADR-017), API routes
  through existing admission, and presentation through the existing Web UI Learn area and
  TUI mission view. This change creates no code.
- **No new dependency** (ADR-028): manifests are JSON (`pack.json`), validation reuses
  the hand-written validators of R-Q01 and the plugin/config precedents, evidence reuses
  the content-addressed EvidenceStore (ADR-026), and checks reuse git, the test runner
  and `models.eligible()` (ADR-021).
- **No network by default, no paid services, no publishing** (ADR-021, ADR-035):
  deterministic primitives run offline; model use is eligible-only and labelled.

## Traceability

- **PRD:** DW-026 (interactive learning paths — extended with the shared runtime),
  DW-021 (student accessibility / free-first), DW-025 (design and specialist
  integrations, where primitives reference host-reviewed operations), DW-022
  (professional quality / audit trail for progress and assistance records).
- **ADRs:** ADR-013 (modular reuse — one engine, existing ports), ADR-017 (durable
  Store), ADR-021 (free-only eligibility, unknown fails closed), ADR-022 (worker
  isolation for validators/actions/labs), ADR-028 (no unreviewed dependency; protected
  branches unchanged), ADR-041 (Learn area presentation; presets are not permissions).
  Relies on ADR-026 (evidence) and ADR-035 (no telemetry) as implemented.
- **Brief:** §7 (universal learning runtime), §7.1 (instance lifecycle), §7.2 (mentor,
  personas, assistance levels); ids AC-11, AC-13, AC-15, AC-20, AC-21, AC-22, AC-30,
  AC-42 and ECO-03, ECO-05, ECO-11 where applicable. EDU-02 (three learning scales) and
  EDU-17/EDU-23 are realised by later content on this runtime.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** student preset first run
  (learning layer on); minimum end-to-end acceptance (evidence-checked completion).

## Sequencing and approvals

- **Sequence:** specify now; implement after `learning-paths` is implemented and after
  the Web UI/TUI owner-acceptance gate clears (Phase P/Q sequencing in
  `docs/planning/LEARNING-EXPANSION-PLAN.md` §3a). Archive order, with the siblings:
  `learning-paths`, then this change, then `learning-assessment-portfolio`.
- **Owner:** no approval is required for this spec-only change. OA-29..OA-36 items the
  spec cannot settle are recorded as open decisions in design.md and decided there, not
  here. Future builds still need: any new dependency (OA-33), runtime packaging and disk
  budgets (OA-30/OA-34), registry/hosting/signing (OA-29/OA-31/OA-35) and content
  licences (OA-36).

## Out of scope

- Product code (runtime, instance records, progress computation, mentor wiring).
- The `pack.json` envelope and lock record (R-Q01), pack storage lifecycle (R-Q02),
  trust boundaries and executable admission (R-Q03).
- Mission chapter bodies, flagship story and AM-01..AM-10 (`learning-paths`,
  `apartment-maintenance-mission`); rubric levels, explain-back and portfolio export
  (`learning-assessment-portfolio`).
- Concrete playground/lab/simulation content, third-party runtimes and heavy tools
  (R-Q08, OA-33); educator workspace, team projects and spaced-practice scheduling
  (later waves, EDU-15/EDU-16/EDU-19).
- Certificates, leaderboards, telemetry and public sharing of learner state.
