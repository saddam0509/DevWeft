# Proposal

## Why

Brief §8 asks for practice labs that make learners investigate real failures, not just build
happy paths: EDU-05 (Debug Lab — investigate logs, reproduce, isolate, fix, regression-test),
EDU-07 (System Architecture Lab — editable topology, constraints, failure analysis) and EDU-08
(Failure Academy — safe fault injection: backup restore, secret leak, provider outage, bad
release). The merged predecessors give this change the engine it composes on —
`learning-primitives-and-progress` (lab/event primitives, snapshots, assistance levels),
`learning-paths` (mentor, evidence-gated checks), `pack-manifest-and-compatibility` (JSON
packs, pinned locks), `pack-trust-boundaries` (sandbox floor; packs execute no code) and
`learning-assessment-portfolio` (rubric evidence) — but none specifies lab-specific behaviour:
how a defect is seeded and reproduced, how a topology is edited and judged, how a fault is
injected and recovered, or how any of it is fenced so it can never touch the learner's real
project, credentials or providers. This change adds that lab layer as ADDED requirements on
`learning-paths`, reusing the settled contracts unchanged.

## What Changes

- **Debug Lab (EDU-05).** A seeded-defect exercise on a disposable snapshot: the learner
  investigates logs, reproduces the failure (failure evidence recorded first), isolates the
  root cause, fixes the copy and adds a regression test that fails before the fix and passes
  after. Graduated hints follow the settled assistance levels; the snapshot is resettable.
  Every step is evidence on the instance, never over the real project.
- **System Architecture Lab (EDU-07).** An editable topology (components, connectors,
  constraints, workload assumptions) compared across variants: the learner records the
  workload it assumes, changes components/constraints, and records the tradeoffs and the
  decision. Capacity, cost and latency figures are measured locally or labelled simulated —
  never asserted as real. No topology claims a real environment exists or that DevWeft
  provisioned one.
- **Failure Academy (EDU-08).** Safe fault injection into the disposable instance only:
  synthetic database restore (backup → corrupt/delete → restore → verify), secret-leak
  response (host-generated fake secret in one reserved non-vendor format, redacted evidence,
  rotation/revocation steps — no real secret is ever planted or sent), provider-outage
  recovery (lab-local simulated state only; real routing, eligibility and quotas unchanged),
  bad release (regression caught, rollback to the pinned
  snapshot, verify), plus authored variants (merge conflict, storage limits, bad AI claim)
  only where they fit the same inject → recover → verify shape. Every injection is labelled
  simulated in the UI and in evidence, is reversible by snapshot reset, and is recorded as a
  fault event with its recovery evidence.
- **Disposable, fenced execution.** Every lab runs in a disposable sandboxed instance at or
  above the pack-trust sandbox floor (runners L1, validators L2; refused below the required
  level, never downgraded, no override). The fence excludes the vault, real backups, real
  projects and the host network unless the level grants it, and lab instances write no Store
  rows outside the lab scope. Fault libraries name host-reviewed fault families, never
  pack-supplied code; the one secret a lab ever plants is a host-generated fake in a
  reserved non-vendor format (recognised via `SECRET_PATTERNS`), never a pack fixture.
- **Third-party lab runtimes follow OA-33 (decided 2026-12-14).** Group A browser runtimes
  (Pyodide, Blockly, JupyterLite) may ship as optional packs, fetched only when a selected
  profile needs them and each passing the R-N19 licence gate. Group B heavy tools (QEMU,
  containerlab, Mininet, Renode, Godot, OpenTofu) are detect-only — never installed or
  bundled by DevWeft; a lab shows "install X to unlock". Group C (OWASP Juice Shop) runs
  locally, sandbox-only, only for intentionally vulnerable security-lab variants. Group D
  hosted services (Sandpack's hosted
  bundler, Killercoda, Wokwi) are refused, because they would send learner code to third
  parties.
- **Honest labelling end-to-end.** Seeded defects, simulated outages and simulated
  measurements are labelled in the lab view and in recorded evidence; the assessment view
  shows them as simulated/assisted evidence per `learning-assessment-portfolio`, never as
  real incidents or real capacity.

Out of scope (later changes): code (this is a spec-only change); the primitive/instance/
assistance contracts (`learning-primitives-and-progress`), the pack envelope and lock
(R-Q01), trust admission and the sandbox floor (`pack-trust-boundaries`), rubric levels
(`learning-assessment-portfolio`) — all referenced, never restated; concrete lab *content*
(one reference pack per lab family is a follow-on content task, not this spec); third-
party runtimes beyond the OA-33 groups decided 2026-12-14 (Group A optional packs behind
the R-N19 licence gate, Group B detect-only, Group C sandbox-only, Group D refused — see
What Changes); real provider outage drills against configured providers;
educator/attack content beyond the fixed fault families above.

## Capabilities

### New Capabilities

