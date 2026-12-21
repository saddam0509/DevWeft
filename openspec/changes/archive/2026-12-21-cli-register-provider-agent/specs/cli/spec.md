## ADDED Requirements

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
