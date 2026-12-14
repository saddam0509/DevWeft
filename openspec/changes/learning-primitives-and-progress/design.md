# Design

## Context

The ecosystem brief §7 asks for "one engine, many experiences": composable learning
primitives consumed from immutable packs, learner-owned state kept separate, deterministic
activities without inference, and a mentor invoked only when useful and allowed. This
repository already has most of the engine seams that §7 assumes:

- `learning-paths` (unarchived) specifies the mission core: versioned mission packs with
  registered checks (`openspec-valid`, `git-has-commit`, `tests-pass`, `file-exists`,
  `url-responds`, `learner-confirms`), chapter states
  (`not-started`, `in-progress`, `needs-revision`, `blocked`, `verified`, `completed`),
  the mentor contract (graduated hints, one suggested rewrite, output labels, no
  execution authority), presentation-only Learn/Build/Engineer presets and
  guided/collaborative/professional assistance levels, and offline behaviour.
- `learning-assessment-portfolio` (unarchived, R-P06) adds rubric levels, the
  product-evidence/competency cap, explain-back, contribution attribution and the
  redacted local export as ADDED requirements on the same capability.
- R-Q01 (`pack-manifest-and-compatibility`, spec done in its own worktree) fixes the
  `pack.json` envelope, the closed kind enum, semver/compatibility and the canonical lock
  record; R-Q02 (`pack-storage-lifecycle`) fixes the five-state pack lifecycle and
  reference-aware cleanup. Neither runs content. Pack and progress data are JSON only
  (no YAML), matching the R-Q01 `pack.json` decision (owner, 2026-12-14): primitive
  bodies, instance/attempt records and the lock record are JSON, so no YAML parser
  dependency is introduced (ADR-028).
- Implemented seams: the learning layer (`packages/devweft/src/learning/`, ADR-021 /
  ADR-025 / ADR-029) with eligible-model-only labelled explanations and non-model aids;
  the Store (`node:sqlite`, ADR-017) with forward-only migrations; the EvidenceStore
  (`packages/devweft/src/evidence/`, ADR-026) with SHA-256 hash-addressed artefacts and
  `checkResult()` statuses `passed`/`failed`/`unsupported`; `models.eligible()`
  (ADR-021); sandbox levels L0/L1/L2 with fenced leases (ADR-022).

Sources: brief §7–§7.2 and acceptance ids AC-11, AC-13, AC-15, AC-20, AC-21, AC-22,
AC-30, AC-42; `docs/planning/LEARNING-EXPANSION-PLAN.md` §3a (Phase Q, R-Q04).

## Overlap map — what `learning-paths` already settles

This change **amends** `learning-paths`; it does not duplicate it. The table is the
authority for the boundary: rows marked *settled* are referenced, never restated.

| Area | Settled by `learning-paths` (reference, do not restate) | This change adds |
|---|---|---|
| Pack loading | Mission packs load validated, refuse unknown checks/schema, path escapes, oversized/executable files; packs never grant permissions | Generalises the unit from *mission chapter* to *primitive* for every R-Q01 kind; stable object ids independent of filename/locale |
| Progress states | Chapter states incl. `needs-revision` propagation on reopen; verified = checks pass, completed = learner-closed; progress in the Store, survives restart | Instance lifecycle (§7.1) wrapping chapters/primitives; `paused`/`blocked`/`failed-attempt`/`needs-reassessment`/`archived`; pinning and migration rules |
| Mentor | Graduated hints (question → concept → hint → partial example → walkthrough), direct help on request, ≤1 rewrite, four output labels, no execution | Assistance *levels* as activity policies incl. `independent`; per-attempt assistance recording; persona boundary (scripted or shared inference, labelled) |
| Presets | Learn/Build/Engineer + guided/collaborative/professional presentation-only settings | Keeps them presentation-only; adds the distinct assistance-policy axis so the two are never conflated (brief §1) |
| Research/personas | Stakeholder interviews on eligible models or labelled scripts; imports untrusted | Persona primitive contract shared by missions, simulations and labs |
| Offline/quota | Bundled content and progress load offline; network/model actions show unavailable; quota pause at checkpoint | Deterministic-primitive offline contract; checkpoint/resume across restart, reinstall, relocation |
| Assessment | — (not in `learning-paths`) | References `learning-assessment-portfolio`: progress ≠ competency; rubric levels stay there |

