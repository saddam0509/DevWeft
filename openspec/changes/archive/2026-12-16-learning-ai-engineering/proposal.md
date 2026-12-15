# Proposal

## Why

Brief §8 asks for AI literacy taught as engineering practice, not tips: EDU-09 (prompts,
context, model choice, evidence, code review, delegation, skills, MCP, privacy, prompt
injection, token use, autonomy limits — verify one fabricated claim, review AI code, define
a constrained task, run a safe MCP example) and EDU-10 (AI Model Arena — the same bounded
task on eligible models under one context and one test rubric, compared honestly). The
merged predecessors give this change the engine it composes on —
`learning-primitives-and-progress` (primitives, instances, assistance levels),
`learning-paths` (mentor contract, evidence-gated checks), `learning-assessment-portfolio`
(rubric levels, contribution attribution), `learning-debug-and-failure-labs` (disposable
fenced labs, OA-33 groups), `learning-scales-and-comprehension` and
`learning-retention-and-knowledge` (evidence and assistance rules at every scale), and
`pack-trust-boundaries` + `pack-manifest-and-compatibility` (packs are JSON data, execute
no code, run only at the absolute sandbox floor) — but none specifies AI-engineering
behaviour: how a learner practices delegation and review on real DevWeft artefacts, how a
fabricated claim is caught, how prompt injection in learning content is contained, or how
the Arena gives two models the same bounded task and compares them without spending,
fabricating metrics or claiming a benchmark. This change adds that layer as ADDED
requirements on `learning-paths`, reusing the settled contracts unchanged.

## What Changes

- **AI engineering through DevWeft's own workflow (EDU-09).** Prompts, context, delegation,
  skills, code review and autonomy limits are taught on the real artefacts DevWeft already
  produces — the task brief, the OpenSpec change, the review, the evidence record. Every
  delegation exercise requires a constrained task definition (goal, files allowed,
  permissions, spend bound, acceptance check) before any worker acts; an unconstrained
  "fix it" brief is shown incomplete, never dispatched as-is.
- **Claims and AI code are verified, never trusted (EDU-09).** A fabricated-claim exercise
  seeds a plausible false statement the learner must refute from evidence; AI-generated
  code is reviewed and checked by host validators, with learner / AI / tool origins kept
  separate per `learning-assessment-portfolio`. A claim with no evidence, and code whose
  checks fail, do not verify — however confident the model sounded.
