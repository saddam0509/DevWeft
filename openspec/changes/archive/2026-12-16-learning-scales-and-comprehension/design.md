# Design

## Context

Phase Q's runtime layer is specified by three sibling changes this change must compose, not
repeat:

- `learning-primitives-and-progress` (R-Q04) — the composable primitive vocabulary (story,
  content block, question, challenge, lab, checkpoint, artefact/validator/action references,
  event, persona, hint set, rubric reference, dependency, playground, reflection,
  translation), the learning-instance lifecycle and pinning, assistance levels including
  honest `independent`, evidence-derived progress stored learner-owned in the Store, and the
  host-only execution rule: packs execute no code; runnable behaviour is host-reviewed
  `validator-ref`/`action-ref` references only.
- `learning-paths` (R-P02) — the mission engine: versioned mission packs with registered
  checks (`openspec-valid`, `git-has-commit`, `tests-pass`, `file-exists`, `url-responds`,
  `learner-confirms`), chapter states, the mentor contract, presentation-only presets and
  offline behaviour.
- `learning-assessment-portfolio` (R-P06) — rubric levels, the product-evidence/competency
  cap (product checks alone never exceed `developing`), explain-back, contribution
  attribution and the redacted local export.

Around them, `pack-manifest-and-compatibility` (R-Q01) fixes the `pack.json` envelope, the
closed kind enum (`mission`, `course`, `path`, `curriculum`, `challenge`, `question-bank`,
`lab`, `playground`, `simulation`, `incident`, `assessment`, `locale`, …), permissions
requested (never granted by the pack) and the reproducible lock record; and
`pack-trust-boundaries` (R-Q03) fixes host-derived trust tiers, executable refusal, and the
absolute sandbox floor — host-reviewed runners at L1, validators at L2 sealed, **no L0
fallback**, honest refusal on L0-only hosts such as native Windows.

Brief sources: §7 (universal learning runtime) and §8 ids EDU-02 (three scales), EDU-06
(PRIMM comprehension), EDU-12 (CS fundamentals embedded in projects), EDU-13 (professional
productivity); acceptance ids AC-15 (offline deterministic activity), AC-19 (executable lab
rights and isolation), AC-20 (quota exhaustion, deterministic continuation), AC-22
(prediction recorded before the trusted fixture runs) and AC-42 (evidence-linked trail). The
existing implemented learning layer (`packages/devweft/src/learning/`, ADR-021/ADR-025) and
the EvidenceStore (ADR-026) are the seams implementation reuses.

## Overlap map — what the siblings already settle

Rows marked *settled* are referenced, never restated. This change adds only the scale,
comprehension, fundamentals and productivity behaviour in the right-hand column.

| Area | Settled by (reference, do not restate) | This change adds |
|---|---|---|
| Primitive vocabulary, stable ids, host-only execution | `learning-primitives-and-progress`: packs compose from primitives; only host-reviewed validator/action references execute; prediction questions record the answer before the fixture runs | Names the three *scales* as compositions over that vocabulary (D2) and the PRIMM protocol as the comprehension exercise shape (D3) |
| Instance lifecycle, pinning, progress storage | `learning-primitives-and-progress`: instance states, pin fields, evidence-derived progress, learner-owned Store rows surviving restart/reinstall/relocation | Scale metadata on the instance (D2); nothing else changes — no new lifecycle |
| Assistance levels, mentor/persona contract | `learning-primitives-and-progress` + `learning-paths`: five activity policies, graduated hints, labelled output, eligible-only inference, no execution authority | Records assistance per attempt at every scale (D6); the mentor contract itself is unchanged |
| Mission chapters, presets, offline behaviour | `learning-paths`: chapter states, registered checks, Learn/Build/Engineer presentation-only presets, offline/quota behaviour | Adds `challenge` and `lab` as first-class scales beside `mission` (D2); offline behaviour is inherited, not re-specified |
| Assessment | `learning-assessment-portfolio`: rubric levels, product-evidence cap, explain-back, attribution, redacted export | Apply-ahead: the cap and explain-back rules govern comprehension and fundamentals evidence too (D6) |
| Pack envelope, kinds, lock | `pack-manifest-and-compatibility` (R-Q01): `pack.json`, closed kind enum, `permissionsRequested`, canonical lock record | Maps scales onto existing kinds — no new kind, no envelope change (D2) |
| Trust, admission, sandbox floor | `pack-trust-boundaries` (R-Q03): tiers, executable refusal, capability prompts, runners L1 / validators L2, no L0 fallback | States that every scale's checking inherits that floor unchanged (D5) |

## Goals / Non-Goals

**Goals:**

- One scale vocabulary (challenge / lab / mission) over the R-Q04 primitive set, with
  advisory estimates that never move progress (EDU-02).
- A PRIMM comprehension protocol (Predict–Run–Investigate–Modify–Make) contextualised from
  the learner's own code, exercised on disposable copies (EDU-06).