`learning-assessment-portfolio` (R-P06) owns rubric levels, explain-back and export.
Nothing here redefines them; the instance merely *carries* the rubric version and the
assistance history those records display.

## Goals / Non-Goals

**Goals:**

- One primitive vocabulary (brief §7 table) that missions, courses, challenges, labs,
  simulations and assessments compose, with stable ids, bounded validated bodies and
  host-only execution.
- One instance lifecycle and storage contract (§7.1) that survives restart, pack
  reinstall, app update, quota exhaustion and project relocation, and never stores
  learner state inside removable pack directories.
- Assistance levels (§7.2) as recorded activity policies, honest about `independent`
  mode, with mentor inference eligible-only and advisory.
- Progress computed only from defined evidence/milestones.

**Non-Goals:**

- No product code and no content in this change (spec only); no restatement of
  `learning-paths` mission-engine or `learning-assessment-portfolio` requirements.
- No pack envelope/lock changes (R-Q01), no install/cleanup semantics (R-Q02), no trust
  tiers or executable admission (R-Q03), no registry/hosting/signing (OA-29/31/35), no
  runtime packaging or disk budgets (OA-30/OA-34), no third-party playground/lab
  runtimes (OA-33), no content licences (OA-36).

## Decisions

### D1. Delta on `learning-paths`, all ADDED; new capability rejected

Requirements land as ADDED requirements in `specs/learning-paths/spec.md`, following
`learning-assessment-portfolio`. The runtime is behaviour of the mission capability
implemented in the existing learning module over the existing Store; a separate
`learning-runtime` capability would fork the living spec that `learning-paths` is about
to create. Archive order with the siblings: `learning-paths`, then this change, then
`learning-assessment-portfolio`, so the composed living spec validates.

Alternative considered: a new capability owning primitives/instances. Rejected for the
same reason R-P06 rejected a separate assessment capability — one capability, one Store
surface, composed deltas.

### D2. Primitives are data with stable ids; execution stays host-reviewed

Each primitive is a schema-validated JSON body inside the pack (kind-specific bodies were
deliberately left to this change by R-Q01 D1) with: stable namespaced object `id`
(independent of filename, path and locale), `kind` from the closed brief-§7 list,
`requires`/`prereq` references to other primitive ids, and bounded text/asset references
(pack-relative paths only, ADR-023). The closed primitive kinds are: `story`,
`content-block`, `question`, `challenge`, `lab`, `checkpoint`, `artefact-ref`,
`validator-ref`, `event`, `persona`, `hint-set`, `rubric-ref`, `dependency`,
`playground`, `action-ref`, `reflection`, `translation`. (Names use the brief's words;
`artefact`/`validator`/`action` are *references* to host artefacts/checks/operations,
exactly as chapters reference registered checks in `learning-paths` D1.)

Validation refuses, with field paths: unknown primitive kind or id reference, reference
cycles beyond the depth/node bounds shared with R-Q01, executable content, arbitrary
JavaScript in a `playground`, and any path escaping the pack. A `question` body declares
its response type (choice, ordering, prediction, short answer, open reflection) and a
rubric reference; a `prediction` question records the learner's answer *before* the
trusted fixture runs (AC-22) — the fixture is a `validator-ref`, never pack code.

Alternative considered: Markdown with embedded directives as the primitive format.
Rejected: reference integrity (ids, prerequisites, locale mapping) needs structured
bodies; Markdown remains the rendering of `content-block`/`story` bodies.

### D3. Instance lifecycle wraps, never replaces, chapter state

