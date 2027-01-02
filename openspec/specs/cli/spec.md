# cli Specification

## Purpose
Plain-Node `devweft` subcommands (`status`, `tasks`, `logs -f`, `approve`, `ui`, `doctor`, `config`) as the terminal-first control surface: line streaming, stable `--json` machine output, documented exit codes, and resumable `logs -f` (DW-003, DW-024).

## Requirements

### Requirement: CLI subcommands
The `devweft` CLI SHALL provide plain-Node (no UI library) subcommands `status`, `tasks`, `task`, `project`, `logs`, `approve`, `ui`, `doctor`, `config`, `tui` and `serve`. Client subcommands SHALL use only the `client-api` contracts, never the store; `serve` SHALL open the store, start the loopback API and the scheduler tick. Non-TTY `tui` SHALL print a bounded plain-lines replay and exit 0. (DW-003, DW-024; ADR-020 as amended by ADR-038; ADR-018)

#### Scenario: Happy-path subcommands succeed
- **WHEN** a user runs `devweft status`, `tasks`, `doctor`, or `config` while admitted and the controller is reachable
- **THEN** each prints its report to stdout and exits `0`

#### Scenario: `ui` opens the local web UI
- **WHEN** a user runs `devweft ui` while admitted
- **THEN** the CLI prints a fresh one-time bootstrap URL minted by the controller for this call and exits `0` after handover

#### Scenario: Task commands delegate to the task capability
- **WHEN** a user runs task-listing or task-status through the CLI
- **THEN** output reflects the `task-lifecycle` capability task commands and endpoints, referenced not restated here

#### Scenario: `serve` starts the controller and API
- **WHEN** a user runs `devweft serve` with `DEVWEFT_HOME` set to a temp folder
- **THEN** the store opens in the data root, the loopback API listens, `<data>/livedata.json` names the bound port, and client subcommands succeed against it

#### Scenario: `setup detect` prints the discovery report
- **WHEN** a user runs `devweft setup detect` while admitted and the controller is reachable
- **THEN** the CLI prints the readable discovery report (agents, gateways, local servers, environment key names, device) to stdout and exits `0`, never opening the store itself

#### Scenario: Human setup output summarises model counts
- **WHEN** a user runs `devweft setup detect` without `--json` and an agent lists many models
- **THEN** the CLI prints the model count broken down by provider prefix plus a `--json for the full list` hint, never one long joined line, and `--json` keeps the full arrays

#### Scenario: `providers test` runs the connection test
- **WHEN** a user runs `devweft providers test <id>` while admitted
- **THEN** the CLI posts the test through the loopback client, prints the plain-language result, and exits `0` on success or `1` when the test ran and failed

#### Scenario: `status --project` is one-shot while the stream is live
- **WHEN** a user runs `devweft status --project <id>` (with or without `--json`) against a reachable controller whose event stream stays open and idle
- **THEN** the CLI prints the project task counts (and any annotations derived from the bounded stored-event replay) and exits `0` without following live events

#### Scenario: `status --project` annotations come from the bounded replay
- **WHEN** a user runs `devweft status --project <id>` and a leased or running task's latest stored attempt evidence is an unresolved `attempt-ambiguous` (no later `attempt-interrupted`/`attempt-exited` for that task)
- **THEN** the report carries the blocked-ambiguous annotation for that task (token when the event carried one), exactly as today, and the command still exits `0`

#### Scenario: Interrupted replay degrades to counts without annotations
- **WHEN** a user runs `devweft status --project <id>` and the stored-event replay ends before its completion marker (stream drop or refusal)
- **THEN** the CLI prints the task counts with no ambiguous-attempt annotations and still exits `0`; no annotation is invented from the partial replay

#### Scenario: No completion marker degrades to counts without annotations
- **WHEN** a user runs `devweft status --project <id>` and the peer holds the stream open but never sends the replay-completion marker
- **THEN** the CLI prints the task counts with no ambiguous-attempt annotations and exits `0` in bounded time rather than following forever

#### Scenario: Non-TTY tui is a one-shot
- **WHEN** a user runs `devweft tui --project <id>` with stdout redirected to a file or pipe
- **THEN** the command prints the bounded stored-event replay as plain lines and exits 0 within a bounded time, without following live events

#### Scenario: TTY tui remains interactive
- **WHEN** a user runs `devweft tui` in a terminal
- **THEN** the Ink view opens, keyboard navigation works, and quit keys (q / Ctrl-C) exit 0

