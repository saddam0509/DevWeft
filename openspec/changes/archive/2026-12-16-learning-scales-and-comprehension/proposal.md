# Proposal

## Why

The shared learning runtime now exists on paper (`learning-primitives-and-progress`: one
primitive set, one instance lifecycle, assistance levels, evidence-derived progress), and
`learning-paths` specifies the mission engine, but nothing yet says how learning is *scaled*
or how comprehension is taught. Brief §8 requires three scales over that one runtime
— short Challenges, Labs and Missions (EDU-02) — PRIMM-style code comprehension drawn from the
learner's own project code (EDU-06), CS fundamentals embedded in real project work (EDU-12),
and professional productivity skills such as terminal, Git and debugger use (EDU-13). Without
this change each later pack kind would invent its own scale, exercise protocol and checking
story. This change adds those behaviours as ADDED requirements on `learning-paths`, referencing
— never restating or contradicting — the runtime, mission, manifest, trust-boundary and
assessment changes it builds on.

## What Changes

- **Three scales over one primitive set (EDU-02).** A pack declares one scale — `challenge`
  (short, bounded), `lab` (extended practical session) or `mission` (multi-session) — composed
  entirely from the primitives of `learning-primitives-and-progress`. Scale changes composition
  and guidance only; it never changes checks, permissions or progress rules. Estimated time is
  advisory and flexible: overrunning an estimate never advances or penalises progress, which
  stays evidence-derived as the runtime change settles.
- **PRIMM comprehension from the learner's code (EDU-06).** Comprehension exercises follow
  Predict–Run–Investigate–Modify–Make: the learner records a prediction before any run or
  answer is revealed, explains the observed behaviour in their own words, modifies the code,
  then makes a variation. Exercises are contextualised from the learner's actual project code,
  copied into safe exercise workspaces; the project itself is never mutated by an exercise.
- **CS fundamentals embedded in projects (EDU-12).** Algorithms, data structures, complexity,
  OOP/functional style, OS, memory, filesystem, database, concurrency, networking and
  distributed systems are taught through project-linked code, SQL or algorithm exercises, each
  with an explanation, a host-reviewed test and an optional deeper study path — never as
  detached theory, separate from the learner's artefacts.
- **Professional productivity in scratch workspaces (EDU-13).** Terminal, Git, editor/debugger
  and related skills (JSON/YAML handling as data, regex, HTTP, scripting, environments) are
  taught through a scratch repository and validated commands, with platform-specific
  alternatives where commands differ (ADR-023). Exercises run in scratch workspaces only; the
  learner's real repositories and credentials are never touched.
- **Host-reviewed checking at the pack-trust floor.** Every scale activity is checked only by
  host-reviewed validators and actions under `pack-trust-boundaries` and
  `learning-primitives-and-progress`: packs execute no code, runners/validators run only at
  their required sandbox level with no L0 fallback, and a missing level or interpreter refuses
  honestly with a deterministic alternative where one is authored. Optional pack runtimes
  (Pyodide, Blockly, JupyterLite) are optional packs fetched only when a profile needs them,
  each passing the licence gate (R-N19), and are never assumed installed.
- **Inherited evidence, assistance, assessment and offline rules.** At every scale, progress
  derives only from evidence, assistance is recorded per attempt, the
  `learning-assessment-portfolio` caps apply (product evidence alone never raises competency),
  and deterministic activities run offline with unavailable network/model steps labelled.
  Model use, where any, stays eligible-only and free-only (ADR-021).

Out of scope (later changes): the primitive vocabulary, instance lifecycle and assistance
levels (`learning-primitives-and-progress`); mission chapters and presets (`learning-paths`);
the `pack.json` envelope and lock record (`pack-manifest-and-compatibility`); trust tiers,
admission and the sandbox floor (`pack-trust-boundaries`); rubric levels, explain-back and
portfolio export (`learning-assessment-portfolio`); Debug Lab, System Architecture Lab and
Failure Academy (R-Q08B, EDU-05/07/08); knowledge base, spaced revision and multilingual
learning (R-Q08C, EDU-18/19/22/23); registry, hosting, signing and publishing (R-Q06/R-Q07,
OA-29/OA-31/OA-35/OA-36); runtime packaging and disk budgets (R-Q05, OA-30/OA-34); concrete
third-party runtimes (OA-33); specific challenge/lab/mission *content* beyond the binding
behaviours above.