An *instance* is the learner's pinned run: `{ packId, version, digest, lockRef, locale,
goals, assistanceMode, projectRef, branchRef, rubricVersion, createdAt, updatedAt,
recoveryCheckpoint }`. Its states are brief §7.1's: `not-started`, `active`,
`awaiting-evidence`, `checkpoint-complete`, `complete`, plus `paused`, `blocked`,
`failed-attempt`, `needs-reassessment`, `archived`. Chapter/primitive states from
`learning-paths` (`not-started`, `in-progress`, `needs-revision`, `blocked`, `verified`,
`completed`) live *inside* the instance; the transitions compose:

- Instance `active` while any required primitive is in progress; `awaiting-evidence`
  when the next eligible primitive needs an artefact/check the learner has not supplied;
  `checkpoint-complete` when a `checkpoint` primitive's required evidence passes;
  `complete` when every required primitive is verified-or-completed and the learner
  closes the instance.
- `needs-revision` propagation (settled in `learning-paths`) flows upward: an instance
  whose completed checkpoint is undermined becomes `needs-reassessment`, never silently
  `complete`. `complete` (course completion) is distinct from assessed competency
  (R-P06 levels) and from deployed outcome — three labels, never merged (brief §7.1).
- Updates: a new pack version creates a *new* instance pin; the active instance keeps its
  pinned version/digest/rubric until an explicit migration with preview, backup and
  compatibility verification (AC-11). A revoked pack disables execution of its runnable
  primitives but learner artefacts stay readable (with R-Q03).

Alternative considered: replacing chapter states with instance states. Rejected: it
would restate and diverge from `learning-paths`; composition keeps one state machine.

### D4. Progress is derived from evidence; storage is learner-owned and separate

Progress percentages/states are *computed* from the instance's required evidence refs
(EvidenceStore hashes, ADR-026) and checkpoint outcomes — never from elapsed time,
message counts or model output. Storage layout follows R-Q02's ownership split: instance
rows, attempt history, hint events, learner notes/drafts and evidence refs live in the
existing Store under learner-owned tables (forward-only migration, ADR-017), **never**
inside immutable pack directories; removing or reinstalling a pack preserves and
relinks them (AC-13, ECO-05). Learner edits to pack text create learner-owned drafts
keyed by primitive id; the pack body is never mutated. Reset deletes only the instance's
learner rows (project files untouched, as `learning-paths` already requires); export is
the R-P06 redacted bundle; archive keeps the instance read-only.

Durability cases are explicit requirements: controller restart, app update (migration),
pack remove+reinstall, provider quota exhaustion and project relocation all restore the
instance from its checkpoint, flagging missing/stale evidence honestly (AC-13, AC-20).

### D5. Assistance levels are recorded activity policies, not security roles

The five brief-§7.2 levels — `full-guidance`, `practice-with-hints`, `challenge`,
`independent`, `professional-collaboration` — are per-instance settings (chosen at
start, changeable, recorded per attempt). Semantics:

- `independent`: generative assistance is disabled inside DevWeft — no mentor inference,
  no eligible-model explanations, no persona generation; deterministic validators,
  scripted content and non-model aids still run. The UI labels the mode as
  "independent (in-app restrictions only)"; nothing claims external AI use is prevented
  or detected (AC-29).
- `challenge`: restricted assistance — hints available but walkthrough/direct-help jumps
  are withheld until an attempt is recorded; rubric evidence still collected.
- `practice-with-hints` / `full-guidance`: the `learning-paths` graduated hint ladder,
  with direct help on request at `full-guidance`.
- `professional-collaboration`: mentor may propose implementation tasks at milestones,
  still eligible-only, still behind existing approvals/fences; the learner's own
  instruction is sent as written (settled mentor contract).

Assistance is **not** a security role: it never changes sandbox level, spend policy,
permissions or eligibility (ADR-021/ADR-022). Every attempt records the assistance mode
and hint level consumed, and assessment reports (R-P06) display them verbatim. The
preset axis (Learn/Build/Engineer) stays presentation-only and independent of this axis
(brief §1: do not conflate presets, permissions and assistance levels).

Alternative considered: reusing `learning-paths`' guided/collaborative/professional
levels as the assistance axis. Rejected: brief §7.2 names five *activity* policies
including `independent`, which has no equivalent in the presentation preset; the preset
levels remain UI presentation. The mapping between them is presentational, decided at
apply time, and neither axis can widen the other.

### D6. Mentor and persona reuse the settled contract; personas are not agents

Brief §7.2's mentor adds nothing to `learning-paths`' D5 contract, so this change
references it: mentor inference only via `models.eligible()` under the effective spend
policy, deterministic/scripted fallback labelled, outputs tagged
(`ai-suggestion`/`verified`/`learner`/`tool-result`), no execution or approval authority,
never silently editing learner code or solving an independent assessment. Personas are
`persona` primitives: authored dialogue trees (scripted, seeded where repeatable) or the
shared mentor under a persona brief; their output is labelled persona/scripted and
advisory. There are no persistent persona agents and no per-persona model routing.

### D7. Labs, playgrounds and events are specifications, executed by existing ports

A `lab` primitive is an environment specification (setup, exercise, cleanup, resource
limits, evidence) executed through the existing sandbox/checkout ports at the pack's
declared sandbox level (admission in R-Q03): reduced isolation refuses risky labs by
default (brief §6.2). A `playground` is an allowlisted host-reviewed interactive
component with local state and an accessible text alternative; packs carry no arbitrary
JS (AC-23). An `event` is a scripted or mentor-proposed change injected only at a safe
checkpoint, repeatable by seed. All three record evidence through the EvidenceStore so
progress (D4) has something to compute from. Concrete runtimes (Pyodide, containers,
simulators) are OA-33 decisions for R-Q08 content, not this spec.

### D8. Translation overlays key on stable ids

A `translation` primitive (and R-Q01 `locale` packs) maps stable primitive ids to
localized bodies; fallback to the base locale is explicit and visible; progress, ids and
rubric versions are identical across locales; switching locale never duplicates the base
pack or resets progress (AC-30). Missing translations are reported per primitive, never
silently mixed.

## Risks / Trade-offs

- [Primitives duplicate chapter concepts] → D2/D3 keep chapters as the mission-pack
  composition of primitives; the overlap table above is normative for implementers.
- [`independent` mode oversold as exam integrity] → Requirement forbids integrity
  claims; the label states in-app restrictions only (AC-29).
- [Instance/chapter state divergence] → Instance state is derived from primitive states
  plus pins, computed in one transaction surface (ADR-017); `complete` without the
  evidence derivation is refused.
- [Runtime packaging decided implicitly] → OA-30 stays open; this spec fixes behaviour,
  not whether the interpreter ships in the SEA or loads dynamically (R-Q05).
- [Archive order with siblings] → `learning-paths` → this change →
  `learning-assessment-portfolio` (tasks §4).

## Migration Plan

Not applicable (spec-only; no runtime behaviour ships). Implementation follow-on, after
`learning-paths` is implemented: primitive loaders/validators beside the mission loader,
instance/attempt tables via a forward-only Store migration, assistance-mode enforcement
in the existing mentor/learning seams, and derived progress over EvidenceStore refs.
Rollback of this spec change is reverting the change folder; nothing depends on it yet.

## Platform behaviour

No OS-specific behaviour is introduced: primitive bodies are JSON, evidence hashes and
Store rows are platform-identical, and lab execution follows ADR-023 path rules and the
existing sandbox ports on Linux/macOS/Windows. Locale switching, offline determinism and
quota pauses behave identically per platform; where a lab needs a platform tool, the
existing doctor/capability detection reports it unavailable rather than failing silently.

## Open questions

- **OA-30 (owner):** how the optional learning runtime runs (bundled in the SEA binary /
  dynamically loaded / small embedded interpreter) — gates R-Q05 packaging; behaviour
  here is packaging-independent.
- **OA-33 (owner):** third-party runtimes a `lab`/`playground` may later require
  (Pyodide, Blockly, Sandpack, containerlab, …) — content-level, R-Q08.
- **OA-34 (owner):** per-profile disk budgets — limits instance/attempt storage growth
  later (R-Q05); the storage *separation* contract (D4) does not depend on the numbers.
- OA-29/OA-31/OA-35/OA-36 (registry repos, signing, hosting, content licences) gate
  distribution and publishing only; local import, offline runtime and local progress are
  unaffected and decided here.
- Non-blocking: whether `challenge` assistance may be preset per primitive by the pack
  author (a declared default the learner can still change) or only per instance — the
  requirement fixes the observable contract (recorded mode per attempt), not who chooses
  the default.
