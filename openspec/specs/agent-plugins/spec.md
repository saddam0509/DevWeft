# agent-plugins Specification

## Purpose
Detect, offer and — only after explicit human consent — install the TokenEconomizer and Elephant-Goldfish Model agent plugins, and surface TokenEconomizer's own measurements on the dashboard, without ever installing silently or estimating savings (ADR-042; DW-005, DW-006).

## Requirements

### Requirement: Agent plugin catalogue lists exact install effects
`GET /v1/setup/plugins` (read scope) SHALL return one `AgentPluginOffer` per plugin (`tokeneconomizer`, `egm`) naming its licence, a one-sentence summary, the exact changes installing it makes on this machine (for TokenEconomizer: session hooks, state in `~/.tokeneconomizer`, Python 3.10+, DevWeft setting tool pruning propose-only), and per-agent install state (`claude-code`, `codex`, `opencode`) derived from the latest discovery scan (ADR-042; DW-005).

#### Scenario: Catalogue shows both plugins with per-agent state
- **WHEN** a read principal requests the catalogue after a discovery scan
- **THEN** both offers are present, TokenEconomizer's `changes` name the hooks, the state folder, Python 3.10+ and propose-only tool pruning, and each agent row carries the scanned `installed` value

#### Scenario: Not-yet-checkable agent states are honest nulls
- **WHEN** an agent was not scanned or its plugin state cannot be told locally
- **THEN** its row reports `installed: null` with `installable: false` and a plain-language `reason`, never a guessed boolean

#### Scenario: Unwired catalogue answers 501
- **WHEN** the plugins seam is not wired on the controller
- **THEN** the route answers the standard not-implemented envelope and no probe runs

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

### Requirement: Sandbox binds TokenEconomizer paths only when present
At L1 and L2, DevWeft-launched agents SHALL bind `~/.tokeneconomizer` read-only when it exists (it holds code DevWeft and the user's sessions run outside the sandbox, so it is never writable) and, when the OpenCode `tokeneconomizer.ts` symlink exists, the resolved plugin folder read-only; when either path is absent the launch mounts change nothing, and doctor reports the same binds (ADR-042, ADR-022; DW-022).

#### Scenario: Present paths are bound at L1 and L2
- **WHEN** `~/.tokeneconomizer` exists and a launch runs at L1 or L2
- **THEN** both the state folder and the plugin folder are in the launch's read-only mounts, and neither is writable

#### Scenario: Absent paths change nothing
- **WHEN** neither TokenEconomizer path exists on this machine
- **THEN** launch mounts are exactly as before this change and agents run unchanged

### Requirement: OpenCode plugin install copies when symlink creation is refused with EPERM
When installing TokenEconomizer for OpenCode, if creating the plugins-folder symlink throws `EPERM` (Windows without Developer Mode or admin), the install SHALL write a pointer module that re-exports the pinned clone's plugin via a `file:///` URL, SHALL report a pointer file was written, and SHALL NOT run any extra command. Any other symlink error SHALL still refuse the install and write nothing. (ADR-042; DW-005, DW-022, DW-023)

#### Scenario: EPERM symlink failure falls back to copy
- **WHEN** a human confirms installing TokenEconomizer for OpenCode and `symlink` throws an error with code `EPERM`
- **THEN** a pointer module is written to `<config>/opencode/plugins/tokeneconomizer.ts`, the result is `ok: true`, and its detail says a pointer file was written

#### Scenario: A non-EPERM symlink error refuses without copying
- **WHEN** a human confirms installing TokenEconomizer for OpenCode and `symlink` throws an error with a code other than `EPERM`
- **THEN** the result is `ok: false` naming the error, and no file is written

#### Scenario: An existing non-symlink file is never replaced
- **WHEN** `tokeneconomizer.ts` already exists in the OpenCode plugins folder as a plain file that is not a DevWeft pointer
- **THEN** the install is refused before any symlink or write runs, as before

### Requirement: Plugin state is shown plainly and refreshed after install
The catalogue SHALL report an agent that discovery found missing as `installed: false`, not installable, with the reason `<agent> is not installed on this computer`. A successful install SHALL re-scan discovery before the catalogue is read again. The web UI SHALL describe a null state as the agent CLI not answering, and a pointer-file install as a success. (DW-005; ADR-042)

#### Scenario: Agent not on this computer
- **WHEN** discovery reports Claude Code not installed
- **THEN** each plugin row for Claude Code says not installed, offers no install button, and names the reason

#### Scenario: State after install
- **WHEN** a human installs TokenEconomizer for OpenCode and it succeeds
- **THEN** the next catalogue read reflects the new discovery scan

#### Scenario: Pointer-file install reads as success
- **WHEN** the symlink is refused with `EPERM` and a pointer file is written
- **THEN** the message starts "TokenEconomizer installed for OpenCode." and explains the pointer file without an error code
