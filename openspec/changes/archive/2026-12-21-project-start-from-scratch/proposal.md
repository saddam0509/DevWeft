## Why

DevWeft registers only a folder that already exists and is already a git work tree. A user who wants to start a project from nothing had to create the folder, run `git init` and make a first commit by hand. Task worktrees need a commit to branch from, so a bare `git init` was also not enough.

## What Changes

- `POST /v1/projects` accepts an opt-in `create: true`. The controller then creates a missing folder (its parent must exist), runs `git init` in a folder that is not yet a work tree, sets the target branch (default `main`), and gives a repository with no commit one empty first commit. Existing files are never added, moved or changed. A repository that already has commits is left alone.
- Without `create`, every refusal is unchanged.
- `devweft project add <id> <path> --create` and a "Start a new project here" checkbox in the web register form send the flag.
- A refused request (bad branch, missing parent, duplicate id) leaves no folder behind.

No new dependency. The path rule (absolute, no symlink escape) and the duplicate refusal still apply.

## Traceability

- PRD: DW-003, DW-009, DW-015
- ADR: ADR-018 (IPC protocol), ADR-020 (TUI and CLI), ADR-019 (web UI)
- Issue: none yet
- Scenarios: see `specs/project-onboarding/spec.md`

## Impact

- Affected specs: `project-onboarding`
- Affected code: `packages/devweft/src/cli/serve.ts`, `project.ts`, `index.ts`; `packages/web/src/projects.ts`, `shell.tsx`; tests `serve-project-create.test.ts`, `project.test.ts`, `web/test/projects.test.ts`.
