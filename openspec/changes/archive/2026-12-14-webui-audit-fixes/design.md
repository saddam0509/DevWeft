# Design — webui-audit-fixes (R-N07)

Evidence: `docs/research/evidence/webui-functional-audit-2026-12-14/defects.md`
(WD-01…WD-19 in scope; FP-1…FP-7 disproven, untouched; WD-20 re-probed only).
Base `d649e80` already carries R-H20's button family (`.br-btn` tones,
composer states) — this change builds on it, CSS prefix `.fx-` appended at
the end of `styles.css` (token-level fixes in R-H20's rules when that is
the root cause, per task allowance).

## WD-01 — timeline clipping (`history-view.ts`, `styles.css`)

Root cause: `.history-svg` is `width:100%; min-width:720px` inside
`.history-scroll{overflow-x:auto}` — wait, that already scrolls. The audit
screenshot shows labels clipped at the panel's right edge, i.e. the scroll
container is not constraining (likely the svg's `width` attribute 960 vs CSS
100% + min-width interplay, or the panel itself overflows its parent).
Fix, smallest that guarantees the defect is gone: give the wrapper a
guaranteed scroll region (`overflow-x:auto; max-width:100%` already there)
and make the svg `min-width` bigger than the labelled plot at 390 (keep
960 viewBox, `width` attr stays, CSS `min-width:960px`? Check live first —
do not guess). Preferred: reflow — at ≤720 px the svg keeps its 960 intrinsic
width and scrolls horizontally inside `.history-scroll` (already the
container); ensure `.history-panel`/`.ov-entry` ancestors have `min-width:0`
so the scroll region, not the page, absorbs the width. Verify with the
390 screenshot + audit rerun (`horizOverflow` + visual label check). If the
svg instead renders at 720 CSS px, labels shrink but never clip — either
way the acceptance is "labels fully visible after scrolling inside the
panel".

## WD-02 — tablist (`nav.ts` AreaTabs)

Convert `nav[aria-label]` + buttons to `role="tablist"` container with
`role="tab"` buttons: `aria-selected`, `id`/`aria-controls` not needed (no
tabpanel elements exist — sections render in `main`), roving `tabIndex`
(active tab 0, others −1), `onKeyDown` handling ArrowRight/ArrowLeft
(wrap), Home, End → move focus to and activate the target tab (automatic
activation: one keypress = focus + select, matching click behaviour and
the existing onSelect routing). Keep `aria-current="page"` on the active
tab? The ARIA tabs pattern uses `aria-selected`; keeping both is redundant
but harmless and preserves the existing test/CSS selectors
(`.area-tab[aria-current="page"]`). Prefer `aria-selected` as the styling
hook, keep `aria-current` for compat. The container becomes
`role="tablist"` with `aria-label` (drop the `nav` element? A tablist
inside a nav is fine, but simplest: `div role=tablist`). Update the
source comment that justified nav semantics. Focus move: `e.currentTarget`
siblings via DOM query, or track refs — in JSX-free `nav.ts` use a keydown
handler that finds the tab buttons under the tablist element
(`closest('[role=tablist]')`) and focuses by index. Pure keyboard logic
extracted as `tabIndexFor(key, count, current)` in nav.ts for unit tests.

## WD-03…WD-14, WD-16 — target sizes (shared classes, `styles.css`)

Audit threshold: ≥40×40 desktop, ≥44×44 at 390. Root causes are the base
`button{padding:.35rem .7rem}` (L53) and small paddings on chip/text-button
classes. Fix at the shared rules (allowed token-level edits in R-H20's
block when root cause), plus an `.fx-` block appended last for leftovers:

- Base `button`: `min-height:40px` — but NOT for inline text buttons inside
  table cells? `gp-text-button` sets `min-height:0` (L2239) and audit counts
  them (WD-10). So: `.gp-text-button{min-height:40px}` desktop / 44 px
  ≤430 (already 44 at coarse pointer L2346 — audit viewport is touch, keep).
  Simplest robust approach: one `.fx-` target-size block:
  `button, input, select, summary` min-height 40px globally, 44px under
  `@media (max-width:430px)`; width floor via `min-width:40px` (44 at 390)
  on icon/chip classes only where content can be narrower (area-tab,
  header-overflow button, filter-chip, history-window, ov-chip,
  task-link…). Text buttons with short labels get min-width from the floor.
  Careful exceptions: `.state-chip` is a non-interactive span mostly
  (audit only counts buttons/links/inputs/summary/[role=button/tab]);
  `td .state-chip` padding:0 stays (not interactive). `.task-link` inside
  a row: row itself becomes tall (below), link gets min-height too.
  `.palette-kbd` is a span inside a button — not interactive itself.
  `summary` (Setup "Show models") gets min-height via the block.
