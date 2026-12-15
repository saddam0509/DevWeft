# Design

## Context

Brief §8 EDU-03 requires "interactive visual playgrounds with step, predict, modify,
reset and observe" over deterministic simulations first (API request flow, Git graph, SQL
table interaction, accessible text alternatives, no inference needed), and EDU-06 requires
PRIMM-style comprehension (Predict–Run–Investigate–Modify–Make) recorded before the answer
is revealed. Brief §8.2 adds the catalogue rows the playgrounds instantiate (API/web, SQL,
Git, OS/memory, algorithms, authentication, AI/RAG/MCP flows) and the caution that
"browser-based interpreters and simulators are optional adapters; a browser sandbox alone
is not a guarantee of isolation". Acceptance ids: AC-23 (keyboard-only visual playground
with accessible alternative, no mandatory model), AC-22 (prediction before the trusted
fixture runs), AC-15 (offline deterministic activity), AC-19 (isolation admission) and
AC-20 (quota pause with deterministic continuation).

The merged predecessors already settle the ground this change composes on; none of it is
restated here:

- `learning-primitives-and-progress` (R-Q04): the §7 primitive vocabulary — including the
  `playground` primitive as "an allowlisted host-reviewed interactive component with
  local state and an accessible text alternative; packs carry no arbitrary JS (AC-23)" —
  the instance lifecycle with pins, snapshots and checkpoints, the five assistance levels
  including honest `independent`, evidence-derived progress, and D7's ruling that labs,
  playgrounds and events are specifications executed through existing ports.
- `learning-paths` (R-P02): versioned packs with registered checks, chapter gating on the
  learner's own artefacts, the mentor contract (graduated hints, labels, no execution
  authority), presentation-only presets, offline/quota behaviour.
- `learning-scales-and-comprehension` (R-Q08A): three scales over one primitive set, the
  PRIMM comprehension protocol (prediction recorded before any run or reveal; explain;
  modify; make a variation), exercises on disposable copies of the learner's code with
  explicit apply, and host-reviewed checking at the pack-trust floor with deterministic
  offline alternatives.
- `pack-manifest-and-compatibility` (R-Q01): the `pack.json` envelope (JSON only), the
  closed kind enum including `playground`, `lab`, `simulation` and `incident`,
  permissions declared never granted, and the reproducible lock record.
- `pack-trust-boundaries` (R-Q03): hostile-input admission, per-capability prompts with
  fail-closed defaults, the absolute sandbox floor — packs execute no code; host-reviewed
  runners at L1, validators at L2 sealed, refused below the required level, no L0
  fallback; pack content is data, never instructions.
- `learning-debug-and-failure-labs` (R-Q08B): the OA-33 runtime grouping applied to labs
  (Group A optional packs behind the R-N19 licence gate; Group B detect-only; Group C
  sandbox-only; Group D refused) — this change inherits that grouping for playgrounds and
  adds no new group rule.
- Implemented seams: the `learning/` module (mentor, aids, EvidenceStore with
  `passed`/`failed`/`unsupported` results, ADR-026), `models.eligible()` (ADR-021),
  `SandboxBackend` L0/L1/L2 with `levels()` detection (ADR-022), Store (ADR-017), and the
  Web UI strict-CSP posture (`web-ui` capability, ADR-019: `default-src 'self'`, no
  inline script/style, `frame-ancestors 'none'`). The Mermaid precedent there — a
  non-executing render "loaded on demand (never inline markup in the UI origin), all
  under the unchanged strict CSP" — is the *contrast* for playgrounds, not the model: a
  playground must execute learner code, so it cannot live under the main UI's CSP at all
  (D4). The main UI CSP therefore stays exactly as delivered, and the frame gets its own
  CSP on its own route.

Sources: brief §7–§7.2, §8 EDU-03/EDU-06, §8.2 (playground catalogue and browser-sandbox
caution), §13 AC-15/AC-19/AC-20/AC-22/AC-23; `docs/planning/LEARNING-EXPANSION-PLAN.md`
§3a (Phase Q, R-Q08D); R-N19 evidence
`docs/research/evidence/oa33-learning-tools-2026-12-15/README.md`.