### Requirement: CLI exit codes
CLI exit codes SHALL be `0` ok, `1` failure, `2` usage error, `3` not admitted, `4` controller unreachable, and SHALL be documented in `--help` output for every subcommand. (DW-003, DW-022; ADR-020)

#### Scenario: Usage error exits 2
- **WHEN** a user passes an unknown flag or a missing required argument
- **THEN** the CLI prints usage to stderr and exits `2`

#### Scenario: Generic failure exits 1
- **WHEN** a command receives a controller error envelope that is neither admission nor reachability
- **THEN** the CLI prints the envelope message and exits `1`

#### Scenario: Not admitted exits 3
- **WHEN** `admit()` refuses the client (no valid credential or wrong scope)
- **THEN** the CLI prints the refusal reason and exits `3`, performing no mutation

#### Scenario: Controller unreachable exits 4
- **WHEN** the loopback controller cannot be reached (connection refused or timeout)
- **THEN** the CLI prints a controller-unreachable message naming the expected endpoint and exits `4`

#### Scenario: Per-command help prints only that command's usage
- **WHEN** a user runs `devweft <command> --help`, `devweft <command> -h`, or `devweft help <command>` for any command
- **THEN** stdout carries only that command's usage line(s) plus the exit-code table, the global command listing does not appear, and the exit code is `0`

#### Scenario: Bare `help` prints the global listing
- **WHEN** a user runs `devweft help` with no target
- **THEN** stdout carries the global usage listing including the exit-code table and the exit code is `0`

#### Scenario: No arguments is a usage error
- **WHEN** a user runs `devweft` with no arguments
- **THEN** stderr carries usage and a missing-command message and the exit code is `2`

### Requirement: `--json` machine output
With `--json`, every command SHALL emit exactly one JSON object per line to stdout, with field names matching the API responses verbatim; human output SHALL be the default when `--json` is absent. (DW-003, DW-022; ADR-020)

#### Scenario: `--json` emits one object per line
- **WHEN** a user runs `devweft tasks --json`
- **THEN** stdout is parseable line-by-line as JSON and each line's fields match the API response fields

#### Scenario: `--json` status shape is stable
- **WHEN** a user runs `devweft status --json`
- **THEN** stdout is a single JSON object naming controller version and capability states, with no human prose

#### Scenario: `--json` errors stay on stderr
- **WHEN** a `--json` command fails
- **THEN** stdout carries no partial JSON and stderr carries the error envelope message

#### Scenario: `version` reads the package version
- **WHEN** a user runs `devweft version` (with or without `--json`)
- **THEN** the reported devweft version is the package `VERSION`, the same value the API and MCP report

#### Scenario: Bare `--version` flag prints the version
- **WHEN** a user runs `devweft --version` (with or without `--json`)
- **THEN** stdout is `devweft <VERSION>` (or the single JSON object with `--json`), no help text appears, and the exit code is `0`

#### Scenario: `config set` accepts a JSON array for an array key
- **WHEN** a user runs `devweft config set allowedRunners '["local/fake-runner"]'`
- **THEN** the stored `allowedRunners` value is the one-element array `["local/fake-runner"]`, `config get` shows it, and doctor reports no `unmatched` entry for it

### Requirement: Line streaming and `logs -f` full history
`logs -f` SHALL stream the full log history as lines in order, then follow live events, resuming after disconnect or controller restart by `Last-Event-ID` so no event is skipped or duplicated (EXECUTION scenario 9). Without `-f`/`--follow`, `logs` (including `--events` and `--task <id>`, with or without `--events`) SHALL print what exists and exit `0`; only `-f`/`--follow` follows. (DW-003, DW-024; ADR-018, ADR-020)

#### Scenario: `logs -f` prints full history then follows
- **WHEN** a user runs `devweft logs -f`
- **THEN** all stored events print in id order followed by live events as they arrive

#### Scenario: `logs -f` resumes after controller restart
- **WHEN** the controller restarts mid-stream and the CLI reconnects with the last received `Last-Event-ID`
- **THEN** exactly the events after that id print, with no gap and no duplicate

#### Scenario: Stream interruption is reported, not silent
- **WHEN** the SSE stream drops and cannot be resumed within the retry window
- **THEN** the CLI reports the interruption on stderr and exits non-zero

#### Scenario: `logs --events` without `-f` prints stored events and exits
- **WHEN** a user runs `devweft logs --events` against a reachable controller
- **THEN** the stored events print in id order and the command exits `0` without following

