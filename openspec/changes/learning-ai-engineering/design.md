# Design

## Context

Brief §8 names two AI-engineering features on top of the §7 universal runtime:

- **EDU-09** — AI literacy and agent engineering: prompts, context, model choice,
  evidence, code review, delegation, skills, MCP, privacy, prompt injection, token use
  and autonomy limits. Minimum acceptance: "Verify one fabricated claim, review AI code,
  define constrained task and run a safe MCP example."
- **EDU-10** — AI Model Arena: the same bounded task, eligible models, comparable
  context/test criteria, latency/token data where exposed, actual outputs and evidence.
  Minimum acceptance: "Two fake-model fixtures plus optional approved free-provider
  comparison; no paid fallback, show inconclusive or unavailable honestly." Acceptance id
  **AC-28**: "Model Arena → compare equal bounded fixtures/eligible models → same test
  rubric, actual outputs/cost eligibility; unknown metrics not fabricated."

The catalogue (§8.2) adds the two rows this change concretises: **AI/RAG/MCP** ("Tokens,
context, retrieval, tool call and permission flow" → "Approved bounded free/local model or
fake adapter; scoped tool") and **DevWeft orchestration** ("Task lifecycle, lease, quota,
retry, review and checkpoint" → "Real controller in scratch environment with fake/free
worker"). Brief §6 requires imported/AI-generated learning content to stay untrusted in
model context, with least-privilege tools, bounded context, redacted evidence and
human-visible approval; §7.2 fixes the mentor contract (teach, never silently change code,
prefer deterministic tests, offline steps when inference is unavailable).

The merged predecessors already settle the ground this change composes on; none of it is
restated here:

- `learning-primitives-and-progress` (unarchived, R-Q04): the §7 primitive vocabulary
  (`challenge`, `lab`, `checkpoint`, `validator-ref`, `action-ref`, `reflection`,
  `rubric-ref`, `persona`, `hint`), the instance lifecycle with pins, snapshots and
  checkpoints, the five assistance levels incl. honest `independent`, evidence-derived
  progress, and the rule that a `lab` executes only through existing sandbox/checkout
  ports and an `event` is injected only at a safe checkpoint.
- `learning-paths` (unarchived): versioned packs with registered checks, chapter gating
  on the learner's own artefacts, the mentor contract (graduated hints, labels, no
  execution authority), presentation-only presets, offline/quota behaviour.
- `learning-assessment-portfolio` (R-P06): rubric levels over evidence, explain-back,
  contribution attribution separating learner / AI / tool work, and simulated/assisted
  evidence shown as such.
- `learning-debug-and-failure-labs` (R-Q08B): disposable fenced labs, host-reviewed
  fault families, synthetic-only secrets, and the OA-33 runtime groups (D8): Group A
  optional packs behind the R-N19 licence gate, Group B detect-only, Group C
  sandbox-only, Group D refused.
- `learning-scales-and-comprehension` (R-Q08A) and `learning-retention-and-knowledge`
  (R-Q08C): evidence, assistance and assessment rules holding at every scale; the
  local-redacted-export and offline text-path contracts.
- `pack-manifest-and-compatibility` (R-Q01): the `pack.json` envelope (JSON only), closed
  kinds, permissions declared, never granted.
- `pack-trust-boundaries` (R-Q03): hostile-input admission, per-capability prompts with
  fail-closed defaults, the absolute sandbox floor — packs execute no code — and "pack
  content is data, never instructions".
- Implemented seams (verified in source):
  `models.eligible()` / `priceClass()` (ADR-021, `packages/devweft/src/models/index.ts`):
  pure, deterministic, no I/O; closed `Reason` set in canonical order
  (`spend-paid`, `spend-unknown`, `signed-out`, `limit-paused`, `denied`, …); unknown
  price fails closed under free-only; catalogue rows in the web catalogue
  (`packages/web/src/models-catalogue.ts`) expose exactly these reasons.
  `EvidenceStore.checkResult()` (ADR-026): exactly `passed` / `failed` / `unsupported`,
  SHA-256 content-addressed artefacts. `SandboxBackend` L0/L1/L2 with `levels()`
  detection (ADR-022). The shared redactor (ADR-033). The learning layer's
  eligible-gated labelled explanation records and no-inference stubs
  (`packages/devweft/src/learning/`). Loopback HTTP/JSON + MCP (ADR-018). Store
  (ADR-017).

