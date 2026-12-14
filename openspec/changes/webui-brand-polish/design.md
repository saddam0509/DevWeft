# Design

## Context

`tokens.css` already projects the canonical brand (R-G01): status
colours match DESIGN §03 exactly, `--glass`/`--glass-bar`/`--glass-blur`
exist at low alpha, and `tokens-contrast.ts` asserts AA over every
pair. `dashboard.ts` owns `STATE_LABELS`/`stateTone`/`stateMeta`;
`state-chip.ts`, `workstream-view.ts`, `approvals-view.ts` and
`tasks-view.ts` consume them. The shell brand is `<h1>DevWeft</h1>`
(`shell.tsx` L170). No `public/` dir exists; Vite's default public-dir
copy + the SEA dist walk (`scripts/sea.ts`) will ship new brand PNGs
with no build change. CSP already allows `img-src 'self' data:`.

## Decisions

**D1 — Status authority in `status-tone.ts`, delegation from
`dashboard.ts`.** One pure module exports `statusToneOf(status) →
{tone, symbol, label}` for every status string the controller emits
(draft, ready, leased, running, checkpointed, blocked, retryable,
awaiting-review, reviewed, integrated, approved-merge, rejected,
failed, cancelled) plus aliases already in the wild (review, done,
completed, queued, pending) and a `?`/unknown fallback. `tone` is one
of running|ready|verified|review|waiting|failed|idle|unknown —
exactly the DESIGN §03 rows. `dashboard.ts` keeps its public
`stateTone`/`stateMeta`/`STATE_LABELS` API (many consumers, existing
tests) but implements them by delegating to `status-tone.ts`, so the
mapping has one home. Table cells render `symbol + label` in tone
colour (`.br-state-*` classes in the appended block); chips render
symbol+label on a tinted ground. `history-model.ts` bands and
`providerHealthCopy`/`architectCopy` keep their semantics but take
symbols from the same module where they name a task state.

Status → tone/symbol/label mapping (DESIGN §03):

| Status | Tone | Symbol | Label |
|---|---|---|---|
| running, leased | running | `>` | Running / Leased |
| ready, queued, pending | ready | `+` | Ready / Queued / Pending |
| draft | idle | `-` | Draft |
| checkpointed, retryable | waiting | `!` | Checkpointed / Retryable |
| blocked | waiting | `!` | Blocked |
| awaiting-review, review | review | `?` | Awaiting review / In review |
| reviewed, integrated, approved-merge, done, completed | verified | `v` | Reviewed / Integrated / Approved for merge / Done |
| rejected, failed | failed | `x` | Rejected / Failed |
| cancelled | idle | `-` | Cancelled |
| anything else | unknown | `?` | Unknown (raw key kept as label when unknown? no — label `Unknown`, raw key in title/aria) |

Hmm: existing behaviour shows the raw key for unknown states
(`STATE_LABELS[state] ?? state`). Preserve it: unknown fallback label
is the raw status string, symbol `?`, tone unknown — honest, never
invented. Known labels stay byte-identical to today's `STATE_LABELS`
so existing tests (`dashboard.test.ts`) stay green.

**D2 — Wordmark as live text, gradient via CSS classes.**
`brand.tsx` exports `<Wordmark/>` (JSX, used by `shell.tsx`) rendering
`<span class="br-wordmark">Dev<span class="br-wordmark-weft">Weft</span></span>`
inside the existing `<h1>` (heading semantics unchanged). `.br-`
rules set weight 800, `letter-spacing: -0.03em`, font stack from
tokens; `.br-wordmark-weft` uses `background: linear-gradient(...)`
with `background-clip: text`. Gradient stops are new tokens
`--wordmark-weft-from/to` in `tokens.css` (dark #3B82F6→#22D3EE,
light #1D4ED8→#0E7490). Contrast: the binding stop is the lighter end
on the canvas — dark #22D3EE on #090E1C and light #0E7490 on
#F5F7FC both clear 4.5:1 (verified numerically in the test against
`contrastRatio`); “Dev” uses `--text-primary` which already clears
AA. `@media (forced-colors: active)` and `@media print` force solid
`CanvasText` (no gradient).

