# provider-catalogue Specification

## Purpose
Defines the three-layer provider catalogue (models.dev snapshot, live listing, reviewed DevWeft overlay) that supplies the data eligibility and accounts act on. It owns the `catalogue_snapshot` and `overlay` tables, opt-in snapshot refresh, the catalogue CLI/API, and the catalogue failure states (`catalogue_missing`, `refresh_failure`).

## Requirements

### Requirement: Three-layer catalogue
The system SHALL maintain a read-only `catalogue_snapshot` table populated from a models.dev-shaped snapshot (bundled per release or loaded from the owner-supplied file under the user config root; this change bundles no third-party data), a live listing via a `LiveListing` port (`candidate.listed`), and a reviewed `overlay` table from the M1-14 loader only, plus the startup-loaded reviewed overlay file as the fourth evidence input the controller rebuild reads (gaps only, stored evidence wins); it SHALL never write the overlay file (ADR-021, ADR-038; DW-005, DW-006).

#### Scenario: Snapshot bundled with release
- **WHEN** a new DevWeft release is built
- **THEN** the snapshot is regenerated from the current `models.dev` API and stored in `catalogue_snapshot` for that release

#### Scenario: Snapshot loaded from the owner-supplied file
- **WHEN** the owner supplies a models.dev-shaped JSON file under the user config root and the catalogue loads it
- **THEN** `catalogue_snapshot` holds one row per provider/model with its entry JSON and `snapshot_at` timestamp

#### Scenario: Only listed models can be chosen
- **WHEN** a model is absent from the live listing
- **THEN** eligibility reports `not-listed` (see `provider-eligibility`)

#### Scenario: Until the overlay is verified only local and explicitly approved models are eligible
- **WHEN** no verified upstream overlay entry exists for a provider
- **THEN** only `local` models and models with a human-reviewed local overlay entry are eligible

#### Scenario: Startup rebuild reads reviewed file evidence when stored layers are empty
- **WHEN** `devweft serve` starts with no stored snapshot or overlay rows AND the owner-only reviewed file lists an `allowedRunners` runner
- **THEN** the rebuilt candidate carries the file's access, price, limit and tool-call evidence, and no `catalogue refresh` is needed for the documented owner path

### Requirement: Overlay table stores per-provider access and training metadata
The system SHALL store in `overlay` per provider (and per model where they differ): `access` (one of `local`, `api-key`, `free-tier`, `subscription-cli`), `trainsOnPrompts` (boolean or absent), `tos_summary`, `tos_source` (URL) and `last_verified` (date), populated only from the reviewed overlay loader. The overlay is the only place where the training statement is defined; the `catalogue_snapshot` provides base model data (ADR-021; DW-005, DW-023).

#### Scenario: Free tier with no training statement
- **WHEN** a provider defines `access: free-tier` and no `trainsOnPrompts` statement
- **THEN** eligibility treats the provider as may-train (see `provider-eligibility`)

### Requirement: Catalogue snapshot refresh is opt-in only
The system SHALL refresh the snapshot only when the user runs the explicit refresh command and the validated config key `catalogueRefresh` is true; the running controller SHALL enforce the key, with no background refresh, no scheduled fetch and no telemetry. The refresh destination SHALL be registered through `Platform.registerOutboundDestination` (ADR-021, ADR-035; DW-005, DW-023).

#### Scenario: No refresh by default
- **WHEN** a fresh install starts with defaults
- **THEN** no network request is made to fetch a new catalogue snapshot

#### Scenario: Opted-in refresh updates the snapshot
- **WHEN** the user runs the explicit catalogue refresh command with refresh enabled in config
- **THEN** the refreshed snapshot replaces `catalogue_snapshot`

#### Scenario: Refresh failure preserves the previous snapshot
- **WHEN** a refresh fails (for example no network)
- **THEN** the previous snapshot remains in use and the failure is reported, without any eligibility change

#### Scenario: Controller refuses refresh when not opted in
- **WHEN** a local principal posts to `/v1/catalogue/refresh` while `catalogueRefresh` is false
- **THEN** the controller refuses with `refresh-not-enabled`, makes no network request and leaves the snapshot unchanged

### Requirement: Missing catalogue is an explicit failure state, not silent ineligibility
The system SHALL report catalogue missing as a distinct failure state; when `catalogue_snapshot` is absent or unreadable, catalogue operations SHALL surface `catalogue_missing` (doctor failure, CLI error, API 404) rather than silently marking every model ineligible (ADR-021; DW-005).

#### Scenario: Catalogue missing is reported
- **WHEN** no snapshot is loaded
- **THEN** catalogue operations report `catalogue_missing` / "catalogue missing"

#### Scenario: Bundled snapshot always present in a release
- **WHEN** DevWeft is installed from a release build
- **THEN** a bundled snapshot exists, so `catalogue_missing` occurs only for corrupt or deleted stores

#### Scenario: Missing snapshot surfaces as failure, not silence
- **WHEN** no owner-supplied snapshot file exists under the user config root
- **THEN** doctor reports a `catalogue_missing` failure, the CLI errors, and the API returns 404 with `catalogue_missing`

### Requirement: Catalogue CLI and API are read-only and report catalogue failure states
The system SHALL expose read-only CLI commands `devweft provider list`, `devweft provider show` and `devweft model list`, and read-only loopback endpoints `GET /v1/catalogue`, `/v1/overlay` and `/v1/models`, reading `catalogue_snapshot` and `overlay` without mutation and without exposing credentials (ADR-021; DW-011). Account and eligibility views are owned by `provider-accounts` and `provider-eligibility`.

#### Scenario: CLI shows catalogue providers
- **WHEN** a user runs `devweft provider list`
- **THEN** the output lists each provider from the live listing with its overlay status

#### Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists
- **WHEN** no snapshot exists at all
- **THEN** the endpoint returns 404 with error `catalogue_missing`

#### Scenario: Refresh failure keeps serving the previous snapshot
- **WHEN** an opted-in refresh has failed and a previous snapshot exists
- **THEN** the GET catalogue endpoint returns 200 with the previous snapshot and a `refresh_failure` status field, not HTTP 500

#### Scenario: Missing catalogue CLI failure explains how to obtain one
- **WHEN** a user runs `devweft provider list` or `devweft model list` on a fresh install with no catalogue snapshot loaded
- **THEN** the command still exits `1` and explains how to obtain a catalogue: enable `catalogueRefresh` and run `devweft catalogue refresh`, or place a snapshot at the exact path the loader reads

### Requirement: Catalogue reads and refresh go through the running controller
Catalogue reads and the opt-in refresh SHALL go through the running controller (`devweft serve`); the CLI SHALL NOT open the store (ADR-017 single writer). `POST /v1/catalogue/refresh` (scope `local`) reloads the owner files on the controller store only when opted in.

#### Scenario: Refresh needs local scope
- **WHEN** a principal without `local` scope posts to `/v1/catalogue/refresh`
- **THEN** the request is refused and the stored catalogue is unchanged

#### Scenario: CLI catalogue reads go through the controller, never the store directly
- **WHEN** `devweft provider list` runs with no controller running
- **THEN** the CLI reports controller unreachable (exit 4) without opening the store, and refresh still requires the opt-in flag
