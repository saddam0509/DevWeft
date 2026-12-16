# Tasks: cli-task-lifecycle-subcommands

Test-first per design.md. No commit; worker leaves tree for architect REVIEW.

## 1. CLI dispatch (one worker)

- [ ] 1.1 `cli/task-lifecycle.test.ts` (failing): all 10 subcommands — 200 path, 409 refusal naming current state, 403 via read-scope principal, JSON output, `request-changes` note required (exit 2), edit cycle error surface, unreachable controller exit 4.
- [ ] 1.2 `packages/devweft/src/cli/index.ts`: add `cancel`, `hold`, `release-hold`, `hold-draft`, `mark-ready`, `pause`, `retry`, `request-changes`, `edit`, `delete` subcommands to the `task` dispatch block, each posting `{ command: ... }` to `POST /v1/tasks/:id/commands` via the loopback client; extend usage/help text.

## 2. Verify (architect)

- [ ] 2.1 Targeted tests green: `node --test packages/devweft/src/cli/task-lifecycle.test.ts`.
- [ ] 2.2 `npm run check` clean; typecheck clean; `openspec validate cli-task-lifecycle-subcommands --strict` valid; lint clean in changed files.
- [ ] 2.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect).
