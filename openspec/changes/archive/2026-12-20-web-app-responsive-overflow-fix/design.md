# Design

## Approach

Two minimal CSS/component edits, no new dependencies:

1. `packages/web/src/setup-view.ts`: drop the inline `setup-step-locked` span from each unreachable step. The reason is already carried by the button's `title` attribute, so no information is lost and the step scroller no longer stretches to 2076px.

2. `packages/web/src/styles.css`: reduce `.ov-stat strong` from 21px to 19px inside the `@media (max-width: 720px)` block so the widest KPI value (`128/134`) fits the card at 320px.

## Platform differences

- The mobile breakpoint (720px) governs the bottom-bar layout and the KPI font reduction; desktop and tablet keep 26px.

## ADR references

- ADR-019 (React 19 + Vite web UI), ADR-028 (no new dependency).