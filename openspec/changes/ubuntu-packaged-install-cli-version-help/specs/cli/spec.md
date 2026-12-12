## MODIFIED Requirements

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
