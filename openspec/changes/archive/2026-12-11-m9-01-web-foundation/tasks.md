## 1. OpenSpec and dependencies

- [x] 1.1 OpenSpec change `m9-01-web-foundation` (proposal, design, delta spec for `web-ui`, tasks); `openspec validate m9-01-web-foundation --strict` green.
- [x] 1.2 Exact-pinned deps in `packages/web/package.json`: `motion` 15.0.2 (MIT), `lucide-react` 1.89.0 (ISC). `@radix-ui/react-dialog` was removed during implementation: its `react-remove-scroll` chain bundles `tslib` (0BSD), outside the ADR-028 allowlist, and licence exceptions are owner-recorded only — see design.md D5. `npm run web:build` records bundled packages; notices regenerated; `node scripts/release.ts check` ok (re-verified at 7.2).

## 2. Design tokens and theme (tests first)

- [x] 2.1 `test/tokens-contrast.test.ts` + `src/tokens-contrast.ts`: WCAG luminance ratios over the token pairs (text/muted/state/accent/focus) asserting AA (≥4.5 text, ≥3 non-text). RED before tokens exist.
- [x] 2.2 `src/tokens.css`: semantic custom properties — dark indigo-night base (`#0B0D1A` range), light theme, aurora accent stops, glass surfaces, hairline borders, 8 px grid spacing, state tokens (running/review/failed/done + tints), focus ring; `[data-theme]` switching; tabular numerals. `src/styles.css` consumes tokens (existing classes preserved).
- [x] 2.3 Theme toggle hook (`src/theme.ts`): `data-theme` on `<html>`, `localStorage` persistence, `prefers-color-scheme` seeding; `test/theme.test.ts` for the pure preference-resolution logic.

## 3. App shell

- [x] 3.1 `src/shell.tsx` + CSS: collapsible sidebar (12 sections, icon rail, persisted), topbar (project switcher, connection pill, theme toggle, palette trigger), bottom bar ≤720 px, skeleton loaders, toast stack. Landmarks: header/nav/main retained.
- [x] 3.2 `src/palette.ts` (pure result-building + filter) and `test/palette.test.ts`; hand-rolled modal palette component with Ctrl/Cmd-K, roving listbox keyboard model, task search over loaded summaries, theme/retry actions (radix dropped — see D5/1.2).
- [x] 3.3 Placeholder view for Providers/Roles/Vault/Recipes/Settings bound to contract fixtures (`src/fixtures.ts` from UX-API-CONTRACTS.md shapes), inert text, "coming next" banner.

## 4. Motion

- [x] 4.1 `src/motion.ts`: spring/transition presets (navigation ≤400 ms), staggered entry, `useReducedMotion`-backed guard, animated counter helper (final value when reduced). `test/motion.test.ts`: duration budget + reduced-motion mapping (pure parts).
- [x] 4.2 `@media (prefers-reduced-motion: reduce)` rules in CSS zeroing transitions/animations (threads freeze, skeletons static).

## 5. Dashboard

- [x] 5.1 `test/dashboard.test.ts` + `src/dashboard.ts`: `loadDashboard()` feature-detects `GET /v1/dashboard` (404/network-with-no-data → fixture + banner flag; 200 → live; other → classified failure). Fixture matches the contract shape.
- [x] 5.2 Dashboard view: agent cards with animated SVG threads (dash flows while running, settles when stopped; frozen under reduced motion), task board by state with layout-animated moves, provider health, free vs paid runs, recent escalations; never colour-only (icon + label per state).

## 6. Rebuild the six views on the shell

- [x] 6.1 Tasks (+detail, diff viewer) restyled on tokens/shell; behaviour unchanged (existing tests green).
- [x] 6.2 Logs restyled; virtualisation, chunk spacers, SSE batching, scroll-preservation unchanged.
- [x] 6.3 Approvals and Skills restyled; scope gates and confirm-then-one-POST unchanged; diff summaries retained.
- [x] 6.4 Plugins view restyled (`.ts` JSX-free module retained); `canDecidePlugins`, full-network ack, single-flight guard unchanged.
- [x] 6.5 About restyled; licence table becomes cards on narrow screens.
- [x] 6.6 Toasts wired to existing notice states without changing live-region text; skeletons replace bare loading paragraphs where equivalent.

## 7. Evidence and gates

