## MODIFIED Requirements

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
