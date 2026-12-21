# Solution audit, 2026-12-21

Scope: product behaviour in the live Web UI (seeded demo, 42 tasks), the `website` branch, repository checks, status and OpenSpec documents. Reviewer: lead architect (AI). This is a sample-based audit, not a proof of correctness. Section "Not covered" lists what was not done.

## What was checked, and the result

| Check | Before | After this change |
|---|---|---|
| `npm run typecheck` | 0 errors | 0 errors |
| `npm run lint` | 1 error (`browse.test.ts:77`) | 0 errors |
| `npm run web:test` | 799 tests, 4 fail | 794 pass, 0 fail, 5 skipped |
| `npm run website:test` | 193 pass | 200 pass, 0 fail, 2 skipped |
| `npm run website:build` | ok | ok, JS 102.4 kB gzip |
| `node scripts/check-boundaries.ts` | 10 violations | 10 at first audit; **0 after change `module-boundary-and-paging-labels`** (F1) |
| `openspec validate --all --strict` | not run | 71 passed, 0 failed |
| `node scripts/secret-scan.ts` | not run | ok |
| `graphify update .` | not run | **not run**: `graphify` is not installed here |

## Findings, ranked

### High

- **F1. CI gate `npm run check` fails. RESOLVED (owner Q1: yes).** `check-boundaries.ts` reports 10 imports that skip a module's `index.ts` (ADR-029): `cli/serve.ts` → `ideation/seam.ts`; `cli/tui.ts` → `tui/{recovery,architecture,mouse-mode,mouse,model}.ts`; `ideation/seam.ts` → `api/api.ts`, `store/store.ts`; `ideation/ideation.test.ts` → `controller/harness.ts`. Fix: export the needed symbols from each module `index.ts` (or `pure.ts`) and import from there. Not changed here because it touches runtime wiring across five modules and needs its own OpenSpec change. **Owner question Q1.**
- **F2. The seeded demo contradicts itself in the Web UI. PARTLY RESOLVED (owner Q2: pages must say "14 of 42").** The pager now reads "N of TOTAL items" when a page holds part of a list. The Tasks list counts one project and Overview counts all projects; that gap stays and is a follow-up (a cross-project total in the Tasks header). Overview says 42 tasks (10 verified), Tasks shows "All 14" and 14 rows; Approvals shows 1 awaiting review while Overview says 5. Either the lists are paged/limited without saying so, or the counters and the lists read different sources. Needs a reproduction on a real project before it is called a product bug (seed data is synthetic). **Q2.**
- **F3. Providers page contradicts itself.** All four gateways read "Not reachable" while Overview lists demo-free, demo-quota and demo-standby as "signed in", and the same page says "No providers or agents are registered yet". Overview also says "No working model setup yet" on a project with signed-in providers. Likely a seed artefact (no network in the capture sandbox) but the wording gives a user no way to tell. Suggest one status model shared by both pages.

### Medium

- **F4. Overview layout defects.** The "Integrated today" strip overlaps its labels and values ("Oldest review5.6d5 waiting"); the 14-day trend renders as a plain text list of dates; the Dependency flow shows three unconnected buttons (Plan, Implement, Review) with no arrows. These weaken the page that every visitor sees first.
- **F5. Stale tests (fixed).** Two asserted the old button text "Register project" (UI now says "Open / register project"). Two assumed Projects is a single-tab area; `idea` ("Idea & Spec") joined it. The R-H19 rule "no tab repeats its area name" now has one documented exception (Projects / Projects) in the test. Decide whether to rename the first tab instead. **Q3.**
- **F6. Lint error that hid a test bug (fixed).** `'C:\Users\tester'` was parsed as a tab plus `U`, so the Windows-home test never used a Windows path. Escaped. A second test in the same file asserted a Windows path through the host `basename`, which fails on Linux; it now runs on Windows only.
- **F7. `#/architecture` duplicates `#/how-it-works`** (same h1 and content). Pick one URL and redirect the other.
- **F8. Home page is about 14,000 px tall with no video.** Long scroll on mobile; the orchestration graph overlaps nodes at 390 px width. Not changed here.
- **F9. Hash routing only.** No server-side routes, no per-page titles for search or sharing. Acceptable for 0.1; note for later.

