# Proposal: overview-kpis-per-project

## Why

Found on the 2026-12-24 fresh-install journey: a just-created, empty project's Overview showed "Oldest review 4m · First-pass 1/1", which were another project's numbers. `GET /v1/dashboard` computes the overview KPIs across the whole workspace (`projectId: null`), while the web and TUI show them on a project page as that project's figures.

## What Changes

- `GET /v1/dashboard?projectId=<id>` scopes the overview KPIs to that project: review queue, first-pass, worker utilisation (active count), and integrations. `overview.projectId` echoes the id. An unknown id gets 404 `not-found`; a malformed id gets 400.
- Without `projectId` the response is unchanged (workspace-wide, `projectId: null`).
- The web Overview and the TUI Command Center pass the current project.

## Capabilities

### Modified Capabilities

- `client-api`: dashboard overview can be project-scoped.

## Impact

- Code: `packages/devweft/src/cli/serve.ts` (buildOverview filters tasks, reviews and events by project), `packages/devweft/src/api/api.ts` (query param), `packages/web/src/dashboard.ts` and its caller, and the TUI client that reads `/v1/dashboard`.
- Tests: two projects with different reviews give different KPIs; no param stays global; unknown id 404; web and TUI send the param.
- No dependency, spend or protected setting.

## Traceability

- PRD: DW-003, DW-024. ADRs: ADR-019. GitHub issue: none yet. EXECUTION.md: WEB-ONLY-JOURNEY.
