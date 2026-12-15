# Proposal

## Why

Brief §8 requires interactive visual playgrounds (EDU-03) and PRIMM-style comprehension
(EDU-06) that learners can step, predict, modify, reset and observe, including browser-side
Python, block coding and notebooks. The merged predecessors settle the ground this composes
on — `learning-primitives-and-progress` (the `playground` primitive as an allowlisted
host-reviewed component with local state and an accessible text alternative; instance
lifecycle; assistance levels), `learning-paths` (mentor, evidence-gated checks),
`learning-scales-and-comprehension` (the PRIMM protocol and its evidence order), and
`pack-trust-boundaries` (packs execute no code; the sandbox floor) — but none specifies
playground-specific behaviour: the visual step loop, isolation and offline behaviour of the
browser runtimes, the offline-first fallback, or keyboard/screen-reader interaction.
This change adds that playground layer as ADDED requirements on `learning-paths`, reusing
the settled contracts unchanged.

## What Changes

- **Visual playground step loop (EDU-03).** A playground is an interactive visual exercise
  over a deterministic simulation (API request flow, Git graph, SQL table interaction and
  similar authored domains) with `step`, `predict`, `modify`, `reset` and `observe`
  actions. Every action is recorded as instance evidence; completion derives only from
  that evidence, never from viewing or time. Simulations are deterministic: the same seed
  and actions replay the same states and observations.
- **Comprehension-in-playground (EDU-06).** Where a playground carries a comprehension
  exercise, the settled PRIMM protocol applies over the playground state: the learner
  records a prediction before any run or answer is revealed, modifies the playground
  state or code, and the result is checked only by host-reviewed validators — composing
  `learning-scales-and-comprehension`, never restating it.
- **Browser runtimes as optional Group A packs (OA-33, R-N19).** Browser-side Python
  (Pyodide), block coding (Blockly) and notebooks (JupyterLite) run only as optional
  packs fetched when a profile needs them, each passing the R-N19 licence gate and
  SHA-256-verified against its lock record before running, inside a sandboxed iframe
  with an opaque origin on a dedicated loopback route. Group A only: Groups B, C and D
  are out of scope here (Group B detect-only, Group C sandbox-only, Group D refused —
  settled by R-Q08B); this change adds none of them and fetches nothing itself. The main
  Web UI CSP is unchanged — the frame's own CSP lives only on its dedicated route — and a
  sandboxed iframe is never presented as a guarantee of isolation.
- **Offline-first fallback.** When a runtime pack is not installed, or the browser context
  cannot run it, the playground shows its deterministic text alternative (the accessible
  description of the same exercise) instead of failing: reading, stepping the authored
  simulation and submitting prediction/modification answers still work offline, with the
  missing runtime named. Installed deterministic playgrounds keep working with no network
  (AC-15).
- **Accessibility as a requirement, not a polish item.** Every visual step has a
  screen-reader text equivalent, every action is keyboard-operable, state is never
  conveyed by colour alone, and a keyboard-only run through navigate/modify/reset reaches
  the same meaningful feedback as a pointer run (AC-23). Motion respects reduced-motion
  settings; no model is required for the accessible alternative.

Out of scope (later changes): code (this is a spec-only change); the primitive/instance/
assistance contracts (`learning-primitives-and-progress`), the PRIMM protocol and scales
(`learning-scales-and-comprehension`), the pack envelope and lock (R-Q01), trust admission
and the sandbox floor (`pack-trust-boundaries`), rubric levels
(`learning-assessment-portfolio`) — all referenced, never restated; concrete playground
*content* (reference packs per domain are follow-on content tasks); Group B/C/D runtimes
(OA-33 groups are settled by R-Q08B — Group B detect-only, Group C sandbox-only, Group D
refused); real sandbox-backed tools behind a playground (EDU-03 "real tools later" — the
browser runtime is the first step, host-sandboxed execution stays the lab contract);
registry/hosting/signing and content licences (OA-29..OA-32, OA-34..OA-36, left open).

## Capabilities

### New Capabilities

- None. This change extends the capability created by the unarchived `learning-paths`
  change, following the precedent of `learning-primitives-and-progress`,
  `learning-assessment-portfolio`, `learning-scales-and-comprehension` and
  `learning-debug-and-failure-labs`.

### Modified Capabilities

