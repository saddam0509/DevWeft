# Design

## Context

Brief §8 asks for learning *toward* a working life, not only inside one learner's
project: EDU-04 (virtual software company / internship-style simulation — roles, tasks,
sprints, stand-ups, estimates, QA, PR review, client change, retrospectives, releases),
EDU-20 (founder/entrepreneurship path — discovery, competition, MVP, business model,
cost, feedback, metrics, privacy, pitch, growth), EDU-21 (specialist tracks — IoT,
robotics, games, electronics, GIS, CV, scientific computing, data science, blockchain
fundamentals, accessibility, media, green computing), and EDU-26 (career and interview
preparation — question banks, take-home exercises, code review, debugging, project viva,
role-based feedback). Acceptance ids are AC-25 (virtual workplace: ticket, simulated QA
defect and change request → spec/review/test evidence, simulation label maintained) and
AC-21 (two career paths share one exact compatible pack; goal change keeps progress),
with AC-19 (isolation admission) for any runnable check.

The merged/unarchived predecessors already settle the ground this change composes on;
none of it is restated here:

- `learning-primitives-and-progress` (R-Q04): the §7 primitive vocabulary (`story`,
  `question`, `challenge`, `lab`, `checkpoint`, `artefact-ref`, `validator-ref`,
  `event`, `persona`, `hint-set`, `rubric-ref`, `reflection`), the instance lifecycle
  with pins, evidence-derived progress, the five assistance levels
  (`full-guidance`, `practice-with-hints`, `challenge`, `independent`,
  `professional-collaboration`), learner-owned Store rows separate from pack
  directories, and the D7 ruling that labs are specifications executed through
  existing sandbox/checkout ports.
- `learning-paths`: versioned packs with registered checks, chapter gating on the
  learner's own artefacts, the mentor contract (graduated hints, labels, no execution
  authority), presentation-only presets, local completion without accounts, and
  offline/quota behaviour.
- `learning-scales-and-comprehension` (R-Q08A): scales over the primitive set,
  scratch-workspace professional skills (Git conflict lab, validated commands), and
  host-reviewed checking at the sandbox floor with OA-33-grouped runtimes.
- `learning-debug-and-failure-labs` (R-Q08B): disposable fenced labs, seeded/simulated
  labelling, and the OA-33 rule that Group B is detect-only, Group C sandbox-only and
  Group D refused.
- `learning-retention-and-knowledge` (R-Q08C): learner-owned knowledge entries with
  provenance, per-project/search scoping, and evidence-derived milestones.
- `learning-assessment-portfolio` (R-P06): rubric levels (`not-evidenced`,
  `developing`, `demonstrated`, `independently-demonstrated`), the product-evidence
  cap, explain-back, contribution attribution (learner / AI / tool), and the local,
  selected, redacted Markdown+JSON export that never uploads.
- `learning-playgrounds` (R-Q08D): the deterministic step/predict/modify/reset loop,
  sandboxed Group A browser runtimes, offline-first fallback, and accessibility
  equivalents for visual steps.
- `learning-collaboration-and-educator` (R-Q08F): local simulated upstream (never a
  real one), local team Git/OpenSpec, host-reviewed hidden validators, and
  consent-gated local export.
- `pack-manifest-and-compatibility` (R-Q01): the `pack.json` envelope (JSON only),
  closed kinds (`mission`, `course`, `path`, `curriculum`, `challenge`,
  `question-bank`, `lab`, `playground`, `simulation`, `incident`, `assessment`,
  `locale`, `template`, `dataset`, `asset`, `design`, `skill`, `integration`,
  `tool`), semver/compatibility, the canonical lock record, and declared-never-granted
  permissions.
- `pack-trust-boundaries` (R-Q03): hostile-input admission (link/traversal/bounds,
  executable refusal), per-capability permission prompts failing closed, the absolute
  sandbox floor (runners L1, validators L2 sealed, no L0 fallback), and content-is-data.
