# Proposal

## Why

Wave 11’s remaining delivery item is **task templates**. The controller already creates draft tasks (`POST /v1/tasks`, `devweft task plan`), but the web Tasks view only lists and reviews — newcomers still invent objective and acceptance text from scratch. Bundled scaffolds (bugfix, feature, docs, investigate) close that gap without new dependencies (ADR-041 Wave 11 note; DW-003/DW-021/DW-024).

## What Changes

- Ship a small set of **bundled task templates** (versioned JSON) that pre-fill title/objective/acceptance (and optional scope hints) for common work kinds.
- Expose them read-only over the loopback API and in the CLI (`task plan --template <id>`).
- Add a **New task** flow on the web Tasks surface: pick a template → edit fields → create a draft via the existing `POST /v1/tasks` (local scope).
- Deterministic tests for template catalogue shape, apply/fill behaviour, web render, and CLI flag; no live model calls.

## Capabilities

### New Capabilities

- `task-templates`: bundled catalogue, read API, CLI fill into `task plan`, apply semantics (fill only — never auto-ready or auto-lease).

### Modified Capabilities

- `web-ui`: Tasks view gains an accessible New-task flow that consumes task templates and posts drafts through the existing create route.

## Impact

- Code: `packages/devweft` (templates module, serve route, CLI), `packages/web` (Tasks New-task UI + tests).
- APIs: `GET /v1/task-templates` (and optional `GET /v1/task-templates/:id`); create path remains `POST /v1/tasks`.
- Deps: none. Owner approval: none unless a new dependency is proposed (escalate then).

## Out of scope

- Changing the task state machine, scheduling, or checkout rules.
- User-authored/imported templates (V2); only bundled templates in this change.
- Auto-promoting draft→ready or starting workers from the New-task UI.
- TUI new-task composer (CLI + web only here).
- M10-06 / OA-20.

## Traceability

- PRD: DW-003 (web control surface), DW-009/DW-024 (task fields and reviewability), DW-021 (student accessibility / first-run ease)
- ADRs: ADR-041 (Wave 11 delivery), ADR-019, ADR-018, ADR-036, ADR-014
- GitHub: none yet (create on approve)
- EXECUTION.md: architect plans a task in draft; student first-task adjacency
