# Proposal

## Why

M6-04 shipped the learning-support backend and loopback routes, but the living requirement that learning aids appear on the web UI and TUI is still unmet in the premium shell. Wave 11 closes that gap so student/learner presets show labelled explanations and non-model aids where users already work.

## What Changes

- Wire existing `GET /v1/learning/...` and explain routes into web task/diff, Git and failure views when the learning layer is on.
- Present the same labelled aids in the Ink TUI panes (no separate learning-only surface).
- Keep aids hidden when learning is off; tests use stubs only (no paid model calls).
- Delta specs for `learning-support`, `web-ui` and `tui` to make the surface presentation requirements explicit and testable.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `learning-support`: tighten the “Learning aids appear on the web UI and the TUI” requirement with concrete web/TUI scenarios against existing routes.
- `web-ui`: add requirements for learning panels in task/diff, Git and failure views using the existing learning API.
- `tui`: add matching presentation requirements on existing panes.

## Impact

- Code: `packages/web` (task/diff/failure views, fixtures), `packages/devweft` TUI model/views and any thin API client wiring already present for learning.
- APIs: consume existing learning routes; no new dependency; no ADR change.
- Owner approval: none (no new dependency, spend, install or protected settings).

## Traceability

- PRD: DW-021, DW-003
- ADRs: ADR-019, ADR-020, ADR-041, ADR-036
- GitHub: #98
- EXECUTION.md: student/learning scenarios covered via DW-021 surfaces (scenario 6 knowledge/learning adjacency)
