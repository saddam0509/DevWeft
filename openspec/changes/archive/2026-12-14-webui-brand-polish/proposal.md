# Proposal

## Why

The Web UI already consumes the shared brand tokens (R-G01) but the
shell still renders the brand as plain text (`<h1>DevWeft</h1>`), the
cropped D icon does not exist as a shipped asset, status is shown by
icon+label in tables but without the DESIGN §03 symbol grammar or one
pure tone module, chrome is flat solid (no glass), and motion/spacing
only partially follow DESIGN §04/§09. Owner decisions 2026-12-14 +
DESIGN §02/§03/§04/§09/§10 require: a live-text wordmark with gradient
“Weft”, the cropped icon in the top bar / favicon / welcome screen,
glass chrome with solid fallbacks, one `status-tone.ts` authority for
every task status, and the §09 motion budget.

## What Changes

- **Brand assets**: `scripts/brand/crop-icon.py` crops the D band
  (rows ~148–774, alpha bbox 228,148–997,774) of the supplied logo on
  a transparent square canvas with ~4% padding, exporting
  `devweft-icon-{512,256,128,64,32}.png`, `favicon-32.png`,
  `favicon-16.png` to `packages/web/public/brand/`. The original is
  never recoloured, retouched, given glow, or reduced to a favicon
  from the full artwork; the crop script is the only derivation.
- **Wordmark**: live-text `<Wordmark/>` (weight 800, letter-spacing
  −0.03em, Geist/Inter/system fallback) replaces every text brand in
  the shell — “Dev” in `--text-primary`, “Weft” gradient dark
  #3B82F6→#22D3EE / light #1D4ED8→#0E7490 (≥4.5:1 on canvas, tested);
  `forced-colors` and print render solid CanvasText. Icon 28px left
  of the wordmark in the top bar; 96px on the empty-project welcome.
- **Glass**: `--glass` raised to ~72% alpha, `--glass-bar`,
  `--glass-blur: 16px`, `--glass-saturate: 140%`, `--edge-highlight`
  (both themes, existing colours otherwise unchanged) applied to top
  bar, sidebar, phone bottom bar + More sheet, command palette, task
  sheet/inspector, dialogs, toasts, project-switcher menu and the
  Overview rail, over a static ambient layer (electric/violet/cyan
  radial gradients ≤8% alpha, `pointer-events: none`). `@supports`
  no-backdrop-filter, `prefers-reduced-transparency` and
  `forced-colors` fall back to solid `--bg-surface`/system colours.
  Tables, forms and data stay solid.
- **Status**: one pure module `status-tone.ts` maps every task status
  (draft, ready, leased, running, checkpointed, blocked, retryable,
  awaiting-review, reviewed, integrated, approved-merge, rejected,
  failed, cancelled, plus queued/pending/review/done/completed
  aliases and unknown) to {tone, symbol, label} per DESIGN §03
  (`>` running, `+` ready, `v` verified, `?` review/unknown,
  `!` waiting/blocked/quota with reason, `x` failed, `-`
  idle/archived). `dashboard.ts` `stateTone`/`stateMeta` delegate to
  it; tables show coloured text + symbol; compact tinted chips
  (tone ~14% into surface, border tone ~40%, 6px, mono 12px) appear
  in the Overview rail, filter chips and headers. No hardcoded state
  hex remains in feature components (grep test).
- **Spacing/controls/motion**: 24px workspace padding ≥1024px / 16px
  below; header eyebrow 4px, title 32px line; rows 36px/44px;
  targets ≥40px desktop / 44px touch; one button family with
  default/hover/focus-visible/pressed/disabled/loading; inputs 36px,
  labels above, 6px radius. Motion tokens fast 120 / normal 180 /
  panel 240 / reveal 320ms, ease `cubic-bezier(.2,.8,.2,1)`; area/tab
  fade+4px rise, tab underline slide, sheets/palette slide+fade,
  toasts bottom-right 5s pause-on-hover, press scale 0.98, skeleton
  shimmer, rows animate once on first load only, running dot pulses
  only while running, Implement→Review edges dash-flow only when a
  task is running, `prefers-reduced-motion` zeroes all durations.
  No layout animation; no animation on every SSE update.

## Capabilities

### New Capabilities
_(none — `web-ui` already exists; this change modifies it.)_

### Modified Capabilities
- `web-ui`: brand lockup (icon + wordmark + favicon + welcome icon),
  glass chrome with solid fallbacks, single status-tone authority
  with §03 symbols, spacing/controls audit fixes, §09 motion budget.

## Impact

- Affected files only: `packages/web/src/{tokens.css, styles.css
  (append one `.br-` block at END), shell.tsx, nav.ts, bottom-bar.ts,
  palette-view.tsx, status-tone.ts (new), brand.tsx (new),
  state-chip.ts, dashboard.ts (delegation), workstream-view.ts,
  approvals-view.ts, tasks-view.ts, tasks-sheet.tsx, dashboard-view.tsx,
  main.tsx (welcome/loading/toast wiring), motion.ts (budget tokens)}`,
  `packages/web/index.html`, `packages/web/public/brand/**` (new),
  `packages/web/test/**`, `scripts/brand/crop-icon.py` (new),
  `openspec/changes/webui-brand-polish/**`.
- No new npm dependency, no API/contract change, no telemetry. CSP
  unchanged (`img-src 'self'` already allows the favicon/icon).
  Vite copies `public/` into `dist/`, and the SEA embed walks every
  dist file, so brand PNGs ship inside the binary automatically.
- Existing tests that pin the old chrome (flat-surface comments,
  wordmark-as-h1, toast 4500ms, panel 320ms preset) are updated in
  the same change where the new spec supersedes them; no other
  behaviour changes.

## Traceability

- **PRD**: DW-003 (terminal-first with local web UI — one system
  across surfaces), DW-021 (accessibility; WCAG 2.2 AA, never
  colour-alone), DW-024 (observability/status legibility).
- **ADR**: ADR-019 (React 19 + Vite web UI, external CSS only).
- **MASTER-PROGRAMME**: R-H20 (webui-brand-polish, task `aa61b7c2`).
- **EXECUTION.md**: no scenario text changes; branding/status
  legibility exercised through the existing web UI scenarios.
- **GitHub issue**: none yet (opened by the lead architect at
  integrate time).

## Owner approval

None required beyond the standing mandate: the crop derives from the
owner-supplied logo per their 2026-12-14 decisions; no new
dependency, spend, install, or protected setting is involved. The
original PNG is untouched and never recoloured.