### Low / process

- **F10. `offline-model-integration` has no delta spec**, so `openspec validate` passes with nothing to merge. Confirm it is design-only or add the delta.
- **F11. Open tasks that need the owner:** architect-tiers 10.5/10.6; parallel-worker-guard 6.6 and store-recovery 6.3 (Windows/macOS runs); web-tui-ux-polish 3.2 (Playwright visual check); pack-storage-lifecycle 3.2 (deferred, OA-32); website-v2-story 0.1 (owner acceptance) and 4.2 (skipped for 0.1, OA-9).
- **F12. Learn page** shows "missing locally" on every pack until enrolment. Correct, but a first-time viewer reads it as broken. The site caption now says so.
- **F13. Activity page** was not reviewed visually.

## Website: gaps found and what changed

| Gap | Change |
|---|---|
| Screenshots came from an empty demo, but alt text and captions described ten agent-run tasks | Eight screenshots recaptured on a seeded 42-task demo; alt text and captions rewritten and labelled "seeded demo, synthetic tasks" |
| No motion with real content (tour video skipped, OA-9) | New guided walkthrough, three tours of five steps each, ring + cursor + caption over the real images; home chapter and Product tour page |
| Walkthrough must be safe | Pauses off-screen and in hidden tabs; stops at the end; no autoplay under reduced motion; 44 px controls; no new dependency, no network |
| `mission-progress` capture unchanged | Enrolling needs a model call, which hangs in this sandbox. Still the real 2026-12-16 capture. |

Test coverage added: `packages/website/test/guided-walkthrough.test.ts` (7 tests). OpenSpec change: `website-guided-walkthroughs`, strict-valid.

## Not covered

- The ring positions were measured from the live UI and checked in the preview at desktop (1440) and 390 px widths by DOM size, plus two screenshots the owner returned. I did not view every step of all three tours; task-detail and setup rectangles are estimates. Please click through them once. **Q4.**
- No browser run on Windows or macOS, no Safari or Firefox.
- `packages/devweft` was audited through its test, lint, typecheck and boundary results and the UI behaviour above, not by reading every module. No security review of the sandbox or token code beyond what earlier phases recorded.
- Graphify was not refreshed (tool missing). Run `graphify update .` on a machine that has it.

## Questions for the owner

1. **Q1.** Open a change to fix the 10 boundary violations (my recommendation, small, mechanical), or relax the rule for `cli/` (my recommendation against)?
2. **Q2.** Should the Tasks list show all 42 tasks by default? If paging is intended, it must say "14 of 42".
3. **Q3.** Rename the Projects tab (e.g. "All projects") so R-H19 holds without an exception?
4. **Q4.** Read the walkthrough captions in a real browser and say which wording to change (task 3.3 of the change).
5. **Q5.** Do you want the recorded video tour (4.2) later, and who approves the encoding tool?

## Owner answers (2026-12-21) and what was done

1. **Q1 Boundaries: yes.** Done in change `module-boundary-and-paging-labels`. `check-boundaries.ts` exits 0.
2. **Q2 Paging: say "14 of 42".** Pager label now "25 of 42 items" on a partial page. Not done: a cross-project total in the Tasks header.
3. **Q3 Rename the Projects tab: yes.** The first tab is now "All projects". The R-H19 test exception is removed.
4. **Q4 Captions: keep as they are.** Task 3.3 of `website-guided-walkthroughs` stays open until the owner reads them in a browser.
5. **Q5 Video tour: skip for now.** No recording tool is available. website-v2-story 4.2 stays skipped.