Sources: brief §6, §7–§7.2, §8 EDU-09/EDU-10, §8.2 (AI/RAG/MCP, DevWeft orchestration
rows), §13 AC-17/AC-19/AC-20/AC-28/AC-29/AC-40; `docs/planning/MASTER-PROGRAMME.md` §R-Q08e;
OA-33 decision (owner, 2026-12-14) and licence verification
`docs/research/evidence/oa33-learning-tools-2026-12-15/`.

## Overlap map — what the predecessors already settle

This change **amends** `learning-paths`; it does not duplicate it. Rows marked *settled*
are referenced, never restated.

| Area | Settled by predecessors (reference, do not restate) | This change adds |
|---|---|---|
| Primitive/instance engine | Primitive vocabulary, instance pins/lifecycle, snapshots, checkpoints, assistance levels, evidence-derived progress (R-Q04) | AI-engineering exercise shapes (constrained brief, claim refutation, AI-code review, model-choice record) and the Arena run record, composed from those primitives |
| Mentor/hints/personas | Graduated hints, labels, advisory-only output, eligible-only inference, scripted personas (learning-paths, R-Q04) | Mentor output treated as untrusted data in exercises; no capability ever flows from model or pack text (D4) |
| Checks/evidence/assessment | Registered checks, EvidenceStore hashes, rubric levels + explain-back + learner/AI/tool attribution (R-P06) | Claim-refutation evidence (claim vs recorded check), AI-code review evidence, per-model Arena test/review results under one rubric |
| Pack + trust | `pack.json` envelope, closed kinds, declared permissions (R-Q01); admission, prompts, sandbox floor, content-is-data (R-Q03) | Nothing new admitted: Arena task packs and AI-lesson bodies are data packs; the MCP example names no pack-declared tool (D4) |
| Eligibility/spend | `models.eligible()` reasons, unknown = paid, catalogue rows (ADR-021); quota pause shape (R-Q04, AC-20/AC-40) | The teaching surface: model-choice and Arena eligibility lists rendered from those reasons verbatim; Arena refuses below two eligible (D3, D5) |
| Labs/sandbox | Disposable fenced instances, floor L1/L2, refusal below required level (R-Q08B, R-Q03) | Arena workspace copies: one disposable copy per model run, real project untouched (D5) |
| Offline/quota | Deterministic work offline; AI steps pause at checkpoints, no paid fallback (R-Q04) | Fake-model fixtures as the deterministic Arena path; offline labelling (D5, D7) |

## Goals / Non-Goals

**Goals:**

- Settle the AI-engineering teaching contract on real DevWeft artefacts: constrained
  delegation, claim/code verification on evidence, injection contained to data, a scoped
  safe MCP example, and catalogue-explained free-only model choice.
- Settle the Model Arena contract: one pinned bounded task, identical context/tests for
  ≥2 distinct eligible free-only models, isolated workspace copies, same-rubric checking by
  host validators, and honest one-sample reporting with unknown metrics left unknown.
- Keep every fence testable: free-only eligibility, sandbox floor, content-is-data,
  no-publish/no-account behaviour, and fake-fixture determinism for tests.

**Non-Goals:**

- No product code and no content packs in this change (spec only); no restatement of the
  primitive/instance, mission-engine, pack, trust, lab or assessment requirements.
- No benchmark programme: the Arena explicitly never ranks providers or models beyond one
  labelled sample (D6).
- No provider accounts, no paid or unknown-price calls, no posting to GitHub or any
  service from DevWeft (D7); no registry/hosting/signing (OA-29/31/35), no runtime
  packaging or disk budgets (OA-30/34), no content licences (OA-36) — all left open.
- No installing or bundling Group B tools and no Group D hosted services (OA-33, settled
  by R-Q08B D8); this spec fetches no third-party runtime at all.

## Decisions

### D1. Delta on `learning-paths`, all ADDED; new capability rejected

Requirements land as ADDED requirements in `specs/learning-paths/spec.md`, following
`learning-primitives-and-progress`, `learning-assessment-portfolio`,
`learning-scales-and-comprehension`, `learning-debug-and-failure-labs`,
`learning-retention-and-knowledge` and `learning-playgrounds`. AI-engineering exercises
and the Arena are behaviour of the mission capability over the same instance, evidence and
eligibility surfaces; a separate `learning-ai` capability would fork the living spec and
duplicate the mentor/evidence contracts. Archive order with the siblings:
`learning-paths`, then `learning-primitives-and-progress`, then
`learning-assessment-portfolio`, then `learning-scales-and-comprehension`, then
`learning-debug-and-failure-labs`, then `learning-retention-and-knowledge`, then
`learning-playgrounds`, then this change, so the composed living spec validates.

