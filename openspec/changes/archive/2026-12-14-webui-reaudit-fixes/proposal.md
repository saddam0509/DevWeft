# Proposal

## Why

The 2026-12-14 functional re-audit
(`docs/research/evidence/webui-functional-audit-2026-12-14b/defects.md`)
found residual defects the R-N07/R-N10 waves did not cover: three controls
still miss the 40px/44px target floors, inline-form Cancel and the
unwired leadership/vault confirms still drop keyboard focus to `<body>`,
the Workers history timeline still needs sideways scroll at 390px with
30px row targets, and fast navigation could race `GET /v1/projects` into
HTTP 400. Fixing them closes the WCAG 2.5.8/2.4.3 and responsive-shell
gaps before the programme's verified-E2E gate.

## What Changes

- Give the "More actions for ‹id›" and "Open project ‹name›" buttons a
  ≥40px wide, ≥44px tall hit area (RD-01/RD-02).
- After any inline-form Cancel or view switch, return focus to the
  opener, or to the new view's heading when the opener is gone; never
  leave it on `<body>`; wire the leadership and vault inline confirms
  that lacked the pattern (RD-03/WD-17 remainder/WD-18).
- Enlarge Workers history timeline row targets to ≥40px tall, 44px at
  390 (RD-04), and stack the timeline so labels read without sideways
  scroll at narrow widths (WD-01).
- Raise the Knowledge search input and kind filter to ≥40px tall
  (RD-05).
- Keep the `GET /v1/remotes/<project>` 404-as-empty outcome free of a
  console error (RD-06).
- Stop rapid navigation from racing `GET /v1/projects` into HTTP 400 by
  deduping the shared load behind one in-flight request (WD-19/RD-07).

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `web-ui`: target-size floors for the menu/open/knowledge/timeline
  controls, focus restoration after inline cancel and view switch, the
  narrow-width history layout, and race-free project loading.

## Traceability

- PRD: DW-003, DW-021, DW-024
- ADR: ADR-019, ADR-041
- DESIGN.md §06 and §09
- GitHub issue: none yet
- EXECUTION.md: none affected — no scenario text changes
- Evidence: `docs/research/evidence/webui-functional-audit-2026-12-14b/defects.md`

## Impact

- Affected code (task scope): `packages/web/src/**`,
  `packages/web/test/**`, this change under
  `openspec/changes/webui-reaudit-fixes/**`. No `packages/devweft`
  change: WD-19's root cause is the client's duplicate unshared
  `loadProjects()` calls racing the server's per-connection admission,
  not a server defect.
- APIs: none. No new dependency, spend, install, or GitHub setting;
  no owner approval required.
- Out of scope: defects already closed in R-N07/R-N10, modal-dialog
  focus (verified correct), and any server-side change.
