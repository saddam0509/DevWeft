# Design

## Context

`controller.createTask` / `POST /v1/tasks` / `devweft task plan` already accept `projectId`, `id`, `title`, `objective`, `acceptanceCriteria`, scope, deps, branch. The web Tasks view lists, filters, and opens a sheet for review/diff — it does not create. Recipes (M9-05) show the pattern for bundled JSON catalogues with plan-before-apply; task templates are lighter: they only fill draft fields.

## Goals / Non-Goals

**Goals:**

- Four bundled templates: `bugfix`, `feature`, `docs`, `investigate`, each with id, title, short description, objective scaffold, acceptance scaffold, optional scopeIn/scopeOut hints.
- Read-only catalogue on the controller; web and CLI consume it.
- Web New-task dialog: template picker → editable fields → POST create; failures shown via existing failure/toast paths; local-scope only.
- CLI: `--template <id>` on `task plan` merges scaffold then CLI overrides; missing template is a clear usage error.

**Non-Goals:**

- User-defined templates, marketplace, or overlay writes.
- Changing draft→ready promotion rules.
- New npm dependencies or paid services.

## Decisions

1. **Bundled JSON beside code** (like recipes): e.g. `packages/devweft/src/task-templates/bundled/*.json` loaded by a pure catalogue module; version field on each template.
2. **Fill, don’t submit:** applying a template returns field values; only an explicit create (web Submit / `task plan`) writes the store.
3. **Id generation:** web generates a kebab id from title + short suffix (or lets the user edit); CLI still requires `--id` (existing contract). Template does not invent ids silently in CLI.
4. **API:** `GET /v1/task-templates?project=` (project reserved for future filtering; V1 returns the bundled list). Optional detail by id. Admission: `read` scope.
5. **A11y:** New-task dialog matches shell modal pattern (labelled fields, Escape, focus trap, `aria-modal`) per living web-ui Accessibility baseline.
6. **Tests:** unit tests for catalogue + fill merge; serve route test; CLI flag test; web render/fixture tests (skip cleanly without react-dom).

## Risks / Trade-offs

- Shared `packages/web/src/main.tsx` / `api.ts` / `tasks-view.ts` — single worker, no parallel web IMPL on those files.
- Scaffold text must stay generic (no product secrets, no customer paths).

## Open questions

(none blocking)
