# Proposal: web-tui-ux-polish

## Why

The pack storage lifecycle, trust boundaries and install profiles (R-Q02/R-Q03/R-Q05)
exist in the Store, API and CLI, but the Web UI and TUI show no pack or profile surface.
The owner also asked for an interactive, modern, animated Web UI and TUI while keeping
the current colours and accessibility (reduced motion, focus, honest unknown values).
(DW-021, DW-005; ADR-041; PRD DW-026 surfaces.)

## What changes

- Web UI: a "Packs & install profiles" panel in the Learn area (`packages/web/src/packs-panel.tsx`)
  over `GET /v1/packs` and `/v1/packs/profiles/*`. It shows per-pack state/size/tier/digest,
  managed totals, user-owned data, the five profiles, an explicit plan preview and
  confirm-after-preview apply. Unknown sizes render `unknown`, never `0`.
- Motion: entrance rise, staggered cards, skeleton shimmer, empty-state float and hover
  lift in `styles.css`; all disabled under `prefers-reduced-motion`.
- TUI: plain-text pack storage and profile-choice renderers (`packages/devweft/src/tui/packs.ts`)
  with tests; NOT yet wired into an interactive screen (tracked in tasks).
- Tests: `packages/web/test/packs-view.test.ts` (view model), `packages/devweft/src/tui/packs.test.ts`.

## Out of scope / limits

- No new dependency, no colour token change, no network beyond the same-origin loopback API.
- Playwright screenshots and interactive TUI wiring remain pending (no browser binary and
  no interactive TUI verification in the sandbox); no visual claim is made.
- Learning path catalogue expansion is tracked separately in `learning-path-catalogue`.

## Traceability

DW-021, DW-005, DW-026; ADR-041, ADR-017 (single writer), ADR-028 (no new dependency);
R-Q02, R-Q05; AC-03 (2026-12-18 owner request for modern animated Web UI/TUI).
