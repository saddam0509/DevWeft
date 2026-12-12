# Proposal: mobile content clearance under the fixed phone bottom bar

## Why

At a 390 px phone viewport the fixed bottom bar (five primary sections
plus More) can cover scrolling content. The browser-interact evidence
(`docs/research/evidence/browser-interact-2026-12-13/REPORT.md`, Honest
limitations) observed the bar overlaying Settings mid-page in
full-page captures. Reproduction against the built app (local serve,
390×844, headless Chromium) found the real-app mechanism: the phone
media query reserves 72 px + safe area as `padding-bottom` on the
`.app-shell` **grid container**, but the document scroller only gains
that space when the grid track extends the document. For content
shorter than the viewport the shell stays at `min-height: 100vh` and
the padding sits unused below the grid area, so scroll-into-view and
keyboard focus stops land under the fixed bar — measured on Providers:
the last visible control's bottom was 61 px into the bar region after
`scrollIntoView({block:'end'})`, and `scroll-padding-bottom` was
`auto`.

Settings and every other non-primary section reached via the More
sheet share the same shell, so the fix is shell-level, not
Settings-specific.

## What this change does

- The phone media query reserves the bottom-bar clearance on the
  scrolling content itself (`.shell-main`), at least the bar's own
  height, so the document can always scroll the last content fully
  clear of the fixed bar (surgical CSS only, in
  `packages/web/src/styles.css`).
- The phone media query also sets `scroll-padding-bottom` on the
  root scroller to the same clearance, so programmatic
  scroll-into-view and keyboard focus targets are not obscured.
- The existing `.app-shell` 72 px reservation is kept unchanged so
  the change is additive and the established layout contract
  (pinned by the M9-01 correction-1 test) does not regress.

## Traceability

- PRD: DW-003 (phone bottom bar reachable, nothing hidden), DW-021
  (responsive shell at 360 px).
- ADR: ADR-019 (React web UI), ADR-041 (shell/bottom-bar design,
  correction 1), ADR-036 (OpenSpec workflow).
- GitHub issue: none yet (Agent Manager task 0ac0e412,
  IMPL-MOBILE-SETTINGS).
- EXECUTION.md scenarios: none affected (no API/behaviour change).

## Out of scope

- Any redesign of the bottom bar, More sheet, or Settings view.
- Desktop (wide) layout and the sidebar.
- M10-06 / OA-20, credentials, publish, OmniRoute/DSH.

## Owner approval

None required: no new dependency, no spend, no install, no ADR
change, no protected GitHub setting. CSS-only fix under the standing
continuous-development mandate.
