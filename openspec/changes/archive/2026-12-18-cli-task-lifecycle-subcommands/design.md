## Context

The controller already accepts all 11 lifecycle commands on `POST /v1/tasks/:id/commands` (`cli/serve.ts` handleCommand switch, cases `cancel`/`hold`/`release-hold`/`hold-draft`/`mark-ready`/`pause`/`retry`/`request-changes`/`edit`/`delete` plus existing `resume`/`review`/`checkout`/`integrate`). The Web UI already sends all 11 through `postTaskCommand` → `lifecycleBodyFor`. The TUI sends 7 of the 11 through `lifecycleCommandBody` (missing `mark-ready`, `hold-draft`, `edit`, `delete`). The CLI `task` subcommand dispatches only `plan`, `list`, `status`, `review`/`resume`/`checkout`, `approve-merge`, `egm-review`.

This change adds the 10 missing CLI subcommands. Each posts a JSON body to `POST /v1/tasks/:id/commands` via the existing loopback `TuiApiClient`/client seam (never the store), prints results in human-readable form or `--json` JSON, and maps server exit codes to process exit codes per the CLI exit-code table (0 ok, 1 failure, 2 usage, 3 not admitted, 4 unreachable).

## Goals / Non-Goals

**Goals:**
- `devweft task cancel|hold|release-hold|hold-draft|mark-ready|pause|retry|request-changes|edit|delete <id>` works from the terminal.
- `--json` emits machine-readable output for each.
- Action-specific flags: `--reason` (cancel/hold), `--note` (request-changes), `--title`/`--objective`/`--acceptance`/`--depends-on`/`--role` (edit).
- Refusals (409 illegal transition, 400 bad request, 403 no local scope) print a clear message and exit non-zero.

**Non-Goals:**
- New server commands or routes (already exist).
- TUI keybindings for the 4 missing actions (separate change).
- E2E live-controller runs.

## CLI design

Each subcommand follows the shape of `review`/`resume`/`checkout`:

1. `parseSub(rest, <flags>, <positionals>)` for flags/positional args.
2. `connect(io, roots, opts.host, opts.port)` → client; bail on unreachable.
3. `GET /v1/tasks/:id` to confirm the task exists (bail with its message on 404).
4. `POST /v1/tasks/:id/commands` with `{ command: <cmd>, ...flags }`.
5. On `ok`: print `jsonLine(task)` if `--json`, else `${id}  ${status}  ...`.
6. On failure: `io.stderr(\`devweft task ${sub}: ${message}\n\`)` and return the mapped exit code.

### Per-subcommand bodies

| Subcommand | Body | Flags |
|---|---|---|
| `cancel` | `{ command: 'cancel', reason? }` | `--reason` |
| `hold` | `{ command: 'hold', reason? }` | `--reason` |
| `release-hold` | `{ command: 'release-hold' }` | — |
| `hold-draft` | `{ command: 'hold-draft' }` | — |
| `mark-ready` | `{ command: 'mark-ready' }` | — |
| `pause` | `{ command: 'pause' }` | — |
| `retry` | `{ command: 'retry' }` | — |
| `request-changes` | `{ command: 'request-changes', note }` | `--note` (required) |
| `edit` | `{ command: 'edit', title?, objective?, acceptance?, dependsOn?, role? }` | `--title`, `--objective`, `--acceptance`, `--depends-on`, `--role` |
| `delete` | `{ command: 'delete' }` | — |

### Exit codes

- `0` ok
- `1` failure (server error envelope)
- `2` usage error (missing id, bad flags)
- `3` not admitted / 403
- `4` controller unreachable (connect fails)

## Tests

New file `packages/devweft/src/cli/task-lifecycle.test.ts` (deterministic, fake client):

- `cancel` sends `{ command: 'cancel', reason }` and prints status; 409 maps to exit 1 naming current state.
- `hold` sends `{ command: 'hold', reason }`; refusal named.
- `release-hold` sends `{ command: 'release-hold' }`.
- `hold-draft` sends `{ command: 'hold-draft' }`.
- `mark-ready` sends `{ command: 'mark-ready' }`.
- `pause` sends `{ command: 'pause' }`.
- `retry` sends `{ command: 'retry' }`; prints follow-up id when present.
- `request-changes` requires `--note`; sends `{ command: 'request-changes', note }`; missing note → usage error exit 2.
- `edit` sends `{ command: 'edit', title, objective, acceptance, dependsOn, role }`; cycle error surface shown verbatim.
- `delete` sends `{ command: 'delete' }`; prints `{ taskId, deleted: true }`.
- `--json` emits `jsonLine(task)` for each.
- Unreachable controller → exit 4.

## Open Questions

None.