## Capabilities

### New Capabilities

- None. This change extends the capability created by the unarchived `learning-paths` change,
  following the precedent of `learning-primitives-and-progress` and
  `learning-assessment-portfolio`.

### Modified Capabilities

- `learning-paths`: adds the three learning scales, the PRIMM comprehension protocol,
  project-embedded CS fundamentals and scratch-based professional-productivity exercises as
  ADDED requirements. It does not restate or change the mission-engine, runtime, assessment,
  manifest or trust requirements already specified by its sibling changes.

## Impact

- **Code (later apply, not this spec):** scale metadata and exercise composition in the
  learning runtime module (`packages/devweft/src/learning/`), PRIMM exercise records over the
  existing Store/EvidenceStore, host-reviewed validator/action registrations for the new
  checks, and presentation through the existing Web UI Learn area and TUI mission view. This
  change creates no code.
- **No new dependency and no third-party runtime** (ADR-028): manifests and exercise bodies
  are JSON; checking reuses git, the test runner, `models.eligible()` (ADR-021),
  `SandboxBackend` (ADR-022) and the EvidenceStore (ADR-026). Any interpreter a future pack
  needs is an optional pack, never bundled (OA-33 decided 2026-12-14).
- **No network by default, no paid services, no publishing** (ADR-021, ADR-035): deterministic
  scale activities run offline; model steps are eligible-only, labelled and optional.

## Traceability

- **PRD:** DW-026 (interactive learning paths — extended with scales and comprehension),
  DW-025 (host-reviewed operations and capability-based activation for validators/actions),
  DW-022 (audit trail for evidence and assistance records), DW-023 (free-only, local-first).
- **ADRs:** ADR-013 (modular reuse — one engine, existing ports), ADR-017 (durable Store),
  ADR-021 (free-only eligibility, unknown fails closed), ADR-022 (worker isolation and the
  sandbox floor), ADR-023 (cross-platform paths and commands), ADR-028 (no unreviewed
  dependency), ADR-041 (Learn area presentation). Relies on ADR-026 (evidence) and ADR-035
  (no telemetry) as implemented.
- **Brief:** §8 ids EDU-02, EDU-06, EDU-12, EDU-13 and §7 (universal learning runtime);
  acceptance ids AC-15, AC-19, AC-20, AC-22, AC-42. EDU-05/07/08 (R-Q08B) and EDU-18/19/22/23
  (R-Q08C) are separate Phase Q changes.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** student preset first run (learning
  layer on); minimum end-to-end acceptance (evidence-checked completion).

## Sequencing and approvals

- **Sequence:** specify now; implement after `learning-primitives-and-progress` is implemented
  and after the Web UI/TUI owner-acceptance gate clears (Phase Q sequencing in
  `docs/planning/LEARNING-EXPANSION-PLAN.md` §3a). Archive order, with the siblings:
  `learning-paths`, then `learning-primitives-and-progress`, then
  `learning-assessment-portfolio`, then this change.
- **Owner:** no approval is required for this spec-only change. OA-29..OA-36 items the spec
  cannot settle are recorded as open decisions in design.md and decided there, not here.
  Future builds still need: the licence gate (R-N19) for any optional pack runtime, runtime
  packaging and disk budgets (OA-30/OA-34), registry/hosting/signing (OA-29/OA-31/OA-35) and
  content licences (OA-36). OA-33 was decided 2026-12-14 (see design.md).

## Out of scope

- Product code (scale metadata, PRIMM exercise records, new validator registrations).
- The primitive vocabulary, instance lifecycle, assistance levels and progress storage
  (`learning-primitives-and-progress`); mission chapters (`learning-paths`); rubric levels
  and portfolio export (`learning-assessment-portfolio`).
- The `pack.json` envelope (R-Q01), pack storage lifecycle (R-Q02) and trust boundaries with
  the sandbox floor (R-Q03).
- Debug/System-Architecture/Failure labs (R-Q08B); retention, knowledge base and locale
  behaviour (R-Q08C); educator workspace and team learning (later waves).
- Certificates, leaderboards, telemetry and public sharing of learner state.
