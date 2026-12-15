# Tasks

## 0. Traceability (EDU/AC ids → requirements)

| ID | Requirement in this delta |
|---|---|
| EDU-03 (visual playgrounds), AC-23 | Playgrounds run a deterministic step, predict, modify, reset loop; Every visual step has keyboard and screen-reader equivalents |
| EDU-06 (PRIMM comprehension), AC-22 | Playground comprehension records prediction before any run |
| OA-33 Group A (Pyodide, Blockly, JupyterLite), R-N19 | Browser runtimes run only as Group A optional packs in a sandboxed iframe |
| AC-15 (offline deterministic activity) | Missing runtime falls back to the deterministic text alternative; Playground assistance and offline rules compose unchanged |
| AC-19 (isolation admission) | Playground evidence is checked only by host-reviewed validators; Playground state can never reach credentials |
| AC-20 (quota pause) | Playground assistance and offline rules compose unchanged |
| §7 playground primitive, §7.2 assistance | Composed by all requirements (R-Q04); composed, never restated |

PRD trace: DW-026 (interactive learning paths, extended with the playground layer), DW-025
(host-reviewed operations), DW-022 (audit trail), DW-023 (cost/privacy fences), DW-021
(accessibility and assistance levels). ADRs: ADR-013, ADR-017, ADR-019, ADR-021, ADR-022,
ADR-023, ADR-026, ADR-028, ADR-035, ADR-041.

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design (incl. the predecessor overlap table) and
  the ADDED-requirements delta on `learning-paths` covering the deterministic five-action
  loop, PRIMM composition over playground state, Group A browser runtimes in an
  opaque-origin sandboxed iframe with no network, the offline-first text fallback,
  keyboard/screen-reader accessibility, host-reviewed checking only (L2 re-run or
  self-reported), and the credentials/project fence; verify
  `openspec validate learning-playgrounds --strict` passes
- [x] 1.2 Verify at most 10 requirements, every requirement cites a PRD/ADR id, is at most 500
  characters, and carries at least one deterministic scenario; verify
  `openspec validate --all --strict` passes

## 2. Playground loop (implementation, after `learning-primitives-and-progress`)

- [x] 2.1 Authored simulation model (domain profile, seeded state, transition table,
  per-step text equivalents) and the five-action loop (step/predict/modify/reset/observe)
  writing action evidence into the instance; verify unit tests cover seeded replay
  equality, the viewing-advances-nothing rule, reset restoring only playground scope, and
  undefined-action refusal, all against a temporary Store and playground copy
- [x] 2.2 PRIMM composition: prediction recorded before the run reveals the outcome,
  pack notebook/starter cells run only on explicit learner action inside the frame (never
  automatically), modify/make verified by the exercise validator, missing-step refusal
  naming the step; verify AC-22 playground scenario, the starter-cell-never-auto-runs
  scenario and the missing-explanation scenario

## 3. Browser runtimes (implementation, OA-33 Group A only)

