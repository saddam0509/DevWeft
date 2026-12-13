# Proposal: product-screens-refresh (R-J02)

## Why

The website's six product screenshots predate the R-H01 Web UI Control
Center redesign (flat surfaces, grouped sidebar, 2x2 phone tiles) and
the R-G01 brand. They show the old indigo/aurora look, so the
"captured from the current build" captions are no longer true
(MM-14/MM-16). Separately, R-L02 found that at 390px the Overview
cards sit about 4px from the screen edges
(`installed-e2e-rerun-2026-12-13/screenshots/theme-dark-390.png`):
phone main content carries only `--space-1` (4px) horizontal padding.

## What changes

- Re-capture the six `packages/website/public/product/*.png` assets
  from the current Control Center build, served on loopback from this
  worktree with seeded local data (disposable repo + CLI tasks). Same
  filenames, 1440x900, dark theme. Captions/alt text updated to
  describe what the new images show; claim guards pinned to the new
  text.
- Phone gutter: at <=720px the main content gets at least
  `--space-3` horizontal padding plus safe-area insets, so cards
  never touch the screen edge. Bottom-bar clearance (78px) and the
  2x2 tile grid are unchanged.

## Out of scope

- Website layout/copy beyond the screenshot alt/caption text.
- Any `packages/web` behaviour change beyond the phone gutter.
- Committing, pushing, archiving, or host configuration changes.

## Traceability

- PRD: DW-001, DW-003, DW-024 (website claims/assets); DW-021 (web UI).
- ADR: ADR-019 (web UI), ADR-028 (website package), ADR-029 (workspace),
  ADR-035 (no telemetry), ADR-041 (Control Center design system).
- GitHub issue: none yet (tracked by Agent Manager task `4d742eae`).
- EXECUTION.md scenarios: website screenshot claim and phone-layout
  scenarios in the `website` and `web-ui` capability specs.
