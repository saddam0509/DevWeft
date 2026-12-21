# Proposal

## Why

The web app (React 19 + Vite) ships responsive layouts, but an audit at 320/390/768/1024/1280/1440px found two overflow defects on small screens: the setup wizard step navigation inlined a long locked-step reason string that made the horizontal scroller 2076px wide, and the overview KPI value text overflowed its card at 320px. These make the app look broken on phones.

## What Changes

- Remove the inline locked-step reason text from the setup wizard step navigation (keep it as a `title` tooltip) so the step scroller stays short.
- Reduce the mobile overview KPI value font size so it fits the card at 320px.
- Add a responsive layout requirement to the `web-ui` capability.

## Capabilities

### Modified Capabilities

- `web-ui`: add responsive overflow requirements for setup step navigation and overview KPI cards.

## Impact

- **Code:** `packages/web/src/setup-view.ts`, `packages/web/src/styles.css`.
- **Tests:** existing web test suite (798 tests, 0 failures after the change).
- **Dependencies:** none.

## Traceability

- **PRD:** DW-003, DW-024.
- **ADRs:** ADR-019, ADR-028.
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** web app build/preview checks.