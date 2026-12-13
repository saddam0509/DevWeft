## Why

The owner's review against the brand guide (`brand-guide.html`, `#webui`)
found the Overview shows a state board whose columns mostly read "N tasks
— view in Tasks", while the guide and DESIGN.md section 06 specify a
workstream table plus the orchestration flow as the main area (MM-14:
no invented data). The board duplicated the stat tiles and flow counts
and carried an agent-to-board thread overlay with no real content.

## What Changes

- Add a "Workstream" panel after the Orchestration flow panel: the
  selected project's eight most recently updated tasks (Task, State,
  Owner, Updated) and a "View all N tasks" link into Tasks.
- Remove the state board, `boardColumnModel`, the agent-to-board thread
  overlay (`threads.ts`, pair dots) and their styles; keep Live agents.
- Dashboard requirement modified: no task board; workstream table.

## Impact

Web UI only (`packages/web`). No API change: rows come from the existing
`GET /v1/projects/:id/tasks` via `loadTasks`. Traces: DESIGN.md section 06,
MM-14, MASTER-PROGRAMME R-H08.