## Overlap map — what the predecessors already settle

This change **amends** `learning-paths`; it does not duplicate it. Rows marked *settled*
are referenced, never restated.

| Area | Settled by predecessors (reference, do not restate) | This change adds |
|---|---|---|
| Primitive vocabulary | `playground` primitive: allowlisted host-reviewed component, local state, accessible text alternative, no arbitrary JS (R-Q04 D7) | The playground *exercise loop*: step/predict/modify/reset/observe actions and their evidence shape over a deterministic simulation |
| PRIMM protocol | Prediction before run/reveal, explain, modify, make; disposable copies; explicit apply (R-Q08A) | Composes PRIMM over playground state: prediction recorded before the playground run reveals the outcome |
| Instance/evidence | Instance pins/lifecycle, evidence-derived progress, learner-owned Store rows, reset scope (R-Q04) | Playground action evidence (step/predict/modify/reset/observe records) feeding the same derivation |
| Pack + trust | `pack.json` envelope, closed `playground` kind, declared permissions (R-Q01); admission, executable refusal, sandbox floor (R-Q03) | Nothing: playgrounds inherit admission and the floor unchanged; the fence names what "local state" means for a browser runtime |
| Browser runtimes | OA-33 grouping and the R-N19 licence gate (R-Q08B D8) | The playground runtime model: Group A packs in an opaque-origin sandboxed iframe on a dedicated loopback route with its own CSP, digest-verified, no network; the main Web UI CSP unchanged; browser sandbox never presented as isolation |
| Offline/quota | Deterministic work offline; AI steps pause at checkpoints, no paid fallback (R-Q04, AC-20) | The offline-first fallback shape: authored text alternative when the runtime pack is absent or cannot run |
| Accessibility | Web UI accessibility baseline: labelled controls, landmarks, live regions, visible focus, full keyboard operation, state never by colour alone (`web-ui`); per-step text alternative (R-Q04 D7); AC-23 acceptance | Per-step screen-reader equivalents and keyboard-only completion as playground requirements, with reduced-motion handling |

## Goals / Non-Goals

**Goals:**

- One playground contract over the settled primitives: a deterministic simulation with a
  five-action loop (step, predict, modify, reset, observe), seeded replay, and evidence
  that feeds the existing progress derivation unchanged.
- A safe browser-runtime model: OA-33 Group A packs only, fetched on profile need after
  the R-N19 gate, SHA-256-verified against the lock record, executing in an opaque-origin
  sandboxed iframe on a dedicated loopback route with its own CSP and no network — the
  main Web UI CSP unchanged — and an honest statement, in view and in evidence, that a
  sandboxed iframe is not isolation and that host validators re-running the code at L2
  remain the authority.
- Offline-first completeness: any playground whose runtime is missing still offers its
  authored deterministic text alternative, so prediction/modification evidence can be
  submitted with no network.
- Accessibility as acceptance (AC-23): keyboard-only completion, screen-reader text for
  every visual step, no colour-only state, reduced-motion respect, no mandatory model.

**Non-Goals:**

- No product code and no playground content in this change (spec only); no restatement of
  the primitive/instance, PRIMM/scale, pack, trust or assessment requirements.
- No Group B, C or D runtime: Group B detect-only, Group C sandbox-only and Group D
  hosted services are settled by R-Q08B and stay out of this change; a playground pack
  referencing them is refused here, not routed to another path.
- No claim that browser execution is isolated, and no host-side "real tool" execution
  behind a playground in this spec (EDU-03's "real sandbox-backed tools later" stays the
  lab contract of R-Q04/R-Q03, at L1/L2).
- No registry/hosting/signing (OA-29/31/35), no content licences (OA-36), no runtime
  packaging or disk budgets (OA-30/34).

## Decisions

### D1. Delta on `learning-paths`, all ADDED; new capability rejected

Requirements land as ADDED requirements in `specs/learning-paths/spec.md`, following
`learning-primitives-and-progress`, `learning-assessment-portfolio`,
`learning-scales-and-comprehension` and `learning-debug-and-failure-labs`. A playground is
behaviour of the mission capability over the same instance surface; a separate
`learning-playgrounds` capability would fork the living spec the siblings compose.
Archive order with the siblings: `learning-paths`, then
`learning-primitives-and-progress`, then `learning-assessment-portfolio`, then
`learning-scales-and-comprehension`, then `learning-debug-and-failure-labs`, then this
change, so the composed living spec validates.

