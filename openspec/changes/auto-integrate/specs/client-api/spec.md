# Spec Delta

## ADDED Requirements

### Requirement: Auto-integrate setting routes
The API SHALL expose `GET /v1/projects/:id/auto-integrate` (`read`) and `PUT /v1/projects/:id/auto-integrate` (`operate`), both answering `{ "enabled": boolean }`. `PUT` SHALL require a boolean `enabled`, and the controller SHALL decide who may turn it on. (DW-014; ADR-018, ADR-046)

#### Scenario: Read and write
- **WHEN** a local client sends `PUT` with `{ "enabled": true }` and then `GET`
- **THEN** both answer 200 with `{ "enabled": true }`

#### Scenario: Invalid value
- **WHEN** `enabled` is missing or is not a boolean
- **THEN** the API answers 400 and the setting is unchanged

#### Scenario: Unknown project
- **WHEN** either route names a project that is not registered
- **THEN** the API answers 404

### Requirement: Project creation accepts auto-integrate
`POST /v1/projects` SHALL accept an optional boolean `autoIntegrate`, default `false`, and SHALL validate it before creating any folder or project. (DW-014; ADR-018)

#### Scenario: Created with it on
- **WHEN** a local client registers a project with `autoIntegrate: true`
- **THEN** the project is created with auto-integrate on and an `auto-integrate-changed` event is recorded

#### Scenario: Invalid value creates nothing
- **WHEN** a request has `create: true` and a non-boolean `autoIntegrate`
- **THEN** the API answers 400 and neither a folder nor a project is created

### Requirement: Review response reports the automatic integration
When a review command triggers an automatic integration, the API SHALL answer 200 with the task's final state and an `autoIntegration` object: `status: integrated` with `mergeSha`, or `status: refused` with `message`. Without an attempt the response SHALL be unchanged. (DW-024; ADR-018)

#### Scenario: Integrated
- **WHEN** the automatic attempt succeeds
- **THEN** the response is 200, the task status is `integrated` and `autoIntegration` holds the merge SHA

#### Scenario: Refused
- **WHEN** the automatic attempt conflicts
- **THEN** the response is 200, the task status is `reviewed` and `autoIntegration` holds `refused` and the conflict message

#### Scenario: Setting off
- **WHEN** a pass is recorded with auto-integrate off
- **THEN** the response has no `autoIntegration` field
