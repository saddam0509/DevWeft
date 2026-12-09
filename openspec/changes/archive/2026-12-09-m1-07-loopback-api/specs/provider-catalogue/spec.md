# Spec Delta

## MODIFIED Requirements

### Requirement: Catalogue CLI and API are read-only and report catalogue failure states
The system SHALL expose CLI commands `devweft provider list`, `devweft provider show` and `devweft model list`, and loopback HTTP/JSON endpoints `/v1/catalogue`, `/v1/overlay`, `/v1/models`, reading `catalogue_snapshot` and `overlay` without mutation, and they MUST NOT expose credentials (ADR-021; DW-011). Account and eligibility CLI/API are owned by `provider-accounts` and `provider-eligibility` respectively.

#### Scenario: CLI shows catalogue providers
- **WHEN** a user runs `devweft provider list`
- **THEN** the output lists each provider from the live listing with its overlay status

#### Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists
- **WHEN** no snapshot exists at all
- **THEN** the endpoint returns 404 with error `catalogue_missing`

#### Scenario: Refresh failure keeps serving the previous snapshot
- **WHEN** an opted-in refresh has failed and a previous snapshot exists
- **THEN** the GET catalogue endpoint returns 200 with the previous snapshot and a `refresh_failure` status field, not HTTP 500
