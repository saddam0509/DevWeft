# Design

## Context

Brief §8 asks for learning *between* people, not only inside one learner's instance:
EDU-14 (open-source contribution pathway — find an issue, understand licence/rules,
fork/branch, review, test, draft PR, handle feedback), EDU-15 (team projects,
hackathons and rotating roles over shared Git/OpenSpec with scoped responsibilities),
and EDU-16 (educator workspace — mission authoring, curriculum composition, starter
repos, rubrics, hidden tests, assignment and evidence export, AI assistance settings,
viva support). Acceptance ids are AC-36 (two roles on a shared repo: scoped tasks and
review, no conflicting writes or unapproved protected merge) and AC-37 (educator
progress export: denial shares nothing, consented export is scoped), with AC-19
(isolation admission) for any runnable check.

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
- `pack-manifest-and-compatibility` (R-Q01): the `pack.json` envelope (JSON only),
  closed kinds (`mission`, `course`, `path`, `curriculum`, `challenge`,
  `question-bank`, `lab`, `playground`, `simulation`, `incident`, `assessment`,
  `locale`, `template`, `dataset`, `asset`, `design`, `skill`, `integration`,
  `tool`), semver/compatibility, the canonical lock record, and declared-never-granted
  permissions.
- `pack-trust-boundaries` (R-Q03): hostile-input admission (link/traversal/bounds,
  executable refusal), per-capability permission prompts failing closed, the absolute
  sandbox floor (runners L1, validators L2 sealed, no L0 fallback), and content-is-data.
- Implemented seams: the hardened checkout/GitRunner (`packages/devweft/src/checkout/`,
  ADR-022/ADR-023) with `git clone --shared` per-task checkouts, project registration
  (`packages/web/src/projects.ts`) and the roles seam (`packages/devweft/src/api/api.ts`
  `RolesSeam`), the Store (`node:sqlite`, ADR-017), EvidenceStore (ADR-026),
  `models.eligible()` (ADR-021), the shared redactor (ADR-033), and the existing
  controller/task lifecycle with branch-per-task checkouts.

Sources: brief §6 (trust), §7–§7.2 (runtime), §8 rows EDU-14/15/16; acceptance ids
AC-19, AC-36, AC-37; OA-33 decided 2026-12-14 (groups A–D; licences verified in
`docs/research/evidence/oa33-learning-tools-2026-12-15/`). Hard constraints for this
change: JSON only, no new dependency (`pack.json` precedent, ADR-028), no network by
default, no paid services, no accounts, no external publishing, model use only through
existing free-only eligibility (ADR-021).

## Overlap map — what the predecessors already settle

This change **amends** `learning-paths`; it does not duplicate it. The table is the
authority for the boundary: rows marked *settled* are referenced, never restated.

| Area | Settled by predecessors (reference, do not restate) | This change adds |
|---|---|---|
| Primitive/instance engine | Shared primitives, instance pins/lifecycle, evidence-derived progress, assistance levels (`learning-primitives-and-progress`) | Contribution/team/educator flows as compositions over those primitives; local profile labels as instance ownership, never a second engine |
| Pack + trust | `pack.json` envelope/kinds/lock (R-Q01); admission, prompts, sandbox floor, content-is-data (R-Q03) | Nothing: educator packs inherit admission and the floor unchanged; the simulated upstream is a local Git remote, not a registry |
| Checks/evidence | Registered checks, chapter gating, EvidenceStore hashes, rubric levels + explain-back + attribution (R-P06) | The simulated PR-review evidence shape (draft review, feedback handling); hidden tests as host-reviewed validators outside learner content; consent records over settled evidence |
| Mentor/assistance | Graduated hints, labels, no execution, eligible-only inference (`learning-paths`); per-attempt assistance incl. honest `independent` (R-Q04) | Educator assignment defaults as recorded activity policies over the same levels; viva prompts reusing explain-back; maintainer AI policy as a pathway gate |
| Collaboration surfaces | Checkout/GitRunner hardening, per-task checkouts, project registration and roles seams (implemented); task lifecycle and branch policy (ADR-028) | Team scope/review/rotation rules over a shared local repo and shared OpenSpec change; local-only profile labels instead of accounts |
| Export/privacy | Local selected redacted export, never uploads, GitHub optional (R-P06); no telemetry (ADR-035) | Consent gating per learner over that same export; cohort views are derived local summaries, not a new sharing channel |
| Offline/quota | Deterministic work offline; AI steps pause at checkpoints, no paid fallback (R-Q04) | The whole collaboration layer is offline by construction (local remotes, LAN file remote optional); model steps, where any, pause identically |