**D3 — Icon crop is a script, not a committed binary hand-made.**
`scripts/brand/crop-icon.py` (Pillow) measures the alpha bbox of the
top band at runtime (asserts it lands near rows 148–774 / cols
228–997, failing loudly otherwise — never silently crops wrong),
crops, pads ~4% on a transparent square canvas, downsamples with
LANCZOS, and writes the seven exports. It refuses to overwrite the
source and never modifies it. The generated PNGs are committed under
`packages/web/public/brand/`; favicon-16 gets tighter padding
(~2%) so the D stays legible at 16px. `index.html` links
`favicon-32.png` (and 16px as `sizes="16x16"`). TopBar shows
`devweft-icon-64.png` at 28px (2x for retina via srcset 32/64);
the no-project welcome (`projects-view.ts` empty state + dashboard
no-project line) shows 96px. `height`/`width` attributes prevent CLS.

**D4 — Glass tokens change alpha only; contrast table follows.**
`--glass`: dark `rgb(255 255 255 / 0.72)`→ no: ~72% alpha of the
*surface* colour. Dark glass = `rgb(17 26 44 / 0.72)` (#111A2C at
72%); light glass = `rgb(255 255 255 / 0.72)`. `--glass-bar`: dark
canvas at 88% (unchanged value, now also used as the bar token in
both themes: light `rgb(255 255 255 / 0.82)` unchanged). Add
`--glass-saturate: 140%` and `--dur-reveal: 320ms`. The
`tokens-contrast.ts` glass pairs are recomputed with `blendOver` at
the new alphas (dark panel: #111A2C 72% over #090E1C; light panel:
white 72% over #F5F7FC) — all pairs still clear AA because the
composite stays close to the surface, which is already tabled.
`.br-` glass rules apply `background: var(--glass[-bar])`,
`backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate))`,
hairline border and `box-shadow: var(--shadow-panel), inset 0 1px 0
var(--edge-highlight)` to: `.topbar`, `.sidebar`, `.bottom-bar`,
`.sheet-content` (incl. More sheet), `.palette-content`,
`.new-task-content`, `.dropdown-menu`, `.toast`, `.ov-rail`.
Ambient layer: `.br-ambient` fixed inset-0 behind `.app-shell`
(z-index 0; shell already `z-index: 1`), three radial gradients
(electric top-left, violet top-right, cyan bottom) at ≤8% alpha,
static. Fallbacks in the same block:
`@supports not (backdrop-filter: blur(1px))`, `@media
(prefers-reduced-transparency: reduce)` → solid `--bg-surface`;
`@media (forced-colors: active)` → system colours
(`Canvas`/`CanvasText`/`ButtonFace`), no backdrop filter.
Existing flat-surface rules in the R-H16 block stay as the base;
the appended `.br-` block wins by source order at equal specificity
(all selectors there are single-class or existing-class overrides —
note rule: the block may restyle existing chrome classes because the
task explicitly allows editing R-H16 shell rules via the append;
new classes all carry `.br-`).

Wait — task rule says “append one block … never redefine another
prefix's classes”. Glass must restyle `.topbar` etc. Resolution:
add `br-glass` / `br-glass-bar` utility classes in TSX to those
elements and style only `.br-glass*` in the block. That satisfies
both: no redefinition, glass applied where required. Tables/forms
never get the class.

**D5 — Motion via CSS tokens; JS spring presets re-aligned.**
`motion.ts` presets become {fast 120, normal 180, panel 240, reveal
320} (drop `layout` 280 → retarget remaining uses to panel/normal);
`transitionFor` still collapses to 0 under reduced motion. CSS
consumes `--dur-*`. Tab underline: `.area-tab` already transitions
colour; add `border-bottom-color` transition (normal) — via `.br-`
override? `.area-tab` is another prefix… add class `br-tab` in
`nav.ts`? `nav.ts` is allowed. Simpler: put the transition on
`.br-glass`-sibling utilities added in markup. Area switch:
`<main>` gets `br-view-enter` keyed by section (animation runs on
mount only — React remount on section change, never on SSE refresh
because key is the section id, not data nonce). Row reveal:
`.br-row-in` applied only on first render of Tasks/Overview tables
(tracked with a ref/`useRef` first-mount flag in the container, or
CSS `:first-child` stagger with `animation-fill-mode` once — CSS-only
is safest: rows animate on mount, and SSE refresh re-renders without
remounting rows… React reuses DOM nodes so CSS animations do NOT
replay on data-only updates. Good: mount-only by construction.)
Stagger via `--br-d: calc(var(--i) * 40ms)` capped by inline
`style={{'--i': i}}`? Inline style with custom property is allowed
under CSP? CSP forbids inline *style elements/attributes*? Existing
code avoids inline styles entirely (virtualised log uses classes).
Use `:nth-child(1..8)` delays in CSS instead — max 8 rows.
Running dot: `.br-run-dot` pulses only under `[data-running="true"]`
ancestor (attribute already used by agent cards; add to workstream
rows via `data-running` in `workstream-view.ts`). Edge dash-flow:
`.br-flow-live .ov-edge` gets a dash animation only when the flow
container carries `br-flow-live`, set in `DependencyFlow` when any
stage is active-running — i.e. Implement active (leased/running>0).
Toasts: `useToasts` dwell 4500→5000ms, pause on hover/focus via
mouseenter/leave clearing/restarting the timer (in `shell.tsx`,
allowed), slide-in already exists; keep `toast-in` but retoken to
panel duration. Skeleton shimmer already exists; ensure
reduced-motion kills it (global `@media (prefers-reduced-motion:
reduce)` in `.br-` block zeroes animation durations).
Buttons: loading state = `aria-busy` + `.br-spinner` (CSS border
spinner, reduced-motion static) applied where a `registering`/
`inFlight` flag already exists (top-bar register button, approvals
confirm). Press scale 0.98 already global.

**D6 — Spacing fixes are token/shell-level in the `.br-` block.**
Workspace padding: `.shell-main` already uses `--space-6` (24px);
below 1024 the R-H16 block does not reduce it — `.br-` adds
`@media (max-width:1023px){ .br-main{padding:16px} }` with `br-main`
added to `<main>` in `shell.tsx`. Page header: eyebrow margin 4px
exists; title line-height 32 exists (`.page-title`, `.ov-title`
1.35×23≈31 — leave, audit lists it). Row heights: `td` padding
10px + 13px/1.5 ≈ 40px comfortable; compact 36 via `.br-density`?
Keep simple: audit documents current 40px as comfortable; no
density toggle exists today and adding one is out of scope —
record as remaining difference. Touch targets: `@media (pointer:
coarse)` min-height 44px for `.br-glass` bar items, filter chips,
gp-actions (audit table lists each). Overflow: `.ov` grid already
`minmax(0,1fr)`; gp tables scroll in `.gp-wrap`. The audit at
1280/1440/1024/768/390 is evidenced by screenshots; page-specific
overflow (if any found) is listed, fixed only if shell/token-level.

## Risks

- Glass alpha change could break the AA table → pairs recomputed;
  test gates it.
- `public/` PNGs must survive Vite copy + SEA walk; verified by
  checking `dist/brand/*` after build and favicon 200 in live check.
- First-load row animation must not replay on SSE refresh — CSS
  mount animation guarantees this; test asserts class presence is
  mount-scoped (no `key` tied to data nonce in rows).
- Unknown-status label change would break `dashboard.test.ts` —
  D1 preserves raw-key labels.

## Open questions

None blocking. Geist is still not bundled (R-G01 licence follow-on);
wordmark font stack resolves to Inter/system — recorded as remaining
difference, not a silent claim.
