# Proposal

## Why

The settled learning layers give one learner an engine, scales, labs, retention and
assessment (`learning-paths`, `learning-primitives-and-progress`,
`learning-scales-and-comprehension`, `learning-debug-and-failure-labs`,
`learning-retention-and-knowledge`, `learning-assessment-portfolio`), plus playgrounds
and collaboration/educator surfaces (`learning-playgrounds`,
`learning-collaboration-and-educator`), but nothing yet specifies learning *toward a
career*: brief §8 asks for a virtual software company / internship simulation (EDU-04), a
founder/entrepreneurship path (EDU-20), specialist technology tracks (EDU-21), and career
and interview preparation (EDU-26). Without this change each of those surfaces would
invent its own simulation, tool and claims rules — and risk fabricating employment
claims, silently installing third-party tools, or contacting a real client. This change
adds that career layer as ADDED requirements on `learning-paths`, referencing — never
restating or contradicting — the runtime, pack, trust, assessment and playground changes
it builds on.

## What Changes

- **Virtual company / internship simulation, honestly labelled (EDU-04).** Roles, tasks,
  sprints, stand-ups, estimates, QA, PR-style review, client change, retrospectives and
  releases run as seeded persona events over one playbook on the learner's own branch,
  with every artefact labelled simulated — never employment or accreditation (AC-25).
- **Simulation stays simulated (EDU-04).** Client change requests and QA defects arrive
  only as authored persona events at safe checkpoints; nothing contacts a real client,
  repository, release or production system, and the simulated label cannot be dropped
  on export.
- **Founder path as an evidence-backed business case (EDU-20).** Customer discovery,
  competition, MVP, business model, cost, feedback, metrics, privacy and pitch are
  checkable primitives: a claim with no linked evidence is stored as an unverified
  assumption, never rendered as a market fact, and a local prototype is distinguished
  from any real launch, customer or revenue.
- **Specialist tracks as reviewed reference activities (EDU-21).** Each approved
  specialty (IoT, robotics, games, networking, GIS, CV, scientific computing, data
  science, blockchain fundamentals, accessibility, media, green computing) gets at
  least one reviewed reference activity on free simulators, synthetic data or disclosed
  optional hardware, with no paid service; unreviewed content cannot activate.
- **Specialist tools follow OA-33 groups (EDU-21).** Group A runtimes are optional packs
  fetched only when a profile needs them behind the licence gate; Group B tools (QEMU,
  containerlab, Mininet, Renode, Godot, OpenTofu) are detect-only — "install X to
  unlock", never installed or bundled by DevWeft; Group C is sandbox-only; Group D is
  refused by name.
- **Career rehearsal from the learner's own evidence (EDU-26).** Question banks,
  take-home exercises, code-review and debugging drills, viva prompts and role-based
  feedback draw on the learner's recorded project artefacts and decisions; with no
  recorded evidence, no rehearsal or performance claim is recorded.
- **No fabricated credentials or employment guarantees (EDU-26, EDU-04).** Career
  surfaces never invent employers, credentials, accreditation or outcomes, and never
  guarantee interviews, hiring or income; feedback is evidence-linked and labelled by
  assistance level, with a labelled scripted fallback when no model is eligible.
- **Career paths compose without deleting progress (EDU-21, EDU-26).** Career and
  subject paths are reference graphs over shared packs and skills: two paths reuse one
  immutable pack version, a single unfamiliar topic can be taken without enrolling, and
  a goal change never deletes progress (AC-21).

## Capabilities

### New Capabilities

- None. This change extends the capability created by the unarchived `learning-paths`
  change, following the precedent of its sibling changes.

### Modified Capabilities

- `learning-paths`: adds the career layer — the labelled simulated virtual-company
  sprint cycle with in-simulation change/defect handling, the evidence-backed founder
  path, reviewed specialist reference activities with OA-33-grouped tools, career
  rehearsal drawn from the learner's own evidence with no fabricated credentials, and
  career paths composing over shared packs — as ADDED requirements. It does not restate
  or change the mission-engine, primitives-runtime, scales, labs, retention, assessment,
  playground or collaboration/educator requirements already specified by the sibling
  changes.

## Impact

