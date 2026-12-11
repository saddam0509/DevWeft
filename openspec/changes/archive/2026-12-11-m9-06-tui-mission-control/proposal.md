# Proposal: M9-06 terminal mission control

## What Changes

The existing Ink 8 TUI (a two-pane events/tasks view, `packages/devweft/src/tui/`) becomes the mission-control
surface ADR-041 decision 7 commits to: adaptive multi-pane layout, agents panel, task board grouped by state,
live log of the selected agent, provider-health strip, events ticker, command palette, task detail, filter,
help overlay, themes, and an in-terminal setup wizard (`devweft tui --setup`). ADR-020's bounded memory and
non-TTY degradation stay; the 10,000-line flood test stays green.

## Scope

In scope (single writer): `packages/devweft/src/tui/**` (extends the pure model in `model.ts`, Ink views in
`app.ts`, new pure helpers `view.ts`/`dashboard.ts`, wizard in `setup.ts`); the loopback wiring in
`packages/devweft/src/cli/tui.ts` is a **follow-on named below**; bounded tests in `src/tui/`; this change's
OpenSpec folder; evidence captures under `docs/research/evidence/tui-m9-06/`.

Out of scope: changes to the store, the API module, or the routes themselves (`GET /v1/dashboard` is
feature-detected, not implemented — M9-03 owns the backend); any new dependency; mouse input beyond pure
bindings (Ink 8 exposes no mouse events; selection/clamp logic is exposed for a later mouse pass);
`cli/tui.ts` wiring (drives the existing `TuiAppProps` seams); the status/handover files (architect-owned).

## Traceability

- PRD ids: DW-003 (mission control terminal-first), DW-024 (resilient bounded live view), DW-021 (accessibility
  without colour alone), DW-022 (untrusted lines inert), DW-001 (first-ten-minutes guided setup).
- ADRs: ADR-041 decision 7 (mission control + terminal wizard), ADR-020 (Ink TUI), ADR-018 (loopback
  client-api), ADR-017 (single writer; the TUI never opens the store), `docs/architecture/UX-API-CONTRACTS.md`
  (dashboard/discovery shapes, fixture policy until M9-03 lands).
- GitHub issue: #87 (wave 9, M9-06).
- EXECUTION.md: scenarios 2 and 8 (lease/resume lifecycle, approval-in-admission), exercised via the commands
  the palette and approve control call.

## Owner approval required

None. No new dependency, no ADR change, no network beyond the existing loopback client, no paid calls.
ADR-041 was owner-accepted on 2026-12-11.

## Architect handoff (follow-on, deliberate)

The model/view/wizard/main-entry/export deltas land here; the `cli/tui.ts` wiring (the `--setup` flag,
dashboard fetch, neutral fallback, `NO_COLOR` detection, project switching, resize column plumb, the diff
and task-patch reads) is a bounded follow-on for the review task, already scoped in this change's `tasks.md`
and `design.md` as Deliberate follow-ons. That's because `cli/index.ts` is shared and hot in wave 9. The
architect reviews and decides whether it belongs in this change or a sibling.
