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

## ADDED Requirements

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
