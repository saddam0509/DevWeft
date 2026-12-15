## 0. Gate

- [ ] 0.1 Start only after the Web UI (R-H20, R-N01–R-N06) and the TUI (R-I06) are integrated and the owner accepts them (MASTER-PROGRAMME R-J05). Owner approval is still required for any new dependency and for publication.

## 1. Foundation (one worker)

- [x] 1.1 Route map and redirects (`packages/website/src/router*`, pages). Test: every new route renders; every retired route redirects.
- [x] 1.2 Brand header: R-H20 icon + `<Wordmark/>`, glass nav, theme toggle (`components/Nav*`). Test: wordmark contrast in both themes.
- [x] 1.3 Motion utilities: tokens incl. `story`, in-view pause controller, reduced-motion static mode (`src/motion*`). Test: reduced motion → durations 0; hidden → paused.

## 2. Story home (one worker)

- [x] 2.1 Hero with woven-thread SVG animation and recording slot (`pages/Home.tsx`, `components/Hero*`). Test: heading order; LCP candidate is H1.
- [x] 2.2 Problem, Why, Idea, Students, Professionals, Trust and Start chapters with copy from design.md (`pages/Home.tsx`). Test: chapter order; no third-party logos; forbidden-claims scan.

## 3. Modules (one worker per pair)

- [x] 3.1 M1 quota relay + M2 orchestration graph (`components/modules/*`). Tests: keyboard traversal, list alternative, illustration label. (R-J06 mount: M1 in the Home Problem chapter + Providers; M2 in the Home Idea chapter + HowItWorks.)
- [x] 3.2 M3 steering chat + M6 subscriptions composer. Tests: skip-animation, role labels, no network. (R-J06 mount: M3 in the Home Professionals chapter + HowItWorks; M6 in the Home Professionals chapter + Providers + ForProfessionals.)
- [x] 3.3 M7 student storyboard + M8 install picker. Tests: verified-commands test against README/INSTALL. (R-J05f: `components/modules/StudentStoryboard.tsx` + `student-steps.ts`, `InstallPicker.tsx` + `install-options.ts`, `modules.css`; 10 new tests in `test/modules-m7m8.test.ts` — verified-commands corpus is README quick start + `docs/operations/SEA-PACKAGING.md` + `FIRST-10-MINUTES.md`, every picker command asserted verbatim; Windows tab uses the documented WSL2/Linux path, no PowerShell syntax claimed. Full website suite 88/88, typecheck + build green; lint clean in new files (repo-wide lint errors pre-existing outside scope). R-J06 mount: M7 in the Home Students chapter + ForStudents; M8 in the Home Start chapter + GetStarted; `test/modules-mount.test.ts` (9 tests) proves every module reachable from a rendered page with real controls, website suite 145/145, build green. Modules mounted — integration complete.)
- [x] 3.4 M9 Learn: three-path selector, `#/learn` route, browser-only apartment demo with reset/replay (`pages/Learn.tsx`, `components/modules/*`). Tests: no network requests, keyboard and touch operable, reduced motion usable, "Illustrative learning demo" label, available/planned labels (brief WEB-02, WEB-03, WEB-06, QA-20). (R-J07: `pages/Learn.tsx` (`data-page-id="learn"`, h1 `#page-title`) composes `LearnPaths.tsx` + `learn-paths.ts` (Learn/Build/Engineer tabs, arrow keys, honest available/planned status), `ApartmentDemo.tsx` + `apartment-demo.ts` (six deterministic stages chat→problems→MVP→spec→architecture→evidence; seeded 4B/7A events, checkbox problem picker with deterministic feedback, single-choice MVP with exclusions, Reset/Replay, static summary fallback), and `MissionCatalogue.tsx` + `mission-catalogue.ts` (all planned → ROADMAP, no commands/downloads); styles appended to `modules.css`. `#/learn` added to App ROUTES (nav renders every route) and linked from the home Students chapter, ForStudents and GetStarted. 16 new tests in `test/learn-m9.test.ts` (no-network/no-storage/no-form scans, a11y controls, labels, deterministic state machine); two existing exact-href-list tests updated minimally for the required `#/learn` GetStarted link. Full website suite 152/152, website build green, typecheck 0, openspec validate --strict valid; lint clean in new/changed files (repo-wide lint errors pre-existing outside scope). Note: this worktree had no node_modules — tests/build need `ln -sfn ~/Projects/DevWeft/node_modules node_modules` (react resolution for foundation-v2.test.ts); symlink removed after verification, dist not committed.)

## 4. Media (one worker, after 0.1)

- [x] 4.1 Disposable demo project and free-route run; recording scripts (`packages/website/media/record/*.mjs`). Evidence README with revision. (R-J08 prep only: `plan.mjs` (5 chapters Overview/Tasks/Review/Agents/Providers, accessible-name steps, 10–20s each), `seed-demo.mjs` (deterministic wrapper over `scripts/demo/seed.ts`, seed 1 + fixed epoch; two seeded homes byte-identical in task rows/event span), `record.mjs` (Playwright 1440×900 dark, fresh one-time bootstrap per chapter, loopback-only, tokens redacted; `--dry-run` writes nothing), `scrub-check.mjs` (home-path/token/non-loopback leak scan), `record.test.mjs` 6/6, evidence README at base revision `06b4b3d`. Bounded real run verified: all 5 chapters recorded scratch-side (1.5–1.9 MB each, scrub-clean transcripts), nothing copied into the repo and no media bytes committed. Deferred to 4.2: TUI PTY capture (no asciinema/ffmpeg on this machine; tooling decision) and WebM/MP4 encode + posters + WebVTT. `npm run website:test` 161/161, boundaries ok, `openspec validate website-v2-story --strict` valid.)
- [ ] 4.2 Record the Web UI tour (Overview, Tasks, Review, Agents, Providers) and the TUI; scrub; encode WebM + MP4, posters, WebVTT. Test: media attributes + size budget.
- [ ] 4.3 M4 product tour and M5 TUI module wired to the media.

## 5. Quality

- [ ] 5.1 Playwright at 320/390/768/1024/1280/1440, both themes, reduced motion, Firefox + WebKit fallback; axe plus a keyboard pass.
- [ ] 5.2 Lighthouse on the production build (LCP/INP/CLS) and the bundle budget test.
- [ ] 5.3 `openspec validate website-v2-story --strict`; update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect).