- CS fundamentals taught through project-linked exercises, and professional productivity
  skills taught in scratch workspaces with validated commands and platform alternatives
  (EDU-12, EDU-13).
- Honest checking: host-reviewed validators only, at the pack-trust sandbox floor, with
  deterministic offline alternatives and eligible-only optional model steps.

**Non-Goals:**

- No product code and no concrete pack *content* in this change (spec only); the binding
  behaviours above are what later content must satisfy.
- No restatement of `learning-paths`, `learning-primitives-and-progress`,
  `learning-assessment-portfolio`, R-Q01 or R-Q03 requirements.
- No new pack kind, no new instance lifecycle, no new assistance axis, no numeric scores,
  certificates, leaderboards or telemetry.

## Decisions

### D1. Delta on `learning-paths`, all ADDED; new capability rejected

Requirements land as ADDED requirements in `specs/learning-paths/spec.md`, following
`learning-primitives-and-progress` and `learning-assessment-portfolio`. Scales, comprehension
and fundamentals are behaviour of the mission capability running on the shared runtime, not
a separate system. Archive order with the siblings: `learning-paths`, then
`learning-primitives-and-progress`, then `learning-assessment-portfolio`, then this change,
so the composed living spec validates.

Alternative considered: a new `learning-scales` capability. Rejected: it would fork the
capability the runtime and assessment changes already extend, and every requirement here
pre-supposes their settled lifecycle, evidence and assessment rules.

### D2. Three scales are compositions, not engines

A *scale* is a declared composition profile over the R-Q04 primitives, recorded on the
instance alongside the pin fields that change already settles:

- `challenge` — a short, bounded activity (brief EDU-02: roughly 5–30 minutes): one or a few
  primitives, one checkpoint, one evidence set.
- `lab` — an extended practical session (roughly 1–3 hours): a `lab` environment
  specification plus exercises, checkpoints and evidence over a disposable workspace.
- `mission` — a multi-session composition (days/weeks): the `learning-paths` chapter graph
  over primitives, checkpoints across sessions.

The mapping onto R-Q01 kinds needs **no new kind**: `challenge` and `lab` packs already exist
in the closed enum, and a `mission` is the `mission` kind. A pack declares its scale in its
kind-specific body (validated by the R-Q04 loaders); the scale changes composition and
presentational guidance only. The same checks, sandbox floor, assistance recording and
evidence-derived progress apply identically at every scale — a Lab is not a weaker-checked
Challenge. Estimated time is advisory metadata (the brief: "estimated time flexible"): it is
stored and shown, and is explicitly excluded from progress computation, which stays derived
from required evidence per R-Q04 D4. An instance's scale is pinned with its pack version;
re-scaling content means a new pack version and a new instance, never a mutated pin.

Alternative considered: three separate runtimes or three instance types. Rejected by the
brief itself (§7: "Do not build a separate runtime for every teaching feature") and by the
R-Q04 overlap contract above.

### D3. PRIMM is an exercise protocol on existing primitives

A comprehension exercise composes existing primitives in a fixed protocol:
`question` (a `prediction` question — R-Q04 D2 already records the learner's answer *before*
the trusted fixture runs, AC-22) → host-reviewed `validator-ref` run in the exercise
workspace → `reflection` (the learner explains the observed behaviour in their own words,
judged by the deterministic checks and, where assessed, the R-P06 explain-back/full-grading
path) → modification of the exercise copy → `challenge` make-a-variation verified by the
exercise's validator. Each step writes its own evidence record into the instance, so AC-22's
"attempt before answer and actual test" is satisfied structurally, not by convention.

Two honesty rules follow from the siblings and are not re-decided here: the mentor never
solves the exercise for the learner (`learning-paths` mentor contract; in `independent`
assistance, no model step at all), and the explanation is learner text judged by authored
rubrics — a model may comment only when eligible, labelled, exactly as R-P06 D3 settles.

Alternative considered: a new `primm` primitive kind. Rejected: the protocol is a composition
of question/reflection/challenge/validator primitives the runtime already defines; a new kind
would fork the closed vocabulary for no new behaviour.

### D4. Exercises run on copies; projects change only by explicit apply

Contextualisation (EDU-06) and the scratch workspaces (EDU-13) share one mechanism, settled
in pieces by the siblings: R-Q03 copies starter code into a user-selected scratch and runs it
nowhere at install; R-Q04 keeps learner state out of pack directories and never mutates
project files on reset. D4 composes them: the host copies the chosen project code (or creates
the scratch repository) into the instance's disposable workspace; predict/investigate/modify
and all terminal/Git/editor exercises happen there; a variation reaches the real project only
through an explicit learner apply action, recorded as evidence. Reset discards the workspace
and its learner rows only. This is what makes EDU-13's "validated commands" safe: validation
runs host-reviewed checks against scratch state, never against the learner's real
repositories, configuration or credentials (which are never read for an exercise).