- **Code (later apply, not this spec):** the simulation and founder surfaces compose
  existing primitives (`story`, `persona`, `event`, `challenge`, `question`,
  `artefact-ref`, `rubric-ref`) over the settled instance lifecycle; career rehearsal
  reuses the settled evidence, rubric and explain-back rules and the learner-owned
  Store rows (ADR-017), EvidenceStore hashes (ADR-026) and `models.eligible()`
  (ADR-021); specialist labs reuse the settled sandbox floor (`pack-trust-boundaries`)
  and the OA-33 detection seams. This change creates no code.
- **No new dependency** (ADR-028): packs, simulation playbooks and records are JSON;
  Group B tools are detected, never installed; no registry, SDK or hosted service is
  introduced by this spec.
- **No network by default, no paid services, no accounts, no external publishing, no
  telemetry** (ADR-021, ADR-035): the simulation, founder case and rehearsal are local;
  anything that would contact a client, post a pitch or apply for a role is an explicit
  learner action outside DevWeft, never a DevWeft call.

## Traceability

- **PRD:** DW-026 (interactive learning paths — extended with the career layer), DW-025
  (design and specialist integrations, where specialist labs reference host-reviewed
  operations), DW-022 (audit trail for simulation events, estimates and evidence), DW-023
  (cost/privacy fences; no fabricated credentials, no unconsented sharing).
- **ADRs:** ADR-013 (modular reuse — one engine, existing ports), ADR-017 (durable
  Store), ADR-021 (free-only eligibility, unknown fails closed), ADR-022 (sandbox and
  approval fences), ADR-026 (evidence), ADR-028 (no unreviewed dependency), ADR-035
  (no telemetry / no unconfigured network calls).
- **Brief:** §6 (trust: packs execute no code; content is data), §7–§7.2 (runtime,
  instance lifecycle, assistance levels this layer composes), §8 rows EDU-04, EDU-20,
  EDU-21 and EDU-26, §8.1 (career and subject paths as reference graphs); acceptance ids
  AC-25 (simulated workplace), AC-21 (two career paths share one pack; goal change keeps
  progress) and AC-19 (isolation admission for runnable checks); OA-33 decided
  2026-12-14 (groups A–D; licences verified in
  `docs/research/evidence/oa33-learning-tools-2026-12-15/`).
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** student preset first run
  (learning layer on); minimum end-to-end acceptance (evidence-checked completion).

## Sequencing and approvals

- **Sequence:** specify now; implement after `learning-paths`,
  `learning-primitives-and-progress` and `learning-assessment-portfolio` are
  implemented (Phase P/Q sequencing in `docs/planning/LEARNING-EXPANSION-PLAN.md`
  §3a). Archive order on the shared capability: `learning-paths`, then
  `learning-primitives-and-progress`, then `learning-assessment-portfolio`, then the
  remaining learning siblings, then this change, so the composed living spec validates.
- **Owner:** no approval is required for this spec-only change. OA-33 was decided by
  the owner on 2026-12-14 and is recorded as decided, not open. OA-29, OA-30, OA-31,
  OA-32, OA-34, OA-35 and OA-36 remain open owner decisions (registry repositories,
  runtime packaging, signing, pack-format ADR, disk budgets, hosting, content
  licences); none is decided here and none blocks this spec — the local simulation,
  founder records, specialist simulators and rehearsal above need none of them.

## Out of scope

- Product code (this is spec only) and any concrete simulation playbook, curriculum or
  question-bank content.
- The primitive/instance runtime, mission engine, scales, labs, retention, assessment,
  playground and collaboration/educator rules — all referenced, never restated.
- Pack envelope, lock, storage lifecycle and trust tiers (`pack-manifest-and-compatibility`,
  `pack-storage-lifecycle`, `pack-trust-boundaries`).
- Real clients, employers, customers or markets: contacting them, pitching, selling,
  applying, or claiming any of them inside DevWeft.
- Real company identity, employment, accreditation, certification, or hiring claims of
  any kind; leaderboards and numeric competency scores.
- Installing, bundling or updating any Group B tool, or fetching a Group A pack outside
  a profile's need and the licence gate.
- Registry, hosting, signing and publishing (OA-29/OA-31/OA-35), runtime packaging and
  disk budgets (OA-30/OA-34), content licences (OA-36), and the pack-format ADR (OA-32).
