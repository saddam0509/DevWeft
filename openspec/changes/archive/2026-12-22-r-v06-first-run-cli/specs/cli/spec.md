# cli delta

## ADDED Requirements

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