#### Scenario: `logs --task` without `-f` prints existing lines and exits
- **WHEN** a user runs `devweft logs --task <id>` (with or without `--events`) and no `-f` is given
- **THEN** the task's existing log lines print and the command exits `0`; with `-f` it keeps following appended lines

### Requirement: Non-TTY degradation
When stdout is not a TTY (pipe, redirect, or CI), the CLI SHALL emit plain line output identical in content to the interactive form and SHALL NOT start the TUI or emit ANSI control sequences. (DW-003, DW-022; ADR-020)

#### Scenario: Piping disables the TUI
- **WHEN** a user runs `devweft logs -f | cat`
- **THEN** output is plain lines with no ANSI escapes and no full-screen redraws

#### Scenario: Non-TTY `status` stays one-shot
- **WHEN** `devweft status` runs with stdout redirected to a file
- **THEN** the file contains the one-shot report and the command exits `0`

### Requirement: Approval scope gate
`devweft approve` SHALL show the item and actor and send the approval after explicit confirmation; when `admit()` refuses for missing `approve` or `local` scope, the CLI prints the envelope message and exits `3` with no state change. Protected-branch merge approval is unavailable until human-bound authorization exists; the CLI reports this and exits `3`. (EXECUTION scenario 8; DW-024, DW-022; ADR-018, ADR-027, ADR-028)

#### Scenario: Scoped approval succeeds after confirmation prompt
- **WHEN** a user runs `devweft approve <gate-id>` and confirms
- **THEN** the CLI shows what is being approved, sends the approval, and exits `0`

#### Scenario: Approval refused by admission
- **WHEN** the controller refuses the approval for a missing scope
- **THEN** the CLI prints the envelope message, exits `3`, and the gate is unchanged

#### Scenario: Protected merge approval is unavailable in M1
- **WHEN** a user runs approve for a protected merge gate
- **THEN** the CLI prints the envelope message, exits `3`, and the task is unchanged

### Requirement: Untrusted output rendered as data
The CLI SHALL print agent output, logs, and evidence as plain text lines after stripping terminal control sequences (already `redact()`-applied upstream); it SHALL NOT interpret ANSI escapes, terminal control sequences, or markup contained in that content as instructions to the terminal. (DW-022, DW-023; ADR-019, ADR-020)

#### Scenario: Control sequences in log content are inert
- **WHEN** a log line contains ANSI escape sequences or markup
- **THEN** `logs -f` prints the line content without executing the sequences against the terminal

#### Scenario: Flood of output does not stall the CLI
- **WHEN** a task emits a flood of lines (10,000+) faster than the terminal paints
- **THEN** `logs -f` keeps consuming the stream in order and remains interruptible with Ctrl-C

### Requirement: Version check on connect
On connect, the CLI SHALL call `GET /v1/version` and refuse to proceed on a contract-version mismatch, reporting both versions, before issuing any command or mutation. (DW-024; ADR-018)

#### Scenario: Version mismatch refused
- **WHEN** the controller version differs from the CLI's expected contract version
- **THEN** the CLI reports both versions, exits `1`, and sends no further requests

#### Scenario: Version match proceeds
- **WHEN** `GET /v1/version` returns the expected contract version
- **THEN** the requested subcommand proceeds normally

### Requirement: Project commands
`devweft project add <id> <path> [--target-branch <b>]`, `project list` and `project remove <id>` SHALL register, list and remove projects through the loopback API only; after a successful add the CLI SHALL print the onboarding choices (`skip|analyse|import|manual` via `devweft onboard`) and SHALL run none of them. (DW-015; ADR-017, ADR-018)

#### Scenario: Add prints onboarding choices and runs none
- **WHEN** a user runs `devweft project add <id> <path>` against a git work tree
- **THEN** the project line prints, the four onboarding choices are printed naming `devweft onboard --project <id>`, and no onboarding command runs

#### Scenario: Invalid project refused
- **WHEN** the path is not an existing git work tree, the id is not a valid slug, or the id already exists
- **THEN** the CLI prints the envelope message and exits `1` with nothing registered

#### Scenario: Remove refuses non-terminal tasks
- **WHEN** a user removes a project that still has a non-terminal task
- **THEN** the CLI prints the refusal and exits `1`, and the project remains listed

### Requirement: Roles subcommands manage the designer through the loopback API
The CLI SHALL provide `roles show [--json]`, `roles set <role> <model…> [--free-only] [--budget n] [--tools]`, `roles enable|disable <role>` and `roles preview`, through the loopback client only — never by opening the store. (DW-003, DW-024; ADR-020 as amended by ADR-038; ADR-041 decision 6)

