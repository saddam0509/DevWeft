## Why

The controller and the API already support 11 owner lifecycle commands on `POST /v1/tasks/:id/commands` (`cancel`, `hold`, `release-hold`, `hold-draft`, `mark-ready`, `pause`, `resume`, `retry`, `request-changes`, `edit`, `delete`), and the Web UI already wires all 11 through `taskActions`/`lifecycleBodyFor`. But the plain `devweft task` CLI exposes only `plan|list|status|review|resume|checkout|approve-merge|egm-review`. Operators who work from the terminal cannot cancel, hold, release hold, pause, mark ready, retry, request changes, edit, or delete a task from the command line — even though the server accepts them.

This is an architect-level gap: CLI parity with the API is required for the terminal-first control surface (DW-003, DW-024; ADR-020; ADR-018). The Web UI and TUI already cover these actions (TUI lacks `mark-ready`, `hold-draft`, `edit`, `delete`, tracked in a separate change `tui-lifecycle-commands`), so this change adds only the CLI subcommands that are missing.

## What Changes

- **`packages/devweft/src/cli/index.ts` — `task` subcommand dispatch**: add `cancel`, `hold`, `release-hold`, `hold-draft`, `mark-ready`, `pause`, `retry`, `request-changes`, `edit`, `delete` subcommands, each taking `<id>` plus action-specific flags (`--reason`, `--note`, `--title`, `--objective`, `--acceptance`, `--depends-on`, `--role` where applicable), posting `{ command: ... }` to `POST /v1/tasks/:id/commands` through the loopback client only, printing the resulting task status in human form or JSON with `--json`.
- **Usage/help text**: extend the `task` usage line and sub-usage messages to list all 12 subcommands.
- No new routes, no new store columns, no new controller methods — the API surface already exists.

## Capabilities

- `cli` MODIFIED: `task` subcommand gains the 10 missing lifecycle subcommands.
- `client-api` UNCHANGED (already covers all 11 commands).

## Impact

- **Code:** `packages/devweft/src/cli/index.ts` only (the `task` dispatch block).
- **Dependencies:** no new dependency.
- **Tests:** new `packages/devweft/src/cli/task-lifecycle.test.ts` covering each subcommand: 200 path, 409 refusal naming current state, 403 via read-scope principal, JSON output, note required for `request-changes`, edit cycle validation surface.

## Traceability

- **PRD:** DW-003 (CLI), DW-024 (lifecycle control).
- **ADRs:** ADR-018 (loopback API), ADR-020 (terminal-first CLI), ADR-036 (OpenSpec mandatory).
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** task lifecycle command scenarios.

## Sequencing and approvals

- **Sequence:** none — this is a pure client-side dispatch addition against an existing server surface.
- **Owner approval required:** none (no new dependency, no ADR change, no install).

## Out of scope

- TUI lifecycle keys (`mark-ready`, `hold-draft`, `edit`, `delete`) — tracked in `tui-lifecycle-commands`.
- New controller or API commands (already exist).
- E2E shell runs against a live controller (targeted deterministic tests only; live smoke already covered by `tui-lifecycle-controls` archives).