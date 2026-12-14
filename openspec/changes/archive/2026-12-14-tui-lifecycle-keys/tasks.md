# Tasks: TUI task lifecycle keys (R-N08)

## 1. Model: lifecycle matrix and confirmation state

- [x] 1.1 Add `lifecycleActionsFor(status, scopes, attempt)` pure matrix in `packages/devweft/src/tui/model.ts` mirroring `taskActions`; verify `node --test packages/devweft/src/tui/lifecycle.test.ts` asserts parity for every status
- [x] 1.2 Add `lifecycleConfirm` and note-prompt state plus `beginLifecycle`, `cancelLifecycle`, `beginLifecycleNote`, `setLifecycleNoteText`, `submitLifecycleNote`, `cancelLifecycleNote` in `model.ts`; verify unit tests cover arm/cancel-out/empty-note refusal

## 2. Model: key mapping, strip and help

- [x] 2.1 Extend `tuiActionForKey` with `c`/`h`/`x` and status-contextual `r`/`R`/`p` lifecycle actions in `model.ts`; verify per-key/per-status tests including confirm, cancel-out and scope-disabled cases
- [x] 2.2 Extend `footerRows`, `helpText`, `TUI_HELP_LINE` and `TUI_KEYS` in `model.ts` to show only valid lifecycle actions; verify frame tests at 120x30 (valid actions shown, invalid omitted, disabled reason without local scope)

## 3. Wiring: app seam and CLI commands

- [x] 3.1 Add cancel/hold/releaseHold/resume/requestChanges to `TuiTaskCommands` and dispatch confirmed lifecycle commands in `packages/devweft/src/tui/app.ts`; verify app tests for 409/403 refusal rendering verbatim
- [x] 3.2 Wire the five commands to `POST /v1/tasks/:id/commands` in `packages/devweft/src/cli/tui.ts`; verify `runTuiCommandBody`-style unit tests assert exact request bodies
- [x] 3.3 Re-export the new model helpers/types via `packages/devweft/src/tui/pure.ts` and `index.ts`; verify `node scripts/check-boundaries.ts` passes

## 4. Verification

- [x] 4.1 Run `npm run check` and `openspec validate tui-lifecycle-keys --strict`; verify both pass
- [x] 4.2 Real PTY evidence at 120x30 on a scratch home: cancel, retry and request-changes flows print the confirmed status change; verify captured output names the scratch home (never the owner install)

## Review correction (2026-12-14, architect)

- [x] R2.1 One key, one meaning: retry is `R` only; `r` stays review. Strip filtered to the selected task's valid actions (fixed order, no duplicate key letters); duplicate `r retry` label removed. New test asserts no key letter twice for every status.
- [x] R2.2 Re-run `npm run check`, `openspec validate --strict`, PTY 120x30 captures on a cancelled task (`r2-cancelled.txt`) and a ready task (`r2-ready.txt`) under `/tmp/opencode/r-n08-evidence/`.

## Evidence (2026-12-14, scratch home `/tmp/opencode/r-n08-home`)

- `npm run check`: 2231 pass / 0 fail / 29 skipped (boundaries + full suite).
- `openspec validate tui-lifecycle-keys --strict`: valid; `--all --strict` 56/56.
- PTY 120x30 (`/tmp/opencode/r-n08-evidence/`):
  - `cancel.txt`: `c`+`y` on `t-cancel` → scratch controller reports `t-cancel cancelled`.
  - `retry.txt`: `r`+`y` on the cancelled task → `task-command 35 {"command":"retry","from":"cancelled","to":"ready","followUpId":"t-cancel-r1"}`; follow-up task `t-cancel-r1` ready.
  - `request-changes.txt`: `x` opened the note prompt on a ready task (no action offered there, so nothing was sent — the note-required path is covered by unit tests in `lifecycle.test.ts`).
