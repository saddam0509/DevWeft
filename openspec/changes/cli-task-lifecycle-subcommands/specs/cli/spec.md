# cli delta

## ADDED Requirements

### Requirement: Task lifecycle subcommands
`devweft task` SHALL provide lifecycle subcommands `cancel`, `hold`, `release-hold`, `hold-draft`, `mark-ready`, `pause`, `retry`, `request-changes`, `edit` and `delete` in addition to `plan`, `list`, `status`, `review`/`resume`/`checkout`, `approve-merge` and `egm-review`. Each posts `{ command: <cmd>, ... }` to `POST /v1/tasks/:id/commands` through the loopback client only. (DW-003, DW-024; ADR-018, ADR-020; cli-task-lifecycle-subcommands)

#### Scenario: cancel posts cancel command and prints status
- **WHEN** a user runs `devweft task cancel <id> --reason "stopping"` while admitted and the controller is reachable
- **THEN** the client POSTs `{ command: 'cancel', reason: 'stopping' }` to `POST /v1/tasks/<id>/commands`, prints `${id}  cancelled  ...` (human) or `jsonLine(task)` (`--json`), and exits 0

#### Scenario: cancel refusal maps to exit 1 naming current state
- **WHEN** `cancel` is sent for a task already `cancelled`
- **THEN** the response is the 409 `illegal-transition` envelope naming the current state, the CLI prints `devweft task cancel: <message>` to stderr, and exits 1

#### Scenario: request-changes requires a note
- **WHEN** a user runs `devweft task request-changes <id>` without `--note`
- **THEN** the CLI prints a usage error to stderr and exits 2 (no request is sent)

#### Scenario: request-changes sends note
- **WHEN** a user runs `devweft task request-changes <id> --note "fix the diff"`
- **THEN** the client POSTs `{ command: 'request-changes', note: 'fix the diff' }` and exits 0

#### Scenario: edit sends patch fields
- **WHEN** a user runs `devweft task edit <id> --title "t" --objective "o" --acceptance "a" --depends-on "a,b" --role worker`
- **THEN** the client POSTs `{ command: 'edit', title: 't', objective: 'o', acceptance: 'a', dependsOn: ['a','b'], role: 'worker' }` and exits 0

#### Scenario: delete posts delete command
- **WHEN** a user runs `devweft task delete <id>`
- **THEN** the client POSTs `{ command: 'delete' }` and prints `{ taskId: <id>, deleted: true }`, exiting 0

#### Scenario: unreachable controller exits 4
- **WHEN** any `task <lifecycle>` subcommand runs with no controller reachable
- **THEN** the CLI prints `devweft task <sub>: controller unreachable` to stderr and exits 4
