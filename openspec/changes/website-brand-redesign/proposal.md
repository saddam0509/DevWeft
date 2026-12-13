# Proposal

## Why

The marketing website already ships on the owner's new brand tokens (R-G01,
`brand.tokens.json` → `--p-*` projection), but its header/hero/footer still use the
old pine/ochre mark SVGs, its hero headline predates the locked §05 narrative
("One workflow. Many agents. You stay in control."), and its motion predates the
§09 duration tokens. Root `DESIGN.md` §02/§05/§09 and `packages/website/docs/DESIGN.md`
require a text wordmark on dark surfaces until a simplified vector emblem is
owner-approved, a §05 hero/sequence narrative, restrained token-timed motion, and
WCAG 2.2 AA. R-J01 (MASTER-PROGRAMME MM-16, workstream J) closes that gap without
inventing claims or assets.

## What Changes

- **Dark-surface brand becomes a text wordmark.** Header, hero brand signal and
  footer use the text "DevWeft" on the dark canvas. The old
  `public/brand/devweft-mark.svg` / `devweft-wordmark.svg` (pine/ochre art) stop
  being used in header/hero/footer and are listed for owner replacement. The
  original `DevWeft Logo.png` stays untouched and is used only inside a light
  neutral inset on the home page (never directly on dark, never as favicon).
- **Hero narrative follows §05.** H1 "One workflow. Many agents. You stay in
  control.", subhead "Coordinate AI coding agents, manage development tasks and
  inspect progress from one workspace.", primary CTA "Get started" (README),
  secondary CTA "See it in action" (internal `#/how-it-works`). The single
  hard-fact line and the real dashboard capture stay; a small capture-origin
  note labels the screenshots as captured from the current build.
- **Motion follows §09 tokens.** Hero enter 650ms (`hero`), tab/rail transitions
  180ms (`normal`), entrances 320ms (`reveal`), hover 120ms (`fast`), standard
  easing `cubic-bezier(.2,.8,.2,1)`. Everything is CSS-only, one-shot where the
  design says so, and fully off under `prefers-reduced-motion: reduce` (global
  kill-switch already guarantees transitions/animations are forced off and
  content stays in the DOM).
- **No new surface, route, dependency or network call.** All eight hash routes
  stay. No CDN, no external font, no analytics, no server code. Product imagery
  stays the existing real captures under `public/product/` via `assets.ts`.
- **Document titles/OG follow the new headline** where the title asserts the
  old tagline; description text stays the single accurate source (local-first,
  multi-agent, no free-forever promise). Favicon stops pointing at the old mark
  SVG; until an owner-approved emblem exists, the site uses a token-coloured
  text-based inline SVG data URI favicon that is not a traced logo.

Out of scope: Web UI / TUI redesigns (MM-14/MM-15), tracing the PNG into SVG or
inventing a new emblem, bundle self-hosting Geist (separate licence-reviewed
follow-on), fresh product captures, publication, and committing/pushing.

## Capabilities

### New Capabilities
- (none — this change modifies the existing `website` capability only.)

### Modified Capabilities
- `website`: dark-surface brand is a text wordmark (PNG light-inset only, old
  mark SVGs retired from header/hero/footer, listed for owner replacement);
  §05 hero narrative and CTA pairing; §09 motion tokens with reduced-motion
  parity; capture-origin labelling for product imagery.

## Impact

- Affected at apply time: `packages/website/src/components/Nav.tsx`,
  `packages/website/src/components/Footer.tsx`, `packages/website/src/pages/Home.tsx`,
  `packages/website/index.html`, `packages/website/src/styles.css` (text-wordmark
  + hero/motion rules), and the two brand-visual guards in
  `packages/website/test/home-terminal.test.ts` / `landing.test.ts` that pin the
  old mark SVG (updated to pin the text wordmark + light-inset PNG instead).
  Evidence screenshots land under
  `docs/research/evidence/website-brand-redesign-2026-12-13/`.
- No new npm dependency, no paid service, no telemetry, no API change, no route
  change. Tokens remain the R-G01 `--p-*` projection; no token value changes.

## Traceability

- **PRD**: DW-001 (one open-source product, one brand), DW-003 (terminal-first
  with local web UI — same system across surfaces), DW-021 (accessibility;
  WCAG 2.2 AA), DW-024 (observability/status legibility).
- **ADR**: ADR-019 (React/Vite), ADR-023 (Linux/macOS/Windows considered),
  ADR-028 (no new dependency without licence review; static hosting), ADR-029
  (two-package workspace), ADR-035 (no telemetry / no font CDN), ADR-036
  (OpenSpec workflow).
- **MASTER-PROGRAMME**: MM-16 (website redesign), workstream J, task R-J01.
- **EXECUTION.md**: §Minimum end-to-end acceptance scenarios — none changed;
  branding accuracy traces to the website spec's accurate-claims requirement.
- **GitHub issue**: none yet (issue to be opened by the lead architect at
  integrate time).

## Owner approval

None required to propose or apply this redesign within existing rules. Owner
approval **is** required before: shipping an approved simplified vector emblem /
light wordmark derivative (replaces the text wordmark), self-hosting Geist,
publishing the site to a free host, and any spend/install/GitHub setting
(recorded in OWNER-ACTIONS; independent work continues).
