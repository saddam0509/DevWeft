# provider-catalogue Specification

## MODIFIED Requirements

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
