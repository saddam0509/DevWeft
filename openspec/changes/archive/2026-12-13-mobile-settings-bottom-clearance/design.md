# Design: mobile content clearance under the fixed phone bottom bar

## Context

The phone shell (`packages/web/src/styles.css`, `@media (max-width:
720px)`) already reserves `padding-bottom: calc(72px +
env(safe-area-inset-bottom, 0px))` on `.app-shell`. That is a grid
container, not the scroller: when the main track is shorter than the
viewport, `.app-shell` is held at `min-height: 100vh` and the padding
falls below the grid content area, outside the document scroll
height. The document therefore gains no scroll room, and
scroll-into-view / focus scrolling can leave the target under the
fixed `.bottom-bar` (measured: Providers last control 61 px under the
bar after `scrollIntoView({block:'end'})`).

## Decision

Surgical CSS in the existing phone media query only
(`packages/web/src/styles.css`):

1. `.shell-main { padding-bottom: calc(72px +
   env(safe-area-inset-bottom, 0px) + var(--space-3)); }` — the
   scrolling content itself carries at least bar-height clearance
   (the 72 px shell reservation plus the main's existing 24 px bottom
   padding, preserved by adding `--space-3` rather than replacing
   it). This applies to every section, primary and More-sheet alike,
   because all render inside `.shell-main`.
2. `:root { scroll-padding-bottom: calc(72px +
   env(safe-area-inset-bottom, 0px) + var(--space-3)); }` — the root
   scroller honours the clearance for programmatic scroll-into-view
   and keyboard focus.

The existing `.app-shell` 72 px reservation stays untouched, and the
M9-01 correction-1 test pinning it must keep passing.

## Alternatives considered

- Settings-only bottom padding: rejected — the defect is shell-level
  and affects every More-sheet section (Providers measured).
- Making `.shell-main` a fixed-height scroll region: rejected —
  larger behavioural change (nested scrolling, sticky topbar/grid
  interplay) than this defect warrants.

## References

- ADR-019 (React web UI), ADR-041 (premium shell, bottom bar
  correction 1), ADR-036 (OpenSpec).
- Evidence: `docs/research/evidence/browser-interact-2026-12-13/REPORT.md`
  (Honest limitations); local 390×844 headless reproduction against
  the built app.

## Platform notes

CSS-only; identical behaviour on Linux/macOS/Windows browsers.
`env(safe-area-inset-bottom)` degrades to `0px` where unsupported,
matching the existing bars' treatment.