- `.area-tab`: padding `var(--space-2) 0` → horizontal padding ≥8px +
  min-height 40/44; short labels ("Keys" 28px) — min-width floor fixes.
- `.ov-chip` / `.history-window.ov-chip` / `.filter-chip`: min-height 40/44,
  padding vertical so height holds.
- `.task-row`: `th,td{padding:10px}` already gives ~40px+ rows on desktop;
  audit measured 23px — because at ≤720 `th,td{padding:.15rem 0}` (L1935)
  and rows become cards. Fix: `.tasks li`/`.task-row td` min-height 44 at
  ≤720, and make the whole row clickable already true (`tr onClick` L95) —
  ensure the row (not just `.task-link`) carries the min height; `.task-link`
  gets `display:inline-flex; min-height:40/44px; align-items:center`.
- Header: `.project-trigger,.palette-trigger,.theme-toggle,.header-overflow>button`
  (L1754) min-height 40/44 + min-width 40/44 (More button 34×30 → fixed).
- Inputs: `input,select` min-height 40/44 (search 35px → fixed);
  `.gp-field input` min-height 36 → covered by global input rule if
  specificity allows (`.gp-field input` L2182 wins over `input` — patch
  there or raise in `.fx-` block with equal/higher specificity).
- Dialog/wizard actions (WD-13/14): buttons inside `.gp-form`, `.sheet-*`,
  `.apply-confirm`, `.gp-confirm button` — global button min-height covers;
  `.gp-confirm button{padding:3px 10px}` (L2133) needs min-height too —
  global `button` rule loses to nothing (padding doesn't set height), so
  min-height:40 applies regardless. Good: min-height is the lever, padding
  secondary.
- `.history-toggle` uses `.gp-text-button` → covered.
- Bottom bar (WD-15): `.bottom-bar{padding:.35rem .25rem}` → horizontal
  padding ≥8px (`0.5rem`), items `padding:.3rem .1rem` → `padding:.5rem .25rem`
  (≥8px vertical too), keep `calc(.35rem + safe-area)` bottom → make bottom
  `calc(0.5rem + env(safe-area-inset-bottom))`. Bar height grows ~4px:
  clearance constants 78px (L1186, L1243, L1250) must grow equally —
  recompute: padding top .5rem(8)+ item min-height 44 + padding bottom 8 =
  60 + icon/label excess… safer: measure after change via audit/screenshot
  and set clearance = bar height + space-3. Update the three 78px sites
  together, or better make clearance `calc(84px + …)` per live measurement.
  Desktop `.bottom-bar{display:none}` unchanged.

Specificity plan: put the target-size rules in the appended `.fx-` block
(`/* 48d49907 webui-audit-fixes */`) using the same selectors as the rules
they augment — appended last wins ties. Where a rule is plainly the root
cause (`.area-tab` padding, `.bottom-bar` padding), editing in place is
allowed by the task ("token-level fixes in R-H20's rules when that is the
root cause") — but to minimise collision risk with the REVIEW wave, prefer
the `.fx-` block except the bottom-bar clearance constants (78px sites,
which must move together; do those in place).

Risk: global `button{min-height:40px}` may inflate dense tables/toolbars
visually vs the guide. Mitigation: min-height only (no padding change), so
buttons with text grow only to 40px — the audit threshold. Screenshots at
1440 Tasks + 390 will show it; architect reviews drift.

## WD-17/18 — focus management (`main.tsx`, dialogs)

Existing good patterns: TaskSheetContainer, NewTaskDialogContainer,
CommandPalette, MoreSheet all capture `document.activeElement` on mount
and restore on unmount. Defects are the dialogs WITHOUT that pattern:
- Inline confirms in `main.tsx` (ApprovalsView L383, SkillsView L499,
  Plugins L565, Recipes L830/L1009, TaskSheet actions L1205): Cancel
  removes the button under focus → focus to body. Fix: a shared helper
  `restoreFocusTo(el)` / capture-ref pattern: on begin-confirm, store
  `document.activeElement`; on cancel/confirm-close, focus it back.
  Extract a tiny hook/helper in a new `focus-return.ts` (JSX-free,
  testable): `captureReturnFocus(): Element|null`, `restoreReturnFocus(el)`.
  Wire into: approvals confirm cancel, skills confirm cancel, plugins
  confirm cancel, recipes apply-confirm cancel, task-sheet review/integrate
  confirm cancel. (Confirm-submit also unmounts the clicked button — focus
  should return to the row's action area; restoring to the captured
  trigger before it unmounts is impossible post-click, so on confirm
  restore to the same-id control if still present else the section
  heading. Keep simple: restore captured element if `isConnected`, else
  heading.)
- WD-18 view switches at 390: after `selectSectionForce`/`openTask`, the
  clicked control unmounts (main swaps `key={section}`), focus → body.
  Fix in AppShell: `main` already has `tabIndex={-1}` and `key={section}`;
  add an effect on section change (skip first mount) focusing
  `#main-content` — but WD-18 says "new view's heading". Prefer the first
  heading inside main (`h1,h2,h3` first) with fallback to main itself;
  give headings `tabIndex={-1}` where needed? Focusing a heading without
  tabindex does nothing. Options: (a) focus main (tabIndex -1 exists) —
  screen readers announce main content start; (b) set tabIndex=-1 on the
  heading dynamically. Task says "to the new view's heading" — implement
  (b): query first heading in main, if it lacks tabindex set -1 then
  focus, else focus main. Guard: only when the previously focused element
  is no longer connected (true view switch), not on every render.
  Extract pure helper `focusAfterViewSwitch(doc)` in focus-return.ts for
  tests with a fake document.

## WD-19 — api client abort/dedupe (`api.ts`, `projects.ts`)

Root cause unknown (unreproduced); defence in depth per task:
- `getJson`: maintain in-flight map keyed by path; concurrent identical
  GETs share one promise. Each caller may pass an `AbortSignal`; on abort
  the shared fetch is aborted only when its last waiter aborts (refcount),
  aborted callers get a classified network failure (never render stale).
  Simpler variant used by many clients: per-path latest-wins — a new
  request for the same path aborts the previous controller. But different
  views fetch `/v1/projects` etc. concurrently legitimately (dashboard +
  shell) — dedupe (share) is safer than abort-same-path. Implement:
  `inFlight: Map<string,{promise, controller, waiters}>`. `getJson(path, {signal})`.
- `loadProjects` in projects.ts does its own raw fetch (duplicated logic) —
  route it through the same dedupe/abort helper exported from api.ts
  (`getJsonShared`) or add signal+dedupe locally. Keep parseProjects etc.
  untouched; minimal: export `fetchJsonShared(path, signal)` from api.ts
  and use in projects.ts loadProjects.
- Callers: add AbortController plumbing where rapid switching happens —
  AppShell reloadProjects (already single effect), views' load effects.
  Smallest effective: dedupe in client + abort in the three hottest
  callers (shell loadProjects, tasks list, dashboard). Tests: stub fetch,
  fire two concurrent identical GETs → one fetch call; abort one waiter →
  other still resolves; abort all → fetch signal aborted; rapid A/B/A
  switches → URLs all well-formed (encodeURIComponent already used;
  assert no `project=undefined`/empty segments).

## Tests (node:test, tests first)

- `packages/web/test/webui-audit-fixes.test.ts`:
  - tablist keyboard: pure `tabIndexFor`/`nextTabIndex` logic (wrap, Home/End).
  - focus-return helper: fake element/doc — restore focuses captured el;
    disconnected el falls back; view-switch focuses heading in fake main.
  - api dedupe/abort: stub global fetch; concurrent same-path → 1 call;
    abort semantics; well-formed URLs under rapid switching.
  - CSS regression guards: read styles.css, assert `.fx-` block gives
    button/input min-height 40px (44px ≤430px media), `.bottom-bar`
    padding ≥8px, clearances updated (no stale 78px mismatch).
- Existing suites must stay green (`npm run check`).

## Verification

- Rebuild SEA (`npm run sea`, Node v26.15.0 PATH), serve a copy of the
  review home, rerun the audit script (`audit.mjs`) against the fixed
  build: expect zero small-target rows for WD-03…16 controls, no
  focus-lost rows, no HTTP 400; WD-01 checked visually.
- Screenshots: 390 Agents timeline, 390 bottom bar, 1440 Tasks (dark),
  into the scratch dir; inspect personally.

Open questions: none blocking. WD-20 (390 metric no-op) — re-probe during
verification; if real, record as deviation (out of this change's task list
per defects.md "suspect FP").
