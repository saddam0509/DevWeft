## Why

The owner brand guide section 05 (Interaction patterns) asks for a "Worker state history" timeline backed by controller evidence, with legend, data table, unknown gaps and drill-down. DESIGN section 06 (agent pages) and MM-14 require it. The controller already records every status change as a `transition` event but the web UI cannot read that history.

## What Changes

- New read-only route `GET /v1/history` listing stored task transitions for a project.
- Agents page gains a project-scoped "Worker state history" SVG timeline, legend, window selector and a toggleable data table.
- Gaps before the first recorded transition are shown as unknown, never interpolated.

## Impact

Affected specs: web-ui. Code: packages/devweft/src/api/api.ts, packages/web/src.