- Implemented seams: the Store (`node:sqlite`, ADR-017), EvidenceStore (ADR-026),
  `models.eligible()` (ADR-021), the shared redactor (ADR-033), and the existing
  controller/task lifecycle with branch-per-task checkouts.

Sources: brief §6 (trust), §7–§7.2 (runtime), §8 rows EDU-04/20/21/26, §8.1 (career and
subject paths as reference graphs); acceptance ids AC-19, AC-21, AC-25; OA-33 decided
2026-12-14 (groups A–D; licences verified in
`docs/research/evidence/oa33-learning-tools-2026-12-15/`). Hard constraints for this
change: JSON only, no new dependency (`pack.json` precedent, ADR-028), no network by
default, no paid services, no accounts, no external publishing, model use only through
existing free-only eligibility (ADR-021).

## Overlap map — what the predecessors already settle

This change **amends** `learning-paths`; it does not duplicate it. The table is the
authority for the boundary: rows marked *settled* are referenced, never restated.

| Area | Settled by predecessors (reference, do not restate) | This change adds |
|---|---|---|
| Primitive/instance engine | Shared primitives, instance pins/lifecycle, evidence-derived progress, assistance levels (`learning-primitives-and-progress`) | Virtual-company, founder, specialty and rehearsal flows as compositions over those primitives; persona events as the simulation's clock; never a second engine |
| Pack + trust | `pack.json` envelope/kinds/lock (R-Q01); admission, prompts, sandbox floor, content-is-data (R-Q03) | Nothing: simulation, founder and specialty packs inherit admission and the floor unchanged; Group B tools are detected, never bundled |
| Checks/evidence | Registered checks, chapter gating, EvidenceStore hashes, rubric levels + explain-back + attribution (R-P06) | Assumption-vs-evidence labelling for founder claims; rehearsal prompts bound to the learner's own recorded artefacts; the simulated label as a completion invariant |
| Mentor/assistance | Graduated hints, labels, no execution, eligible-only inference (`learning-paths`); per-attempt assistance incl. honest `independent` (R-Q04) | Persona dialogue stays scripted/authored (brief §7.2: personas are usually scripted, not six persistent agents); role-based feedback inherits the eligible-only, scripted-fallback rule |
| Simulated world | Seeded/simulated labelling and reversible faults (`learning-debug-and-failure-labs`); local simulated upstream, never a real one (R-Q08F) | The company playbook itself (sprints, stand-ups, estimates, change/defect/replay events) as authored content over that labelling discipline — no real client, employer or market is ever contacted |
| Specialist labs | OA-33 groups and "install X to unlock" detect-only rule (R-Q08B); sandbox floor (R-Q03) | The specialty catalogue contract: one reviewed reference activity per approved specialty on simulators/synthetic data, optional hardware disclosed separately, Group B tools (Renode/Godot) runnable only when the learner installed them |
| Export/privacy | Local selected redacted export, never uploads, GitHub optional (R-P06); no telemetry (ADR-035) | Careers read-only over that evidence: exports keep the simulated label and assistance attribution, and no credential, employer or outcome claim can be added at export |
| Offline/quota | Deterministic work offline; AI steps pause at checkpoints, no paid fallback (R-Q04) | The whole career layer is offline by construction (authored playbooks, local records); model steps, where any, pause identically |

## Goals / Non-Goals

**Goals:**

- One virtual-company playbook that teaches the working week (ticket → sprint → review →
  release) against authored persona events, with the simulated label as an invariant.
- One founder case discipline — every market claim is evidence or a labelled assumption —
  with a local prototype never confused for a launch.
- One specialty contract — a reviewed reference activity per specialty on free
  simulators/synthetic data, Group B tools detect-only, hardware disclosed separately.
- One rehearsal rule — career preparation bound to the learner's own recorded evidence,
  with no fabricated credential or employment guarantee anywhere in the layer.

