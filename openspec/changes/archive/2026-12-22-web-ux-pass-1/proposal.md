## Why
The owner reported many UI/UX issues in the web app. A real-browser audit of the installed build (`docs/research/evidence/web-ux-audit-2026-12-22/FINDINGS.md`, 32 screens) found broken metric layout, raw machine text shown to people, self-contradicting status panels and one wrong eligibility verdict. (DW-021, DW-026; ADR-041; owner request 2026-12-22.)

## What Changes
Pass 1 fixes U01–U13 from the findings:
- Overview: metric chips laid out as label / value / hint; the 14-day trend drawn as a small bar chart with a text alternative; a uniform lifecycle stepper; dependency flow with connectors; correct plurals.
- Readable failure reasons and log lines (no raw event-kind lists or event ids).
- Architect plan panel states one consistent story when no architect is available.
- One empty marker and `~`-abbreviated home paths everywhere.
- Human-readable scan time; labelled action columns.
- A styled expired-link page.
- The Models view agrees with the scheduler on eligibility, and a missing catalogue is a quiet empty state, not a console error.

## Impact
`packages/web/src/*` (views, `styles.css`), the expired-link page in `packages/devweft/src/api`, the models route if U13 needs it, web tests. No new dependency, no colour token change. Before/after screenshots in the evidence folder.
