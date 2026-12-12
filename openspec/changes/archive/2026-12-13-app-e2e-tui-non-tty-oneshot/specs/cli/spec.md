# cli Specification Delta

## MODIFIED Requirements

### Requirement: CLI subcommands
The `devweft` CLI SHALL provide plain-Node (no UI library) subcommands `status`, `tasks`, `task`, `project`, `logs`, `approve`, `ui`, `doctor`, `config`, `tui` and `serve`. Client subcommands SHALL use only the `client-api` contracts, never the store; `serve` SHALL open the store, start the loopback API and the scheduler tick. When stdout is not a TTY, `tui` SHALL print a bounded plain-lines replay and exit 0 instead of following live events. (DW-003, DW-024; ADR-020 as amended by ADR-038; ADR-018)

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
