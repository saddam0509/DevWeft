# Proposal

## Why

The settled learning layers give one learner an engine, scales, labs, retention and
assessment (`learning-paths`, `learning-primitives-and-progress`,
`learning-scales-and-comprehension`, `learning-debug-and-failure-labs`,
`learning-retention-and-knowledge`, `learning-assessment-portfolio`), but nothing yet
specifies learning *with other people*: brief §8 asks for an open-source contribution
pathway (EDU-14), team projects and hackathons with rotating roles (EDU-15), and an
educator workspace with authoring, hidden tests and consent-gated cohort evidence
(EDU-16). Without this change each collaboration surface would invent its own Git,
review and sharing rules — and risk posting to a real upstream, holding credentials, or
leaking hidden tests. This change adds that social layer as ADDED requirements on
`learning-paths`, referencing — never restating or contradicting — the runtime, pack,
trust and assessment changes it builds on.

## What Changes

- **Open-source contribution pathway on a local simulated upstream (EDU-14).** The
  learner finds a suitable issue, reads the licence and contribution rules, forks/
  branches in a local simulated upstream (a local Git remote with fixture issues and
  draft reviews), implements, tests and handles review feedback — with no network,
  account or credential by default. DevWeft never posts, forks or comments on a real
  upstream: real upstream actions are explicit learner steps outside DevWeft, and the
  pathway honours maintainer AI policies and never floods generated pull requests.
- **Licence and rules gate first (EDU-14).** Before branching, the pathway records the
  upstream licence, contribution rules and maintainer AI policy; an absent/unknown
  licence, unread rules, or an AI policy forbidding the planned contribution refuses
  the pathway with the reason.
- **Team projects locally, no hosted service (EDU-15).** Team projects and hackathons
  share one local Git repository and one shared OpenSpec change on a single machine or
  a LAN file remote, under local profile labels — no account, server or network call by
  default. Scoped role ownership, recorded review by a different profile before merge,
  explicit role rotation, and named conflict blocking replace any hosted collaboration
  service (AC-36).
- **Educator workspace as data-only authoring (EDU-16).** Educators compose curricula
  by referencing existing packs, starter-repo templates and rubrics, producing
  data-only packs under the settled manifest and trust rules: authoring executes no
  pack code, grants no permissions, and needs no network or publication. Lab runtimes
  an educator references follow the settled OA-33 groups (A optional packs behind the
  licence gate, B detect-only, C sandbox-only, D refused).
- **Hidden tests host-reviewed, never shown (EDU-16).** Educator hidden tests are
  host-reviewed validators kept outside learner-visible pack content: never rendered,
  copied into the learner workspace or sent to a model; learners see only pass/fail
  with a generic reason, and local hidden tests are honestly labelled not tamper-proof.
- **Cohort evidence local and consent-gated (EDU-16, AC-37).** Educator evidence
  export covers only artefacts each learner explicitly selected and consented to,
  through the settled local redacted export; denial exports nothing, and no cohort
  data leaves the machine or becomes telemetry.
- **Educator settings reuse settled rules (EDU-16).** Assignment assistance defaults
  and viva support are recorded activity policies over the settled assistance levels;
  viva reuses explain-back and rubric levels unchanged, and any model step is
  eligible-only and labelled with a scripted fallback (ADR-021).

## Capabilities

### New Capabilities

- None. This change extends the capability created by the unarchived `learning-paths`
  change, following the precedent of its sibling changes.

### Modified Capabilities

- `learning-paths`: adds the collaboration and educator layer — the simulated-upstream
  contribution pathway with its licence/rules gate, local team projects with scoped
  rotating roles, the educator authoring workspace, host-reviewed hidden tests never
  shown to learners, consent-gated local cohort evidence, and educator assistance/
  viva settings — as ADDED requirements. It does not restate or change the
  mission-engine, primitives-runtime, scales, labs, retention or assessment
  requirements already specified by the sibling changes.

## Impact

- **Code (later apply, not this spec):** the contribution pathway and team surfaces
  reuse the existing hardened Git checkout/runner seams (`packages/devweft/src/checkout/`,
  project registration and roles seams) and the shared OpenSpec/task lifecycle; the
  educator workspace reuses pack authoring under `pack-manifest-and-compatibility` and
  `pack-trust-boundaries` admission, learner-owned Store rows (ADR-017), EvidenceStore
  hashes (ADR-026), the shared redactor and redacted export
  (`learning-assessment-portfolio`), and `models.eligible()` (ADR-021). This change
  creates no code.
- **No new dependency** (ADR-028): packs, records and fixtures are JSON; collaboration
  is local Git plus JSON records; no YAML parser, hosted service or SDK is introduced.
- **No network by default, no paid services, no accounts, no external publishing, no
  telemetry** (ADR-021, ADR-035): the simulated upstream and LAN file remotes are
  local; anything that would post to GitHub or another service is an explicit learner
  action outside DevWeft, never a DevWeft call.

## Traceability

- **PRD:** DW-026 (interactive learning paths — extended with the collaboration and
  educator layer), DW-025 (design and specialist integrations, where educator labs
  reference host-reviewed operations), DW-022 (professional quality / audit trail for
  reviews, attribution and consent records), DW-023 (cost/privacy; no credentials, no
  hidden-test leakage, no unconsented export).
- **ADRs:** ADR-013 (modular reuse — one engine, existing ports), ADR-017 (durable
  Store), ADR-021 (free-only eligibility, unknown fails closed), ADR-022 (sandbox and
  approval fences), ADR-026 (evidence), ADR-028 (no unreviewed dependency), ADR-035
  (no telemetry / no unconfigured network calls).
- **Brief:** §6 (trust: packs execute no code; content is data), §7–§7.2 (runtime,
  instance lifecycle, assistance levels this layer composes), §8 rows EDU-14, EDU-15,
  EDU-16; acceptance ids AC-36 (team exercise), AC-37 (educator consent) and AC-19
  (isolation admission for runnable checks); OA-33 decided 2026-12-14 (groups A–D;
  licences verified in `docs/research/evidence/oa33-learning-tools-2026-12-15/`).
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
  licences); none is decided here and none blocks this spec — local simulated
  upstream, local team Git and local educator authoring need none of them.

## Out of scope

- Product code (this is spec only) and any concrete mission/lab/curriculum content.
- The primitive/instance runtime, mission engine, scales, labs, retention and
  assessment rules — all referenced, never restated.
- Pack envelope, lock, storage lifecycle and trust tiers (`pack-manifest-and-compatibility`,
  `pack-storage-lifecycle`, `pack-trust-boundaries`).
- Real upstream interaction by DevWeft: posting, forking, commenting or opening pull
  requests on GitHub or any service; holding GitHub/hosting credentials.
- Hosted collaboration, team servers, accounts or sync services; LAN transports beyond
  a local Git file remote.
- Registry, hosting, signing and publishing (OA-29/OA-31/OA-35), runtime packaging and
  disk budgets (OA-30/OA-34), content licences (OA-36), and the pack-format ADR (OA-32).
- Certificates, leaderboards, numeric competency scores and tamper-proof local grading.
