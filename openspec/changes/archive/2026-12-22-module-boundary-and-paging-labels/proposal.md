## Why

The 2026-12-21 solution audit (`docs/research/evidence/solution-audit-2026-12-21/REPORT.md`) found three gaps. The owner answered the open questions the same day: fix all three.

- `node scripts/check-boundaries.ts` reported 10 imports that skip a module's `index.ts` (ADR-029). `npm run check` is a CI gate, so it failed.
- The Web UI pager said only "42 items". A user on page 1 could not see that the page holds 25 of them. Overview counts all projects, the Tasks list counts one project, and nothing said so.
- The Projects area had a first tab also named "Projects". R-H19 (no tab repeats its area name) held only through a test exception.

## What Changes

- Boundary: re-export the needed symbols from each module's port and import from there. `cli/serve.ts` and `ideation/seam.ts` use `ideation/index.ts`, `api/index.ts`, `store/index.ts`. `cli/tui.ts` uses `tui/pure.ts` (Ink-free; the Ink barrel stays lazy-loaded). `ideation/ideation.test.ts` builds its store and controller from the public ports and no longer imports `controller/harness.ts`. No behaviour change.
- Pager label: "25 of 87 items" when the page holds part of the list; "14 items" when it holds the whole list.
- The first Projects tab is renamed "All projects". The eyebrow reads "Projects / All projects". The R-H19 test exception is removed.

## Traceability

- PRD: DW-022 (module boundaries), DW-003, DW-024 (web UI)
- ADR: ADR-029 (module ports), ADR-036 (CI gates)
- Audit: findings F1, F2, F5; owner answers Q1–Q3
- GitHub issue: none yet
- EXECUTION.md scenarios affected: none

## Impact

- Affected specs: `repository-build`, `web-ui`
- Affected code: `packages/devweft/src/{cli,ideation,tui}`, `packages/web/src/{pager,palette}.ts` and their tests.
- Not changed: the 14-vs-42 gap between the Tasks list (one project) and Overview (all projects). That is by design; the pager now makes the paging visible. A cross-project total in the Tasks header is a follow-up, not part of this change.
