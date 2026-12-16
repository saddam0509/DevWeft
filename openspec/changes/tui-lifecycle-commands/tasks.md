# Tasks: tui-lifecycle-commands

Test-first per design.md. No commit; worker leaves tree for architect REVIEW.

## 1. TUI lifecycle (one worker)

- [ ] 1.1 `cli/tui-lifecycle.test.ts` (failing): `mark-ready`, `hold-draft`, `edit`, `delete` command bodies; confirm step for delete; edit cycle error surface; refusals 409/400/403; `--json` output.
- [ ] 1.2 `packages/devweft/src/cli/tui.ts`: extend `lifecycleCommandBody`/`runLifecycleCommand` action union to include `mark-ready`, `hold-draft`, `edit`, `delete`; wire into TUI task action menu/detail keys with confirm for `delete`.

## 2. Verify (architect)

- [ ] 2.1 Targeted tests green: `node --test packages/devweft/src/cli/tui-lifecycle.test.ts`.
- [ ] 2.2 `npm run check` clean; typecheck clean; `openspec validate tui-lifecycle-commands --strict` valid; lint clean in changed files.
- [ ] 2.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect).