Alternative considered: a new capability owning playgrounds. Rejected — playgrounds
consume the instance, evidence, assistance and assessment contracts of this one
capability; splitting would duplicate them.

### D2. A playground is a deterministic simulation with a five-action loop over local state

A playground run is a learning instance (R-Q04) whose subject is an authored
deterministic simulation: a JSON body naming the domain profile (API flow, Git graph,
SQL tables, …), the seeded initial state, the per-step transitions, and the authored
observation texts. The learner's actions are exactly `step` (advance the simulation one
authored transition), `predict` (record an expected outcome before the transition runs),
`modify` (edit the local state or the exercise code copy), `reset` (restore the seeded
state, clearing only playground learner rows) and `observe` (read the current state and
its text equivalent). Each action writes an evidence record
`{ playgroundId, seed, action, before, after, textEquivalent }` into the instance;
progress derives from those records through the settled R-Q04 derivation, so viewing
alone advances nothing and reset removes only playground scope.

Determinism is a property of the authored body, not of the host: the same seed and the
same action sequence replay the same states, which is what makes AC-23 and the offline
fallback testable. An action the simulation does not define is refused naming the action;
the playground never invents a transition the pack did not author.

Alternative considered: interactive free-form widgets whose transitions are computed by
pack JavaScript. Rejected — packs execute no code (R-Q03); a transition table in JSON is
data the host interprets, so admission, determinism and offline replay all hold without
executing pack code.

### D3. PRIMM composes over playground state; the runtime does not re-decide it

R-Q08A already settles the PRIMM protocol and its evidence order. D3 fixes only the
composition: in a playground comprehension exercise the `predict` action is the PRIMM
prediction step — the learner's prediction is recorded before the host-reviewed run
executes the transition or reveals the outcome — and `modify` followed by the exercise's
validator is the Modify/Make step, on the disposable copy, with project apply explicit
(R-Q08A D4). The explanation step stays a `reflection` over the observed playground
state. Nothing here introduces a new protocol, a new primitive, or a playground-local
opening of the assistance rules: at `independent`, no model step runs at all (R-Q04).

Notebook and starter cells shipped by a pack are learner-editable data: they are shown
unexecuted, and run only on an explicit learner action inside the frame — never
automatically on open, step or reset. A cell that has not been explicitly run produces
no observation and no evidence, so a pack cannot pre-answer its own exercise.