**Non-Goals:**

- No product code and no content in this change (spec only); no restatement of the
  primitive/instance, pack, trust, scales, labs, retention, assessment, playground or
  collaboration requirements.
- No real client, employer, customer or market interaction by DevWeft (contacting,
  pitching, selling, applying), no credential custody for job boards or mail, and no
  claim of employment, accreditation or hiring outcome.
- No new pack kinds, living-spec capabilities, simulation engine, job-board integration
  or notification system.
- No registry/hosting/signing (OA-29/OA-31/OA-35), runtime packaging or disk budgets
  (OA-30/OA-34), content licences (OA-36), or pack-format ADR (OA-32); no leaderboards,
  streaks, numeric scores or certificates.

## Decisions

### D1. Delta on `learning-paths`, all ADDED; new capability rejected

Requirements land as ADDED requirements in `specs/learning-paths/spec.md`, following
the sibling changes. The virtual company, founder path, specialty tracks and rehearsal
are behaviour of the same learning capability over the same Store, EvidenceStore and
pack seams; a separate `learning-career` capability would fork the living spec the
siblings compose. Archive order on the shared capability: `learning-paths`, then
`learning-primitives-and-progress`, then `learning-assessment-portfolio`, then the
remaining learning siblings (`learning-scales-and-comprehension`,
`learning-debug-and-failure-labs`, `learning-retention-and-knowledge`,
`learning-playgrounds`, `learning-collaboration-and-educator`), then this change, so
the composed living spec validates.

Alternative considered: a new `learning-career` capability owning EDU-04/20/21/26.
Rejected: the task names `learning-paths`, and the sibling precedent composes every
learning layer onto it; a second capability would split one Store surface and one
instance model across two specs.

### D2. The virtual company is an authored persona playbook over the learner's own branch

The simulation is a `simulation`-kind pack (R-Q01) whose playbook is a sequence of
authored `event`/`persona` primitives: a ticket arrives, a sprint is planned, a
stand-up surface shows seeded status, a QA defect and a client change land at safe
checkpoints, review and retrospective close the cycle. The learner works on their own
branch through the existing checkout/task seams at the settled sandbox floor; every
artefact the playbook produces is stored as instance evidence carrying the simulated
label, so completion can never be read as employment or accredited experience — the
same labelling discipline the labs and collaboration changes settled for seeded
evidence, extended from single faults to a whole working week.

Personas stay scripted/authored dialogue (brief §7.2: "Personas are usually scripted,
not six persistent agents"), optionally with eligible-only inference behind the settled
mentor rules; the controller, not a persona, performs every state change. No real
client, repository, release pipeline or production system is ever contacted: "client
change" is a persona record, and the surface names real-world steps (their own client,
their own channels) as outside-DevWeft learner actions, exactly as the simulated
upstream names real pull requests.

Alternative considered: LLM-driven persistent company agents improvising the week.
Rejected: it costs inference the brief reserves for useful steps, makes evidence
non-replayable, and risks personas claiming real authority; authored events with a
seed replay deterministically and keep the label checkable by host-reviewed validators.

### D3. The founder case separates evidence, assumptions and the local prototype

Founder-path primitives (`story`, `question`, `challenge`, `artefact-ref`) carry a
closed claim discipline: a discovery interview note, competitor comparison, cost
estimate or metric must link evidence (an `artefact-ref` to recorded work or a cited
source record) or be stored with status `assumption`. The surface renders the two
distinctly and refuses to present an assumption as a market fact — the same
verified/mentor-assessed/self-reported distinction R-P06 settles for rubrics, applied
to business claims. The MVP step is an ordinary local build in the learner's scratch
project: its record says "local prototype", and neither the pitch step nor any export
may upgrade it to a launch, customer count or revenue figure. Pitch and growth steps
are rehearsal (`reflection` + rubric over the case records), never a posting path:
DevWeft offers no submission, sale or investor contact at all.

