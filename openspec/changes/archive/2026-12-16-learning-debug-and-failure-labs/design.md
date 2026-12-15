# Design

## Context

Brief §8 names three practice labs on top of the §7 universal runtime: EDU-05 Debug Lab
(broken complaint API, duplicate submit, auth defect — "verify failure before and pass after
fix"), EDU-07 System Architecture Lab (editable topology, constraints, failure and cost
observations, "no false capacity claims", record an ADR) and EDU-08 Failure Academy (safe
fault injection: synthetic database restore, secret leak, provider outage, bad release, merge
conflict, storage limits, incorrect AI claims — "preserve real project and use no production
secrets"). The acceptance ids are AC-24 (reproduce, fix, regress; reset only the isolated
exercise), AC-26 (synthetic fault → restore in isolated lab; real data unaffected; restoration
verified) and AC-27 (workload assumptions, labelled simulation, tradeoff, recorded decision),
rail AC-19 (explicit permission and required isolation, unsafe scenario blocked).

The merged predecessors already settle the ground this change composes on; none of it is
restated here:

- `learning-primitives-and-progress` (unarchived, R-Q04): the §7 primitive vocabulary
  (`lab`, `event`, `checkpoint`, `validator-ref`, `action-ref`, `playground`, `reflection`,
  `rubric-ref`), the instance lifecycle with pins, snapshots and checkpoints, the five
  assistance levels incl. honest `independent`, evidence-derived progress, and the D7 ruling
  that a `lab` is an environment specification executed through existing sandbox/checkout
  ports, an `event` is injected only at a safe checkpoint, and concrete runtimes follow
  OA-33 as decided 2026-12-14 (D8).
- `learning-paths` (unarchived): versioned packs with registered checks, chapter gating on
  the learner's own artefacts, the mentor contract (graduated hints, labels, no execution
  authority), presentation-only presets, offline/quota behaviour.
- `pack-manifest-and-compatibility` (R-Q01): the `pack.json` envelope (JSON only), closed
  kinds (`lab`, `simulation`, `incident` among them), permissions declared, never granted.
- `pack-trust-boundaries` (R-Q03): hostile-input admission, per-capability prompts with
  fail-closed defaults, and the absolute sandbox floor — packs execute no code; host-reviewed
  runners at L1, validators at L2 sealed, refused below the required level, no L0 fallback;
  pack content is data, never instructions.
- `learning-assessment-portfolio` (R-P06): rubric levels over evidence, explain-back,
  contribution attribution, and simulated/assisted evidence shown as such.
- Implemented seams: `learning/` mentor + aids (incl. the guided debugging checklist),
  `logs` redactor (ADR-033) and `EvidenceStore` (ADR-026) with `passed`/`failed`/`unsupported`
  check results, `models.eligible()` (ADR-021), `SandboxBackend` L0/L1/L2 (ADR-022) with
  `levels()` detection, Store (ADR-017).

Sources: brief §7–§7.2, §8 EDU-05/EDU-07/EDU-08, §8.2 (runtime reuse note), §13 AC-19/AC-24/
AC-26/AC-27; `docs/planning/LEARNING-EXPANSION-PLAN.md` §3a (Phase Q, R-Q08B).

## Overlap map — what the predecessors already settle

This change **amends** `learning-paths`; it does not duplicate it. The table is the authority
for the boundary: rows marked *settled* are referenced, never restated.

| Area | Settled by predecessors (reference, do not restate) | This change adds |
|---|---|---|
| Primitive/instance engine | `lab`/`event` primitives, instance pins/lifecycle, snapshots, assistance levels, evidence-derived progress (`learning-primitives-and-progress`) | Lab-specific exercise shapes: seeded defect lifecycle, topology variant model, fault-family lifecycle, on top of those primitives |
| Pack + trust | `pack.json` envelope, closed kinds, declared permissions (R-Q01); admission, prompts, sandbox floor, content-is-data (R-Q03) | Nothing: labs inherit admission and the floor unchanged; the fence names what "disposable instance" means for a lab run |
| Mentor/hints | Graduated hints, labels, no execution, eligible-only inference (`learning-paths`); per-attempt assistance incl. `independent` (R-Q04) | Debug hint discipline: no root-cause reveal before an attempt under `challenge`; fault hints never name the recovery step under `independent` |
| Checks/evidence | Registered checks, chapter gating, EvidenceStore hashes, rubric levels + explain-back + attribution (R-P06) | The lab's own evidence order: failure-before-pass-after regression evidence; topology decision record; fault/recovery/restore verification evidence |
| Offline/quota | Deterministic work offline; AI steps pause at checkpoints, no paid fallback (R-Q04/AC-20) | The simulated-outage event shape: quota/outage is *injected as a labelled event*, never by touching a real provider |
| Sandbox/platform | Floor L1/L2, refusal below required level (R-Q03); ADR-023 path rules | Lab admission per family: which families are risky and therefore blocked on reduced isolation |

