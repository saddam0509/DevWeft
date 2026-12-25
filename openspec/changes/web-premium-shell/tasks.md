# Tasks: web-premium-shell

## 1. Foundations

- [x] 1.1 Dependencies: add `@radix-ui/react-dropdown-menu`, `@radix-ui/react-tooltip`, `@fontsource-variable/{geist,geist-mono,inter}` to `packages/web/package.json`; record in `docs/technology-register/` (licence + reason). Check: `npm ci`, build. Done without `react-dropdown-menu` (in-house `RowMenu`; see design.md 6).
- [x] 1.2 Tokens: rewrite `packages/web/src/tokens.css` to the review's roles/scale over canonical hues. Check: `brand-parity.test.ts`, `tokens-contrast.test.ts`.
- [x] 1.3 Components: `packages/web/src/ui.tsx` (Button, IconButton, Card, StatusBadge, EmptyState, Skeleton, Tabs, SegmentedControl, Menu, Tooltip, PageHeader). Check: render tests in `test/ui-system.test.ts`. Done as `ui.ts` (JSX-free so node tests render it): new shared `Tabs` (replaces three hand-rolled tablists: area, project detail, task page) and `SkeletonRows` (replaces six ad-hoc skeletons; fixes M11-02 status hidden inside aria-hidden on accounts, setup, router, providers, CLIs, agent registry); re-exports the existing Button/PageHeader/Field/ModalDialog/EmptyState/SegmentedControl/Menu/StatusBadge. Tooltip stays in `shell.tsx` (Radix provider). A source test forbids new hand-rolled tablists/skeletons.
- [x] 1.4 Stylesheet: rewrite `packages/web/src/styles.css` (system layer + normalised legacy layer). Check: test asserting ≤10 font sizes and on-scale spacing. Done in place over the existing `@layer legacy, system` split: all font sizes now `--text-*` tokens (8 sizes), spacing on the 4 px scale (plus 1 px hairline and `--space-0_5`), 72 rules for 49 unused classes removed (−146 lines), duplicate shimmer keyframes dropped. Enforced in `test/ui-system.test.ts`.

## 2. Shell and routing

- [x] 2.1 `packages/web/src/router.ts` + `useHashRoute`; `sections.ts` areas/groups; `main.tsx` drives section from the route. Check: `test/router.test.ts` (parse/format round trip, unknown route, query).
- [x] 2.2 `packages/web/src/connection.ts` reducer + app-level stream; top bar status. Check: `test/connection.test.ts`. Tests: `test/shell-routing.test.ts`.
- [x] 2.3 Shell: `shell.tsx`, `nav.ts`, `bottom-bar.ts`, `project-switcher.ts`, `palette-view.tsx` (grouped, platform shortcut). Check: shell render tests.

## 3. Task page

- [x] 3.1 `packages/web/src/diff-files.ts` (`parseDiffFiles`, `highlightLine`). Check: `test/diff-files.test.ts`. Tests: `test/shell-routing.test.ts`.
- [x] 3.2 `packages/web/src/task-page.tsx` (Overview, Changes, Activity with transcript fallback, Evidence); `api.ts` `getTaskTranscript`. Check: `test/task-page.test.ts`.
- [x] 3.3 `packages/web/src/session-terminal.tsx` placeholder at `#/agents/sessions` and `#/p/:project/chat/:session`. Check: render test.

## 4. Findings

- [x] 4.1 WUX-01 task search/filter refetch + URL query (`main.tsx` `useTasks`). Check: test.
- [x] 4.2 WUX-02 Add account (`accounts-view.ts`); WUX-03/04 row menus (`tasks-view.ts`, `providers-view.ts`, `approvals-view.ts`). Check: tests.
  - Done: WUX-02 and WUX-03 fixed in 0a433041 (Add account opens its form; Providers gateway and Projects rows open their ⋯ menu); WUX-04 FIXED in the 2026-12-24 re-check (rows with no actions have no kebab)
