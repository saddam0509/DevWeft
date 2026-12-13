# R-F01 — UX research: personas and journeys (MM-13)

**Task:** IMPL R-F01 (`0fb0419f`) · MASTER-PROGRAMME workstream F / MM-13
**Base:** `f9afcdf` on `task/r-f01-ux-research`
**Date:** 2026-12-13
**Method:** Secondary (desk) research only — see §6 Non-claims. No user interviews, usability tests, or field observation were run for this pack.

> This report synthesises what DevWeft's own authoritative documents already say about who the product is for, how the first-run flow works today, and where review and recovery hurt. Persona details are *derived from those sources* and labelled as such; they are not findings from live users. Where a source does not support a claim, the report says so explicitly rather than inventing marketing detail.

---

## 1. Sources cited

| # | Source | What was taken from it |
|---|---|---|
| S1 | `docs/planning/MASTER-PROGRAMME.md` — MM-13 (L25), Workstream F (L43), R-F01 (L86), R-G01/MM-14/MM-15 (L26–27, L44–46), Gate D (L62) | Mandate for this pack; downstream consumers (R-G01 brand system → MM-14 Web UI, MM-15 TUI). Gate D is **open**: "supplied brand not yet applied; website uses M14 pine/ochre direction" — so DESIGN.md targets are not yet implemented reality. |
| S2 | `DESIGN.md` §01 (L11–12), §03 status mapping (L57–71), §06 Web UI (L99–124), §10 gates (L184–187), §12 research refs (L202–214) | Audience needs and voice (L11–12); onboarding contract (L123–124); status/quota honesty rules (L58, L71); WCAG 2.2 AA target (L185). DESIGN.md header (L4): "visual examples are illustrative design targets, not evidence of implemented product capabilities." |
| S3 | `docs/product/VISION.md` — Mission (L7), Principles 6/9/11 (L16, L19, L21), Audiences (L23–27) | Confirmed audience lines (verbatim on the website, S8); pain anchors: no unexpected paid usage (P6), human owns integration (P9), presets must not lock out advanced features (P11). |
| S4 | `README.md` (L5–7, L21–43, L54–67) + `SESSION-HANDOVER.md` §1 (L10) | Product framing today: "web and terminal UI for students and independent developers" (README L5); owner mission to give students hands-on AI-driven development without paid subscriptions (Handover L10); known 0.1 limits that shape recovery (L63–67). |
| S5 | `docs/operations/FIRST-10-MINUTES.md` (whole file) + evidence pack `docs/research/evidence/first-10-minutes-2026-12-11/` (`README.md` + `manifest.txt`) | The *actual* first-10-minutes path, step timings, wizard steps, and screenshot evidence conditions (scratch `DEVWEFT_HOME`, project `demo`, machine-local detection answers, commit `6d0bed6…`, 2026-12-11). |
| S6 | `docs/operations/MANUAL-TEST-GUIDE.md` §§3–6 (L54–117) | Review/restart flow (§4), fake-runner retry behaviour (§3), real-agent run expectations (§6) — the evidence base for Journey 2 and Journey 3. |
| S7 | `packages/web/src/setup-wizard.tsx`, `setup-view.ts`, `setup-model.ts` (via Graphify query "onboarding setup wizard") | Implemented wizard structure behind S5: Detect / Recipe / Add a key / Agent plugins / Done (`setupStepHeading`, `detectStep`, `recipeStep`, `keyStep`, `pluginStep`, `doneStep`); TUI mirror in `packages/devweft/src/tui/setup.ts`. |
| S8 | `packages/website/src/pages/Audiences.tsx` (L24–56), `Home.tsx`, `GetStarted.tsx`, `App.tsx` (L18–27) | Public audience copy — VISION lines verbatim, "no invented quotes" (Audiences header comment L1–3); GetStarted's 4-step proof-per-step pattern. |
| S9 | `docs/research/evidence/architecture-product-audit-2026-12-13/REPORT.md` | **Not present** at `f9afcdf` (checked 2026-12-13: no such directory under `docs/research/evidence/`). The MM-10 audit (R-A01) is still `Ready` in S1 L85. This pack therefore does not cite audit findings; R-G01/MM-14/15 must re-check pain points against the audit once it lands. |

Graphify queries run before deep reads (per WORKER-PROCEDURE): `"onboarding setup wizard"` (443 nodes — setup-wizard/view/model cluster), `"first ten minutes"` (204 nodes — FIRST-10-MINUTES + evidence pack), `"audiences website"` (56 nodes — `AUDIENCES` in `packages/devweft/src/recipes/index.ts`, website `App.tsx`). Graph findings were verified against the source files above before use.

