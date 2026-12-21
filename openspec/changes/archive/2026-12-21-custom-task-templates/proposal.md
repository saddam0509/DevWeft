## Why

DevWeft ships four bundled task templates and nothing else. A user could not keep a template of their own, so every repeated kind of task had to be typed again.

## What Changes

- The controller keeps the owner's templates in `<dataRoot>/task-templates.json` (mode 0600, written atomically). `GET /v1/task-templates` lists the bundled templates first, then the owner's, each with a `source` of `bundled` or `user`.
- New local-scope routes: `POST /v1/task-templates`, `PUT /v1/task-templates/:id` and `DELETE /v1/task-templates/:id`. The controller checks the shape (slug id, required fields, 8000 characters per field, 100 templates at most). A bundled id cannot be created, changed or removed. Every write adds an audit event.
- `devweft templates list|show|add|update|remove` and the web New-task dialog ("Save as template", "Update template", "Delete template") use these routes. Update and delete show only for the owner's templates.
- `task plan --template <id>` and the web template picker accept the owner's templates, because they read the same list.

No new dependency. The bundled catalogue and its ids are unchanged.

## Traceability

- PRD: DW-009, DW-021, DW-024
- ADR: ADR-018 (IPC protocol), ADR-019 (web UI), ADR-020 (TUI and CLI)
- Issue: none yet
- Scenarios: see `specs/task-templates/spec.md`

## Impact

- Affected specs: `task-templates`
- Affected code: `packages/devweft/src/task-templates/{index,user}.ts`, `api/api.ts`, `cli/{serve,templates,index}.ts`; `packages/web/src/{task-templates,template-api,task-dialog,task-dialog-view}`; tests `user.test.ts`, `serve-task-templates.test.ts`, `templates.test.ts`, `web/test/user-templates.test.ts`.