- [x] 4.3 WUX-06/07 overview scope labels and `status-meta.ts`. Check: tests.
  - Done without a new `status-meta.ts`: one label map already serves every view (`statusLabel`/`STATE_LABELS`, used by StatusBadge, Tasks and Overview); Overview titles "All projects" when no project is chosen; WUX-07 rejected history no longer counts as blocked (0a433041). Verified 2026-12-25
- [x] 4.4 WUX-13…36 per the review (opaque menus, single error, tables, phone rows, dialog, empty states, keys locked, activity, setup route + first-run, learn sections, companions to Settings › Integrations). Check: render tests + screenshots.
  - 2026-12-25: WUX-49 Owner column hidden when no listed task has an owner (Tasks and Overview recent tasks); WUX-17 Projects path middle-truncated on one line, Tasks cell a segmented state bar with an accessible label (worker ux-w1; architect fixes: structured counts, fixed track, done token for the verified tone). Verified live in Chrome. WUX-24 done: Title/Objective/Acceptance first, Template/change/scope/id/own-template controls folded under a native "More options" (open when a template is used), missing title marked on the field after a refused submit, footer Cancel · Save as draft · Create task (architect took over from ux-w2; its render test kept and corrected). WUX-19 dialog footers fixed (3faa04e2); WUX-36 done: Learn path cards show title, one status chip, description and actions; skills and packs fold under "Skills and packs (N)"; the per-card goal hint is gone; Packs & install profiles is a closed <details> with the real h2 in its summary (worker ux-w6; architect fix: duplicate heading and aria-labelledby target hidden). WUX-13 phone bottom bar is solid (page text showed through the glass). WUX-14 done: while the controller is unreachable each page shows one page-level failure with one Retry (pageLevelFailure; page kept mounted but hidden so dialog drafts survive; refetch on recovery unless a dialog is open). Live: 7 pages each 1 block / 1 Retry offline (Agents had 4 Retry, Settings 4 messages, Activity claimed "No events yet"); Retry after restart → Connected, rows back. WUX-26 done: result paths wrap only after a slash (<wbr>, full path in title); search alignment and markdown-free snippets were already in. WUX-19 filter chips use the UI font instead of monospace (40px target floor kept by design). WUX-19 audit 2026-12-25 (7 pages, computed styles): .btn is primary/secondary/ghost × md 32/sm 28 throughout; fixed the two outliers — Learn "Set as goal" used a bespoke pill (now btn-secondary btn-sm beside btn-primary btn-sm) and history chips used 12px mono (now the filter-chip font). WUX-13…36 complete. WUX-22/23 phone: attention rail first (CSS order), Overview task titles ellipsize, Tasks table compact two-line rows (worker ux-w4, reviewed by Grok; architect fixes: fixed 9rem first column so State/Updated align, title max-width reset independent of the 720px block, baseline alignment, td height reset; checked in Chrome with the phone rules applied). WUX-35 palette icons were already on docs/foundation (67096ee6; ux-w5 made no change). WUX-34 folder picker: breadcrumb bar (nav, aria-current) and one "Use this folder" button, pure model tested (worker ux-w3; architect fixes: keyed fragment, › separator, missing panel/list CSS incl. scroll, chip spacing). Verified live

## 5. Verification

- [x] 5.1 Playwright sweep of every route at 1440×900 and 390×844, dark and light, into `docs/research/evidence/critical-review-2026-12-23/web-after/`. Done 2026-12-25: `sweep.mjs` + `results.json`, 26 routes × 2 sizes × 2 themes = 104 shots, 0 signed-out, 0 horizontal overflow, 0 console errors, 0 failure blocks. Screenshots kept outside the public repo (local paths, token tail); found and fixed the see-through phone tab bar and the wrapping pager labels.
- [x] 5.2 `npm test -w packages/web`, `npm run typecheck -w packages/web`, `npm run build -w packages/web`.
- [x] 5.3 `openspec validate web-premium-shell --strict`.
- [ ] 5.4 PROJECT-STATUS.md and SESSION-HANDOVER.md are updated by the lead architect at integration (workers do not edit them).