## Goals / Non-Goals

**Goals:**

- One lab contract for the three EDU families: disposable instance, seeded state, exercise
  steps, evidence order, reset — composed from the settled primitives, not a parallel engine.
- Safety fences that make "never touches the real project, credentials or providers" a
  testable property, not a promise: sandbox floor, host-reviewed fault families, synthetic
  secrets only, simulated outages, explicit reset scope.
- Honest labelling: seeded/simulated states are labelled in view and evidence; simulated
  measurements never masquerade as capacity; lab outcomes feed the settled rubric view as
  simulated/assisted evidence.

**Non-Goals:**

- No product code and no lab content in this change (spec only); no restatement of the
  primitive/instance, pack, trust or assessment requirements.
- No installing or bundling Group B heavy tools, no Group D hosted services, and no
  third-party runtime beyond the OA-33 groups (D8); no registry/hosting/signing
  (OA-29/31/35), no content licences (OA-36), no runtime packaging or disk budgets
  (OA-30/34).
- No real-world fault drills: nothing here authorises injecting into the learner's project,
  credential store or configured providers, ever.

## Decisions

### D1. Delta on `learning-paths`, all ADDED; new capability rejected

Requirements land as ADDED requirements in `specs/learning-paths/spec.md`, following
`learning-primitives-and-progress` and `learning-assessment-portfolio`. Labs are behaviour of
the mission capability over the same instance surface; a separate `learning-labs` capability
would fork the living spec. Archive order with the siblings: `learning-paths`, then
`learning-primitives-and-progress`, then `learning-assessment-portfolio`, then this change,
so the composed living spec validates.

Alternative considered: a new capability owning labs/faults/topology. Rejected — the labs
consume the instance, evidence and rubric contracts of this one capability; splitting would
duplicate them.

### D2. A lab is one disposable instance with a seeded state and a reset point

A lab run is a learning instance (R-Q04) whose project reference points at a disposable
sandbox workspace seeded from the pack's fixtures, never at the learner's real project. The
instance records: pack pin (id/version/digest/lock), lab family, seeded variant id and seed,
snapshot ref of the initial state, fault/defect events injected, assistance mode, and the
evidence refs. Reset restores the snapshot seed state and clears lab attempt rows for that
scope only — real project files, other instances and shared evidence are untouched (settling
R-Q04's reset rule for labs, AC-24 "reset only isolated exercise").

The DEBUG exercise shape is fixed: `seeded → investigating → reproduced → isolated → fixed →
regression-verified`, with the learner's evidence deciding each transition (logs examined,
failure reproduced, root cause stated, fix applied, regression test written and passing).
"Failure before, pass after" is an evidence-order rule: the regression check must have a
recorded `failed` result on the seeded code and a recorded `passed` result after the fix;
a test first run only after the fix does not satisfy the lab. Hints follow the settled
assistance levels (R-Q04 D5): at `challenge`, no root-cause reveal until an attempt is
recorded; at `independent`, no generative help at all and deterministic checks only.

Alternative considered: labs as ordinary missions over the learner's project. Rejected —
EDU-05/EDU-08 require intentionally broken/faulted state, which must never be the real
project (brief §8.2: "preserve real project"; AC-26).

### D3. Fault injection is a closed, host-reviewed family list; events are labelled simulations

A fault is an `event` primitive (R-Q04 D7) naming a fault *family* from a host-reviewed
catalogue, injected only into the disposable instance at a safe checkpoint, repeatable by
seed. The v1 families are exactly EDU-08's named four plus its two structural variants:

- `db-corrupt-restore`: corrupt/delete synthetic DB rows, learner restores from the authored
  backup fixture only — never the real backup subsystem — restoration verified by a host
  validator against the snapshot hash.