Alternative considered: free-form business-plan documents checked by length/structure.
Rejected: EDU-20's acceptance is "evidence and assumptions"; a document check cannot
tell a sourced claim from an invented one, and the assumption label is the honest
minimum a deterministic validator can enforce.

### D4. Specialist tracks are reviewed simulator activities; Group B is detect-only

Each approved specialty ships at least one reviewed reference activity (`lab` /
`simulation` / `playground` kinds) whose default path needs no purchased or installed
third-party tool: a free simulator, synthetic dataset, or the settled deterministic
playground. Optional hardware, when an activity offers it, is a separate disclosed
step recorded before use (the learner states what they own; DevWeft never
provisions it) — EDU-21's "optional hardware disclosed separately". Unreviewed
specialty content cannot activate, inheriting R-Q03 admission plus a review record;
the requirement fixes the observable contract, not the review workflow.

Third-party runtimes follow OA-33 exactly as R-Q08B settled it, applied here to the
named specialty tools: Group A (Pyodide, Blockly, JupyterLite) as optional packs
fetched only when a profile needs them behind the R-N19 licence gate; Group B (QEMU,
containerlab, Mininet, Renode, Godot, OpenTofu) detect-only — the surface shows
"install X to unlock", DevWeft installs and bundles nothing, and where the learner has
installed the tool themselves it runs only on explicit learner action under the
settled sandbox floor (validators L2 sealed, no L0 fallback; networking/GIS labs that
need isolation refuse below the floor, AC-19); Group C (Juice Shop) sandbox-only and
local; Group D (Sandpack hosted bundler, Killercoda, Wokwi) refused by name. A clean
Essential install with no specialty profile fetches and detects nothing.

Alternative considered: bundling one Group B simulator (e.g. Renode or Godot) "just
for the lab". Rejected: OA-33 decided Group B detect-only precisely so bundling,
licence negotiation and platform support stay owner decisions (OA-30, still open);
the simulator-default path teaches the same concepts without pre-empting it.

### D5. Rehearsal is bound to recorded evidence; claims are evidence-checked, not generated

Question banks, take-home exercises, code-review/debugging drills and viva prompts are
ordinary packs (`question-bank`, `challenge`, `assessment` kinds) whose instances seed
their prompts from the learner's own EvidenceStore artefacts: a viva question cites the
project's recorded decision/test/artefact ids, a code-review drill diffs the learner's
own branch, a debugging drill replays a recorded defect. Feedback reuses R-P06
unchanged (rubric levels, explain-back, learner/AI/tool attribution): a model step is
eligible-only (ADR-021) and labelled, with deterministic checks and scripted prompts as
the fallback; at `independent` no model step runs. When no evidence exists, the drill
says so and records no performance — a generic script alone never becomes a claim about
the learner.

Fabricated credentials are refused by construction at the same two seams the
assessment layer already has: completion derives only from recorded evidence, and the
export writer reuses the settled redacted, selected-only path, so any exportable
statement must trace to an artefact the learner selected. A request to name an employer,
credential or outcome the evidence does not show is refused with the missing evidence
named; "simulated" company experience exports as simulated, never as employment. No
surface guarantees an interview, hire or income, and role-based feedback describes the
evidence, never the market.

Alternative considered: generating a polished CV/portfolio narrative from evidence with
an eligible model. Rejected as the default path: free narrative is exactly where
employers and credentials get invented; the requirement permits an evidence-labelled
summary (every sentence traceable or omitted) but the deterministic, evidence-cited
view is the floor, and fabrication attempts refuse rather than being quietly rewritten.

### D6. Career paths are reference graphs over shared packs; goals never delete history