- [x] 7.1 Playwright screenshots: every view at 390 px and 1440 px, dark and light, in `docs/research/evidence/ui-m9-01/` (60 PNGs + README + manifest; Chromium 1255 present, localhost fixture server with the real 404 dashboard feature-detect).
- [x] 7.2 Gates green: `npx tsc --noEmit -p .` 0 errors; `npm run web:test` 92/92; `npm run web:build` ok; `npm run lint` ok; `node scripts/release.ts check` ok (54 components); `openspec validate m9-01-web-foundation --strict` valid. `npm run check` (incl. `CI=true`): 1632 tests, 1609 pass, 22 skipped, 1 fail — `packages/devweft/src/cli/project-e2e.test.ts` runbook test, verified failing identically on the pristine base `9fb379b` (pre-existing environment issue, untouched by this change). Tests stay install-free: package imports live only in `.tsx` views; new tests import pure relative modules.

## 8. Correction 1 — premium visual pass (architect correction)

- [x] 8.1 Threads: measured SVG overlay joining each live agent card to its own board card in the Running/Review column (`src/threads.ts` + `dashboard-view.tsx`): `ResizeObserver` + scroll/resize recompute, cubic bezier agent bottom-centre → board top-centre, dash flow while running, hidden when either end is not visible (phones), never an unconnected line. Pinned by `test/threads.test.ts`.
- [x] 8.2 Phone bottom bar: `position: fixed; bottom: 0` with safe-area inset and padded main content; five primary items (dashboard/tasks/logs/approvals/skills) plus a More sheet (`src/bottom-bar.ts`, `src/sections.ts` `BOTTOM_BAR_PRIMARY`/`BOTTOM_BAR_REST`).
- [x] 8.3 Tasks view rebuilt: desktop table (id, title, state chip, model, role, attempt, relative age) with state filter chips carrying counts and search (`src/tasks-view.ts` + `src/tasks-model.ts`); row click opens a right-side sheet with lifecycle timeline, diff, evidence and actions (`src/tasks-sheet.tsx` — focus trapped, Escape closes, focus restored); phone cards via CSS table→card restyle. Model/role render honest "unknown" (task API carries neither field yet).
- [x] 8.4 Premium surfaces: indigo-night base + two blurred low-opacity aurora blobs (60 s drift, static under reduced motion); glass panels (~4% white dark / frosted white light, 16 px blur, hairline, soft shadow, top-edge highlight); near-opaque `--glass-bar` frost for topbar/bottom bar so nav text stays legible over scrolling content; no boxes-in-boxes; page title 28/600, small uppercase section labels, stat numbers 32/600 tabular with tween (`src/primitives.tsx`).
- [x] 8.5 Dashboard: stat tiles (tinted icon circle, big number, label, sparkline), live agent card grid (min 280 px; glyph avatar, task id/title, model + role chips, ticking elapsed timer, attempt, shimmer while running), board columns with count chips, Done latest 5 + "128 total · view all".
- [x] 8.6 Header: gradient brand line removed; project field is a dropdown switcher listing `GET /v1/projects` with "Add project…" (`src/project-switcher.ts` + `src/projects.ts`); search button shows ⌘K hint; compact phone header (logo, switcher, overflow menu) with direct-child hiding so overflow controls stay visible.
- [x] 8.7 Relative times everywhere with absolute stamp in tooltip, no raw ISO (`src/time.ts` + `RelativeTime`); micro-interactions (hover lift 2 px, focus rings, press scale 0.98, toast slide-in, sidebar width animation) all gated by `prefers-reduced-motion`; empty states with icon + sentence + action where applies.
- [x] 8.8 Kept green: strict CSP (no inline styles beyond allowed), licence gate (Radix still refused — `tslib` 0BSD outside ADR-028 allowlist; hand-rolled dialog/dropdown/shell keep the same WCAG behaviour, design D5), cookie bootstrap, SSE, accessibility (glass + glass-bar AA pairs in `tokens-contrast.ts`, keyboard sheet/dropdown).
- [x] 8.9 Tests: `test/threads.test.ts` (only connected pairs drawn), `test/time.test.ts` (relative formatting), `test/tasks-model.test.ts` (filter/search/chips), `test/tasks-view.test.ts` (table + sheet rendering), `test/projects.test.ts`, `test/ui-premium.test.ts` (bottom bar fixed class, glass tokens, aurora, switcher menu) — 133/133 web tests pass.
- [x] 8.10 Evidence re-shot: `docs/research/evidence/ui-m9-01/` — every section at 390 + 1440, dark + light, incl. `task-sheet-*` open, command palette, plugin detail (61 PNGs + README + manifest); plus real-data `tasks-real-1440-dark.png` from live `devweft serve` (scratch `DEVWEFT_HOME`, project `alpha2`, two planned tasks; bootstrap token never recorded).

## 9. Correction 2 — architect review fixes

