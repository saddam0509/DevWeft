# agent-plugins Specification

## MODIFIED Requirements

### Requirement: Plugin install requires consent and a human principal
`POST /v1/setup/plugins/:id/install` (local scope) SHALL refuse unless the body carries `confirm: true`, and SHALL refuse non-human principals (remote kind, or lacking `local` scope) before any command runs; a confirmed install SHALL run only argv arrays (no shell), install through the agent's own plugin commands at user scope, and return the argv arrays actually run (ADR-042; ADR-017, ADR-018; DW-005, DW-022).

#### Scenario: Install without confirm is refused and runs nothing
- **WHEN** a local principal posts an install body without `confirm: true`
- **THEN** the response is `ok: false` explaining confirmation is required, and no command was executed

#### Scenario: Non-human principal cannot install
- **WHEN** a remote principal, or a principal without `local` scope, posts a confirmed install
- **THEN** admission or the human gate refuses it before any command runs and nothing changes on disk

#### Scenario: Claude Code install runs the exact argv sequence
- **WHEN** a human confirms installing TokenEconomizer for Claude Code
- **THEN** the commands run are the pinned-commit clone (when absent), `claude plugin marketplace add` for the local clone, `claude plugin install tokeneconomizer@tokeneconomizer`, and `te config set toolprune=propose --global`, and the response lists every argv array actually run

#### Scenario: OpenCode install only links the plugin after consent
- **WHEN** a human confirms installing TokenEconomizer for OpenCode
- **THEN** the `tokeneconomizer.ts` symlink is created in the OpenCode plugins folder pointing at the pinned clone's plugin file, and no other OpenCode configuration is touched

#### Scenario: A failing install step stops and reports
- **WHEN** any install command exits non-zero
- **THEN** later steps do not run, the response is `ok: false` naming the failed step, and the argv arrays run so far are returned for the record

#### Scenario: EGM installs from the pinned local clone, re-checked every install
- **WHEN** a human confirms installing EGM for Claude Code
- **THEN** DevWeft ensures its data-root clone of `google/elephant-goldfish-model`, always checks it out at the pinned v0.2.0 commit `95a088f4348798a1e0053d026d27d9b4b81ec613`, adds that local clone as the marketplace, installs `egm@egm`, and never installs from the unpinned GitHub marketplace source

### Requirement: TokenEconomizer report reads the plugin's own measurements
The dashboard SHALL include `tokenEconomizer` rows built per registered project × agent with TokenEconomizer installed by running `te status --json --cwd <project root> --host <claude|codex|opencode>` and mapping its `ledger`, `microskills` and `toolprune` fields verbatim; the report is cached 60 s, a row is omitted on any failure, the field is omitted entirely when nothing answered, and savings are never estimated (ADR-042; DW-006).

#### Scenario: Fixture status maps to a dashboard row
- **WHEN** `te status --json` returns the recorded fixture shape for a registered project and host
- **THEN** the row carries `sessions`, `effectiveTokens`, `overheadTokens`, `factsInjected`, `nudges` and `toolpruneProposal` copied from the plugin's own numbers

#### Scenario: Failure omits the row, never the dashboard
- **WHEN** `te` is missing, exits non-zero, or returns malformed JSON for one project/host
- **THEN** that row is omitted, the rest of the dashboard is intact, and no value is invented

#### Scenario: Repeated reads within 60 s reuse the cache
- **WHEN** the dashboard is read twice within the cache window
- **THEN** `te status` runs once and both responses carry identical rows

#### Scenario: Status calls run concurrently under one overall budget
- **WHEN** several project×host pairs need fresh `te status` calls and one of them hangs
- **THEN** all calls start together, rows that answered within 15 s are returned, and the hanging row is omitted at the budget instead of delaying every other row
