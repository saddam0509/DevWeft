# Proposal

## Why

The Architect plan views (TUI overlay and Web panel) always show the `standard` task weight because the serve seam hardcodes it and the API takes no weight parameter. A plan built for a `heavy` or `critical` task looks identical to one built for a `trivial` task, so the owner cannot see which ladder step a given task weight uses.

## What Changes

- The API `GET /v1/architecture` accepts an optional `weight` query param (validated against the task-weight list; unknown values are refused with 400).
- The serve seam builds the plan for the requested weight (default `standard`).
- The TUI overlay picks the weight from an optional token in the palette text (e.g. `architect heavy`).
- The Web panel gets a weight selector that refetches the plan.
- The view models already render the weight from the payload; tests cover a non-standard weight.

## Capabilities

### Modified Capabilities

- `client-api`: `GET /v1/architecture` accepts an optional validated `weight` param.
- `tui`: architect plan overlay supports a per-task weight.
- `web-ui`: Architect plan panel supports a per-task weight selector.

## Impact

- **Code:** `packages/devweft/src/api/api.ts`, `packages/devweft/src/cli/serve.ts`, `packages/devweft/src/cli/tui.ts`, `packages/devweft/src/tui/app.ts`, `packages/web/src/architecture-panel.tsx`.
- **Tests:** TUI architecture test, Web architecture-view test.
- **Dependencies:** none.

## Traceability

- **PRD:** DW-003, DW-011, DW-024.
- **ADRs:** ADR-017, ADR-018, ADR-019, ADR-020, ADR-028.
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** TUI/Web architect plan checks.