#### Scenario: Roles show renders the configuration
- **WHEN** a user runs `devweft roles show` while admitted and the controller is reachable
- **THEN** each role's chain and rules print to stdout, or one JSON object with `--json`, exiting `0`

#### Scenario: Roles set writes a chain through the API
- **WHEN** a user runs `devweft roles set coder a/x b/y --free-only`
- **THEN** the coder assignment carries that chain and rule, persisted by the controller, exiting `0`

#### Scenario: Roles with no controller is unreachable, never a store fallback
- **WHEN** a user runs any `roles` command with no controller running
- **THEN** the command exits `4` with the standard unreachable message and opens no store

### Requirement: Overlay and recipe subcommands run through the loopback API
The CLI SHALL provide `overlay add <provider/model> --access <a> --cost-input <n> --cost-output <n> --context <n> [--tools] --evidence <text> [--yes]` and `recipe list|show <id>|plan <id>|apply <id> [--confirm-overlay]|import <file>|export --out <file>` through the loopback client only, never by opening the store. (DW-003, DW-024; ADR-020 as amended by ADR-038; ADR-041 decisions 3–4)

#### Scenario: Overlay add asks before it writes
- **WHEN** a user runs `overlay add` without `--yes` and declines the `I reviewed this evidence (y/N)` prompt
- **THEN** the command refuses, dials nothing, and exits `2`

#### Scenario: Recipe apply plans then applies with the returned plan id
- **WHEN** a user runs `recipe apply <id>`
- **THEN** the plan is shown, apply carries the returned `planId`, and overlay entries are written only with `--confirm-overlay`

#### Scenario: Human-readable plan prints one line per change (Correction 1)
- **WHEN** a user runs `recipe plan <id>` or `recipe apply <id>` without `--json`
- **THEN** each config change, each changed role and each overlay entry prints on its own line (overlay lines name the access, cost and `--confirm-overlay`), hints are printed, and `--json` keeps the full plan structure

#### Scenario: Overlay and recipe commands with no controller are unreachable
- **WHEN** a user runs any `overlay` or `recipe` command with no controller running
- **THEN** the command exits `4` with the standard unreachable message and opens no store

### Requirement: Agent plugin setup subcommands
The CLI SHALL provide `devweft setup plugins` (list the catalogue) and `devweft setup plugins install <id> --agent <agent>` (install after a confirmation prompt `Install …? (y/N)` unless `--yes`), through the loopback client only — never by opening the store (DW-003, DW-005, DW-024; ADR-017, ADR-020, ADR-042).

#### Scenario: Plugins list renders the catalogue
- **WHEN** a user runs `devweft setup plugins` while admitted and the controller is reachable
- **THEN** each offer prints with its per-agent installed/installable state and exits `0`

#### Scenario: Install asks before it dials
- **WHEN** a user runs `devweft setup plugins install tokeneconomizer --agent claude-code` without `--yes` and declines the prompt
- **THEN** nothing is dialled, nothing is installed, and the command exits `2`

#### Scenario: Confirmed install prints the commands run
- **WHEN** a user confirms (or passes `--yes`)
- **THEN** the CLI posts the confirmed install, prints the detail and the argv arrays actually run, and exits `0` on `ok: true` or `1` on `ok: false`

#### Scenario: Plugin subcommands with no controller are unreachable
- **WHEN** a user runs any `setup plugins` command with no controller running
- **THEN** the command exits `4` with the standard unreachable message and opens no store

### Requirement: Status shows TokenEconomizer measurements when present
`devweft status` SHALL, when the dashboard carries `tokenEconomizer` rows, print one line per row with the plugin's own sessions, effective/overhead tokens, facts injected, nudges and tool-prune proposal count (ADR-042; DW-003, DW-006).

#### Scenario: Status prints TokenEconomizer lines
- **WHEN** the dashboard response includes `tokenEconomizer` rows
- **THEN** `devweft status` prints one line per row before exiting `0`, and `--json` carries the rows

#### Scenario: Status without rows is unchanged
- **WHEN** the dashboard omits `tokenEconomizer` (plugin absent or no data)
- **THEN** `devweft status` output is exactly as before this change

#### Scenario: Status and task detail show the latest EGM review
- **WHEN** the dashboard carries `egmReview` summaries, or `task status` reads a task with a finished review
- **THEN** status prints one line per reviewed task (outcome and counts, `unknown` for a count the report did not yield) and task detail shows the same latest summary, before exiting `0` (ADR-042; DW-003, DW-006, DW-023)