## Goals / Non-Goals

**Goals:**

- One contribution pathway that teaches real open-source etiquette (licence, rules,
  maintainer AI policy, review feedback) against a local simulated upstream, with real
  upstream actions kept explicitly outside DevWeft.
- One team contract — shared local Git + shared OpenSpec, scoped writes, recorded
  cross-profile review, explicit rotation — with no hosted service.
- One educator workspace that authors data-only packs by reference, keeps hidden tests
  host-reviewed and undisclosed, and exports cohort evidence only with per-learner
  consent, reusing the settled export.

**Non-Goals:**

- No product code and no content in this change (spec only); no restatement of the
  primitive/instance, pack, trust, scales, labs, retention or assessment requirements.
- No real upstream interaction by DevWeft (posting, forking, commenting, pull
  requests), no credential custody for GitHub/hosting, no hosted collaboration,
  accounts or sync service, and no transport beyond a local Git file remote.
- No new pack kinds, living-spec capabilities, search backend or notification system.
- No registry/hosting/signing (OA-29/OA-31/OA-35), runtime packaging or disk budgets
  (OA-30/OA-34), content licences (OA-36), or pack-format ADR (OA-32); no certificates,
  leaderboards, numeric scores or tamper-proof local grading claims.

## Decisions

### D1. Delta on `learning-paths`, all ADDED; new capability rejected

Requirements land as ADDED requirements in `specs/learning-paths/spec.md`, following
the six sibling changes. Contribution, teams and educator flows are behaviour of the
same learning capability over the same Store, EvidenceStore and pack seams; a separate
`learning-collaboration` capability would fork the living spec the siblings compose.
Archive order on the shared capability: `learning-paths`, then
`learning-primitives-and-progress`, then `learning-assessment-portfolio`, then the
remaining learning siblings (`learning-scales-and-comprehension`,
`learning-debug-and-failure-labs`, `learning-retention-and-knowledge`), then this
change, so the composed living spec validates.

Alternative considered: a new `learning-collaboration` capability owning EDU-14/15/16.
Rejected: the task names `learning-paths`, and the sibling precedent composes every
learning layer onto it; a second capability would split one Store surface and one
instance model across two specs.

### D2. The simulated upstream is a local Git remote plus fixture records, never a service

The contribution pathway's "upstream" is an ordinary local Git repository (bare or
file remote under the learner's project/instance area) seeded by the pack with fixture
issues, a licence file, contribution-rule text and a maintainer AI-policy record.
Branching, commits, tests and draft reviews run through the existing hardened
GitRunner/checkout seams at the settled sandbox floor; draft review is a local record
(comments, requested changes, approvals) stored as instance evidence, visually and in
evidence labelled simulated. No network is opened, no credential is read, and the
pathway's completion label distinguishes simulated contribution from any real one —
exactly the labelling discipline the labs change settled for seeded evidence.

Real upstream actions are handled by *absence*: DevWeft offers no posting path at all.
When a learner asks, the surface names the explicit outside-DevWeft steps (their own
fork, their own account, their own client) and stops; DevWeft never formats a
ready-to-post credential, never shells out to a hosting CLI with stored credentials,
and never treats "the learner once connected GitHub" as standing permission. This
keeps ADR-035 (no unconfigured network calls) and the `learning-paths` rule that
deployment/account connection needs explicit approval, extended to contribution.

Alternative considered: a local mock GitHub API server that the learner's `gh`-style
commands talk to. Rejected: it would grow a fake service surface, invite accidental
real-network wiring, and teach a fake API instead of Git/review etiquette. A plain
local remote plus JSON fixture/review records teach the same skills with no new
network code.

### D3. Licence, rules and maintainer AI policy are a recorded gate before branching

