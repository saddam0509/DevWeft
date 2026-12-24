# Proposal: task-base-integration

## Why

Found on the 2026-12-24 fresh-install journey. Draft OpenSpec commits the BRS and the change to `ai/integration`, but a new task branch starts at the repository's `HEAD` (usually `main`). The worker therefore cannot see the spec it is meant to implement. Worker 1.1 recreated the files on its own branch, and its integration then failed with a conflict on `openspec/changes/<slug>/tasks.md`. Tasks that depend on earlier integrated tasks also start without that work.

## What Changes

- When a task has no explicit `baseRef` and the repository has `ai/integration`, its new branch starts at the `ai/integration` tip. Otherwise it starts at `HEAD`, as today.
- An explicit `baseRef` still wins. An existing task branch is reused unchanged.
- The recorded base SHA is unchanged in meaning: it is the commit the branch was created from.

## Capabilities

### Modified Capabilities

- `task-lifecycle`: Per-task checkout start point.

## Impact

- Code: `packages/devweft/src/checkout/index.ts` (start point only).
- Tests: `checkout` tests cover three cases: a branch starts from ai/integration when it exists, from HEAD when it does not, and an explicit baseRef wins.
- No dependency, spend or protected setting.

## Traceability

- PRD: DW-014, DW-022. ADRs: ADR-022, ADR-036. GitHub issue: none yet. EXECUTION.md: WEB-ONLY-JOURNEY.