### Requirement: Task egm-review subcommand runs through the loopback API
The CLI SHALL provide `devweft task egm-review <id> [--project p]`, posting the `egm-review` command through the loopback client only — never by opening the store — and printing the outcome, counts and review folder (DW-003, DW-005, DW-011; ADR-017, ADR-020, ADR-042).

#### Scenario: EGM review prints the outcome
- **WHEN** a user runs `devweft task egm-review <id>` while admitted and the controller reachable
- **THEN** the review runs server-side and the CLI prints the outcome (counts and review folder, or the unavailable reason) and exits `0`

#### Scenario: EGM review subcommand with no controller is unreachable
- **WHEN** a user runs `devweft task egm-review <id>` with no controller running
- **THEN** the command exits `4` with the standard unreachable message and opens no store

### Requirement: about licences without Ink

`devweft about --licences` SHALL parse and print third-party notices without requiring Ink or `react` to be installed beside the CLI package. (DW-001, DW-003; ADR-020, ADR-028).

#### Scenario: Scratch package about licences exits 0
- **WHEN** `about --licences` runs from a temporary copy of the CLI `src/` and `package.json` with a fixture notices file and no `node_modules`
- **THEN** the process exits `0` and lists the fixture licence entries (or the documented usage/error path), and MUST NOT fail with a missing `react` or Ink module

#### Scenario: Real package about licences still works
- **WHEN** `devweft about --licences` runs against the installed workspace notices file
- **THEN** it exits `0` and lists NOTICE-carrying entries as today

### Requirement: Skill decision subcommands render their own decision results
`devweft skill approve|override|reject --id <intake-id>` SHALL render the returned decision result — `ApprovalResult` for approve/override, `{ intakeId, status, approved }` for reject — fields taken only from that object, exiting `0` on success in human and `--json` modes, and SHALL NOT fabricate summary fields or label the skill "safe". (DW-012, DW-024; ADR-024, ADR-020, ADR-018)

#### Scenario: Ordinary approve renders the decision and exits 0
- **WHEN** a local human runs `devweft skill approve --id <intake>` without `--json` for an inspected low-risk skill with a known licence and completed scans, and the controller returns the `ApprovalResult`
- **THEN** stdout shows the intake id, `status: approved` and the `one-click` kind (with the returned tree digest and approver), the exit code is `0`, and the approval row, status change and `skill.approved` event the server committed are exactly the ones reported

#### Scenario: Approve at review renders the review kind
- **WHEN** a local human approves a medium-risk (or unknown-licence / incomplete-scan) skill at review and the controller returns kind `review`
- **THEN** the human output shows kind `review` from the returned `ApprovalResult`, `status: approved`, and exits `0`, with no licence, risk or verdict field invented for the line

#### Scenario: Override renders the override decision
- **WHEN** a local human runs `devweft skill override --id <intake> --reason <text>` for a high-risk intake and the controller returns kind `override`
- **THEN** stdout shows the intake id, `status: approved` and the `override` kind (with the returned tree digest and approver), and the exit code is `0`

#### Scenario: Reject renders the not-approved outcome
- **WHEN** a local human runs `devweft skill reject --id <intake>` and the controller returns `{ intakeId, status, approved: false }`
- **THEN** stdout shows the intake id, its unchanged status and that it was not approved, no approval row exists for the digest, and the exit code is `0`

#### Scenario: Decision `--json` is the returned result verbatim
- **WHEN** a user runs `devweft skill approve|override|reject --id <intake> --json`
- **THEN** stdout is exactly one JSON line carrying the returned result object (`{ intakeId, kind, treeDigest, approver, status }` or `{ intakeId, status, approved }`), field-for-field the controller's payload and identical to today's `--json` output, and the exit code is `0`

#### Scenario: Ordinary refusal prints the envelope and exits 1
- **WHEN** a skill decision is refused for an ordinary reason (already approved for the digest, high risk requiring an owner override, override attempted on a non-high-risk intake, override with an empty server-side reason, or wrong intake kind) in human mode
- **THEN** stderr carries the error-envelope message, stdout carries no decision line, the exit code is `1`, and no approval row or status change is written

#### Scenario: Admission refusal exits 3 with no state change
- **WHEN** admission refuses a skill decision (missing/invalid credential or a principal without the required scope, including a remote, agent or architect principal)
- **THEN** the CLI prints the refusal reason, exits `3`, and no approval row is created and the skill status is unchanged

