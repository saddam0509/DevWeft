## Why

The owner's review of the Web UI against the brand guide (`brand-guide.html`, section `webui`) and DESIGN §06 "Navigation" found no Projects or Agents page, although the guide's navigation lists both. MM-14 asks the shell to follow that navigation. Both pages can be built on existing read routes (`GET /v1/projects`, `GET /v1/tasks`, `GET /v1/dashboard` architect leases, `GET /v1/supervision`) with no backend change.

## What Changes

- Add `projects` and `agents` shell sections (live, in the sidebar, More sheet and palette); Projects leads the Work group, Agents leads Agents & providers. The phone bottom bar's five primary items are unchanged.
- Projects page: registered projects with task counts, the active project marked, and a Switch control that reuses the shell's project selection.
- Agents page: architect leases, running workers and recent stalls, crashes and escalations, refreshed on the dashboard's cadence; an honest unavailable state when supervision answers 501.
- No new endpoints, SectionId route changes or dependencies.

## Capabilities

### Modified Capabilities

- `web-ui`: two new pages; the section count in the responsive-shell and grouped-navigation requirements becomes fifteen.

## Impact

`packages/web/src` (sections, palette, icons, two views and models, main.tsx mounts, styles), `packages/web/test`. Traces: MM-14, DESIGN §06.
