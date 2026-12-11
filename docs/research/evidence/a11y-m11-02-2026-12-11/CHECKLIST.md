# M11-02 web accessibility audit — WCAG 2.2 AA checklist

- Change: `m11-02-web-a11y` (GitHub #99, DW-003/DW-021, ADR-019/041)
- Date: 2026-12-11 · Baseline: `f1389ac` (includes M11-01 learning panels merge `1f98a47`)
- Method: code inspection of `packages/web/src` (shell + all views),
  the existing deterministic suite (`npm run web:test`), and the
  shipped token table (`tokens-contrast.ts`, asserted by
  `tokens-contrast.test.ts`). **axe-core is not a dependency in this
  repo** (no new dep without OWNER-ACTIONS — change design.md D4), so
  the automated layer is the equivalent landmark/label/live-region
  assertion suite in `packages/web/test/a11y-m11-02.test.ts` plus the
  pre-existing per-view render tests. No browser/SR pass was run in
  this IMPL; the keyboard paths below are code-traced (focus trap,
  Escape, restore) for the palette, task sheet and More sheet.

## Automated checks run (task 1.2)

| Command | Result |
|---|---|
| `npm run web:test` (baseline, after `npm install`) | 283 pass / 0 fail / 0 skipped |
| Targeted: `tokens-contrast`, `motion`, `ui-premium`, `learning` tests | 32 pass |
| `node --test packages/web/test/a11y-m11-02.test.ts` (pre-fix) | 9 fail / 3 pass — the fails are the findings F1–F6 below |
| `npm run web:test` (post-fix) | 295 pass / 0 fail / 0 skipped |

No new npm dependency and no paid scanning service was added.

## Per-surface results

Legend: ✅ pass · 🔧 failed pre-fix, fixed in this change · ⚠️ residual (non-material, recorded)

| Surface | Landmarks & headings | Labels | Keyboard & focus | Live regions | Contrast (AA tokens) | Reduced motion | Verdict |
|---|---|---|---|---|---|---|---|
| Shell (topbar, sidebar, bottom bar, More sheet) | ✅ `<header>`, labelled `nav`s, `<main>`; single h1 | ✅ icon buttons labelled; collapse/theme/palette named | 🔧 F4 More-sheet had `aria-modal` without a Tab trap · 🔧 F5 bottom-bar More `aria-expanded` hardcoded `false` | 🔧 F2 toasts `aria-hidden` · 🔧 F3 skeleton label inside `aria-hidden` | 🔧 F1 `.btn-primary` 3.99:1 | ✅ CSS kill-switch + `motion.ts` presets | Fixed |
| Learning panels (M11-01) | ✅ `section[aria-labelledby]`→h3 under sheet h2 | ✅ text for every aid (label, command+effect, checklist) | ✅ no interactive elements; nothing to trap | ⚠️ renders inside the task sheet; content changes with the task, announced via the sheet, not a live region | ✅ inherits sheet tokens | ✅ static markup | Pass (no behaviour change; `learning.test.ts` green) |
| Dashboard | ✅ h2 page → h3 sections; board is `role=group` 🔧 F6 | ✅ task buttons named (`Open task …`), timers/chips carry text | ✅ native `<button>`s only | ✅ `role=status` failure/loading panels; global polite summary in shell | ✅ tabled pairs incl. diff tints | ✅ gated `motion.div` render | Fixed (F6 board role) |
| Tasks / review (+ task sheet) | ✅ h2 → h3 sheet sections | ✅ search `aria-label`, filter group, cell placeholders carry `title`/text | ✅ sheet traps Tab, Escape closes, focus restored (code-traced) | ✅ diff summary `role=status`; sheet diff failures `role=status` | ✅ state chips pair icon+text | ✅ | Pass (F6 diff-viewer role) |
| Setup wizard | ✅ h2 Setup → step h2 → h3 groups/failures (order valid) | ✅ labelled inputs (key secret + `aria-describedby`, radios in `fieldset/legend`), labelled test/install buttons | ✅ all native controls; step footer buttons named | ✅ notice `role=status`, failure blocks `role=status` | ✅ | ✅ | Pass |
| Providers hub | ✅ h2 page; TokenEconomizer h3 section 🔧 F6 | ✅ Test buttons named per provider; overlay badges are text | ✅ native buttons | ✅ failure panel `role=status`; test outcome via notice→toast 🔧 F2 (now announced) | ✅ | ✅ | Fixed (F2/F6) |
| Vault | ✅ h2 → h3 panels 🔧 F6 roles | ✅ every field labelled (`label htmlFor`), Verify/Remove named per key | ✅ confirm-remove inline `alertdialog`; no trap needed (page content) | ✅ loading `role=status`; verify result via notice→toast 🔧 F2 | ✅ | ✅ | Fixed (F2/F6) |
| Roles | ✅ h2 → h3 role cards/preview | ✅ select/input labelled (`htmlFor` + `aria-label`), chain move/remove named per model, rule checkboxes labelled | ✅ guard `alertdialog` with Stay/Reset/Leave buttons | ✅ preview row + refusals announced locally | ✅ | ✅ | Pass |
| Recipes | ✅ h2 → h3 cards/detail → h4 plan subsections | ✅ import file labelled + described-by note; Details named + `aria-expanded` | ✅ native buttons; overlay checkbox labelled | ✅ plan/apply/import failures `role=alert`, applied `role=status` | ✅ diff pairs tabled | ✅ | Pass (F6 detail role) |
| Command palette | ✅ labelled dialog, sr-only h2 | ✅ search `aria-label`, close labelled | ✅ trap + arrows + Enter + Escape + focus restore (code-traced); 🔧 F7 combobox `aria-expanded` hardcoded with dangling `aria-controls` when no listbox | ✅ "No matches" `role=status` | ✅ | ✅ | Fixed (F7) |
| Logs / Approvals / Skills / Plugins / About / Settings placeholder | ✅ labelled panels, h2 headings | ✅ approve/reject named per item; plugin acknowledge checkbox labelled | ✅ native buttons; approvals confirm before mutation | ✅ notices `role=status` + toast 🔧 F2 | ✅ | ✅ | Fixed (F2) |

## Findings and fixes (task 2.1)

Tests were written first (`packages/web/test/a11y-m11-02.test.ts`,
9 RED → GREEN); each fix is the smallest change that closes its finding.

- **F1 — Primary-button contrast below AA.** White text on
  `--accent-1` (#7c6cf0) measured **3.99:1** (both themes; required
  4.5:1 for normal text) and the pair was missing from the shipped
  token table. Fix: new `--btn-primary-bg` token (light `#4338ca`
  7.90:1, dark `#6453db` 5.52:1), `.btn-primary` uses it, and the
  pair is tabled in `tokens-contrast.ts` so the existing AA test
  guards it. Files: `tokens.css`, `styles.css`, `tokens-contrast.ts`.
- **F2 — Toasts hidden from assistive tech.** `ToastStack` rendered
  `aria-hidden="true"`, so save/load/test notices (the shell-wide
  `onNotice` path) were visual-only. Fix: `role="status" aria-live="polite"`,
  no focusable content, focus never moves. File: `shell.tsx`.
- **F3 — Skeleton loading label unreachable.** `SkeletonRows` put its
  `role="status"` label inside the `aria-hidden` decoration, so AT
  never announced loading. Fix: label is a sibling outside the hidden
  subtree. File: `shell.tsx`.
- **F4 — More sheet claimed modal without holding focus.** `aria-modal="true"`
  but Tab escaped into the page behind the overlay (palette and task
  sheet trap; the sheet did not). Fix: Tab trap with wrap-around,
  mirroring `tasks-sheet.tsx`. File: `shell.tsx`.
- **F5 — Bottom-bar More `aria-expanded` never true.** Hardcoded
  `"false"` while the sheet was open. Fix: optional `moreOpen` prop
  wired from the shell that owns the state. Files: `bottom-bar.ts`, `shell.tsx`.
- **F6 — Names on generic elements dropped by AT.** `aria-label` /
  `aria-labelledby` on bare `<div>` (vault panels, token-economizer
  panel, recipe detail, diff viewers ×3, dashboard board) is ignored
  without a role. Fix: `role="group"` on those containers (visuals
  unchanged). Files: `vault-view.ts`, `tokeneconomizer-view.ts`,
  `recipes-view.ts`, `tasks-view.ts`, `tasks-sheet.tsx`,
  `dashboard-view.tsx`, `main.tsx`.
- **F7 — Palette combobox claimed a popup that did not exist.**
  `aria-expanded="true"` + `aria-controls="palette-list"` even when
  the listbox was replaced by "No matches". Fix: both track
  `results.length > 0`. File: `palette-view.tsx`.

## Residuals recorded (non-material per design.md fix bar)

- `--border-strong` decorative borders measure ~1.8:1 against
  surfaces. They are never the sole identifier of a control or state
  (always paired with text/icons/labels), so they fall outside the
  material bar; darkening them would change the visual system.
  Recorded for a future token pass. (Not in `TOKEN_PAIRS`.)
- No skip-link: landmarks (`header`/`nav`/`main`) are present and in
  logical DOM order, which is what the `web-ui` baseline requires;
  a skip-link is polish, deferred.
- `index.html` already ships `lang="en"` and `<title>DevWeft</title>` ✅.
- The learning panel content is not itself a live region; it renders
  as part of the task sheet whose opening is user-initiated. Left
  unchanged to avoid regressing M11-01 behaviour; the panel is a
  properly labelled `section` with an ordered h3.

## Deviation note

The living `web-ui` requirement text says "automated axe-core checks
are part of implementation verification". axe-core is not installed,
and change design.md decisions 2/4 plus the scenario wording
("(or equivalent landmark/label assertion)") sanction the equivalent
deterministic assertions used here; adding axe-core would be a new
dependency requiring OWNER-ACTIONS. Recorded here for the architect;
no dependency added.