#### Scenario: No rendering path reads summary fields from a decision
- **WHEN** `approve`, `override` or `reject` succeeds, in human mode
- **THEN** rendering reads only fields present on the returned decision object; a payload lacking `sourceName` or `licence` renders and exits `0` rather than throwing, and no summary field is synthesised to fill the line

### Requirement: Honest draft label in human task output

Human output of `devweft task plan` and `devweft task list` SHALL show the `draft` state as "draft (not yet scheduled)", because the scheduler promotes drafts to `ready` on its next tick. JSON output SHALL keep the raw state. (R-K12 F1)

#### Scenario: Freshly planned task
- **WHEN** a task is planned and listed before the scheduler tick
- **THEN** the human line reads "draft (not yet scheduled)" and the JSON status is `draft`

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

### Requirement: Store backup and verify commands

The CLI SHALL provide `devweft backup create [<file>]` and `devweft backup verify <file>`. `create` SHALL use SQLite `VACUUM INTO` so it is safe while the controller runs, write a mode-`0600` file plus a `<file>.sha256` sidecar, run an integrity check, refuse an existing target and print file, checksum and counts. `verify` SHALL run the integrity check and compare the sidecar when present. `--json` SHALL emit one JSON object. (DW-003, DW-022; ADR-017, ADR-032; F3)

#### Scenario: Backup and restore round-trip through the CLI

- **WHEN** the operator runs `devweft backup create <file>`, then `devweft --home <fresh> backup restore <file>`
- **THEN** create reports the file, SHA-256 and counts, and restore reports the same task, event and evidence counts in the fresh home

#### Scenario: A tampered backup is refused

- **WHEN** a backup's bytes do not match its `.sha256` sidecar or fail `PRAGMA integrity_check`
- **THEN** `backup verify` exits 1 and `backup restore` refuses without writing the target

### Requirement: Store restore command

The CLI SHALL provide `devweft backup restore <file> [--force]`. It SHALL verify the backup before writing, refuse an existing store without `--force`, write under the selected `--home` with mode `0600`, check integrity again and report row counts. `--json` SHALL emit one JSON object. (DW-003, DW-022; ADR-017, ADR-032; F3)

#### Scenario: Restore refuses an existing store without force

- **WHEN** the target home already has a store and the operator runs `backup restore <file>` without `--force`
- **THEN** the command exits 1, names the existing target, and leaves it unchanged

### Requirement: Event prune command

The CLI SHALL provide `devweft events prune --older-than-days <days> --yes [--json]`. It SHALL require a positive whole day count and `--yes`; without them it exits 2 and deletes nothing. With them it SHALL call `Store.pruneEvents` with `now - days × 86,400,000` and print the deleted count. (DW-003; ADR-017; F11)

#### Scenario: Prune without confirmation does nothing

- **WHEN** `devweft events prune --older-than-days 1` runs without `--yes`
- **THEN** the command exits 2 and no event is deleted

#### Scenario: Prune deletes only old events

- **WHEN** `devweft events prune --older-than-days 3650 --yes` runs against a store with recent events
- **THEN** it exits 0, reports zero deleted events and leaves the event log unchanged

### Requirement: The CLI registers and removes providers and agents (DW-003, DW-005; ADR-020, ADR-021)

`devweft providers add|remove` and `devweft agents add|remove` SHALL call the controller's existing registry routes and print its refusal text verbatim. `providers add` SHALL default the kind to `known` (`custom` with `--base-url`). `agents add` SHALL send kind `custom-cli`, sandbox `L1` by default, and the argv after `--`. `--key` SHALL name a vault entry id; the CLI SHALL NOT read, send or print a key value.

#### Scenario: A terminal-only user registers a provider

- **WHEN** the user runs `devweft providers add local --base-url http://127.0.0.1:11434/v1 --model llama3`
- **THEN** the CLI posts kind `custom` with that base URL and model, and exits 0

#### Scenario: A user registers a custom agent

- **WHEN** the user runs `devweft agents add mine -- /usr/bin/my-agent --flag`
- **THEN** the CLI posts kind `custom-cli`, sandbox `L1`, and argv `["/usr/bin/my-agent","--flag"]`

#### Scenario: A missing command is a usage error

- **WHEN** the user runs `devweft agents add mine` with no `--` command
- **THEN** the CLI prints the usage text and exits 2 without calling the controller

### Requirement: Task edit sends dependencies as a list

`devweft task edit <id> --depends-on <ids>` SHALL send `dependsOn` as an array of the comma-separated task ids, and an empty value SHALL send an empty array that clears the task's dependencies, so the change is never silently dropped.

#### Scenario: Edit adds a dependency

