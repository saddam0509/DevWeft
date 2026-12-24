# Proposal: sequential-drafted-tasks

## Why

Found on the 2026-12-24 fresh-install journey (habit-streaks). The model-drafted tasks come in build order but carry no dependencies, so task 1.2 started from `ai/integration` before 1.1 was integrated and rebuilt the same files (README, `habit/__init__.py`, `cli.py`). Integrating both will conflict. A dependency also counts as met once it is reviewed (task-lifecycle), but a reviewed, not-yet-integrated branch is not on `ai/integration`, so a dependant's new branch lacks that work. Task 1.1 also committed `__pycache__/*.pyc`, because a new project has no `.gitignore`.

## What Changes

- Tasks synced from a model draft each depend on the previous task in `tasks.md` order. Template drafts and manually created tasks keep today's behaviour.
- When a new task branch is created, every dependency that is reviewed but not yet integrated has its task branch merged into the new branch (in dependency order) before the worker starts. A merge conflict aborts that merge and is recorded as an event, and the task still starts from the clean base. Integration later finds the same commits already merged.
- "Start a new project here" writes a starter `.gitignore` in the first commit, listing common build artefacts (`__pycache__/`, `*.pyc`, `.venv/`, `node_modules/`, `dist/`, `build/`, `.DS_Store`). An existing `.gitignore` is never touched, and registering an existing repository writes nothing.

## Capabilities

### Modified Capabilities

- `task-lifecycle`: drafted task order and dependency branches in new checkouts.
- `project-onboarding`: starter `.gitignore` for a new project.

## Impact

- Code: `packages/devweft/src/ideation/seam.ts` (dependsOn on sync), `packages/devweft/src/checkout/index.ts` or the serve-side caller (merging reviewed dependency branches), `packages/devweft/src/cli/serve.ts` (new-project `.gitignore`).
- Tests: drafted tasks chain dependencies; a dependant's checkout contains the reviewed dependency's commit; a conflicting dependency merge is aborted and recorded; a new project has `.gitignore`; an existing repo is not changed.
- No dependency, spend or protected setting.

## Traceability

- PRD: DW-009, DW-010, DW-014, DW-022. ADRs: ADR-014, ADR-022, ADR-036. GitHub issue: none yet. EXECUTION.md: WEB-ONLY-JOURNEY.
