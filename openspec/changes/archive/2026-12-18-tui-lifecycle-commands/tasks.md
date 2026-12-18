# Tasks: tui-lifecycle-commands

Test-first per design.md. No commit; worker leaves tree for architect REVIEW.

## 1. TUI lifecycle (one worker)

- [x] 1.1 `cli/tui-lifecycle.test.ts` (failing): `mark-ready`, `hold-draft`, `edit`, `delete` command bodies; confirm step for delete; edit cycle error surface; refusals 409/400/403; `--json` output. — done in `bb1e00aa`; 18 tests in `tui-lifecycle.test.ts`.
- [x] 1.2 `packages/devweft/src/cli/tui.ts`: extend `lifecycleCommandBody`/`runLifecycleCommand` action union to include `mark-ready`, `hold-draft`, `edit`, `delete`; wire into TUI task action menu/detail keys with confirm for `delete`. — done in `bb1e00aa` (`tui.ts` plus `tui/app.ts` and `tui/model.ts` wiring).

## 2. Verify (architect)

- [x] 2.1 Targeted tests green: `node --test packages/devweft/src/cli/tui-lifecycle.test.ts`. — 31/31 pass for `task-lifecycle.test.ts` + `tui-lifecycle.test.ts` (2026-12-18).
- [x] 2.2 `npm run check` clean; typecheck clean; `openspec validate tui-lifecycle-commands --strict` valid; lint clean in changed files. — typecheck exit 0; lint 0 errors; check result recorded in the 2026-12-18 status entry.
- [x] 2.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect). — updated 2026-12-18.
