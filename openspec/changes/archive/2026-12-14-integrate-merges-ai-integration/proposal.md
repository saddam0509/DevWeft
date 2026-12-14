# Proposal

## Why

"Integrate" currently only flips the task status from `reviewed` to
`integrated`; no merge into `ai/integration` happens (R-K20 evidence F3).
The living `task-lifecycle` spec already requires the architect to
integrate reviewed work into `ai/integration`, but the conflict
handling, target-branch creation, audit trail and dirty-tree behaviour
are unspecified.

## What Changes

- Integrating a `reviewed` task performs a real `--no-ff` merge of its
  task branch into `ai/integration` in the project's source repository,
  created from the target branch when missing; `main` never changes.
- Clean merge: status `integrated` + merge commit SHA recorded in the
  task events and shown in the Web UI and TUI activity.
- Conflict: nothing changes, the task stays `reviewed`, conflicting
  paths are shown; no automatic resolution.
- The merge uses git plumbing (`merge-tree`/`commit-tree`/`update-ref`)
  so the user's checked-out branch and working tree are never touched;
  a dirty tree on `ai/integration` is refused with a clear message.
- UI labels say "Integrate into ai/integration", not "Integrate locally".

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `task-lifecycle`: adds the merge mechanics, conflict/dirty refusals
  and the audit event for `reviewed → integrated`.
- `web-ui`: activity text for integration events shows the merge SHA.

## Traceability

- PRD: DW-014, DW-022.
- ADRs: ADR-022 (per-task checkout), ADR-028 (protected branches stay
  owner-only; `ai/integration` naming).
- Evidence: `docs/research/evidence/installed-e2e-2026-12-15/README.md` F3.
- EXECUTION.md: lifecycle scenario (review → integrate → approved-merge).

## Out of scope

- Human approval of the protected-branch merge (`approveMerge` fence
  unchanged: agents never self-approve).
- Pushing `ai/integration` anywhere; automatic conflict resolution.
- Editing the living specs directly (archive syncs them).

## Owner approval required

None: no new dependency, spend, install or GitHub setting. Git plumbing
via the existing hardened host-git runner (ADR-028/023).
