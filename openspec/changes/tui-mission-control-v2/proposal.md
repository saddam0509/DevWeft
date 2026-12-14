# Proposal: tui-mission-control-v2

## Why

The TUI does not yet follow brand-guide §04/§05 (TF-01): motion tokens and worker
state history are missing (TF-02), and the owner requires the terminal to be better
than the Agent Manager TUI (TF-03) against the owner-approved mockup (TF-04). The
owner approved `docs/brand/tui-mockup-2026-12-15/mission-control-160x44.png` on
2026-12-15 (decision 4); this change specifies rebuilding the TUI to that mockup.

## What Changes

- Re-layout the full-screen TUI at 160×44: header (brand, project, branch,
  integration SHA, connection, epoch, role, clock), view tabs 1–7 with counts plus
  a search field, a 7-tile KPI strip, three panes (project tree + OpenSpec changes
  with progress + views; task-scoped session, worker state history, next action,
  needs-attention; providers with quota, resources, sandbox/lease, last update),
  a command line, and a key-hint footer.
- Responsive breakpoints: 160+ full; 120–159 right pane behind a toggle; 100–119
  single pane plus pane switcher; below 100 graceful degradation. Never overflow,
  exact `rows × cols` fit preserved.
- Truecolor tokens exactly as the mockup, 256-colour and 16-colour ANSI fallbacks,
  `NO_COLOR`/`--no-color` with text labels on every state (never colour alone).
- Motion tokens (120/180/240/320 ms), event-driven redraw only, bounded buffer,
  reduced motion honoured; under 5% CPU idle.
- All data from the shared view model (`GET /v1/dashboard` overview, R-U01 paging
  and `GET /v1/search`, R-U03 change picker); the TUI derives nothing. Fixture
  fallback for offline tests and older controllers.
- Every footer key works with a scenario: Tab, 1–7, `/`, `f`, `:`, `n` (R-U03
  change picker), `r`, Enter, `?`, `q`.
- Worker state history from store events: window, legend, axis, right-hand state
  label, unknown/stale gaps as idle, drill-down to source events.
- **BREAKING** (keymap/layout): view keys become 1–7 (Specs, Files replace
  Activity/Setup/Settings slots); `/` becomes global search (filter is `f`);
  `f` in navigation is filter, not only focus mode; `n` opens the new-task
  change picker (existing steer meaning is preserved in its view/context per
  the keymap delta — see design D6). Setup/Settings remain reachable via the
  palette (`:`) and `--setup`, not numbered views.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `tui`: mission-control layout, KPI strip, colour/motion/perf contracts, worker
  state history, shared-view-model data binding, acceptance screenshots.
- `tui-keymap`: 1–7 views, `/` global search vs `f` filter, `:`, `n` picker,
  `r`, Enter, `?`, `q` — one meaning per key per view, modal rules preserved.

## Impact

- Affected code (build change, not this spec): `packages/devweft/src/tui/**`
  (`model.ts`, `app.ts`, `dashboard.ts`, renderer) and the loopback host adapters
  in `packages/devweft/src/cli/tui.ts`. Reuse existing renderer/model; no new
  dependency.
- Data contracts consumed: `GET /v1/dashboard` (+`overview`, R-U04), paginated
  lists and `GET /v1/search` (R-U01), task-create change picker (R-U03), SSE
  events by `Last-Event-ID` (ADR-018). No admission, scope, or CSP change.
- Out of scope: implementing the layout (follow-up build task), Web UI, website,
  non-TTY degradation (unchanged living requirement), setup wizard content.

## Traceability

- PRD: DW-003 (terminal first), DW-021 (keyboard/help), DW-022 (degradation),
  DW-024 (bounded live views, SSE).
- ADRs: ADR-018 (loopback API/SSE), ADR-020 (Ink TUI), ADR-036 (OpenSpec),
  ADR-041 decision 7 (Mission Control layouts). ADR conflict: none; the 1–7
  view renumbering amends the `tui-keymap` living spec via this change.
- Feedback: TF-01..TF-04, UF-09 (search), UF-10 (KPIs), UF-13/decision 1
  (tasks↔OpenSpec picker), UF-14 (one shared view model), decision 4 (mockup).
- GitHub issue: none yet (Phase U queue task 840171dc).
- EXECUTION.md: scenario 8 (admission/approval scope unchanged).
- Owner approval: mockup approved 2026-12-15; no new dependency, spend, or
  install required by this spec.