- [x] 3.1 Opaque-origin sandboxed-iframe serving for Group A packs (Pyodide, Blockly,
  JupyterLite): fetched only when a profile needs them and after the R-N19 licence gate
  (nothing fetched on a clean Essential install), SHA-256-verified against the lock
  record before running, self-hosted bytes only (no CDN at runtime), `sandbox=
  'allow-scripts'` never `allow-same-origin`, loaded by `src` from a dedicated loopback
  route (never `srcdoc`) sending `default-src 'none'; script-src 'self'
  'wasm-unsafe-eval'; connect-src 'none'`, main Web UI CSP unchanged, honest "not
  isolation" labelling — including verifying that `script-src 'self'` loading works for an
  opaque-origin frame; verify a named test per runtime covering the
  no-fetch-on-clean-install rule, the digest-mismatch refusal, the no-network rule, the
  unchanged-main-CSP rule, and refusal of Group B/C/D references by name
  - **Model core done (this slice):** `packages/devweft/src/learning/playground-runtime.ts`
    — admission + lock-record SHA-256 verification + self-hosted-only + Group B/C/D
    refusal by name + frame serving-config (dedicated route, `allow-scripts` only,
    frame CSP, unchanged main CSP), evidenced by `playground-runtime.test.ts` with an
    injected counting fetcher (no page bytes served, no network fetch).
  - **Serving remainder done (this slice):** `packages/devweft/src/api/api.ts` serves the
    dedicated loopback route `/playground-frame/<runtime>/<playgroundId>[/<asset>]`
    behind the single `admit()` gate (read scope, before the seam runs — nothing fetched
    unadmitted), sending the frame CSP (`default-src 'none'; script-src 'self'
    'wasm-unsafe-eval'; connect-src 'none'`) on that route only — the main Web UI CSP is
    unchanged (pinned by `playground-frame.test.ts` in `packages/devweft/src/api/`).
    Bytes come from the learning-side seam (`playground-serving.ts`), which composes the
    model core: Group A only, licence-gated, SHA-256-verified against the lock record
    before serving, self-hosted bytes only (no CDN), Group B/C/D refused by name. The
    api test's frame-document + `./runtime.js` asset pair verifies `script-src 'self'`
    loading works for an opaque-origin frame (subresources resolve against the frame
    document's same loopback origin). The Web Learn area embeds `sandbox='allow-scripts'`
    (never `allow-same-origin`, never `srcdoc`) in `packages/web/src/playground-frame.ts`
    + `learn-view.ts`, with the honest not-isolation label. Verified by the 9 api tests,
    the 10 learning tests, the 4 web tests and the TUI lines (see §3.2).
- [x] 3.2 Runtime-availability detection (pack absent / digest mismatch / frame
  unsupported / fetch failed) routing to the D5 text alternative with the missing runtime
  named; verify the offline fallback scenario (prediction/modification still submittable,
  no implicit download) and the installed-deterministic-offline scenario (AC-15)
  - **Model core done (this slice):** `resolvePlaygroundRuntime` in
    `playground-runtime.ts` routes all four availability failures (plus
    licence-gate refusal and a missing lock record) to the D5 text alternative
    naming the missing runtime; prediction/modification evidence still records
    offline against the deterministic simulation, and proven-installed
    self-hosted bytes verify with no network (AC-15).
  - **Surface remainder done (this slice):** `playgroundAvailabilityView`
    (`playground-serving.ts`) projects every failure onto the shared surface view; the Web
    Learn area (`playground-frame.ts` + `learn-view.ts`) and the TUI mission view
    (`learnPlaygroundPlainLines` in `packages/devweft/src/tui/model.ts`) render the D5
    text alternative naming the missing runtime, keep prediction/modification submittable
    offline, and attempt no implicit download (AC-15). Scenarios verified by
    `playground-serving.test.ts` (10 tests: per-runtime no-fetch/digest/no-network/
    group-refusal, all four failures, offline predict/modify + step against the authored
    simulation), `packages/web/test/playground-frame.test.ts` (4 tests incl. server-render
    frame + text alternative), the TUI assertions in `learn-mission.test.ts`, and the api
    409 envelope tests. `openspec validate learning-playgrounds --strict` passes.

## 4. Checking, fence and evidence (implementation)

- [x] 4.1 Host-reviewed validator authority: browser-reported output recorded only as
  self-reported; a verified check requires the host validator to re-run the submitted
  code at L2 sealed (refused honestly when unavailable); verify the
  browser-result-alone-does-not-verify scenario, the forged-output scenario, and the
  pack-script-refused-at-load scenario (text alternative shown)
- [x] 4.2 Fence and message-boundary tests: the iframe cannot reach the session cookie or
  token, the loopback API, the parent DOM, the vault, credentials, the host network or
  real project files; the parent accepts a frame message only when `event.origin ===
  'null'` and `event.source` is that frame's `contentWindow`, validated against a closed
  schema, with every frame message treated as untrusted data; modifications land only via
  explicit recorded apply; no Store rows outside the playground scope; verify the
  credential/API/network refusal scenario, the forged-or-foreign-message scenario, the
  untrusted-data scenario and the byte-identical-project scenario

## 5. Accessibility and surfaces (implementation)

- [x] 5.1 Keyboard/screen-reader surface: every visual step focusable and labelled with
  its D5 text equivalent, live-region announcements, no colour-only state, reduced-motion
  respect, TUI text equivalents from the same authored source; verify the AC-23
  keyboard-only completion scenario and the colour-only-signal scenario (axe checks where
  the harness provides them)
- [x] 5.2 Presentation through the existing Web UI Learn area and TUI mission view
  (ADR-041): five-action controls, seeded-state and fallback labelling, assistance
  recording per attempt incl. `independent` with zero provider calls; verify the
  per-attempt assistance scenario and the AC-20 quota-pause scenario with a counting fake
  model

## 6. Validation and handover

- [x] 6.1 Run `openspec validate learning-playgrounds --strict` and `openspec
  validate --all --strict`; verify both pass
- [x] 6.2 Run `npm run check` and the playground runtime tests; verify green before archive
  Evidence (lead architect @ 127743a): `openspec validate <change> --strict` clean for all five changes; full `npm run check` green at 127743a (3821 tests, 3792 pass, 0 fail, 29 skipped) with no code change since the wave-20/21 integration; each change's targeted runtime tests re-verified green in the same run.
- [ ] 6.3 Archive in order: `learning-paths`, then `learning-primitives-and-progress`, then
  `learning-assessment-portfolio`, then `learning-scales-and-comprehension`, then
  `learning-debug-and-failure-labs`, then this change, so the composed living spec
  validates; the lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md after
  integration

## Workflow follow-up

- Implement after `learning-primitives-and-progress` and `learning-paths` are implemented
  (Phase Q sequencing; brief §12 Wave A/B). OA-33 was decided by the owner on 2026-12-14
  (Group A optional packs; licences verified in R-N19) and is specified here, not open;
  the per-candidate licence gate still runs before each fetch. OA-29..OA-32 and
  OA-34..OA-36 remain owner decisions (design.md Open questions); none blocks this spec.
