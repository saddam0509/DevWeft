## Why

The owner reviews tasks in the web sheet but it never shows what the task asked for, and the diff is always empty in real runs because workers commit on a task branch and never record a checkpoint diff. DESIGN section 06 ("Review workspace") requires the spec and acceptance checklist and the real diff (MM-14).

## What Changes

- `GET /v1/tasks/:id` carries the task contract (title, objective, scopes, acceptance criteria, expected tests, branch).
- `GET /v1/tasks/:id/diff` falls back to a git diff of the task branch against the project target branch and reports its `source`.
- The review sheet shows the contract, the diff source, the real title once, and no stray "N · unknown" line.

## Capabilities

### Modified Capabilities
- `web-ui`: task detail contract, task-branch diff, review sheet content.

## Impact

`packages/devweft/src/api/api.ts`, `checkout/diff.ts` (new), `cli/serve.ts` (seam wiring), `packages/web/src/tasks-*`, `styles.css`.
