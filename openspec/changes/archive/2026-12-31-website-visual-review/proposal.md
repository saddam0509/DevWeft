## Why

The owner reviewed the `website` branch (2026-12-21): "Fonts are not same, items look odd, padding issues, divs are not even, charts look odd and not accurate, screenshot fonts are not visible." A browser audit at 320, 390, 760, 1280 and 1440 px (dark and light) found these causes:

- Fonts: buttons and inputs used the system font, `code` used a system mono, and the mono token named fonts that are not installed. Text drew in four faces.
- Charts: the page-wide motion gate watched the whole `.site` wrapper with a 0.1 visibility ratio. A 15,000 px page never reaches it, so the gate stayed "paused" and a CSS rule forced `transform: none !important` on every chart. The quota-relay bars showed 100% in every step and the checkpoint dot sat outside its lane. The data also showed Provider A full after its reset.
- Orchestration graph: nodes sat at three heights and the worker chips overlapped the Verified node.
- Layout: unstyled app-frame bars on three pages, uneven student storyboard, a clipped Subscriptions label, a 600 px blank slot under the terminal capture, and wide gallery captures shown at one fifth scale (unreadable text).
- Web UI: the Projects table clipped the Registered column at 760 px.

## What Changes

- Self-host Geist and Geist Mono (OFL-1.1) from `packages/website/public/fonts/`; buttons, inputs and `code` inherit them. No new npm dependency.
- Motion gate observes with threshold 0.
- Quota relay: checkpoint rides the end of its lane's fill; a reset lane is empty.
- Orchestration graph: one even row; worker chips in one column under Workers.
- Shared app-frame bar styles, even storyboard grid, wider gallery columns with a link to each full-size image, wrapping title bars below 30 rem, planned terminal slot no longer reserves 16:9.
- Web UI: Projects table becomes cards from 721 to 1099 px.
- Nav label shows `&`, not the literal `&amp;`.

No product claim changes. No new dependency, analytics or network call.

## Traceability

- PRD: DW-001, DW-021, DW-024
- ADR: ADR-028 (no unverified claims), ADR-035 (no telemetry; reduced motion)
- Related: `website-guided-walkthroughs`, `website-v2-story`, `module-boundary-and-paging-labels` (3.0j)

## Impact

- Affected specs: `website`, `web-ui` (the second as a note in `module-boundary-and-paging-labels`).
- Affected code: `packages/website` (styles, modules, motion, gallery, tests), `packages/web/src/styles.css`.