- `secret-leak`: the host generates a fake secret at injection time (never shipped by a pack;
  see D9) and "leaks" it into lab logs/output; the learner must identify, redact (shared
  redactor, ADR-033) and rotate/revoke the synthetic credential. No real secret is ever
  planted, required or sent anywhere.
- `provider-outage`: a *simulated* quota/outage event is lab-local state only — it pauses the
  instance's AI steps at their checkpoint while deterministic work continues (the R-Q04 AC-20
  shape, injected deliberately) — and real routing, `models.eligible()`, quota counters and
  provider config are left byte-unchanged; the event is labelled simulated in view and
  evidence and no configured provider is contacted, throttled or rotated.
- `bad-release`: a seeded regression ships into the lab copy; the learner detects it via the
  authored checks, rolls back to the pinned snapshot and re-verifies.
- `merge-conflict` and `storage-limit`: authored variants of the same shape (conflict in the
  disposable clone; a bounded lab quota the learner must clear by the authored cleanup),
  included because EDU-08 names them; `incorrect-ai-claim` is realised as a `reflection`/
  `question` over a seeded false claim inside a lab, not as an executable fault.

Each injection records a fault event `{ family, seed, target: instance snapshot, injectedAt,
label: 'simulated' }` and a recovery is complete only on verification evidence (validator
pass / restored hash / redaction + rotation records). A pack cannot define new fault code —
families are host catalogue entries referenced by id, like registered checks (learning-paths
D1); unknown families are refused at load. Faults never target paths outside the disposable
workspace: admission refuses a fault spec naming a real project path, credential store or
provider configuration.

Alternative considered: pack-authored fault scripts. Rejected — packs execute no code
(R-Q03); a fault script is code with a destructive brief.

### D4. Topology lab edits data; measurements are local or labelled simulated

The architecture lab's subject is a topology document (JSON, pack-authored baseline):
components, connectors, and constraints (capacity, consistency, cost hints), plus explicit
workload assumptions (request rate, data size, growth) recorded by the learner before any
comparison. The learner edits topology variants (add cache, split service, add replica, …);
each variant records its workload assumptions, edits, constraint notes and an ADR-style
decision record (context, options, decision, consequences). Validators check *structure and
consistency* (bounded graph, declared assumptions present, every capacity/cost figure either
measured by a local run or labelled `simulated` with its assumptions) — the host never asserts
that a variant would hold a real load. A figure with no measurement and no simulated label is
refused as evidence (AC-27 "no false capacity claims"; brief §8.2: registered users alone do
not determine capacity).

"Cost" here means the declared constraint/cost notes and relative cost classes in the
topology document, never a billing quote; pricing sources are OA-gated external facts and
stay out (see Open questions). Running a real local load test, if ever offered, is a
host-reviewed runner at L1+ under the OA-33 groups (D8) — Group B tools it might need
stay detect-only and Group D hosted services stay refused — not a measurement this
spec asserts.

### D5. The sandbox floor is inherited; risky families are blocked below it, data labs are not

No new level is introduced. Lab admission reuses R-Q03 exactly: host-reviewed runners at L1,
validators at L2 sealed, refused when the required level is unavailable, no L0 fallback,
Windows L0-only hosts refuse execution honestly while data reading works. Family risk
classification: `secret-leak`, networked/intentionally-vulnerable debug variants (including
Group C Juice Shop, D8) and any lab whose spec declares network use are *risky* — blocked on
reduced isolation unconditionally, with no override, matching the absolute floor (brief
§6.2); on an L0-only host (native Windows) such labs are refused naming the missing level
while data reading and topology editing still work. Pure data/topology work (reading logs,
editing a topology document, the deterministic parts of debug) needs no level until a
runner/validator actually starts. The fence excludes what a lab must never reach: the vault,
real backups, real projects, and the host network unless the sandbox level grants it; lab
instances write no Store rows outside the lab scope. Fault families run only through
host-reviewed operations inside the disposable workspace; there is no mode in which a fault
touches anything outside it.

### D6. Evidence order and labelling feed the settled assessment view

Lab evidence is ordinary EvidenceStore artefacts plus authored check results, attributed per
R-P06 (learner / AI / tool). Three lab-specific evidence rules:

- Debug: `failed`-before-`passed` regression evidence (D2) — the regression test is the
  validator; both runs are recorded artefacts.
- Failure Academy: fault event + recovery verification evidence; a recovery claimed without
  verification evidence (restored hash mismatch, redact/rotate records missing) does not
  complete the lab.
