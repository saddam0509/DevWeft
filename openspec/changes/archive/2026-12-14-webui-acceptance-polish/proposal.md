## Why

The R-K12 installed-build acceptance run (docs/research/evidence/acceptance-installed-2026-12-14) found web polish gaps F2-F4: only three pages carry the brand guide section 02 "AREA / PAGE" eyebrow, the Ctrl+K palette list did not visibly reach Plugins, Settings and About, and the task sheet repeated state values and ran actor and time together.

## What Changes

- One shared eyebrow in the shell, derived from the sidebar group and section label; per-page eyebrows removed.
- Palette: every section is always listed (task cap unchanged) and the highlighted row scrolls into view.
- Task sheet: no repeated state or id in the timeline; actor and time separated.
- Status guide lists Ready; the `ready` state is labelled "Ready" everywhere.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `web-ui`: adds two requirements (section eyebrows, palette reaches every section).

## Impact

packages/web/src (shell, palette, tasks view/model, styles) and packages/web/test. No API or dependency change.