---

## 2. Personas

Three personas, one per VISION audience (S3 L25–27). The task brief names them "beginners/students, experienced developers, engineering leads"; the mapping to S3 is: **Student-beginner → Students**, **Experienced developer → Independent developers**, **Engineering lead → Professional teams** (S3's team framing, viewed from the lead's seat). DESIGN.md §01 (S2 L11) states the same three needs in one line each and is the primary source for the "needs" rows below. Everything in *italics* is a synthesis judgement, flagged so reviewers can strike it.

### P1 — The student-beginner ("learn by building, safely")

- **Grounding:** S3 L25 — "Students: discover free models, learn by building, understand code and architecture, control costs." S4 Handover L10 — hands-on AI-driven development *even without paid subscriptions*. Website verb: "Learn by building" (S8 Audiences `students`).
- **Primary need (S2 L11):** clear first-run guidance.
- **What success looks like to them:** *a first task planned inside 10 minutes with zero spend risk, and an explanation of what each step did* (S3 P6: "no unexpected paid usage"; S2 L12 voice: "Explain unfamiliar terms at first use").
- **Environment:** own laptop (Ubuntu first per S4 L43), scratch-safe defaults matter — S5's whole path is built on a throwaway `DEVWEFT_HOME` + scratch repo so mistakes are free (S5 L3–5).
- **Fears/pains (derived):** accidentally triggering a paid call; hitting jargon ("reviewed overlay", "gateway", "lease") with no gloss; losing work or touching the real project while learning. S5 mitigates by design: task stays `ready` until an eligible runner exists, `main` never moves, key field is password-masked with last-4 fingerprint only (S5 L92–93, L145–152).
- **Design implication:** every unfamiliar term glossed at first use (S2 L12); wizard steps skippable with resume (S5 L70–71, S2 L124); blocked role at Done framed as information, not error (S5 L97–100).

### P2 — The experienced developer ("several projects, existing tools")

- **Grounding:** S3 L26 — "Independent developers: use existing tools and accounts, execute several projects, recover failures." S4 README L5 names this audience directly. Website verb: "Run several projects" (S8 `independent-developers`).
- **Primary need (S2 L11):** a keyboard-first workspace, inspectable evidence and dense controls.
- **What success looks like to them:** *existing agent CLIs/accounts detected without re-configuration, multiple projects running concurrently (S4 Handover L45 confirmed scope), and failures recoverable without babysitting.*
- **Environment:** multiple terminals/projects; already has tools and sign-ins — DevWeft must *discover*, not re-ask (wizard Detect step, S5 L75–80; CLI mirror `dw setup detect`).
- **Fears/pains (derived):** silent config rewrites (S2 L124: "never silently modify credentials or provider configuration"); opaque quota state; a worker dying silently. S6 §3 gives the concrete behaviour: exit-without-report → `running→retryable`, max 3 attempts, then `failed` + one escalation — never a relaunch loop (S6 L68–71).
- **Design implication:** dense, skimmable evidence (S2 L11); keyboard-first paths (Ctrl/Cmd-K palette works at any width, S5 L61–64, L68–69); per-agent plugin installs only on explicit confirm (S5 L94–96).

### P3 — The engineering lead ("review, evidence, safe integration")

- **Grounding:** S3 L27 — "Professional teams: reproducible requirements, independently assigned tasks, review and evidence, safe Git integration." S2 L11 adds: leads "need reliable progress, security and recovery visibility." Website verb: "Review and evidence" (S8 `professional-teams`).
- **Primary need (S2 L11):** reliable progress, security and recovery visibility.
- **What success looks like to them:** *any task traceable from objective → worker → diff → tests → review decision, with protected-branch merges impossible without a human (S3 P9; README L56, `approve-merge` exit 3).*
- **Environment:** accountable for other people's code and spend; reviews asynchronously, often after the fact.
- **Fears/pains (derived):** a task marked "done" that was never verified (S2 L118: "An implemented task is not verified until review and test gates pass"); optimistic status from stale telemetry (S2 L71: "Never show optimistic 'Healthy' when telemetry is unavailable"); merges landing without approval.
- **Design implication:** review workspace = spec + acceptance checklist + diff + test output + evidence links + merge readiness (S2 L118); status always carries label + symbol + colour, never colour alone (S2 L58); quota rows show deadline, source, verification timestamp and next action (S2 L71).

**Cross-cutting constraint (all personas):** same platform, no capability paywall — "optional learning support and operating presets must not lock out advanced features" (S3 P11, S8 lede). Beginner mode is progressive grouping, not a separate product (S2 L112).