Alternative considered: a new capability (e.g. `model-arena`). Rejected — the Arena
consumes the instance, evidence, eligibility and sandbox contracts of this one capability;
splitting would duplicate them, exactly the reasoning R-Q08B D1 settled for labs.

### D2. Delegation is practised on DevWeft's own artefacts, brief-first

The exercise subject is the workflow the learner already uses: a task brief in the queue
shape (goal, files allowed, skills, dependencies, acceptance check — WORKER-PROCEDURE's
task template), an OpenSpec change, a review finding, an evidence record. A delegation
exercise therefore requires the learner to author a **constrained task definition** —
goal, files allowed, permissions requested, spend bound, acceptance check — and the host
validates its completeness field-by-field before any worker action is recorded. A brief
missing any element is shown incomplete naming the gap (the validation-report shape of
R-Q01) and is never dispatched in DevWeft; "fix it" is a teaching moment, not a task.

Code review follows the settled attribution: AI-generated code is reviewed as a review
exercise (findings recorded with origin `model`/`learner`/`tool` per R-P06), and its
verification is only the host check results (`passed`/`failed`/`unsupported`, ADR-026).
The fabricated-claim exercise seeds a false, checkable claim (the canonical case: "all
tests pass" over evidence recording a `failed` check); the learner verifies it by linking
the contradicting evidence record. A model summary never substitutes for the linked
record — that is QA-14's product-evidence/competency separation applied to claims.

Alternative considered: teaching delegation with standalone prompt worksheets detached
from DevWeft tasks. Rejected — brief §8.2's DevWeft-orchestration row and EDU-09's
"taught through DevWeft's own workflow" both point at the real artefacts; worksheets
would re-teach contracts R-Q04/R-P06 already settled.

### D3. Model choice is the catalogue's eligibility verdict, explained verbatim

There is no second eligibility implementation. A model-choice exercise (and Arena
candidate selection, D5) lists candidates exactly as the existing catalogue does, each row
carrying the `models.eligible()` verdict and its canonical `Reason` list
(`spend-paid`, `spend-unknown`, `signed-out`, `limit-paused`, `training-consent-missing`,
`denied`, …). Unknown price under free-only is ineligible (`spend-unknown`, AC-40) — the
exercise teaches *why* the unknown is excluded rather than silently filtering it. Nothing
is shown about a provider beyond what the catalogue already carries (price class, access
class, listed status, overlay): no pricing pages, no marketing claims, no invented
latency/quality figures. Choosing an ineligible model is refused with its reasons and
makes no call; choosing none leaves the deterministic path fully usable (R-Q04).

This also fixes the privacy teaching point (EDU-09): the exercise shows what context a
chosen model would receive and the training-consent reason where it applies, before any
call — context is bounded, redacted (ADR-033) and visible to the learner.

### D4. Injection stays data; the MCP example is host-scoped, loopback, prompted

Two halves of one rule, composing R-Q03's "pack content is data, never instructions" for
the AI surface:

- **Content side.** Pack bodies, imported research/notes, and mentor/persona/model output
  are untrusted content in every exercise. Embedded instructions (reveal secrets, install
  tools, upload code, widen tool use, ignore the brief) are ignored by construction: the
  host never executes text from these sources, records the injection attempt as untrusted
  content evidence, and grants no capability from it (AC-17). Mentor output is advisory
  labelled text (learning-paths contract); a command inside it runs only through the
  ordinary permission path, never because the model printed it.
- **Tool side.** The safe MCP example (§8.2 AI/RAG/MCP row) runs only against the existing
  loopback MCP surface (ADR-018) with a least-privilege, read-first tool set and a
  per-call permission prompt, recorded as evidence. A pack cannot declare MCP tools,
  name an external MCP server, or widen the exercise's tool set; a pack attempting any of
  these is refused at load at that field (R-Q01 validation shape). No external MCP server
  is contacted, and the exercise works fully offline against the loopback surface.

Alternative considered: letting packs declare their own scoped MCP tools. Rejected —
R-Q03 settles that packs execute no code and grant no capabilities; a pack-declared tool
call is code execution by another name (AC-18/AC-19).

### D5. The Arena pins one bounded task and runs it identically per eligible model

The Arena unit is a **task pack**: `{ prompt, contextBundleRef, tests[], rubricRef,
workspaceFixture }`, all JSON data (R-Q01 kinds; a `simulation`/`lab` composition over
R-Q04 primitives). On run, the host pins it (pack id/version/digest/lock, exactly the
R-Q04 instance pin) and, for each selected model:

1. checks eligibility through `models.eligible()` under the effective free-only spend
   policy (D3) — a run requires **≥2 distinct eligible models** (distinct provider/model
   keys) and uses *only* models passing that check: there is no override or bypass flag,
   and forcing an ineligible model is refused naming its eligibility reasons. A fixed cap
   on models and runs per session bounds every Arena session: calls are sequential only
   (no concurrency), with no automatic retry or loop; a request over the cap, or fewer
   than two eligible models, refuses with zero calls made;
2. creates an isolated disposable workspace copy from the same fixture at the sandbox
   floor (R-Q08B fence: runners L1, validators L2 sealed, refused below the required
   level, vault/real project/ungranted network excluded);
3. runs the identical prompt and context bundle, through the existing agent/session path,
   with the model's output confined to its workspace copy;
4. checks the copy with the **same** host validators and rubric (EvidenceStore
   `checkResult()` records, R-P06 attribution: model output = AI-generated, test runs =
   tool results).

In tests the "models" are fake-model fixtures — deterministic in-repo test doubles behind
the same adapter seam the learning layer already uses for no-inference stubs — so the
whole comparison runs offline with no provider call. In real use only approved free
providers the learner has configured and that pass eligibility may be selected; the Arena
never creates accounts, rotates accounts to evade limits, or falls back to a paid model
(AC-40). A model that errors, times out or exhausts quota mid-run is recorded as
unavailable/inconclusive for that run (D6); the other runs stand, and quota pause follows
the settled R-Q04 shape (checkpoint preserved, only the AI step blocked).

Alternative considered: routing Arena runs through the learner's real project. Rejected —
two models writing one project would interleave and destroy comparability; isolated
copies are what make "same task, same tests" true (AC-28).

### D6. One sample, labelled; unknown metrics are never fabricated

Each Arena run records: model key (provider/model as catalogued), eligibility verdict and
reasons, prompt/context digests (proving sameness), workspace-copy reference, raw output
artefact hash, per-test check results, review findings with origin labels, and —
**only where the provider/session seam actually exposes them** — latency and token counts.
Where a figure is not exposed the record holds `not reported`; the host never estimates,
proxies or scrapes a number into existence (AC-28 "unknown metrics not fabricated"). The
lesson already settled for sandboxed browser output the host did not reproduce applies
here too: self-reported figures stay labelled self-reported. Before any report or recorded
output is stored or shown, it passes through the existing shared redactor (ADR-033): a
credential, key or endpoint secret appearing in model output is redacted there, never
echoed, and no second redactor is introduced for the Arena.

The comparison view shows both runs side by side under one standing label — "one sample
on one task; not a benchmark" — and makes no ranking, recommendation or certification
claim. A run whose output the tests cannot judge is `inconclusive` with its reason; a
refused/failed run is `unavailable`. Neither is silently dropped nor declared a loser:
dropping failures is how fake benchmarks are made. Repeated runs accumulate as separate
labelled samples; aggregation into statistics is out of scope (a benchmark programme
would be its own change with its own workload disclosure, cf. brief §8.2 "Any actual
benchmark must disclose workload, environment and measurement").

### D7. No spend, no accounts, no publishing — from any part of this change

Model steps exist only where a learner explicitly starts them, only on eligible free-only
models, and only through the existing session path. Before any Arena or lesson run starts,
the remaining free quota is shown to the learner and the run is refused when the estimate
is insufficient or unknown — unknown fails closed exactly as unknown price does (ADR-021);
the deterministic core of every
exercise (brief validation, claim refutation, injection labelling, fake-fixture Arena)
needs no model and no network (AC-15/AC-20 shapes). Nothing in EDU-09/EDU-10 posts to
GitHub or any service: "run a safe MCP example" is loopback-local (D4), and open-source
contribution behaviour (EDU-14) is a later change whose local-simulation rule this change
already honours by construction. Arena reports and exercise evidence are learner-owned
local records (R-Q04/R-P06), exportable only through the settled local redacted export.
Telemetry over outcomes stays forbidden (ADR-035).

Third-party runtimes follow OA-33 exactly as R-Q08B D8 settled (owner decision
2026-12-14; licences verified in R-N19,
`docs/research/evidence/oa33-learning-tools-2026-12-15/`): Group A (Pyodide, Blockly,
JupyterLite) only as profile-needed optional packs behind the licence gate; Group B
(QEMU, containerlab, Mininet, Renode, Godot, OpenTofu) detect-only with "install X to
unlock"; Group C (Juice Shop) sandbox-only for security labs; Group D (Sandpack hosted
bundler, Killercoda, Wokwi) refused. AI-engineering content packs are expected to need
none of these; the grouping is inherited so a future content pack cannot silently route
learner code to a hosted service.

Alternative considered: treating Arena reports as shareable benchmark artefacts. Rejected
— brief §8 forbids false capacity/quality claims without workload disclosure, and
publishing would need accounts and external services this change's constraints exclude.

## Risks / Trade-offs

- [Arena read as a provider benchmark] → D6: standing one-sample label, no ranking, failed
  runs shown; aggregation explicitly out of scope.
- [Metrics fabricated or scraped to fill the table] → D6: figures recorded only where the
  seam exposes them; `not reported` otherwise (AC-28).
- [A paid/unknown-price model slips into a run] → D3/D5: eligibility is the existing
  `models.eligible()` verdict under free-only; unknown = paid = ineligible; refusal names
  the reasons (AC-40).
- [Prompt injection via pack text or model output widens tools] → D4: content is data,
  tools are host-scoped and prompted; attempts recorded (AC-17/AC-19).
- [Arena models corrupt each other's or the real project's files] → D5: isolated copies
  at the sandbox floor; comparability and the real project both preserved.
- [Fake fixtures mistaken for real provider evidence] → D5/D6: fixture runs labelled as
  fixtures in view and evidence, per R-P06 simulated/assisted labelling.
- [Catalogue facts drift from eligibility] → D3: one implementation (`eligible()` +
  catalogue reasons); the exercise renders its output, never a copy of its logic.

## Migration Plan

Not applicable (spec-only; no runtime behaviour ships). Implementation follow-on, after
`learning-primitives-and-progress` and `learning-paths` are implemented: constrained-brief
validation and claim/code-review evidence on the instance surface, the injection-labelling
path over pack/mentor content, the scoped loopback MCP exercise, the model-choice view
over the existing catalogue, and the Arena runner/report over workspace copies and fake
fixtures. Rollback of this spec change is reverting the change folder; nothing depends on
it yet.

## Platform behaviour

No OS-specific behaviour is introduced by the record shapes: JSON bodies, EvidenceStore
hashes and Store rows are platform-identical, and execution follows ADR-023 path rules and
the existing sandbox ports. Where behaviour differs it is inherited, not new: on L0-only
hosts (native Windows) Arena execution and any sandboxed exercise step are refused naming
the missing level while data reading, brief authoring and claim review still work (R-Q03);
the loopback MCP example is local-only on every OS; case-folding path collisions in Arena
fixtures are refused by the R-Q03 admission walk. Fake-model fixtures are in-repo and
platform-identical, so the deterministic Arena path behaves the same everywhere.

## Open questions

- **OA-33 — DECIDED (owner, 2026-12-14), not open:** Groups A–D exactly as in D7/R-Q08B
  D8, licences verified in R-N19. AI-engineering content is expected to need no Group A
  runtime; any candidate outside the groups needs a fresh decision.
- **OA-29..OA-32, OA-34..OA-36 (owner):** registry repos, runtime packaging, signing,
  archive container, disk budgets and content licences gate distribution and packaging of
  exercise/Arena packs; local import and offline exercises are unaffected and decided
  here. Left open by this change.
- Non-blocking: which exact fields a provider/session seam exposes for latency/tokens is
  implementation-time evidence; the requirement fixes only that unexposed figures read
  `not reported` (D6).
- Non-blocking: whether `inconclusive` needs finer sub-reasons (timeout vs quota vs
  unjudgeable output) — the requirement fixes the observable label and its reason, not the
  taxonomy.