Platform alternatives (EDU-13, ADR-023): where a command idiom has no equivalent on the
learner's OS, the exercise body declares the per-platform variant (pack-relative, validated
like any other primitive body); where none exists, the step is labelled unavailable on this
platform rather than silently skipped — the same posture as `learning-paths` offline
behaviour.

### D5. Checking inherits the pack-trust floor unchanged

No scale introduces its own execution policy. Every validator, runner and action referenced
by a challenge, lab or mission is a host-reviewed reference resolved exactly as R-Q04 D2 and
R-Q03 settle: packs execute no code; runners start at L1, validators at L2 sealed; a missing
required level refuses with the level named (AC-19) and never downgrades to L0; reading and
deterministic authored checks need no sandbox. A missing interpreter is an unavailable step
with its reason — the host never downloads or installs one implicitly. CS fundamentals
exercises (EDU-12) are checked the same way: the host-reviewed test runs against the exercise
copy (e.g. SQL against a scratch SQLite database) inside the same floor.

Alternative considered: allowing packs to declare a lower floor for "gentle" challenges.
Rejected: R-Q03's floor is absolute by design, and a per-scale weakening would silently
re-open AC-19.

### D6. Evidence, assistance and assessment compose at every scale

R-Q04 settles evidence-derived progress, per-attempt assistance recording and the
`independent` honesty rules; R-P06 settles the product-evidence cap, explain-back and
attribution. D6 applies them without amendment: a passed product check at any scale is
product evidence only (cap `developing` without credible demonstration); comprehension
explanations and fundamentals exercises produce the same evidence records the assessment
layer already consumes; assistance history is recorded per attempt at every scale; and model
steps remain eligible-only, labelled and optional, with deterministic authored alternatives
offline (AC-15, AC-20). Nothing here introduces a score, a certificate or an integrity claim.

## Risks / Trade-offs

- [Scales drift into three engines] → D2 fixes scale as composition metadata over one
  primitive set and one instance lifecycle; the overlap table is normative for implementers.
- [Estimates become gamified pressure] → The requirement forbids time-based progress
  movement; estimates are display-only, like R-Q04's progress rule.
- [Copy-based exercises confuse learners about which code is real] → D4 requires evidence to
  link back to the copied source and the apply step to be explicit; the workspace is labelled
  as a copy in presentation (apply-time detail).
- [PRIMM degenerates into guess-the-answer quizzes] → D3 requires all five steps' evidence;
  a missing step keeps the requirement open with the step named.
- [Archive order with siblings] → `learning-paths` → `learning-primitives-and-progress` →
  `learning-assessment-portfolio` → this change (tasks §4).

## Migration Plan

Not applicable (spec-only; no runtime behaviour ships). Implementation follow-on, after
`learning-primitives-and-progress` is implemented: scale metadata in the primitive loaders
and instance records, the PRIMM exercise composition and workspace-copy seam in the learning
runtime, host-reviewed validator registrations for the new checks, and platform-variant
validation for productivity exercises. Rollback of this spec change is reverting the change
folder; nothing depends on it yet.

## Platform behaviour

No OS-specific behaviour is introduced beyond what the siblings settle: primitive and
exercise bodies are JSON; evidence hashes and Store rows are platform-identical; exercise
execution follows ADR-023 path rules and the existing sandbox ports on Linux/macOS/Windows,
with the R-Q03 honest-refusal posture on L0-only hosts. The one platform-visible surface is
EDU-13's command sets, where per-platform variants or an explicit unavailable label are
required (D4).

## Open questions

- **OA-33 decided 2026-12-14 (owner):** learners never need a third-party *runtime* install
  to use the core learning scales — interpreters and heavy tools are never bundled. Group A
  (Pyodide, Blockly, JupyterLite): approved as optional packs, fetched only when a profile
  needs them, each passing the licence gate (R-N19). Group B (QEMU, containerlab, Mininet,
  Renode, Godot, OpenTofu): detect-only — present tools unlock their steps, absent tools show
  `install X to unlock`. Group C (Juice Shop): sandbox-only. Group D (Sandpack's hosted
  bundler, Killercoda, Wokwi): refused — exercises must not depend on them. Exercises needing
  an absent runtime are unavailable steps naming the missing item; no requirement here
  depends on installing anything.
- **OA-30 (owner):** how the optional learning runtime runs (bundled in the SEA binary /
  dynamically loaded / small embedded interpreter) — gates R-Q05 packaging; behaviour here is
  packaging-independent.
- **OA-34 (owner):** per-profile disk budgets — limits later installed lab/mission content
  (R-Q05); workspace-copy sizes are bounded by the R-Q03/runtimes bounds meanwhile.
- OA-29/OA-31/OA-35/OA-36 (registry repos, signing, hosting, content licences) gate
  distribution and publishing only; local import, offline runtime and local progress are
  unaffected and decided here.
- Non-blocking: whether a pack author may declare a *default* scale estimate per primitive
  (a display fact the learner can ignore) — the requirements fix only that estimates never
  affect progress, not who authors them.