The pathway records three fixture facts before any branch: the licence (SPDX
expression where present, per ADR-028 practice), the contribution rules (read and
acknowledged by the learner), and the maintainer AI policy. Refusal cases are
deterministic: no/unknown licence, rules not yet read, or an AI policy forbidding the
planned assisted contribution. The fix is local — supply the licence text, read the
rules, or replan the contribution without the forbidden assistance — and the refusal
names the missing fact. Generated-PR flooding is refused by construction: the
simulated upstream accepts only the pathway's own locally reviewed draft, and the
gate refuses AI-assisted plans a maintainer has forbidden.

Alternative considered: advisory warnings the learner can click through. Rejected:
EDU-14's acceptance is "honour maintainer AI policies"; a dismissible warning teaches
clicking through maintainer rules. The gate is a precondition, like the settled
capability prompts in R-Q03.

### D4. Team identity is local profile labels; scope, review and rotation are records

A team shares one local Git repository (one machine, or a LAN file remote the team
explicitly configures) and one shared OpenSpec change. Members are local profile
labels — the same learner-owned identity the Store already uses per project — never
accounts, invitations or server sessions. Scope is declared per profile (owned paths,
tasks, primitives) in the shared change; the controller refuses a write outside the
writer's scope. Merge requires a recorded review by a *different* profile (the
implemented roles seam supplies reviewer identity); self-review and unreviewed merge
are refused with the missing fact named. Role rotation (owner, reviewer, QA) is an
explicit handover record naming the new owner; later scope checks follow the new
record. Conflicting writes surface as named branch conflicts on the shared history —
the ordinary Git/OpenSpec workflow — never as a silent last-writer-wins or a forced
protected merge (AC-36). When the LAN remote is unreachable, work continues locally
and divergence is shown honestly on reconnect, reusing the settled offline posture.

Alternative considered: a lightweight local sync server or shared-folder lock service.
Rejected: EDU-15 requires "no mandatory collaboration server";locks and merge queues
are a service, and Git branches already provide the conflict/review mechanics. The
records above are the minimum the acceptance criteria test.

### D5. Educator authoring composes by reference and stays inside R-Q01/R-Q03 admission

An educator workspace composes a curriculum (`curriculum`/`course`/`path` kinds),
starter-repo templates (`template` kind) and rubrics (`assessment` kind /
`rubric-ref` primitives) by referencing pack ids and primitive ids — never by copying
pack bodies. The output is an ordinary data-only pack validated by the R-Q01 envelope
and admitted by R-Q03 unchanged: authoring executes nothing, requests no permissions
on the learner's behalf, and publishes nothing. Sharing is the settled local export /
folder handoff; there is no educator upload path. Labs an educator references follow
OA-33 as already specified by the labs change: Group A optional packs fetched only
when a profile needs them behind the R-N19 licence gate, Group B detect-only
("install X to unlock"), Group C sandbox-only, Group D refused by name.

Alternative considered: an educator-only authoring format converted at export.
Rejected: two formats guarantee drift against the settled envelope, lock and trust
rules; referencing settled kinds keeps one admission path for every pack.

### D6. Hidden tests live host-side as validators; learners see verdicts, not bodies