---

## 3. Primary journeys

### J1 — First 10 minutes (all personas; P1-critical)

Evidence base: S5 (canonical guide), S6 §§0–2, S7 (implemented wizard). Timings are S5's own estimates.

| Step | Time | User does | System shows / proves | Pain point → see §4 |
|---|---|---|---|---|
| 0. Build + scratch space | ~2 min | `npm ci`, `web:build`, alias `dw`, fresh `DEVWEFT_HOME`, scratch git repo | `dw version` → `devweft 0.1.0`; `dw doctor` → paths, sandbox levels, overlay status (S5 L21–22) | Terminal-env fragility: new terminal = fresh scratch home, "sees no controller" (S5 L25–27) |
| 1. Controller + web UI | ~1 min | `dw serve` (own terminal); `dw status`; `dw ui` prints one-time URL | Sandbox line + loopback address (S5 L35–36); used URL → "run `dw ui` again" page (S6 L89) | Single-use bootstrap URL is a known friction point; S5 L43–44 normalises re-minting |
| 2. Dashboard glance | ~1 min | Open dashboard (landing view) | Four counters at zero; "No providers reported" / "No recent escalations" = normal scratch state (S5 L59–61); mobile: bottom bar + More/palette (S5 L61–64) | Empty-state honesty: zero ≠ broken, must be legible as success (S2 L115 "No fabricated values") |
| 3. Setup wizard | ~3 min | Setup via sidebar or Ctrl/Cmd-K → five steps, each skippable | **Detect** (machine-local scan: CLIs+sign-in, gateways, local servers, device line; Rescan / `dw setup detect`) → **Recipe** (plan shown first, nothing written until apply) → **Add a key** (only if a wanted gateway needs one; masked, last-4 fingerprint) → **Agent plugins** (confirm-to-install) → **Done** ("You are set up" + roles preview; blocked role = information) (S5 L75–104; S7 step renderers) | Jargon load at exactly the moment of least knowledge (P1); key-handling trust (S2 L124) |
| 4. First safe task | ~3 min | `dw project add demo …`; `dw task plan …`; optionally fake-runner to watch dispatch with **no model calls** | Task `draft→ready→leased→running` once per attempt; exit-without-report → retryable ×3 → `failed` + one escalation; `main` unchanged, commits on task branch only (S5 L111–152, S6 L67–71) | The "stays ready" wait must read as *safe default*, not stall (S5 L116–118) |

