# setup-discovery Specification

## Purpose
Find, locally and without contacting the internet, what a user already has: installed agent CLIs and their models, running gateways and local model servers on loopback (including endpoints learned from OpenCode's configured providers), provider key variable names and the device profile, so setup can connect them in minutes; a connection test makes one explicit call (ADR-041; PRD DW-005, DW-006).

## Requirements

### Requirement: Automatic local discovery report
The system SHALL, inside the running controller only, produce a `DiscoveryReport` (ADR-041 decision 5; DW-005, DW-022) naming installed agent CLIs (OpenCode, Claude Code, Codex, Gemini CLI, Cursor Agent), loopback gateways (OmniRoute, Magpie) and local servers (Ollama, LM Studio) with the models each states, environment key variable **names** present (never values), and the device summary; home paths SHALL render with `~` and unknown values SHALL be `null`, never guessed.

#### Scenario: Installed agent is reported with version and path
- **WHEN** discovery runs and an agent binary resolves on PATH
- **THEN** the report names it installed with its `~`-rendered path, its `--version` output, and `signedIn` true only when a sign-in artifact provably exists on disk

#### Scenario: Absent agent and unreachable server are honest unknowns
- **WHEN** an agent binary does not resolve, or a loopback server does not answer within 1.5 s
- **THEN** the agent reports not installed with null path/version, the server reports unreachable with an empty model list, and no value is invented

#### Scenario: Slow server does not stall discovery
- **WHEN** a probed loopback server accepts the connection but never responds
- **THEN** discovery completes with that server marked unreachable and the remaining entries intact

#### Scenario: Gateway endpoint discovered from OpenCode configuration
- **WHEN** OpenCode's configuration names a loopback base URL for a provider whose id or name identifies OmniRoute or Magpie on a non-default port, or for a provider on the configured Ollama/LM Studio port
- **THEN** that endpoint is probed first with its discovered URL reported, the configured port is the fallback, only loopback hosts are ever probed, and no apiKey, header or other provider field appears in the report

#### Scenario: Answering gateway without a key is reachable
- **WHEN** a probed gateway or local server answers the model-list request with HTTP 401 or 403
- **THEN** it reports reachable with `authRequired: true`, its answering URL and an empty model list; connection refusal or timeout still reports unreachable

#### Scenario: Environment values never appear in the report
- **WHEN** a known provider variable is set in the controller environment
- **THEN** the report contains only its variable name and provider label, and no value from any environment variable appears anywhere in the serialized report

### Requirement: Discovery caching and explicit refresh
`GET /v1/setup/discovery` (read scope) SHALL return the most recent scan, scanning once only when none exists; `POST /v1/setup/discovery/refresh` (local scope) SHALL rescan and return the fresh report (ADR-041 decision 5; ADR-018; DW-005).

#### Scenario: Repeated reads reuse the cached scan
- **WHEN** a client reads discovery twice without a refresh and a scan already exists
- **THEN** both reads return the same report (same `scannedAt`) and no new probes run

#### Scenario: Refresh rescans
- **WHEN** a local principal posts to the refresh route
- **THEN** a new scan runs, the cache is replaced, and the response carries the new `scannedAt`

#### Scenario: Remote principal cannot refresh
- **WHEN** a remote principal requests a refresh
- **THEN** admission refuses it before any scan runs

### Requirement: Provider connection test makes one minimal call
`POST /v1/providers/:id/test` (local scope) SHALL make exactly one minimal list-models call to the resolved loopback or documented provider endpoint, using a key from the vault seam (`keyId`) or the environment, with a 10 s timeout, and SHALL return `{ ok, latencyMs, detail, checkedAt }` per the UX contracts; response content SHALL never be stored, logged or returned, and discovery itself SHALL make no internet call (ADR-041 decision 5; ADR-021; DW-005, DW-022).

#### Scenario: Successful test reports latency and a plain-language detail
- **WHEN** the endpoint answers 2xx with a parseable model list
- **THEN** the result is `ok: true` with a measured `latencyMs`, an ISO `checkedAt`, and a detail stating the model count — and no response body content

#### Scenario: Rejected key is a failed result, not an envelope error
- **WHEN** the endpoint answers 401 or 403
- **THEN** the result is `ok: false` with a detail naming the key as rejected or missing, and the key value appears nowhere in the response

#### Scenario: Unreachable endpoint fails without hanging
- **WHEN** the endpoint refuses the connection or exceeds the 10 s timeout
- **THEN** the result is `ok: false` with `latencyMs: null` and a detail naming the failure kind

#### Scenario: Unknown provider makes no network call
- **WHEN** the provider id matches no gateway, local server or documented provider
- **THEN** the result is `ok: false` explaining the provider is unknown, and no request is issued

### Requirement: Dashboard summary never guesses
`GET /v1/dashboard` (read scope) SHALL return running agents (task, title, model, role, state, startedAt, attempt), task counts by lifecycle state, per-provider health and quota-used percent, recent escalations, and free/paid run counts, built read-only from the store, supervision view and quota view; unknown health or quota SHALL be `null` and unknown-price runs SHALL count in neither free nor paid runs (ADR-041; ADR-017, ADR-018, ADR-021; DW-003, DW-006).

#### Scenario: Dashboard shape from a seeded store
- **WHEN** tasks exist in several lifecycle states, accounts are stored, an escalation event exists, and attempts ran on free-class and paid-class models
- **THEN** the dashboard counts tasks by state, lists running attempts with their lease model, names the escalations newest-first, and counts free and paid runs by `priceClass`

#### Scenario: Unknown quota stays null
- **WHEN** no quota reader states a figure for a provider
- **THEN** its dashboard row reports `quotaUsedPct: null` and health `null` unless an active limit pause makes health `false`

#### Scenario: Dashboard is read-only
- **WHEN** a client reads the dashboard
- **THEN** no task, account, pause or event row changes

### Requirement: Discovery probe ports are user-configurable loopback ports
The configuration schema SHALL declare `discoveryOmniroutePort` (20128), `discoveryMagpiePort` (3425), `discoveryOllamaPort` (11434) and `discoveryLmstudioPort` (1234) as user-only positive integer ports, so a repository file cannot redirect loopback probing (ADR-031; ADR-041 decision 5; DW-005, DW-022).

#### Scenario: Defaults apply with no config file
- **WHEN** no config file sets a discovery port
- **THEN** `Config.explain` reports the documented default port from source `default`

#### Scenario: Project file cannot move a probe port
- **WHEN** a project file sets any discovery port key
- **THEN** the value is ignored and reported, and probing uses the user or default value

#### Scenario: Out-of-range port is rejected naming file and key
- **WHEN** a config file sets a discovery port outside 1–65535 or non-integer
- **THEN** validation fails naming the file and key path and the value is not effective

### Requirement: Per-agent plugin detection in discovery
Each installed agent row in `DiscoveryReport` SHALL carry `plugins` entries for `tokeneconomizer` and `egm` detected locally with argv arrays only (ADR-042; DW-005); the field is omitted for agents not installed or not checked, and one failing plugin check never breaks the scan.

#### Scenario: Claude Code plugins reported with enabled and version
- **WHEN** discovery runs and `claude plugin list --json` lists `tokeneconomizer@tokeneconomizer` and `egm@egm`
- **THEN** the Claude Code row carries both entries with their `enabled` and `version` values, tokeneconomizer first

#### Scenario: Codex without JSON list support reports null, scan intact
- **WHEN** `codex plugin list --json` fails or returns non-JSON
- **THEN** the Codex row's plugin entries report `installed: null` and the rest of the report is complete

#### Scenario: OpenCode TokenEconomizer detected by its plugin file
- **WHEN** `tokeneconomizer.ts` exists in the OpenCode plugins folder
- **THEN** the OpenCode row reports TokenEconomizer `installed: true`, and EGM `installed: null` with no marker guessed

#### Scenario: One bad plugin probe never breaks the scan
- **WHEN** a plugin list command times out, exits non-zero, or returns malformed JSON
- **THEN** that agent's entries degrade to `installed: null` and every other report section is intact

#### Scenario: Plugin from an unknown marketplace is a look-alike, not counted
- **WHEN** `claude plugin list --json` (or the Codex equivalent) lists `egm@someone-else` or `tokeneconomizer@fork` and no known-marketplace entry
- **THEN** that plugin's entry reports `installed: false` with `lookAlike: true`, and it satisfies neither the catalogue install state nor the TokenEconomizer report (ADR-042 D-N3; DW-005, DW-022)

### Requirement: Registered custom endpoints are probed only on explicit test

A registered provider's stored base URL SHALL be contacted only by the explicit `POST /v1/providers/:id/test` route (one minimal list-models call, 10 s timeout); background discovery SHALL remain loopback-only and SHALL never probe a custom endpoint. (UF-07; DW-005, DW-022; ADR-041, ADR-021)

#### Scenario: Explicit test resolves the registered endpoint

- **WHEN** a human tests a registered custom provider through the existing test route
- **THEN** exactly one minimal call is made to its stored base URL and the result shape is unchanged

#### Scenario: Discovery scan never contacts a custom endpoint

- **WHEN** a discovery refresh runs with a non-loopback custom provider registered
- **THEN** no request is issued to that endpoint and the report is unchanged in every other section

### Requirement: Custom endpoints face a strict outbound probe policy

Probing a `custom`/`known` endpoint SHALL use HTTPS only (`http` only for explicitly `kind=local` loopback); after DNS the probe SHALL refuse link-local, metadata (`169.254.169.254`), private and loopback addresses (except `local`) and pin the resolved IP, follow no redirects, and make no `PROVIDER_ENV_VARS` fallback for custom ids. Custom ids SHALL NOT collide with catalogue ids. (UF-07; DW-005; ADR-041)

#### Scenario: Private-address endpoint is refused

- **WHEN** a custom provider's hostname resolves to `169.254.169.254` or a private range
- **THEN** the test returns `ok: false` naming the refused address class, and no connection is attempted

#### Scenario: Redirect is not followed

- **WHEN** a custom endpoint answers with a 3xx redirect
- **THEN** the result is `ok: false` naming the redirect, and no second request is issued

#### Scenario: Custom id colliding with a catalogue id is rejected

- **WHEN** a human creates a custom provider whose id matches a catalogue provider id
- **THEN** creation is refused `409` naming the collision, and no record is stored

#### Scenario: Local kind permits loopback http

- **WHEN** a `kind=local` provider with a loopback `http` base URL is tested
- **THEN** exactly one minimal call is made over the existing loopback probe

#### Scenario: Production wiring gains a new outbound probe

- **WHEN** the controller wires its connection tester in production
- **THEN** `createLoopbackHttpProbe()` (serve.ts:3249) still serves loopback and `local` kinds, and a new outbound probe behind the same seam serves `custom`/`known` kinds under this policy

### Requirement: Discovered agents seed manageable records

On first start after registration exists, each installed discovered agent (OpenCode, Claude Code, Codex) SHALL seed one `discovered` agent record at the sandbox level this host can run (`L1` if available, else serve-selected `L0`). Seeding is idempotent, never overwrites an edited record, and discovered records accept enable/disable only; an explicit higher level still refuses with `sandbox-unavailable`. (UF-08; DW-005; ADR-022, ADR-041, ADR-042)

#### Scenario: Installed agents are seeded once

- **WHEN** the controller starts with discovery reporting OpenCode installed
- **THEN** one enabled `discovered` record exists for it, and a restart creates no duplicate

#### Scenario: Host without L1 seeds discovered agents at L0

- **WHEN** the controller starts on a host where the sandbox reports L1 unavailable (for example no bubblewrap, or Windows)
- **THEN** each seeded discovered record carries `sandboxLevel: "L0"` so the serve-selected worker level can launch it instead of failing with `sandbox-unavailable`

#### Scenario: Discovered record refuses deletion

- **WHEN** a scoped client deletes a `discovered` agent record
- **THEN** the API refuses it naming discovery as the manager, and the record stays

### Requirement: Discovery runs agent CLIs on Windows and uses the real home folder
On Windows, discovery's process runner SHALL resolve a bare command through PATH and PATHEXT and start `.cmd`/`.bat` shims through `cmd.exe` with an argv array. Discovery and the plugin service SHALL take the home folder from `os.homedir()`, never only from `HOME`. (DW-005, DW-022; ADR-017, ADR-023)

#### Scenario: npm shim answers on Windows
- **WHEN** `claude` is installed as `claude.cmd` on PATH and discovery runs `claude plugin list --json`
- **THEN** the command runs and its output is parsed, instead of the entry degrading to `installed: null`

#### Scenario: HOME unset
- **WHEN** `HOME` is not set, as on Windows
- **THEN** the OpenCode plugins folder resolves under the user's home folder, not the working directory
