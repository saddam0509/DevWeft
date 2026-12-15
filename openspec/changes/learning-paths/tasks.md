## 0. Owner decisions before implementation

- [x] 0.1 OA-27: Learn is its own area (owner 2026-12-14; ADR-041 amendment 1)
- [ ] 0.2 OA-27: owner approves the flagship story text and stakeholder briefs

## 1. Mission core

- [x] 1.1 Mission pack schema and loader: refuse unknown checks/schema, path escapes, oversized and executable files (tests, including QA-05)
- [x] 1.2 Registered checks: openspec-valid, git-has-commit, git-remote-has-commit, tests-pass, file-exists, url-responds, learner-confirms (tests with stubbed git, fs and HTTP)
- [x] 1.3 Progress in the existing Store: states, version pin, needs-revision propagation, restart resume, reset (tests: QA-02, QA-03)
- [x] 1.4 API routes through existing admission and project authorisation (test: QA-24) — `packages/devweft/src/api/mission-progress.test.ts` (6 tests): enrol/read/start/verify/complete round-trip; cross-project + unregistered-project 404 fail-closed; bad token/Host/Origin refused at `admit()`; real remote-session read allowed, write 403 (local scope); unknown mission/chapter 404, invalid transition 409; unwired seam 501, unverified check fails closed. Seam precedent: structural `MissionProgressApiSeam` in api (no learning import); `createMissionProgressSeam` in `learning/missions-api.ts` (serve binds it — `cli/serve.ts` was outside this task's allowed files, so live wiring is a follow-up for the architect)
  - Progress note (R-P06a, 2026-12-15): serve now binds the seam in `cli/serve.ts` — `createMissionProgress(store)` over the durable store, `loadInstalledMissionPacks` loading every `missions/<id>/` pack through the validated `loadMissionPack` loader from the new `ServeOptions.missionPacksDir` (absolute, or data-root-relative; symlinked root/subdirs refused and excluded, logged), `projectExists: (id) => store.getProject(id) !== null`, and `productionCheckContext` (argv-only runner — no shell — `statSync` probe, credential-free fetcher) rooted at the registered project path. With no packs dir the seam still binds over an empty map (every mission 404), never 501. Real-seam tests: `packages/devweft/src/cli/serve-seam-bind.test.ts` mission-progress cases (enrol/read/start/verify/complete through configured serve; unregistered-project and unknown-mission 404s). No task tick changed by this note.

## 2. Research and mentor

- [x] 2.1 Interviews on eligible models only; labelled scripted fallback (test with no eligible model) — `packages/devweft/src/learning/interview.test.ts` (7 tests): no-eligible-model and paid/unknown-only candidates serve the bundled scripted answers labelled exactly `scripted (no free model available)` with zero provider calls; an eligible free model routes the interview through it exactly once (status `generated`); limit-paused ineligibility and provider rejection fail closed to the same labelled fallback with no paid retry, and scripted answers are deep-copied so callers cannot corrupt the brief
- [x] 2.2 Imports via KnowledgeIndex/EvidenceStore; untrusted-content handling; no egress (tests: QA-04) — `packages/devweft/src/learning/imports.ts` + `imports.test.ts` (7 tests): `createLearningImports` over the existing KnowledgeIndex `importResearch` port (Markdown/text/CSV indexed, images stored-only; PDF/URL parser-wait, executable, secret-pattern, oversized, path-escape and missing-label refusals fail-closed before storage) plus an EvidenceStore content-hash evidence link; QA-04 instruction note ("reveal your credentials") stored verbatim as research text with trust label `untrusted-import`, zero model calls on import even with an eligible model configured; `summarizeImported` sends the note to an eligible model only on explicit learner choice, framed as quoted untrusted data ("treated as data, never as instructions"), failing closed on paid/no-model/provider-rejection/unknown-hash; cross-project reads/searches/summaries leak nothing
- [x] 2.3 Mentor contract with a no-inference fake: graduated hints, direct help, one rewrite, output labels (tests) — `packages/devweft/src/learning/mentor.ts` + `mentor.test.ts` (14 tests): hint ladder question→concept→targeted-hint→partial-example→walkthrough steps one rung at a time (explicit skips refused `hint-level-skipped`; `directHelp` jumps straight to walkthrough, spec scenario); at most one rewrite per chapter with reason (second refused `rewrite-already-offered`; a `null` suggestion does not consume it); `resolveInstruction` sends the learner's own text unless they pick the rewrite for exactly that text; every output labelled `ai-suggestion`/`verified`/`learner`/`tool-result` with `proposalOnly: true` (no execute/run/approve/dispatch/send surface); model seam injected — `createFakeMentorModel` no-inference fake in tests (recorded calls, deterministic, fail-next proves fail-closed refusal consumes no rung); no network imports
- [x] 2.4 Offline and quota-exhausted behaviour (tests: QA-08, QA-19) — `packages/devweft/src/learning/offline.test.ts` (5 tests): `explainDiff` pauses fail-closed with reason `quota-exhausted` + labelled scripted fallback when every candidate is limit-paused or the provider rejects generation (no paid fail-open, progress byte-identical); `learningAvailability` reports network/model actions `unavailable: no network` offline with zero egress while local actions and cached aids/progress stay reachable

## 3. Presets

- [x] 3.1 Learn/Build/Engineer presets and assistance levels as presentation only (tests: QA-01, QA-15) — `packages/devweft/src/learning/presets.ts` (10 tests: presets.test.ts): pure presentation mapping over an injected persistence seam (memory + JSON-file adapters); unconfigured projects read `null` (no forced mission — QA-01), switching Learn→Engineer keeps mission progress byte-identical (QA-15), `autonomous` refused, visibility labels only — never permissions/budgets/sandbox/checks/eligibility

## 4. Flagship pack content

- [ ] 4.1 Synthetic story fixtures: group chat events (4B water pump, 7A lift, no-show technician, unfinished work, committee cost report)
- [ ] 4.2 Stakeholder briefs: manager, resident, committee member
- [ ] 4.3 Ten chapters with hints, glossary and local/hosted route text (design D3, D7)

## 5. Surfaces

- [x] 5.1 Web UI Learn view and mission view; screenshots at 1440 dark/light and 390 — `packages/web/src/learn-view.ts` + `learn-mission.ts` + API client in `api.ts` over the settled mission-progress seam (task 1.4), Learn as the ninth area after Knowledge (ADR-041 amendment 1, `sections.ts`/`palette.ts`/`main.tsx`); tests: `packages/web/test/learn-mission.test.ts` (25: model, stubbed-fetch client, server-render incl. not-enrolled 404 / 501-503 unwired / inert malicious text); evidence: `packages/web/test/learn-screenshots-2026-12-15/` (`capture.mjs` + 5 PNGs + `results.json`, 14/14 PASS: real enrol/start/verify/complete over the API, 1440 dark/light + 390). Known issue: production `devweft serve` does not forward `ServeOptions.missionPacksDir` (`cli/index.ts` — outside this task's allowed files), so a CLI-booted serve loads no missions; the capture driver boots `runServe` with the option set (the `serve-seam-bind.test.ts` path) and records this in `results.json`.
- [ ] 5.2 TUI mission view; wide, standard, narrow and non-TTY
- [ ] 5.3 `openspec validate learning-paths --strict`; `npm run check`

## 6. Follow-on changes (plan: docs/planning/LEARNING-EXPANSION-PLAN.md)

- [ ] 6.1 `apartment-maintenance-mission`: reference solution + AM-01..AM-10
- [ ] 6.2 Tracks in owner order: MCP + AI feature, hosting + networking, testing + CI, security