- **WHEN** the owner runs `devweft task edit t1 --depends-on t0`
- **THEN** the lifecycle command body carries `"dependsOn":["t0"]`

### Requirement: Task review needs an explicit verdict

`devweft task review <id>` SHALL require `--verdict pass` or `--verdict fail`. A missing or unknown verdict SHALL be a usage error (exit 2) naming the flag, and SHALL post nothing to the controller.

#### Scenario: Bare review

- **WHEN** the owner runs `devweft task review t1` with no `--verdict`
- **THEN** the CLI exits 2 with `task review needs --verdict pass|fail` and the task's status is unchanged

#### Scenario: Explicit pass

- **WHEN** the owner runs `devweft task review t1 --verdict pass` on an `awaiting-review` task
- **THEN** the task becomes `reviewed`

### Requirement: `version` prints the SEA build commit

`devweft version` SHALL print `devweft <VERSION> (<commit>)` in a packaged binary carrying a commit stamp, and `devweft <VERSION>` otherwise. `--json` SHALL include `commit` only when stamped. (ADR-016; DW-003)

#### Scenario: packaged binary with a stamp
- **WHEN** a binary built from a git checkout runs `devweft version`
- **THEN** it prints the version followed by the 7-character HEAD commit in parentheses

#### Scenario: unstamped run
- **WHEN** a source checkout runs `devweft version --json`
- **THEN** the object has no `commit` key

### Requirement: `devweft stop` halts a running controller from live data

`devweft stop [--wait <seconds>]` SHALL signal SIGTERM to the pid named by `livedata.json` or `controller.lock`, wait up to the given time (default 5), and exit 0 when it is gone, 4 when nothing is running, and 1 otherwise. It SHALL NOT open the store. (ADR-017; DW-022)

#### Scenario: nothing is running
- **WHEN** no live pid is recorded
- **THEN** it prints `devweft stop: nothing running` and exits 4

#### Scenario: controller stops
- **WHEN** the recorded serve process exits within the wait
- **THEN** it reports the stopped pid and exits 0

#### Scenario: controller keeps running
- **WHEN** the process is still alive after the wait
- **THEN** it reports the pid as still running and exits 1

### Requirement: setup detect reports grok

Discovery SHALL report agent id `grok` for a `grok` binary on PATH, with its version line and sign-in state unknown. (DW-005)

#### Scenario: grok is installed
- **WHEN** `grok` resolves on PATH and answers `--version`
- **THEN** the report has an installed `grok` agent with `signedIn: null`

### Requirement: `providers add` validates `--kind`

`devweft providers add` SHALL refuse a `--kind` other than `known`, `custom` or `local` with exit 2 and a hint, before any request. Without `--kind` it SHALL send `custom` when `--base-url` is given and `known` otherwise. (DW-003; ADR-020)

#### Scenario: unknown kind
- **WHEN** the user passes `--kind bogus`
- **THEN** the valid kinds are listed, the exit code is 2 and no request is sent

#### Scenario: default with a base URL
- **WHEN** the user passes `--base-url` and no `--kind`
- **THEN** the request carries `kind: custom`

### Requirement: Review and integration from the terminal
`devweft task diff <id>` SHALL print the task diff and `devweft task integrate <id>` SHALL merge a reviewed task into `ai/integration` through the loopback API. (DW-003; ADR-020, ADR-028)

#### Scenario: Diff of an integrated task
- **WHEN** `task diff` runs for an integrated task whose clone is gone
- **THEN** the saved diff is printed

### Requirement: Upgrade installs side by side with rollback
`devweft upgrade <binary>` SHALL verify the candidate answers `version`, relink the launcher atomically and restore the previous target if the relinked launcher fails; `--rollback` SHALL restore it on request. It downloads nothing and refuses on Windows. (DW-003; ADR-023)

#### Scenario: Broken candidate
- **WHEN** the candidate does not answer `version`
- **THEN** nothing changes

### Requirement: First run names a missing runner
With no runner configured, `status` SHALL name the fix, `start --free-route` SHALL apply the free gateway recipe only on that flag, and `setup accounts` SHALL create accounts only after confirmation and report a failed sign-in. (DW-006; ADR-021)

#### Scenario: Sign-in fails
- **WHEN** the sign-in command is refused
- **THEN** the command exits non-zero and does not print "signed in"

