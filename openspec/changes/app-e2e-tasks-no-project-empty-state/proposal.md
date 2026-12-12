# Proposal: Tasks view shows guidance (not a raw 400) when no project is selected

## Why

E2E evidence `docs/research/evidence/app-e2e-2026-12-13/REPORT.md` (D1), live SEA on loopback :4199: a first-run user with no projects opens **Tasks** and sees "Request failed / project query parameter is required" (HTTP 400 `GET /v1/tasks?project=`). `useTasks('')` in `packages/web/src/main.tsx` fetches unconditionally; `TasksView` renders the failure branch before the empty state, so the existing no-project copy (`tasksEmptyCopy`) is unreachable. The living `web-ui` spec requires each view to render "its endpoint data or an explicit empty/error state"; a raw API sentence with no next step fails that intent for the most common first-run path.

## What Changes

- When `projectId === ''`, `TasksView`/`useTasks` SHALL NOT call `listTasks`; it renders the existing no-project empty state (message + hint pointing at project registration) with no New-task control.
- Failure rendering for a selected project with a real request error is unchanged.
- No API change. No new copy beyond reusing `tasksEmptyCopy('')`.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `web-ui`: "Views cover control surface" gains a scenario for Tasks with no project selected.

## Out of scope

- Project registration flow itself; dashboard/palette behaviour; CLI `task status --project` flag consistency (recorded as D3 in the evidence report, not this change).

## Traceability

- PRD: DW-003, DW-024. ADR: ADR-019, ADR-041.
- Evidence: `docs/research/evidence/app-e2e-2026-12-13/` (`section-tasks.png`, `playwright.log`).
- GitHub issue: none yet. Owner approval: none (no new dependency, spend, or settings).