- **Prompt injection stays data (EDU-09, brief §6/§7).** Pack bodies, learner-imported
  text and mentor/persona output are untrusted content: embedded instructions to reveal
  secrets, install tools, upload code or widen tool use are ignored and recorded as
  untrusted content, composing `pack-trust-boundaries` ("pack content is data, never
  instructions") rather than restating it. The safe MCP example (§8.2 AI/RAG/MCP row) is a
  loopback, permission-scoped, read-first tool call through the existing MCP surface
  (ADR-018), shown with its permission prompt — never a pack-granted capability.
- **Model choice is explained, free-only (EDU-09; DW-025).** Choosing a model for an
  exercise shows the eligible candidates from the existing catalogue with the eligibility
  reasons `models.eligible()` already returns (ADR-021), names why each ineligible model
  is out, and fails closed on unknown price (= paid). Nothing about a provider is shown
  beyond the existing catalogue; unknown spend never becomes a recommendation.
- **AI Model Arena (EDU-10, AC-28).** One bounded task pack (prompt, context bundle, tests,
  rubric) is pinned and run identically for two or more distinct models passing
  `models.eligible()` under free-only policy, with no override or bypass — fake-model
  fixtures in tests, approved free providers only in real use — each in its own isolated
  workspace copy at the sandbox floor, checked by the same host validators. A fixed cap
  on models and runs per session applies: sequential calls only, no concurrency, retry
  or loop, and a request over the cap refuses with zero calls. The comparison shows
  per-model test results, review findings with their origin labelled, and latency/token
  figures only where the provider exposes them ("not reported" otherwise); credentials
  are redacted by the existing shared redactor, never shown. Every report is labelled
  one sample, never a benchmark: no ranking claim, no certification, and inconclusive or
  unavailable runs are shown as such. Fewer than two eligible models refuses the Arena
  naming the missing candidates; no paid fallback is ever attempted.
- **Free-only, offline-capable, nothing published (EDU-09/EDU-10).** Remaining free quota
  is shown before any run and the run refuses when the estimate is insufficient or
  unknown (unknown fails closed). Deterministic AI lessons and the fake-model Arena path
  work offline with no model eligible; real model steps are learner-initiated,
  eligible-only and labelled. Nothing posts to GitHub or any
  service: contribution-style actions stay simulated locally or are explicit learner
  actions outside DevWeft. Any third-party runtime follows OA-33 as settled by R-Q08B
  (Group A optional packs behind the R-N19 licence gate, Group B detect-only, Group C
  sandbox-only, Group D refused); this spec fetches none.

Out of scope (later changes): code (this is a spec-only change); the primitive/instance/
assistance contracts (`learning-primitives-and-progress`), the mission engine
(`learning-paths`), rubric levels and attribution (`learning-assessment-portfolio`), the
lab/fault contracts and the OA-33 runtime groups (`learning-debug-and-failure-labs`), the
pack envelope and lock (R-Q01), trust admission and the sandbox floor
(`pack-trust-boundaries`) — all referenced, never restated; concrete AI-engineering
*content* (reference task packs, the fabricated-claim set, Arena task packs are follow-on
content tasks, not this spec); provider benchmarking beyond one bounded sample, provider
accounts, and any posting to GitHub or another service from inside DevWeft.

## Capabilities

### New Capabilities

- None. This change extends the capability created by the unarchived `learning-paths`
  change, following the precedent of `learning-primitives-and-progress`,
  `learning-assessment-portfolio`, `learning-scales-and-comprehension`,
  `learning-debug-and-failure-labs`, `learning-retention-and-knowledge` and
  `learning-playgrounds`.

### Modified Capabilities

- `learning-paths`: adds AI-engineering and Model Arena behaviours (constrained delegation
  and review on real artefacts, fabricated-claim verification, injection contained to
  data with a scoped safe MCP example, catalogue-explained free-only model choice, the
  same-task Arena over ≥2 eligible models with honest one-sample reporting) as ADDED
  requirements. It does not restate or change the mission-engine, primitive/instance,
  pack, trust, lab or assessment requirements of its predecessors.

## Impact

- **Code (later apply, not this spec):** AI-engineering exercise and Arena behaviour in the
  existing learning runtime (`packages/devweft/src/learning/`), reusing the
  instance/attempt/evidence surface of `learning-primitives-and-progress`, the EvidenceStore
  (ADR-026), the shared redactor (ADR-033), `models.eligible()` and catalogue rows
  (ADR-021), the loopback MCP surface (ADR-018) for the safe example, and `SandboxBackend`
  admission (ADR-022) for Arena workspace copies. Presentation through the existing Web UI
  Learn area and TUI mission view (ADR-041). This change creates no code.
- **No new dependency** (ADR-028): exercise and Arena bodies are JSON (the R-Q01
  `pack.json` decision; no YAML); fake-model fixtures are in-repo test doubles, not
  packages. Third-party runtimes, if a later content pack needs one, follow OA-33
  (decided 2026-12-14; licences verified in R-N19,
  `docs/research/evidence/oa33-learning-tools-2026-12-15/`): Group A only as
  profile-needed optional packs behind the licence gate, Group B detect-only, Group C
  sandbox-only, Group D refused; this spec itself fetches none.
- **No paid services, no accounts, no publishing** (ADR-021, ADR-035): Arena and lesson
  model steps run only on eligible free-only models, never spend, and show nothing about
  a provider beyond the existing catalogue; deterministic and fake-model paths work
  offline; quota exhaustion pauses only the AI step (the settled R-Q04 shape).

## Traceability

- **PRD:** DW-026 (interactive learning paths — extended with the AI-engineering layer),
  DW-025 (specialist integrations: capability-based model/MCP activation, fail-closed
  model use), DW-022 (audit trail for exercise and Arena evidence), DW-023 (cost/privacy
  fences: no paid calls, no secrets in context, no third-party learner-code handling),
  DW-021 (assistance levels governing AI help).
- **ADRs:** ADR-013 (modular reuse — one engine, existing ports), ADR-017 (durable Store
  for instance/attempt/Arena records), ADR-018 (loopback HTTP/JSON + MCP for the safe MCP
  example), ADR-021 (free-only eligibility; unknown = paid; catalogue-only provider
  facts), ADR-022 (worker isolation; sandbox floor for Arena copies), ADR-023 (OS support
  matrix — platform differences named in design), ADR-026 (evidence artefacts), ADR-028
  (no unreviewed dependency; licence gate), ADR-033 (log redaction for privacy exercises),
  ADR-035 (no telemetry, no unconfigured network calls), ADR-041 (Learn area presentation).
- **Brief:** §6 (untrusted content, prompt injection), §7–§7.2 (primitives, mentor
  contract, assistance levels), §8 EDU-09, EDU-10 and §8.2 (AI/RAG/MCP and DevWeft
  orchestration catalogue rows); acceptance ids AC-17 (untrusted markdown cannot escalate),
  AC-19 (explicit permission and required isolation), AC-20 (quota pause, no paid
  fallback), AC-28 (Model Arena: equal bounded fixtures, same rubric, actual
  outputs/eligibility, unknown metrics not fabricated), AC-29 (independent mode honesty),
  AC-40 (unknown/paid service fails closed).
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** minimum end-to-end acceptance
  (evidence-checked completion); free-only work (eligible models only, unknown = paid).

## Sequencing and approvals

- **Sequence:** specify now; implement after `learning-primitives-and-progress` and
  `learning-paths` are implemented (Phase Q sequencing in
  `docs/planning/LEARNING-EXPANSION-PLAN.md` §3a; brief §8 Wave A/B). Archive order, with
  the siblings: `learning-paths`, then `learning-primitives-and-progress`, then
  `learning-assessment-portfolio`, then `learning-scales-and-comprehension`, then
  `learning-debug-and-failure-labs`, then `learning-retention-and-knowledge`, then
  `learning-playgrounds`, then this change, so the composed living spec validates.
- **Owner:** no approval is required for this spec-only change. OA-33 was decided
  2026-12-14 and is referenced, not reopened (Groups A–D as settled by R-Q08B; licences
  verified in R-N19). OA-29..OA-32 and OA-34..OA-36 stay open and gate only the later
  builds named in design.md (registry/hosting/signing, archive container, budgets,
  content licences).

## Out of scope

- Product code (exercise runtime, Arena runner/report, views).
- Primitive, instance, assistance, pack-envelope, trust/sandbox-floor, lab and rubric
  contracts (predecessor changes — referenced, never restated).
- Concrete content packs for AI-engineering exercises and Arena tasks (follow-on content
  tasks); the brief's wider §8.2 catalogue breadth beyond the AI/RAG/MCP and orchestration
  rows named here.
- Benchmarks beyond one labelled sample, provider rankings/certifications, provider
  accounts, paid or unknown-price model use, and any automatic posting to GitHub or
  another service (simulated locally, or an explicit learner action outside DevWeft).
- Installing or bundling Group B tools, and any use of refused Group D hosted services
  (OA-33; Group A packs only behind the R-N19 licence gate, Group C sandbox-only).
- Certificates, leaderboards and telemetry over exercise or Arena outcomes.