### Requirement: Vault key writes use a longer loopback idle timeout
The CLI loopback client SHALL allow a 60 s idle window for POST requests that
write vault keys (`/v1/vault/keys` and `/v1/vault/keys/<id>/commands`), while
other non-model requests keep 10 s. Slow OS keychain writes (Windows DPAPI via
PowerShell) SHALL NOT be reported as `controller unreachable` while the
controller is still completing the write. (DW-003, DW-006, DW-022; ADR-020,
ADR-041)

#### Scenario: Vault key add waits past the short loopback limit
- **WHEN** the CLI POSTs `/v1/vault/keys` and the controller takes longer than 10 s to write the DPAPI file
- **THEN** the client idle timeout is 60 s and the request completes with the stored key instead of a timeout error

#### Scenario: Vault key rotate waits for the slow write
- **WHEN** the CLI POSTs `/v1/vault/keys/<id>/commands` to rotate a secret
- **THEN** the client idle timeout is 60 s

#### Scenario: Other requests keep the 10 s limit
- **WHEN** the CLI sends a GET to `/v1/vault/keys` or a POST to another route that is not ideation or vault key writes
- **THEN** the client idle timeout is 10 s

### Requirement: Update check
DevWeft SHALL check the latest GitHub release at most once per 24 hours, send no personal data, stay silent when offline, and SHALL skip the check when `updates.check` is false or `DEVWEFT_NO_UPDATE_CHECK=1`.

#### Scenario: Newer release found
- **WHEN** the cached or fetched latest release is newer than the running version
- **THEN** commands report that the update is available, on stderr only, never in `--json` output

#### Scenario: Offline
- **WHEN** the release check fails or times out
- **THEN** no message is shown and the command behaves normally

### Requirement: One-step update
`devweft upgrade` with no path SHALL download the latest release asset for the platform, verify it against SHA256SUMS and install it through the existing side-by-side upgrade with rollback; an npm install SHALL get the exact npm command.

#### Scenario: Checksum mismatch
- **WHEN** the downloaded asset does not match SHA256SUMS
- **THEN** nothing is replaced and the error says the download was refused

#### Scenario: Rollback
- **WHEN** the user runs `devweft upgrade --rollback` after an update
- **THEN** the previous binary is restored

### Requirement: CLI sets auto-integrate
`devweft project add` SHALL accept `--auto-integrate`, and `devweft project auto-integrate <id> [on|off]` SHALL show or change the setting through the loopback API. (DW-003, DW-014; ADR-020)

#### Scenario: Add with the flag
- **WHEN** a person runs `devweft project add demo /repo --auto-integrate`
- **THEN** the project is registered with auto-integrate on and the output says so

#### Scenario: Add without the flag
- **WHEN** a person runs `devweft project add demo /repo`
- **THEN** the request and output are the same as before this change

#### Scenario: Show and change
- **WHEN** a person runs `devweft project auto-integrate demo on` and then `devweft project auto-integrate demo`
- **THEN** both print that auto-integrate is on for `demo`

#### Scenario: Bad argument
- **WHEN** a person runs `devweft project auto-integrate demo maybe`
- **THEN** the command exits 2 with usage and sends nothing

#### Scenario: Unknown project
- **WHEN** the controller answers 404
- **THEN** the command prints the message and exits non-zero

### Requirement: CLI review reports automatic integration
`devweft task review` SHALL print the outcome of an automatic integration after the task line and SHALL include `autoIntegration` in `--json` output. A refused attempt SHALL keep exit code 0 because the review was recorded. (DW-003, DW-024; ADR-020)

#### Scenario: Integrated
- **WHEN** the response reports an automatic integration
- **THEN** the output names `ai/integration` and the short merge SHA

#### Scenario: Refused
- **WHEN** the response reports a refused attempt
- **THEN** the output says the review passed but integration did not happen, gives the reason and names `devweft task integrate <id>`, and the exit code is 0

### Requirement: CLI pinning and undo
`devweft task diff <id> --pinned` SHALL print the pinned diff and its SHA, `devweft task review <id> --verdict pass --sha <sha>` SHALL send it, and `devweft task undo-integration <id> --reason <text>` SHALL undo an integration. (DW-003, DW-010, DW-022; ADR-020)

#### Scenario: Pinned review
- **WHEN** a person reviews with the SHA printed by `task diff --pinned`
- **THEN** the pass is pinned to that commit

#### Scenario: Undo
- **WHEN** a person runs `task undo-integration` with a reason
- **THEN** the output shows the task and the revert SHA

#### Scenario: Missing reason
- **WHEN** `--reason` is absent
- **THEN** the command exits 2 and sends nothing

#### Scenario: Refused
- **WHEN** the controller refuses
- **THEN** the command prints the message and exits non-zero