Alternative considered: a playground-specific comprehension step list. Rejected — two
PRIMM definitions (R-Q08A's and a playground one) would drift; composition keeps one
protocol with two surfaces.

### D4. Browser runtimes are Group A optional packs in an opaque-origin sandboxed iframe, no network

Pyodide, Blockly and JupyterLite enter a playground only as OA-33 Group A optional packs:
fetched only when a selected profile needs them (never on a clean Essential install,
never bundled by default), each candidate passing the R-N19 licence gate before any use —
R-N19 verified Pyodide MPL-2.0, Blockly Apache-2.0 and JupyterLite BSD-3-Clause, all on
the ADR-028 allowlist with no `EXCEPTIONS.json` entry needed, and no runtime traffic
observed because nothing was installed. This spec itself fetches none. Before any script
runs, the host verifies the pack bytes against the SHA-256 recorded in the lock record
(R-Q01 lock); a mismatch refuses the runtime and shows the D5 text alternative. The bytes
are self-hosted — served from the local installation, never from a CDN at runtime (R-N19
notes the hosted Pyodide example loads from a CDN, which is precisely what this forbids).

Frame posture (the Mermaid precedent does *not* apply — that render is non-executing and
lives under the main UI CSP; a playground executes learner code and cannot):

- The runtime runs in a sandboxed iframe with an opaque origin:
  `sandbox='allow-scripts'` and **never** `allow-same-origin`. The frame is loaded by
  `src` from a dedicated loopback route under the same admission as other UI assets —
  never via `srcdoc` (which would inline pack-controlled markup into the embedding
  page's trust story). Pack content is data in the sense of R-Q03; the frame document
  itself is host-reviewed code serving host-fetched, digest-verified pack bytes.
- That dedicated route sends its own CSP, distinct from the main Web UI response:
  `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'`.
  `connect-src 'none'` forbids fetch/WebSocket/XHR/EventSource from the frame outright —
  there is no package-install network opt-in: a Pyodide lesson that needs a package must
  ship it inside the verified pack bytes, or the step is unavailable (D5). Telemetry is
  off (ADR-035); R-N19 found none in the primary sources, and a pack that cannot honour
  its declared offline properties is shown unavailable, not silently networked.
- The main Web UI CSP is unchanged: no `wasm-unsafe-eval`, nothing widened. Opaque-origin
  isolation is what makes this safe — the frame gets a unique origin, so even though
  `frame-ancestors 'none'` on the main UI forbids embedding the UI elsewhere, the UI may
  embed the frame. Implementation must verify that `script-src 'self'` loading works for
  an opaque-origin frame served from the dedicated route (the "self" of an opaque origin
  is not the page's origin; serving must not depend on same-origin reads, and the frame
  must never be able to read the page back).
- The sandboxed iframe is labelled honestly: the view states that the runtime is a
  convenience execution surface, not isolation, and that evidence is verified only by
  host validators re-running the code at L2 (D6). Brief §8.2: "a browser sandbox alone
  is not a guarantee of isolation".

Hosts that cannot provide a sandboxed iframe (e.g. the TUI, a headless API-only client,
or a browser without the required frame capabilities) show the D5 text alternative
instead — which is why the fallback is a requirement, not an error path.

Alternative considered: loading Group A runtimes from their upstream CDNs. Rejected —
that is a network call by default (and impossible under `connect-src 'none'`), sends the
learner's browser to a third party, and breaks the offline-first contract; self-hosting
the fetched, digest-verified pack is the R-Q08B shape.

### D5. The text alternative is an authored part of the exercise, not a generated summary

Every playground body carries, per step, its accessible text equivalent (the state
description, the observation, and the available actions in words) and its authored
deterministic alternative exercise: the same prediction/modification questions answerable
without the runtime. The fallback triggers are: the runtime pack is not installed; the
pack fetch failed, was refused by the licence gate, or failed SHA-256 verification
against the lock record; the browser context cannot run the sandboxed iframe; or the
learner is offline with the pack absent. In every case the view names the
missing runtime and the reason, keeps the exercise completable (predict/modify answers
submit as evidence), and attempts no download implicitly — matching R-Q08A's "missing
interpreter refuses honestly with a deterministic alternative where one is authored" and
AC-15's offline shape.

The text alternative is also the screen-reader surface (D7): one authored text
equivalent serves both the fallback and the live-region announcements, so the two never
diverge.

Alternative considered: generating the fallback by summarising the simulation state at
runtime. Rejected — a generated summary is not authored evidence-bearing content, can
drift from the visual state, and would silently change what the exercise asks; the
authored alternative is validated like any other primitive body at load.

### D6. Evidence authority stays with host-reviewed validators

A browser runtime result (a notebook cell's printed output, a Blockly program's run) is
an *observation* recorded in the playground evidence. It verifies nothing by itself —
browser-reported output can be forged by the frame, by pack code, or by a compromised
runtime. The exercise verifies only when a host-reviewed validator — an R-Q04
`validator-ref` resolved by the host — **re-runs the submitted code at L2 sealed** (the
pack-trust floor for validators; runners L1) and its result matches. If the host cannot
reproduce the result — no L2 available, the submitted code fails to run host-side, or the
re-run output differs — the browser result is labelled `self-reported` and cannot satisfy
a verified check; the exercise stays open naming the mismatch or the unavailable level.
A pack-supplied script of any kind in a playground body is refused at load (R-Q03
executable refusal; R-Q04's "arbitrary script in a playground is refused" scenario), and
the text alternative is shown instead.

This split is the honesty core of the design: the browser is where the learner
*experiments*; the host re-running the code at L2 is where the learner's work is
*judged*. It also keeps the "sandboxed iframe is not isolation" caution operational —
even a compromised frame can only fabricate observations that the L2 re-run will not
confirm, and a fabricated observation is recorded as self-reported, never as verified.

Alternative considered: trusting the in-browser result when the frame is sandboxed.
Rejected — that is exactly the guarantee brief §8.2 says a browser sandbox does not
provide, and it would let pack code manufacture its own evidence.

### D7. Accessibility is the exercise surface, not an overlay

AC-23 is the acceptance bar: a visual API playground navigated, modified and reset by
keyboard only, with meaningful feedback and an accessible alternative, no mandatory
model. Concretely, per the `web-ui` accessibility baseline (labelled controls, landmarks,
`aria-live` regions, visible focus, full keyboard operation, state never by colour
alone):

- Each visual step (a request box in the API flow, a node in the Git graph, a row in the
  SQL table) is a focusable, labelled control with a text equivalent from D5; stepping,
  predicting, modifying and resetting are all reachable and operable by keyboard
  (Tab/Shift-Tab, Enter/Space, Escape, arrow keys where a graph/grid is the surface).
- Every state change posts its text equivalent to a live region; state is marked by
  pattern/label as well as colour (e.g. a merged branch is both coloured and labelled
  `merged`).
- Reduced-motion settings (OS `prefers-reduced-motion` and the in-app equivalent)
  suppress animation; the state itself is never conveyed by motion alone.
- The accessible path needs no model and no network (D5): an eligible mentor step may
  *add* labelled help, never gate it (AC-20 pause shape).

The TUI mission view (ADR-041) presents the same text equivalents as its native surface;
no second accessible form is authored.

### D8. Fence and platform behaviour are inherited; playgrounds add a frame rule

No new sandbox level is introduced. Host-side execution behind a playground (any future
"real tool" follow-on, EDU-03's later step) inherits R-Q03 exactly: runners L1,
validators L2 sealed, refused below the required level, no L0 fallback; on L0-only hosts
(native Windows) host-side execution is refused honestly while data reading and the D5
text alternative still work. The playground fence excludes what a sandboxed iframe must
never reach — the session cookie and bearer token, the loopback API, the parent DOM, the
vault, real credentials, and the host network (closed by `connect-src 'none'` on the
frame route, D4) — and the learner's real project files (modifications land only via
explicit apply, R-Q08A D4); playground instances write no Store rows outside their scope,
and reset restores only the seeded playground state.

The parent/frame message boundary is part of the fence: the parent accepts a frame
message only when `event.origin === 'null'` (the opaque origin of a sandboxed iframe
without `allow-same-origin`) **and** `event.source` is that frame's `contentWindow`, and
validates the payload against a closed schema (the D2 action/observation records).
Anything else — wrong source, non-`'null'` origin, schema failure — is dropped and
recorded as nothing. Even a well-formed message is untrusted learner-supplied data: it
can fill the self-reported observation slot (D6) and nothing more.

Platform differences are inherited, not new: JSON bodies, EvidenceStore hashes and Store
rows are platform-identical (ADR-023 path rules apply to any local pack paths); frame
capability differences across browsers/OSes surface only as "runtime unavailable, text
alternative shown" (D5), never as a silent different exercise; case-folding path
collisions and reserved names in playground pack fixtures are refused by the R-Q03
admission walk on every OS. A playground needing a platform tool reports it unavailable
through existing doctor/capability detection rather than failing silently.

### D9. Content is existing pack kinds with JSON bodies; no new dependency

Playground packs are R-Q01 packs of kind `playground` (or `lab`/`simulation` composing
playground primitives), JSON bodies only: domain profile, seeded state, transition
table, per-step text equivalents, deterministic alternative questions, runtime
requirements declared by OA-33 group id. Validation reuses the hand-written primitive
loaders (R-Q04) — unknown domains, transitions naming undefined states, steps without
text equivalents, and runtime requirements outside Group A are refused at load naming the
field path. Deterministic playgrounds work fully offline (R-Q04 contract); the only model
use is the settled mentor path, eligible-only (ADR-021), never required. This spec
introduces no fetched runtime: a Group A fetch happens later, only when a profile needs
it and after the R-N19 licence gate, exactly as R-Q08B D8 settles for labs.

Alternative considered: a new `playground` body schema outside the primitive loaders.
Rejected — R-Q01 already closes the kind enum over `playground`; a parallel schema would
fork admission and validation for no new behaviour.

## Risks / Trade-offs

- [Browser sandbox oversold as isolation] → D4/D6: the view labels the frame honestly,
  observations never verify evidence, and the host validator re-runs submitted code at
  L2; anything it cannot reproduce stays self-reported.
- [Runtime pack quietly phones home or loads from a CDN] → D4: self-hosted,
  SHA-256-verified bytes only, `connect-src 'none'` on the frame route, no telemetry
  (ADR-035); R-N19's "none seen" is bounded to primary sources, so a shipped pack still
  needs its own egress review at build time (recorded in tasks).
- [`script-src 'self'` misbehaving for an opaque-origin frame] → D4: implementation must
  verify self-hosted script loading works from the dedicated route for an opaque-origin
  frame before shipping; failure falls back to the D5 text alternative, never to widening
  the main UI CSP or adding `allow-same-origin`.
- [Text alternative drifts from the visual exercise] → D5: one authored text equivalent
  per step serves fallback, screen-reader announcements and the TUI; validated at load.
- [Determinism claimed beyond the authored body] → D2: replay equality holds for authored
  transitions over the recorded seed; host validator results are still recorded per run.
- [Playground becomes a second execution surface beside labs] → D6/D8: host-side
  execution keeps the R-Q03 floor and lab contract; the frame adds no host privilege.
- ["Independent" playground oversold as exam integrity] → Inherited R-Q04 honesty:
  assistance is recorded, external AI is never claimed detected or prevented.

## Migration Plan

Not applicable (spec-only; no runtime behaviour ships). Implementation follow-on, after
`learning-primitives-and-progress` and `learning-scales-and-comprehension` are
implemented: the playground action/evidence loop over the R-Q04 instance surface, the
authored transition/text-equivalent loaders, the opaque-origin sandboxed-iframe serving
on its dedicated loopback route for Group A packs behind the R-N19 gate (with the
`script-src 'self'` opaque-origin verification in D4 as a gating implementation check),
the D5 fallback wiring into the Web UI Learn area and TUI mission view, and the
keyboard/screen-reader acceptance tests (AC-23). Rollback of this
spec change is reverting the change folder; nothing depends on it yet.

## Open questions

- **OA-33 — DECIDED (owner, 2026-12-14), not open:** Group A (Pyodide, Blockly,
  JupyterLite) is approved as optional packs; Groups B, C and D are out of scope for
  playgrounds in this change (settled by R-Q08B). What remains is implementation/content
  only — the R-N19 licence gate per candidate before any fetch (done for the three
  top-level licences; full pack-build inventory still owed at build time), frame serving,
  and reference content per domain.
- **OA-30/OA-34 (owner):** runtime packaging and per-profile disk budgets — Group A pack
  sizes (Pyodide alone is tens of MB) gate the packaging choice later (R-Q05); the local
  separation and fetched-on-need contracts (D4) do not depend on the numbers.
- **OA-36 (owner):** content licences for playground fixtures and simulations — gates
  publishing content packs, not this behaviour spec.
- OA-29/OA-31/OA-32/OA-35 (registry repos, signing, archive container, hosting) gate
  distribution of playground packs; local import and offline playgrounds are unaffected
  and decided here.
- Non-blocking: decided by the security review — there is no `micropip`-style network
  package install inside a playground in any version of this contract: `connect-src
  'none'` on the frame route (D4) forbids it, so a lesson needing a package ships it
  inside the SHA-256-verified pack bytes or the step is unavailable (D5).
- Non-blocking: which domains get reference playgrounds first (§8.2 catalogue breadth:
  API/web, SQL, Git, networking, containers/CI, OS/memory, algorithms, auth, architecture,
  AI/RAG/MCP, DevWeft orchestration) — content sequencing, not behaviour; the five-action
  loop and fallback contract are fixed here for all of them.
