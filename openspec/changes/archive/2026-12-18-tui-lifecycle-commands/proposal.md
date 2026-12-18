## Why

The TUI's `lifecycleCommandBody`/`runLifecycleCommand` supports `cancel`, `hold`, `release-hold`, `pause`, `resume`, `retry`, `request-changes` — but not `mark-ready`, `hold-draft`, `edit`, `delete`. The controller and API already accept all 11 commands, and the Web UI already wires all 11. Terminal operators using the TUI cannot mark a draft ready, hold a draft, edit a task's fields, or delete a task from the Ink interface.

This is an architect-level gap: TUI parity with the Web UI and API for lifecycle control (DW-003, DW-021, DW-024; ADR-020; ADR-018). The CLI subcommands for the same 4 actions are tracked in `cli-task-lifecycle-subcommands`; this change covers the TUI only.

## What Changes

- **`packages/devweft/src/cli/tui.ts`**: extend `lifecycleCommandBody`/`runLifecycleCommand` action union to include `mark-ready`, `hold-draft`, `edit`, `delete`, building the correct command bodies (`{ command: 'mark-ready' }`, `{ command: 'hold-draft' }`, `{ command: 'edit', ...patch }`, `{ command: 'delete' }`).
- **TUI keybindings/menu**: expose the 4 new actions in the task detail / row action menu where lifecycle commands are offered (mirroring the existing cancel/hold/pause/retry keys), with confirm step for destructive `delete`.
- No new routes, store columns, or controller methods — the server surface already exists.

## Capabilities

- `tui` MODIFIED: lifecycle command surface gains `mark-ready`, `hold-draft`, `edit`, `delete`.
- `client-api` UNCHANGED (already covers all 11 commands).

## Impact

- **Code:** `packages/devweft/src/cli/tui.ts` only.
- **Dependencies:** no new dependency.
- **Tests:** new `packages/devweft/src/cli/tui-lifecycle.test.ts` covering each new command body and the confirm/destructive flow for delete.

## Traceability

- **PRD:** DW-003 (TUI), DW-021 (keyboard operability), DW-024 (lifecycle control).
- **ADRs:** ADR-018 (loopback API), ADR-020 (terminal-first TUI), ADR-036 (OpenSpec mandatory).
- **GitHub issue:** none yet.

## Sequencing and approvals

- **Sequence:** none — client-side addition against existing server surface.
- **Owner approval required:** none.

## Out of scope

- CLI subcommands (separate change `cli-task-lifecycle-subcommands`).
- New controller or API commands (already exist).
- Web UI (already complete).