Brief §8.1 settles the shape: each career/subject path is a reference graph ("not
duplicate course data") — a `path`/`curriculum` pack listing pack ids and skill ids
with prerequisites, alternatives and equivalent-evidence rules, admitted through
R-Q01/R-Q03 unchanged. AC-21's mechanics come from the settled pack lifecycle: two
paths requiring the same exact compatible version share one immutable install, and
removing a path reference cannot delete content another path or instance pins. A goal
change edits the learner-owned path selection record only; instances, evidence and
rubric history survive untouched, and placement/skipping stays the settled R-Q04
behaviour (explainable, evidence-derived). Opening one unfamiliar topic outside any
path uses that topic's shared pack directly — enrolment is presentation, not a gate.

Alternative considered: one bundled "career" mega-pack per role. Rejected: it forks
content the brief explicitly requires to be shared, breaks AC-04/AC-11 pinning, and
duplicates every overlapping course across roles.

## Risks / Trade-offs

- [Simulation read as real employment] → Every playbook surface, record and export
  carries the simulated label as an invariant (D2), assessment shows it as
  simulated/assisted evidence under R-P06, and exports naming a real employer are
  refused (spec scenario).
- [Founder assumptions drift into "market research"] → The evidence/assumption split is
  a stored status, rendered distinctly and checked by validators (D3); nothing upgrades
  an assumption silently.
- [Detect-only reads as broken labs] → The simulator-default path keeps every specialty
  activity usable offline (D4); "install X to unlock" names the missing tool, and
  detection never installs.
- [Rehearsal feedback invents a track record] → Prompts and feedback bind to recorded
  artefact ids, no-evidence drills record nothing, and unbacked claims refuse (D5).
- [Goal switching strands learners mid-path] → Goal change touches only the selection
  record; pinned instances and evidence persist (D6), and the path stays resumable.
- [Archive order with eight siblings on one capability] → D1 fixes the order; this
  change archives last so the composed living spec validates in one pass.

## Migration Plan

Not applicable (spec-only; no runtime behaviour ships). Implementation follow-on, after
`learning-paths` and `learning-primitives-and-progress` are implemented: virtual-company
playbook packs (persona/event sequences over the checkout/task seams), founder-case
records with evidence/assumption status in the Store, specialty reference activities
through the R-Q01/R-Q03 admission path with OA-33 detection, and evidence-bound
rehearsal packs over the R-P06 rubric/explain-back/export path. Rollback of this spec
change is reverting the change folder; nothing depends on it yet.

## Platform behaviour

No OS-specific behaviour is introduced: packs, playbooks and records are JSON, evidence
hashes are platform-identical (ADR-023 path rules, reserved names and case handling
already settled by R-Q03 admission), and Group B detection goes through the existing
doctor/capability seams. Where Git or the required sandbox level is unavailable, the
affected runnable step refuses naming what is missing while reading, planning and
record-keeping still work. Windows L0-only hosts refuse runnable specialty validators
and Group B runs exactly as the settled floor requires, with the simulator/text
alternatives unaffected; hardware steps are recorded declarations, never OS probes.

## Open questions

- **Non-blocking:** the exact playbook granularity (one week-long pack vs per-sprint
  packs) and stand-up surface shape — the requirement fixes the observable contract
  (labelled simulated evidence, in-simulation change/defect handling, no real contact),
  not the content structure, which apply may settle against the settled primitive set.
- **Non-blocking:** whether founder cost/metric figures should reuse the settled
  catalogue/estimate records or learning-local shapes — either satisfies the
  evidence/assumption contract; implementation chooses the smaller reuse.
- OA-29 (registry repositories), OA-30 (runtime packaging), OA-31 (signing), OA-32
  (pack-format ADR), OA-34 (disk budgets), OA-35 (hosting) and OA-36 (content
  licences) remain open owner decisions (see proposal); none gates this spec, because
  authored playbooks, local records, simulator activities and rehearsal need no
  registry, signing, hosting or licence decision. OA-33 was decided 2026-12-14
  (groups A–D; licences verified in `docs/research/evidence/oa33-learning-tools-2026-12-15/`)
  and is specified here by reference, not reopened.
