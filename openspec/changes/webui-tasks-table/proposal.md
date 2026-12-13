## Why

The owner reviewed the Web UI against `brand-guide.html` (section `webui`) and found the Tasks page does not follow it. The guide shows a compact one-line-per-task table; ours printed the whole objective in the Task cell, an always-empty MODEL column, a constant ROLE column and a wrapped "attempt 1". DESIGN.md section 06 lists id, title, phase, dependencies, owner, state, age and evidence as table defaults and forbids fabricating values. Programme item MM-14 (Web UI Control Center redesign), task R-H05.

## What Changes

- Task list rows gain `owner` (the current attempt lease owner while leased or running, else null).
- Tasks table columns become ID, Title, State, Owner, Attempt, Updated; MODEL and ROLE leave the table (the task sheet keeps them).
- Rows are one line at 1280px and wider; the phone card layout is unchanged.

## Impact

- `packages/devweft/src/api/api.ts` (task-list row shape), `packages/web` tasks view, model and styles, and their tests.
- No new dependencies. No existing web-ui requirement pins the MODEL or ROLE columns.