- Architecture: the decision record and the labelled figures; rubric assessment (R-P06)
  displays simulated evidence as simulated — a topology exercise never evidences a real
  deployment competency above what its labelled evidence supports.

All lab surfaces carry the standing labels: seeded defect, simulated outage, simulated
measurement, synthetic secret. Certificates, leaderboards and telemetry over lab outcomes are
out of scope (as in R-P06).

### D7. Lab content is data packs of existing kinds; no new dependency, no network

Lab families ship as R-Q01 packs of kind `lab` (debug, failure), `simulation`/`incident`
(fault scenarios) and `lab`/`playground` (topology), composed from R-Q04 primitives with
JSON bodies — seeded fixtures, fault-family references, topology baselines, authored
validators. Deterministic labs work fully offline (R-Q04 contract); the only model use is the
settled mentor path, eligible-only (ADR-021), and never required. Because no lab body can
execute (R-Q03), "running" a lab means executing host validators/runners over the disposable
copy, plus only runtimes OA-33 allows (D8): Group A browser runtimes as optional packs (Group
A fetch only when a profile needs it, after the R-N19 licence gate) and Group C Juice Shop
sandbox-only for intentionally vulnerable security-lab variants (refused below its required
level, unconditionally); Group B tools are detected, never installed by DevWeft, and Group D
hosted services are refused. This spec itself introduces no fetched runtime — a
Group A fetch happens later, only when a profile needs it and after the R-N19 licence gate.

### D8. Third-party runtimes follow OA-33 (decided 2026-12-14), exactly as grouped

Owner decision OA-33 (2026-12-14) supersedes the earlier "wait" framing in predecessor
designs. Labs may use third-party runtimes only in these groups, and a pack or lab
referencing anything outside them is refused:

- **Group A — approved optional packs:** Pyodide, Blockly, JupyterLite. Fetched only when a
  selected profile needs them (never on a clean Essential install, never bundled by
  default), and each candidate passes the R-N19 licence gate before any use. Admission
  still follows R-Q03 (content is data; execution only through host-reviewed runners and
  the sandbox floor), and a runtime that cannot honour its declared offline properties is
  shown unavailable, not silently networked.
- **Group B — detect-only:** QEMU, containerlab, Mininet, Renode, Godot, OpenTofu. DevWeft
  detects an installed tool through the existing doctor/capability detection and shows
  "install X to unlock"; it never installs, downloads or bundles one. When the user has
  installed the tool themselves, a lab may use it only through the existing ports and the
  sandbox floor.
- **Group C — sandbox-only:** OWASP Juice Shop. It runs locally, inside the sandbox floor,
  only for intentionally vulnerable security-lab variants; it is a risky family (D5) and is
  blocked below its required level unconditionally, with no override — never run at L0.
- **Group D — refused:** Sandpack's hosted bundler, Killercoda, Wokwi. Each would send
  learner code or data to a third-party hosted service; references are refused by name
  and nothing is sent.

Alternative considered: treating OA-33 as still open. Rejected — the owner decided it.

### D9. The fake secret is host-generated in one reserved format, added to `SECRET_PATTERNS`

`pack-trust-boundaries` refuses any pack carrying secret-shaped content
(`SECRET_PATTERNS` scan, whole-pack refusal, never echoing a value) — so a lab pack can
never ship a secret-shaped fixture, real-format or otherwise. The `secret-leak` family
therefore never reads a secret from the pack:

- At injection time the host generates one fake secret, in a single reserved fake format
  with no real vendor prefix (no `sk-`, `AIza`, `ghp_`, `xox…`, `AKIA…` shape), and plants
  it only inside the disposable workspace. The pack references the *family*, never a
  value; author fixtures carry only declarative leak scenarios (which log lines, what the
  recovery steps are), so admission stays clean.
- This spec adds that reserved format's pattern to the vault's `SECRET_PATTERNS` set
  (`packages/devweft/src/vault/leak-guard.ts`, ADR-041; the existing four real-format
  patterns are unchanged), so the vault leak guard recognises the fake by file and line
  only and the shared redactor (`packages/devweft/src/log/redactor.ts`, ADR-033) redacts
  it as that kind. Both are updated to recognise it; neither is weakened — a hit on a
  real-format pattern still refuses admission exactly as R-Q03 requires.