- [x] 9.1 Horizontal overflow (blocking): Playwright probe measured `scrollWidth == innerWidth + 32` at 1440/1024/390 — root cause was content-box `.shell-main { width: 100%; padding: 16px }` (no global `box-sizing`). Fixed with global `*, *::before, *::after { box-sizing: border-box }`, main track `auto minmax(0, 1fr)`, `min-width: 0` on `.shell-main`; probe now reports `scrollWidth == innerWidth` at 1440/1024/390. CSS-shape assertion pinned in `test/ui-premium.test.ts`.
- [x] 9.2 Threads cross text: at rest no line is drawn — each pair carries a small matching colour dot (`pairDotIndex` in `src/threads.ts`, `.thread-dot-0..5`); the single thread draws only for the hovered/focused pair, routed orthogonally through the lane between the Live agents panel and the board (verticals through panel padding only, horizontal run on the lane, rounded quadratic corners), both cards highlighted (`.is-linked`). Reduced-motion and visible-ends rules kept; `test/threads.test.ts` updated (no focus → no path, lane routing, dot determinism).
- [x] 9.3 Unknown model/role: muted `—` without a chip (tooltip "not assigned yet"; sr text in the sheet) in the Tasks table and the sheet facts row (`src/tasks-view.ts` `cellFor`/`factFor`); where the task's events include an `attempt-launched` owner, that owner is shown as the model in the sheet (`modelFromEvents`/`taskModel(task, events)` in `src/tasks-model.ts`, latest launch wins, malformed payloads ignored). Pinned in `test/tasks-model.test.ts` + `test/tasks-view.test.ts`.
- [x] 9.4 Diff lines: added lines green tint + green text, removed lines red tint + red text, `+`/`−` gutter bold via `::first-letter`, both themes (`--state-done(-tint)` / `--state-failed(-tint)`); AA pairs "diff added text on added tint" / "diff removed text on removed tint" added to `src/tokens-contrast.ts`; CSS pinned in `test/ui-premium.test.ts`.
- [x] 9.5 Evidence re-shot: full set re-captured (62 fixture shots incl. new `dashboard-thread-hover-1440-{dark,light}.png` proving the lane-routed thread, plus `tasks-real-1440-dark.png` from live `devweft serve`); 63 PNGs + README + manifest (manifest == disk). Gates: typecheck 0, web:test 142/142, web:build ok, lint clean.

## 10. Correction 3 — first-run project selection + contextual empty states

- [x] 10.1 Project selection resolves against the registry: `resolveProjectSelection` in `src/projects.ts` — remembered project (localStorage `devweft-project`) while still registered, else the first registered project from `GET /v1/projects`, else `''`; an `AppShell` effect re-checks whenever the registry (re)loads, so an unregistered id is never selected. `App` seeds from storage, remembers on manual select, and no longer defaults to a literal `'default'` project.
- [x] 10.2 Switcher with nothing registered shows "No projects yet" (`NO_PROJECT_LABEL` in `src/projects.ts`, trigger + aria-label in `src/project-switcher.ts`); the free-id Add form no longer falls back to `'default'` on empty input.
- [x] 10.3 Contextual empty states replace the generic "Empty / Nothing here yet" panel: empty list endpoints now return valid empty results (`api.ts` `listTasks`/`listReviewSkills`/`listPlugins`); Tasks renders "No tasks in <project> yet" with the hint `devweft task plan --project <project> "<title>"`, or "No projects yet" + `devweft project add <name> <path>` with no project (`tasksEmptyCopy` in `src/tasks-model.ts`, `EmptyState` + `.empty-hint` in `src/primitives.tsx`/`styles.css`). Approvals keeps its contextual "Nothing awaiting review."; Skills/Plugins already had contextual copy.
- [x] 10.4 Tests: remembered-valid / remembered-stale → first project / no-projects in `test/projects.test.ts`; empty-list contract in `test/api.test.ts`; contextual copy in `test/tasks-model.test.ts`; switcher label in `test/ui-premium.test.ts`.
- [x] 10.5 Real check: scratch `devweft serve` with only project `demo` + two planned tasks (`t-demo-1`, `t-demo-2`), opened with fresh browser storage, switcher untouched — trigger resolved to `demo` and Tasks listed both tasks; evidence `tasks-real-1440-dark.png` (replaced) + `tasks-real-390-light.png` (new), fixture set re-shot with unaided `alpha` resolution and `tasks-empty-{dark,light}.png` appended (66 PNGs, manifest == disk). Gates: `npx tsc --noEmit -p .` exit 0; `npm run lint` exit 0; `npm run web:test` 148/148; `npm run web:build` exit 0.

## 11. Review

- [x] Lead architect reviews, archives and updates status
