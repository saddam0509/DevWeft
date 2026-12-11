# cli Specification

## MODIFIED Requirements

### Requirement: CLI subcommands
The `devweft` CLI SHALL provide plain-Node (no UI library) subcommands `status`, `tasks`, `task`, `project`, `logs`, `approve`, `ui`, `doctor`, `config`, `tui` and `serve`. Client subcommands SHALL use only the `client-api` contracts, never the store; `serve` SHALL open the store, start the loopback API and the scheduler tick. (DW-003, DW-024; ADR-020 as amended by ADR-038; ADR-018)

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