A hidden test is a host-reviewed `validator-ref` whose body (expected outputs, secret
cases, grading keys) is held outside learner-visible pack content — in the host's
validator registry / educator-owned Store records, never in the pack handed to the
learner, never copied into the exercise workspace, and never rendered or sent to a
model (ADR-021 eligibility does not extend to hidden material). The learner sees only
pass/fail plus a generic reason ("hidden check failed: output did not match the
expected result") — enough to retry, not enough to extract the cases. Run-through
still obeys the absolute sandbox floor (validators L2 sealed; refused below the
required level, no L0 fallback). Honesty is explicit: the surface labels local hidden
tests "not tamper-proof" (a determined learner with the files can read them; EDU-16
accepts this), so no integrity claim is made — the same posture as `independent` mode
in R-Q04.

Alternative considered: encrypting hidden tests inside the pack. Rejected: keys would
have to ship to the learner's machine to run, which is obfuscation, not protection,
and adds crypto surface ADR-028 forbids inventing. Host-side validators plus the
honest label meet EDU-16's "where feasible".

### D7. Consent gates cohort evidence; the settled redacted export is reused verbatim

Cohort evidence is not a new export format. For each learner, the educator sees only
artefacts that learner selected and consented to (scope recorded per learner in the
Store: which instances/primitives/artefacts, granted/denied, timestamp), exported
through the R-P06 path unchanged — local Markdown+JSON, pre-write redaction,
secret-blocked-by-default, no network call, no public sharing. Denial exports nothing
and records the denial scope; consent can be narrowed or revoked, and revocation
stops future exports without rewriting past local files the educator already holds
(the UI says so). Cohort summaries are derived local views over consented records
(counts, rubric levels distribution with attribution labels), never telemetry
(ADR-035) and never a server-side dashboard. Viva support reuses explain-back and
rubric levels unchanged (R-P06): the educator may set assignment assistance defaults
as recorded activity policies over the five settled levels; changing a default never
touches sandbox, spend or permissions, and at `independent` no model step runs (AC-29
base). Any model comment is eligible-only, labelled, and skipped with its reason when
no model is eligible.

Alternative considered: a cohort export format with educator-chosen fields. Rejected:
field choice by the educator is exactly what consent must bound; reusing the settled
selected-only export keeps one redaction implementation and one no-upload guarantee.

## Risks / Trade-offs

- [Simulated upstream read as real experience] → Every pathway surface and evidence
  record is labelled simulated (D2), and assessment shows it as simulated/assisted
  evidence under R-P06; no employment or accreditation claim is made (brief §7.2/§8).
- [Learner extracts hidden tests from local files] → Accepted and labelled
  not tamper-proof (D6); the control is non-disclosure by the host (no render, no
  copy, no model context), not secrecy against the machine owner.
- [LAN file remote becomes an informal server expectation] → The contract is plain
  Git over a path the team configures; unreachable remote degrades to local work with
  honest divergence (D4), and no DevWeft service process is introduced.
- [Consent records drift from exports] → Export reads the consent record at export
  time and stamps scope into the export manifest (D7); a record whose evidence no
  longer verifies is flagged, as R-P06 settles.
- [Archive order with six siblings on one capability] → D1 fixes the order; this
  change archives last so the composed living spec validates in one pass.

## Migration Plan

Not applicable (spec-only; no runtime behaviour ships). Implementation follow-on, after
`learning-paths` and `learning-primitives-and-progress` are implemented: simulated-
upstream fixtures and draft-review records over the checkout/GitRunner seams, team
scope/review/rotation records in the Store shared-change surface, educator authoring
by pack reference through the R-Q01/R-Q03 admission path, host-side hidden validators,
and consent-gated cohort export over the R-P06 writer. Rollback of this spec change is
reverting the change folder; nothing depends on it yet.

## Platform behaviour

No OS-specific behaviour is introduced: packs and records are JSON, the simulated
upstream and team remotes are local Git repositories handled by the existing
GitRunner, and evidence hashes are platform-identical (ADR-023 path rules, reserved
names and case handling already settled by R-Q03 admission). Git availability is
detected through the existing doctor/capability seams; where Git or the required
sandbox level is unavailable, the affected step refuses naming what is missing while
reading, authoring-by-reference and local records still work. Windows L0-only hosts
refuse runnable hidden validators and lab checks exactly as the settled floor
requires, with data reading unaffected.

## Open questions

- **Non-blocking:** the exact scope granularity (path prefix vs task/primitive list)
  for team ownership — the requirement fixes the observable contract (write only
  inside scope, review by another profile, recorded rotation), not the declaration
  syntax, which apply may settle against the shared OpenSpec change format.
- **Non-blocking:** whether the simulated upstream's draft-review record should reuse
  the task-review record shape or a learning-local shape — either satisfies the
  evidence contract; implementation chooses the smaller reuse.
- OA-29 (registry repositories), OA-30 (runtime packaging), OA-31 (signing), OA-32
  (pack-format ADR), OA-34 (disk budgets), OA-35 (hosting) and OA-36 (content
  licences) remain open owner decisions (see proposal); none gates this spec, because
  the simulated upstream, LAN file remote, local authoring and consent records need
  no registry, signing, hosting or licence decision. OA-33 was decided 2026-12-14
  (groups A–D; licences verified in `docs/research/evidence/oa33-learning-tools-2026-12-15/`)
  and is specified here by reference, not reopened.