**Exit criteria (S5's own):** reached Done (or skipped through) and can say which agents/gateways were detected and whether any is flagged "Needs a key" (S5 L102–104).

Evidence caveat: the S5 screenshots are real captures but from *one machine* against a scratch home — detection answers "will differ on yours" (S5 L169–171; manifest notes machine-local values vary).

### J2 — Review a worker result (P3-critical, P2-daily)

Evidence base: S6 §§4–6, S2 L118, README L12–13.

1. **Worker reports completion** via the per-attempt MCP `task_complete` tool → task lands at `awaiting-review` with one launch (S6 L105–107). Lifecycle `draft → ready → leased → running → awaiting-review` (README L12).
2. **Reviewer opens the task** — CLI today: `dw task review t1` → `reviewed`; `dw task checkout t1` → branch location to inspect (S6 L80–81). Web today: task detail with diff and evidence (S6 L90).
3. **Verify before trusting:** diff on the task branch, test output, evidence links; acceptance checklist against the planned objective/acceptance (S2 L118 review-workspace contract — *target*, not all of it exists in 0.1).
4. **Merge gate:** `dw task approve-merge t1` → exit 3, always. Protected-branch merge stays human-in-Git (S6 L82; README L56/L63). `main` unchanged until the human merges.
5. **Restart safety:** stop/restart `dw serve`, `dw task status t1` → same state, reconciled not re-run (S6 L83).

Pain shape: review is where "implemented" silently becomes "verified" in a user's head. S2 L118 is explicit that they are different states; MM-14 must make that distinction visible at a glance (evidence links, test output, explicit approve/request-changes) rather than relying on the reviewer opening three places.

### J3 — Recover from quota / sandbox failure (P2/P3-critical)

Evidence base: S6 §3 + §1, README L14–15 & L63–67, S2 L58/L71, S4 Handover §3 (L65).

**Quota / eligibility failure path**

- Default policy is `free-only`; unknown prices count as paid, so an unconfigured runner simply never leases — task waits at `ready` (README L15, L41; S5 L116–118). Catalogue is empty until opt-in `catalogue refresh` (README L66); eligibility then needs the user's *own reviewed overlay* entry (README L15).
- Recovery for the user: `dw doctor` shows overlay status; add runner to `allowedRunners` + reviewed overlay (owner-only file, `chmod 600`, DevWeft never writes it — S5 L129–135); restart `dw serve` (overlay read once at startup, S5 L141).
- Leadership-level analogue (S4 L65): if the architect's quota exhausts, already-planned dependency-ready worker tasks continue; only tasks needing decisions/dependencies block. Handover/reassignment uses durable checkpoints + bounded retries, never a promise of seamless mid-stream resume.
- UI honesty rule (S2 L71, for MM-14/15): quota rows must show deadline, source, verification timestamp, next action; unknown/stale renders as `? Unknown / Stale`, never optimistic "Healthy".

**Sandbox failure path**

- Levels L0/L1/L2: Linux bubblewrap, macOS Seatbelt, Windows L0-only "reduced isolation" (README L14, L64). `dw doctor` reports levels before anything runs (S6 L32: on Linux `L1: available`, `L2 (sealed): available`, plus the agent paths L1 will expose).
- A real agent runs *inside* L1 with its own sign-in; it cannot read `~/.ssh` or other projects (S6 L105–106). Failure mode to surface honestly: L1 currently allows network egress (no allowlist yet, ADR-022 — README L65), and macOS L1/L2 are proven on GitHub runners, not yet on a real Mac with a real agent (README L67).
- Worker-loss recovery (S6 L68–71): exit without `task_complete` → `retryable (exited-without-report)`, fresh lease, ≤3 attempts, then `failed` + one `supervision.escalated`. Never relaunched in a loop. Evidence pack precedent: `vault-failure-matrix-2026-12-13` and `sandbox_gate.mjs` exist under `docs/research/evidence/` (listed in S1-adjacent evidence index, SESSION-HANDOVER L27).

Pain shape: both failures are *waiting-shaped* (task sits at `ready`; session process may exist while progress does not). S2 L58 forbids inferring readiness/completion from process existence or colour — so recovery UX must always answer: **what is blocked, why, since when (freshness), and what is the next user action.**

---

## 4. Pain → opportunity map (feeds R-G01 / MM-14 / MM-15)

| # | Pain (source) | Persona(s) | Opportunity | Feeds |
|---|---|---|---|---|
| OP-1 | Setup env fragility: new terminal loses `DEVWEFT_HOME`/alias → "no controller" (S5 L25–27); single-use UI URL (S5 L43–45) | P1, P2 | Wizard/doctor surface the active home + connection state persistently; re-mint path one click from the dead-tab page. MM-14: shell connection state (S2 L112). | MM-14 |
| OP-2 | Jargon at first contact ("overlay", "gateway", "lease", "recipe") exactly when knowledge is lowest (S5 steps 3–4; S2 L12) | P1 | First-use glosses baked into wizard copy + help; plain-language step names already partly there ("Detect what is on this machine", S5 L75). Advanced fields optional/collapsed (S2 L124). | R-G01 (voice/tokens), MM-14 |
| OP-3 | Empty≠broken: zero counters, "No providers reported" must read as normal scratch state (S5 L59–61) | P1, P3 | Overview default = next actions, not decorative stats (S2 L100, L115); empty states carry the "this is expected before X" sentence + CTA. | MM-14 |
| OP-4 | "Stays ready" reads as stall; eligibility block is invisible until understood (S5 L116–118; README L41) | P1, P2 | Ready tasks show *why* waiting (no eligible runner / quota / dependency) with freshness + next action (S2 L58, L66, L71). | MM-14, MM-15 |
| OP-5 | Review ≠ verified is a sentence, not yet a visible state distinction (S2 L118; S6 §4) | P3, P2 | Review workspace: spec+acceptance, diff, test output, evidence links, merge-readiness, explicit approve/request-changes (S2 L118). Status chips: `? Review` distinct from `v Verified` (S2 L65–66). | MM-14, MM-15 |
| OP-6 | Merge refusal (exit 3) surprises users expecting an in-app merge (S6 L82; README L63) | P2, P3 | Copy must pre-empt: "merging to a protected branch is yours to do in Git" at the review surface, not only in docs. Never fake a merge button that cannot work (S2 L185: accurate disabled/denied states). | MM-14, MM-15 |
| OP-7 | Quota/eligibility recovery is file-editing (`reviewed-overlay.json`, `chmod 600`, restart) (S5 L129–141) | P2, P1 | Providers view: connection checks, eligibility, quota reset, evidence freshness, no secret display (S2 L107) — guide the overlay step without ever writing credentials silently (S2 L124). | MM-14 |
| OP-8 | Status-from-process illusion: running process ≠ progress; stale telemetry shown as healthy (S2 L58, L121, L71) | P3, P2 | Freshness everywhere: last meaningful activity, sample age, verification timestamp; `? Unknown / Stale` chip (S2 L69, L121). TUI: `--` for unknown resource values (S2 L151). | MM-14, MM-15 |
| OP-9 | Sandbox limits are prose-known, UI-invisible: Windows L0-only, L1 egress open, macOS unproven on real hardware (README L64–67) | P3, P2 | Setup/doctor surfaces level + limits in-product (S6 L32 already prints exposed paths); security page copy stays within evidence (S2 L93). | MM-14, MM-15, MM-19 |
| OP-10 | Brand gap: DESIGN.md tokens exist, Gate D open, website still M14 pine/ochre (S1 L62) | All | R-G01 single token source → web/website/TUI status adapter; status colours always paired with label+symbol (S2 L58, L80). Until then, personas' "trust" cues (P3) are undermined by inconsistent status rendering. | R-G01 first, then MM-14/15/16 |

**Reading for R-G01/MM-14/15 sequencing (S1 L44–46):** G depends on F (light) — this pack is that input. H/I (MM-14/15) depend on G. OP-10 therefore gates the visual half of every other row; OP-4/OP-5/OP-8 are the highest-value *information-design* fixes equivalence-class-wise because they apply to all three personas and to both quota and sandbox recovery.

---

## 5. What this means for the next specs (short version)

1. **MM-14 Overview** answers, above the fold: setup complete? what needs attention? what's blocked and why? (S2 L100, L103, L112–115). Exactly one persistent "needs attention" entry — no notification storm (S2 L112).
2. **MM-14/15 review** must render `awaiting-review` and `verified` as visibly different states with different allowed actions (S2 L65–66, L118).
3. **MM-15 TUI** keeps the same status semantics in text: label+symbol, NO_COLOR-safe, `--` for unknown (S2 L151, L168). Keyboard-first parity with J1–J3 (S2 L11 P2 need).
4. **All surfaces:** first-use term glosses (S2 L12); every blocked/waiting row names reason + freshness + next action (S2 L66, L71).

## 6. Non-claims — read before citing this pack

- **No primary research was run.** No user interviews, contextual inquiry, usability tests, or analytics review. Method is secondary synthesis of DevWeft's own documents (S1–S8). Persona *traits* beyond the sourced "needs" lines are explicitly marked derived/inferred and must be validated with real users before being treated as findings (cf. S2 L192 step 3: "Validate with real users or owner review").
- **DESIGN.md is a proposal, not shipped reality.** Its header says so (S2 L4), and Gate D is open (S1 L62). Behaviour quoted from DESIGN.md §06/§08 is a *target contract* for MM-14/15, not a description of the current build. Current-build facts in this pack come from README, FIRST-10-MINUTES, MANUAL-TEST-GUIDE, and the wizard source (S4–S7).
- **Screenshots are single-machine evidence.** Detection answers, versions and device lines in the first-10-minutes pack are that machine's real answers under a scratch home (S5 manifest); they will differ elsewhere (S5 L169–171).
- **The MM-10 architecture/product audit (S9) was not available** at `f9afcdf`. Pain points OP-1…OP-10 are grounded in S2–S6 only and should be reconciled against the audit when R-A01 lands; OP-9 in particular overlaps the pending baseline security review (R-M01, S1 L90).
- **No adoption, satisfaction, or performance numbers are claimed.** S2 L83/L94 forbid inventing them; none are used here. Core Web Vitals figures in S2 L97 are targets, not measurements (S2 L187: "report actual metrics rather than claiming targets were met").
- **Licence/dependency note:** DESIGN.md §04 font choices (Geist) carry a "verify provenance" caveat (S2 L74); nothing in this pack approves a new dependency.

## 7. Traceability

- Programme: MM-13 (S1 L25) · Workstream F (S1 L43) · Task R-F01 (S1 L86)
- Downstream: R-G01 (S1 L87) → MM-14 Web UI (S1 L26) · MM-15 TUI (S1 L27) · MM-16 website (S1 L28)
- Audience authority: VISION Audiences (S3 L23–27) = website Audiences verbatim (S8) = DESIGN.md §01 needs (S2 L11)
- Journey authority: J1 = FIRST-10-MINUTES + evidence manifest (S5) · J2/J3 = MANUAL-TEST-GUIDE §§3–6 (S6) + README lifecycle/limits (S4)