- None. This change extends the capability created by the unarchived `learning-paths`
  change, following the precedent of `learning-primitives-and-progress` and
  `learning-assessment-portfolio`.

### Modified Capabilities

- `learning-paths`: adds Debug Lab, System Architecture Lab and Failure Academy behaviours
  (seeded-defect reproduction and regression evidence, editable topology with labelled
  simulation, safe labelled fault injection and recovery verification, disposable-instance
  fencing) as ADDED requirements. It does not restate or change the mission-engine,
  primitive/instance, pack, trust or assessment requirements of its predecessors.

## Impact

- **Code (later apply, not this spec):** lab/fault/topology behaviour in the existing
  learning runtime module (`packages/devweft/src/learning/`), reusing the instance/
  snapshot/checkpoint surface of `learning-primitives-and-progress`, the EvidenceStore
  (ADR-026), the shared redactor (ADR-033), `models.eligible()` and the offline/quota
  pause (ADR-021), and `SandboxBackend` admission (ADR-022). Presentation through the
  existing Web UI Learn area and TUI mission view (ADR-041). This change creates no code.
- **No new dependency** (ADR-028): lab and topology bodies are JSON (the R-Q01 `pack.json`
  decision; no YAML), validation reuses the hand-written validators, and fault families are
  host-reviewed data, not pack code. The secret-leak fake is host-generated in one reserved
  non-vendor format added to `SECRET_PATTERNS`, so the vault leak guard and redactor catch
  it — packs never ship secret-shaped fixtures, and a real-format secret in a pack is still
  refused at admission (R-Q03). Third-party lab runtimes follow OA-33 (decided 2026-12-14):
  Group A only as profile-needed optional packs behind the R-N19 licence gate, Group B
  detect-only ("install X to unlock", never installed/bundled), Group C sandbox-only for
  intentionally vulnerable variants, Group D refused; this spec itself fetches none.
- **No network by default, no paid services, no publishing** (ADR-021, ADR-035):
  deterministic labs run offline; model help is eligible-only and labelled; simulated
  outages are lab-local state and never contact a real provider or perturb real routing,
  eligibility or quota counters.

## Traceability

- **PRD:** DW-026 (interactive learning paths — extended with the lab layer), DW-025
  (host-reviewed operations the labs reference), DW-022 (audit trail for lab evidence),
  DW-023 (cost/privacy fences: no paid calls, no real project or credential access).
- **ADRs:** ADR-013 (modular reuse — one engine, existing ports), ADR-017 (durable Store
  for instance/attempt/fault records), ADR-021 (free-only eligibility; unknown = paid;
  simulated outages are lab-local state only), ADR-022 (worker isolation; sandbox floor),
  ADR-023 (OS support matrix — platform differences named in design), ADR-026 (evidence
  artefacts), ADR-028 (no unreviewed dependency), ADR-033 (log redaction for secret-leak
  labs), ADR-035 (no telemetry, no unconfigured network calls), ADR-041 (vault leak guard
  `SECRET_PATTERNS`; Learn area presentation).
- **Brief:** §7 (lab/event primitives, instance lifecycle), §7.2 (assistance levels),
  §8 EDU-05, EDU-07, EDU-08; acceptance ids AC-19 (admission/isolation), AC-24 (debug lab),
  AC-26 (failure academy restore), AC-27 (architecture exercise).
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** minimum end-to-end acceptance
  (evidence-checked completion); all processes start only through `SandboxBackend`.

## Sequencing and approvals

- **Sequence:** specify now; implement after `learning-primitives-and-progress` and
  `learning-paths` are implemented (Phase Q sequencing in
  `docs/planning/LEARNING-EXPANSION-PLAN.md` §3a; brief §12 Wave B). Archive order, with the
  siblings: `learning-paths`, then `learning-primitives-and-progress`, then
  `learning-assessment-portfolio`, then this change, so the composed living spec validates.
- **Owner:** no approval is required for this spec-only change. OA-33 was decided
  2026-12-14 and is written into the requirements (Groups A–D); OA-29..OA-32 and
  OA-34..OA-36 stay open and gate only the later builds named in design.md
  (registry/hosting/signing, archive container, budgets, content licences).

## Out of scope

- Product code (lab runtime, topology editor logic, fault injectors, views).
- Primitive, instance, assistance, pack-envelope, trust/sandbox-floor and rubric contracts
  (predecessor changes — referenced, never restated).
- Lab content packs for the three families (follow-on content tasks); the brief's §8.2
  catalogue breadth (containers, networking simulators, specialist hardware) beyond what
  the three named labs need.
- Real fault drills against the learner's project, credentials or configured providers;
  pack-shipped secret-shaped fixtures of any format (host-generated reserved fake only);
  overriding the sandbox floor for a risky lab; installing or bundling Group B tools, and
  any use of refused Group D hosted services (OA-33 Groups A–C only, as specified).
- Certificates, leaderboards and telemetry over lab outcomes.
