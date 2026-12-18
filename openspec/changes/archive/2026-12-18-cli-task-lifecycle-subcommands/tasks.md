# Tasks: cli-task-lifecycle-subcommands

Test-first per design.md. No commit; worker leaves tree for architect REVIEW.

## 1. CLI dispatch (one worker)

- [x] 1.1 `cli/task-lifecycle.test.ts` (failing): all 10 subcommands — 200 path, 409 refusal naming current state, 403 via read-scope principal, JSON output, `request-changes` note required (exit 2), edit cycle error surface, unreachable controller exit 4. — done in `bb1e00aa`; tests in `task-lifecycle.test.ts`.
- [x] 1.2 `packages/devweft/src/cli/index.ts`: add `cancel`, `hold`, `release-hold`, `hold-draft`, `mark-ready`, `pause`, `retry`, `request-changes`, `edit`, `delete` subcommands to the `task` dispatch block, each posting `{ command: ... }` to `POST /v1/tasks/:id/commands` via the loopback client; extend usage/help text. — done in `bb1e00aa`.

## 2. Verify (architect)

- [x] 2.1 Targeted tests green: `node --test packages/devweft/src/cli/task-lifecycle.test.ts`. — pass in the 2026-12-18 targeted run (31/31 with `tui-lifecycle.test.ts`); live `task review` exercised against a real controller.
- [x] 2.2 `npm run check` clean; typecheck clean; `openspec validate cli-task-lifecycle-subcommands --strict` valid; lint clean in changed files. — typecheck exit 0; lint 0 errors; check result recorded in the 2026-12-18 status entry.
- [x] 2.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect). — updated 2026-12-18.