- `learning-paths`: adds interactive visual playground behaviour (deterministic step /
  predict / modify / reset / observe over authored simulations, seeded replay, browser
  runtime packs under OA-33 Group A with no-network default, offline-first text fallback,
  keyboard and screen-reader accessibility, host-reviewed checking only) as ADDED
  requirements. It does not restate or change the mission-engine, primitive/instance,
  PRIMM/scale, pack, trust or assessment requirements of its predecessors.

## Impact

- **Code (later apply, not this spec):** playground behaviour in the existing learning
  runtime (`packages/devweft/src/learning/`) and the Web UI Learn area
  (`packages/web/`), reusing the instance/evidence surface of
  `learning-primitives-and-progress`, the EvidenceStore (ADR-026) and `models.eligible()`
  (ADR-021) only for optional eligible mentor steps. The playground runs in a sandboxed
  iframe on a dedicated loopback route with its own CSP; the `web-ui` strict CSP on the
  main UI (ADR-019) is unchanged and is not inherited by the frame. This change creates
  no code.
- **No new dependency added by this spec** (ADR-028): playground bodies are JSON (the
  R-Q01 `pack.json` decision; no YAML), and the only third-party runtimes are OA-33
  Group A (Pyodide, Blockly, JupyterLite) delivered as optional packs fetched only when a
  profile needs them, each passing the R-N19 licence gate
  (`docs/research/evidence/oa33-learning-tools-2026-12-15/`:
  Pyodide MPL-2.0, Blockly Apache-2.0, JupyterLite BSD-3-Clause, all allowlisted; no
  `EXCEPTIONS.json` entry needed). This spec itself fetches and installs nothing.
  Groups B, C and D stay out of scope here.
- **No network, no paid services, no publishing** (ADR-021, ADR-035): deterministic
  playgrounds run offline; browser runtimes are self-hosted (SHA-256-verified, no CDN at
  runtime) with no telemetry and no runtime network calls — `connect-src 'none'` on the
  frame route; model steps are eligible-only, labelled and never required. A sandboxed
  iframe is not claimed as isolation — host validators re-run submitted code at L2, and
  browser output the host did not reproduce stays self-reported.

## Traceability

- **PRD:** DW-026 (interactive learning paths — extended with the playground layer), DW-025
  (host-reviewed operations and capability-based activation for validators/runtimes),
  DW-022 (audit trail for playground evidence), DW-023 (cost/privacy fences: no paid
  calls, no third-party learner-code handling, no telemetry), DW-021 (accessibility and
  assistance levels).
- **ADRs:** ADR-013 (modular reuse — one engine, existing ports), ADR-017 (durable Store
  for instance/attempt records), ADR-019 (strict CSP on the main Web UI, unchanged; the
  playground frame carries its own CSP on a dedicated route and does not inherit it),
  ADR-021 (free-only eligibility; unknown = paid), ADR-022 (worker isolation; sandbox
  floor inherited for any host-side execution, including validator L2 re-runs), ADR-023
  (cross-platform behaviour named in design), ADR-026 (evidence artefacts), ADR-028 (no
  unreviewed dependency; licence gate), ADR-035 (no telemetry, no unconfigured network
  calls), ADR-041 (Learn area presentation).
- **Brief:** §7 (playground primitive, instance lifecycle), §8 EDU-03, EDU-06 and §8.2
  (playground/lab catalogue; browser interpreters are optional adapters, a browser
  sandbox alone is not a guarantee of isolation); acceptance ids AC-15 (offline
  deterministic activity), AC-19 (admission/isolation), AC-20 (quota pause, deterministic
  continuation), AC-22 (prediction before run), AC-23 (keyboard-only visual playground
  with accessible alternative, no mandatory model).
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** minimum end-to-end acceptance
  (evidence-checked completion); student preset first run (learning layer on).

## Sequencing and approvals

- **Sequence:** specify now; implement after `learning-primitives-and-progress` and
  `learning-paths` are implemented (Phase Q sequencing in
  `docs/planning/LEARNING-EXPANSION-PLAN.md` §3a). Archive order, with the siblings:
  `learning-paths`, then `learning-primitives-and-progress`, then
  `learning-assessment-portfolio`, then `learning-scales-and-comprehension`, then
  `learning-debug-and-failure-labs`, then this change, so the composed living spec
  validates.
- **Owner:** no approval is required for this spec-only change; OA-33 was decided
  2026-12-14 (Group A approved as optional packs; licences verified in R-N19). This spec
  adds no dependency and fetches nothing. OA-29..OA-32 and OA-34..OA-36 stay open and
  gate only the later builds named in design.md (registry/hosting/signing, archive
  container, budgets, content licences).
