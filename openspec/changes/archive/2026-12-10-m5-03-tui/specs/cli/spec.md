## MODIFIED Requirements

### Requirement: CLI subcommands
The `devweft` CLI SHALL provide plain-Node (no UI library) subcommands `status`, `tasks`, `task`, `logs`, `approve`, `ui`, `doctor`, `config`, `tui` and `serve`. Client subcommands SHALL use only the `client-api` contracts, never the store; `serve` SHALL open the store, start the loopback API and the scheduler tick. (DW-003, DW-024; ADR-020 as amended by ADR-038; ADR-018)

#### Scenario: Happy-path subcommands succeed
- **WHEN** a user runs `devweft status`, `tasks`, `doctor`, or `config` while admitted and the controller is reachable
- **THEN** each prints its report to stdout and exits `0`

#### Scenario: `ui` opens the local web UI
- **WHEN** a user runs `devweft ui` while admitted
- **THEN** the CLI prints the one-time bootstrap URL minted by `serve` (recorded in `<data>/ui-url.txt`) and exits `0` after handover

#### Scenario: Task commands delegate to the task capability
- **WHEN** a user runs task-listing or task-status through the CLI
- **THEN** output reflects the `task-lifecycle` capability task commands and endpoints, referenced not restated here

#### Scenario: `serve` starts the controller and API
- **WHEN** a user runs `devweft serve` with `DEVWEFT_HOME` set to a temp folder
- **THEN** the store opens in the data root, the loopback API listens, `<data>/livedata.json` names the bound port, and client subcommands succeed against it