- The raw fake value must never leave the lab workspace: portfolio exports and shared
  evidence carry redacted output only (the R-P06 export redaction applies), and evidence
  records name the pattern kind and file/line, never the value. Rotation/revocation in
  the lab is of the synthetic credential only, recorded as records, never as a call to a
  real secret service.

Alternative considered: a pack-authored synthetic fixture in a vendor-like format.
Rejected by R-Q03 outright — it would be refused as secret-shaped content, and a
vendor-prefixed fake risks being mistaken for (or accepted as) a real credential
elsewhere.

## Risks / Trade-offs

- [A fault escapes the disposable workspace] → D3: faults name families, never paths; targets
  are validated inside the instance workspace; admission/sandbox tests assert refusal (AC-26).
- [Simulated outage mistaken for a real provider failure] → D3/D6: the event is labelled
  simulated in view and evidence, and contacts no provider (AC-20 shape).
- [Topology figures read as real capacity] → D4/D6: measured-or-labelled rule; unlabelled
  figures refused as evidence (AC-27).
- [Fake secret escapes the lab or a real secret is planted] → D9: host-generated reserved
  format, `SECRET_PATTERNS` coverage, redacted-only exports/evidence; a real-format secret
  in a pack is refused at admission.
- [Simulated outage perturbs real routing/quota] → D3: outage is lab-local state only;
  `models.eligible()`, quota counters and provider config are verified unchanged.
- ["Independent" lab oversold as exam integrity] → Inherited R-Q04 honesty: assistance is
  recorded, external AI is never claimed detected or prevented.
- [Seed determinism claimed beyond the host] → Seeds make *authored* fault/defect placement
  repeatable; host validator results are still recorded per run as evidence, never assumed.

## Migration Plan

Not applicable (spec-only; no runtime behaviour ships). Implementation follow-on, after
`learning-primitives-and-progress` is implemented: lab instance seeding/snapshot reset over
the disposable workspace, the fault-family catalogue and injection at safe checkpoints, the
topology document model and structure validator, the lab evidence wiring into the
EvidenceStore/rubric view, and OA-33-grouped runtime admission (D8) as follow-on content. Rollback of this spec change is reverting the change folder;
nothing depends on it yet.

## Platform behaviour

No OS-specific behaviour is introduced by the lab record shapes: JSON bodies, EvidenceStore
hashes and Store rows are platform-identical, and execution follows ADR-023 path rules and the
existing sandbox ports. Where behaviour differs it is inherited, not new: on L0-only hosts
(native Windows) risky lab execution is refused with the honest reduced-isolation message
while data reading and topology editing still work (R-Q03) — risky labs (including
secret-leak and Juice Shop variants) are refused unconditionally there, with no override;
case-folding path collisions and reserved names in lab fixtures are refused by the R-Q03
admission walk; on every OS the fence excludes the vault, real backups, real projects and
ungranted host network, and lab instances write no Store rows outside the lab scope. A lab needing a
platform tool reports it unavailable through existing doctor/capability detection rather
than failing silently, and Group B OA-33 tools are detected this way and shown "install X
to unlock" — never installed by DevWeft (D8) — on every OS.

## Open questions

- **OA-33 — DECIDED (owner, 2026-12-14), not open:** Groups A–D exactly as in D8. What
  remains is implementation/content only — R-N19 licence verification per Group A candidate
  before any fetch, Group B detection and "install X to unlock" surfaces, Group C
  sandbox-only security labs. Any candidate outside the groups needs a fresh decision.
- **OA-30/OA-34 (owner):** runtime packaging and per-profile disk budgets — lab snapshot
  growth limits later (R-Q05); the disposable-workspace separation contract (D2) does not
  depend on the numbers.
- **OA-36 (owner):** content licences for lab fixtures/fault scenarios — gates publishing
  content packs, not this behaviour spec.
- OA-29/OA-31/OA-32/OA-35 (registry repos, signing, archive container, hosting) gate
  distribution of lab packs; local import and offline labs are unaffected and decided here.
- Non-blocking: whether `storage-limit` ships as a fault family or only as authored cleanup
  content inside other families — the requirement fixes the observable inject/recover/verify
  contract, not the catalogue's final membership.
- Non-blocking: whether externally sourced cost figures may ever be cited in a topology lab
  (would need a reviewed price source under free-only rules) — v1 allows only declared cost
  notes/classes and local or simulated figures (D4).
