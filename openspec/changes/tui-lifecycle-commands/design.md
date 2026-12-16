## Context

The TUI's `runLifecycleCommand` posts `{ command: ... }` to `POST /v1/tasks/:id/commands` via `lifecycleCommandBody`, whose action union is `'cancel' | 'hold' | 'release-hold' | 'pause' | 'resume' | 'retry' | 'request-changes'`. The controller already accepts `mark-ready`, `hold-draft`, `edit`, `delete` (serve.ts handleCommand cases). The Web UI already sends all 11 via `lifecycleBodyFor`. The CLI subcommands for all 11 are tracked in `cli-task-lifecycle-subcommands`.

This change extends the TUI to the remaining 4 actions: `mark-ready` (draft → ready), `hold-draft` (draft stays draft under held marker), `edit` (title/objective/acceptance/dependsOn/role patch), `delete` (draft or cancelled with attempt 0).

## Goals / Non-Goals

**Goals:**
- TUI lifecycle menu/detail offers `mark-ready`, `hold-draft`, `edit`, `delete` alongside the existing 7.
- Each posts the correct command body through `runLifecycleCommand`.
- `delete` is destructive: confirm step before the POST, message "This cannot be undone."
- `edit` opens an inline field form (title/objective/acceptance/role + depends-on picker) and sends the patch.

**Non-Goals:**
- New server commands (already exist).
- CLI subcommands (separate change).
- Web UI (already complete).

## TUI design

Extend `lifecycleCommandBody`:
```
| Action        | Body                                  |
|---------------|---------------------------------------|
| mark-ready    | { command: 'mark-ready' }             |
| hold-draft    | { command: 'hold-draft' }             |
| edit          | { command: 'edit', title?, objective?, acceptance?, dependsOn?, role? } |
| delete        | { command: 'delete' }                 |
```

Extend the action type union and `runLifecycleCommand` accordingly. Wire the 4 actions into the TUI task action menu/detail keys with a confirm step for `delete` (and `edit` per existing convention), matching the existing cancel/hold/pause/retry request-changes pattern.

## Tests

New file `packages/devweft/src/cli/tui-lifecycle.test.ts` (deterministic, fake client):

- `mark-ready` sends `{ command: 'mark-ready' }`; prints resulting status.
- `hold-draft` sends `{ command: 'hold-draft' }`.
- `edit` sends `{ command: 'edit', title, objective, acceptance, dependsOn, role }`; cycle error shown verbatim.
- `delete` sends `{ command: 'delete' }`; prints `{ taskId, deleted: true }`; confirm step required.
- Refusals (409/400/403) print message and exit non-zero.
- `--json` emits `jsonLine(result)`.

## Open Questions

None.