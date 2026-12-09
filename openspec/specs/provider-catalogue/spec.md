# provider-catalogue Specification

## Purpose
Defines the three-layer provider catalogue (models.dev snapshot, live listing, reviewed DevWeft overlay) that supplies the data eligibility and accounts act on. It owns the `catalogue_snapshot` and `overlay` tables, opt-in snapshot refresh, the catalogue CLI/API, and the catalogue failure states (`catalogue_missing`, `refresh_failure`).

## Requirements

### Requirement: Three-layer catalogue
The system SHALL maintain a read-only `catalogue_snapshot` table containing a bundled models.dev snapshot per release (MIT, attributed), SHALL obtain a live model listing from each provider or native agent (`candidate.listed`), and SHALL maintain a reviewed `overlay` table giving per-provider access class (`local`, `api-key`, `free-tier`, `subscription-cli`), terms-of-service summary with source URL and last-verified date, and a `trainsOnPrompts` statement (ADR-021; DW-005).

#### Scenario: Snapshot bundled with release
- **WHEN** a new DevWeft release is built
- **THEN** the snapshot is regenerated from the current `models.dev` API and stored in `catalogue_snapshot` for that release

#### Scenario: Only listed models can be chosen
- **WHEN** a model is absent from the live listing
- **THEN** eligibility reports `not-listed` (see `provider-eligibility`)

#### Scenario: Until the overlay is verified only local and explicitly approved models are eligible
- **WHEN** no verified upstream overlay entry exists for a provider
- **THEN** only `local` models and models with a human-reviewed local overlay entry are eligible

### Requirement: Overlay table stores per-provider access and training metadata
The system SHALL store in `overlay` per provider (and per model where they differ): `access` (one of `local`, `api-key`, `free-tier`, `subscription-cli`), `trainsOnPrompts` (boolean or absent), `tos_summary`, `tos_source` (URL) and `last_verified` (date). The overlay is the only place where the training statement is defined; the `catalogue_snapshot` provides base model data (ADR-021; DW-005, DW-023).

#### Scenario: Free tier with no training statement
- **WHEN** a provider defines `access: free-tier` and no `trainsOnPrompts` statement
- **THEN** eligibility treats the provider as may-train (see `provider-eligibility`)

### Requirement: Catalogue snapshot refresh is opt-in only
The system SHALL bundle a models.dev snapshot with each release and SHALL refresh it only when the user opts in; there SHALL be no automatic background refresh and no telemetry of any kind (ADR-021, ADR-035; DW-005, DW-023).

#### Scenario: No refresh by default
- **WHEN** a fresh install starts with defaults
- **THEN** no network request is made to fetch a new catalogue snapshot

#### Scenario: Opted-in refresh updates the snapshot
- **WHEN** the user enables catalogue refresh in settings
- **THEN** a refresh is performed on the configured schedule and replaces `catalogue_snapshot`

#### Scenario: Refresh failure preserves the previous snapshot
- **WHEN** a refresh fails (for example no network)
- **THEN** the previous snapshot remains in use and the failure is reported, without any eligibility change

### Requirement: Missing catalogue is an explicit failure state, not silent ineligibility
The system SHALL report catalogue missing as a distinct failure state; when `catalogue_snapshot` is absent, catalogue operations SHALL surface `catalogue_missing` rather than silently marking every model ineligible (ADR-021; DW-005).

#### Scenario: Catalogue missing is reported
- **WHEN** no snapshot is loaded
- **THEN** catalogue operations report `catalogue_missing` / "catalogue missing"

#### Scenario: Bundled snapshot always present in a release
- **WHEN** DevWeft is installed from a release build
- **THEN** a bundled snapshot exists, so `catalogue_missing` occurs only for corrupt or deleted stores

### Requirement: Catalogue CLI and API are read-only and report catalogue failure states
The system SHALL expose CLI commands `devweft provider list`, `devweft provider show` and `devweft model list`, and loopback HTTP/JSON endpoints `/api/catalogue`, `/api/overlay`, `/api/models`, reading `catalogue_snapshot` and `overlay` without mutation, and they MUST NOT expose credentials (ADR-021; DW-011). Account and eligibility CLI/API are owned by `provider-accounts` and `provider-eligibility` respectively.

#### Scenario: CLI shows catalogue providers
- **WHEN** a user runs `devweft provider list`
- **THEN** the output lists each provider from the live listing with its overlay status

#### Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists
- **WHEN** no snapshot exists at all
- **THEN** the endpoint returns 404 with error `catalogue_missing`

#### Scenario: Refresh failure keeps serving the previous snapshot
- **WHEN** an opted-in refresh has failed and a previous snapshot exists
- **THEN** the GET catalogue endpoint returns 200 with the previous snapshot and a `refresh_failure` status field, not HTTP 500
