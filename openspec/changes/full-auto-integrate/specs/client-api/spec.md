# Spec Delta

## ADDED Requirements

### Requirement: Integration mode over the API
The auto-integrate routes SHALL carry `mode` (`off`, `after-review`, `full`) and keep `enabled` for older clients. `GET` and a host-level `GET /v1/auto-integrate` (`read`) SHALL report whether `full` is available and why not. `enable` SHALL accept `after-review` or `full`, defaulting to `after-review`, and `disable` SHALL accept `off` or a lower mode. `POST /v1/projects` SHALL accept `integrationMode`. (DW-014; ADR-018, ADR-046)

#### Scenario: Select full
- **WHEN** `enable` is called with `mode: full` on a sandboxed host
- **THEN** the response is `mode: full` and `enabled: true`

#### Scenario: Raising through disable
- **WHEN** `disable` is called with a mode higher than the current one
- **THEN** the API answers 400 and the mode is unchanged

#### Scenario: Unavailable
- **WHEN** `full` is requested where it is unavailable
- **THEN** the API answers 409 `full-auto-unavailable` and, at creation, creates nothing

#### Scenario: Older client
- **WHEN** `enable` is called with no mode on a project in `full`
- **THEN** the mode stays `full`

### Requirement: Task opt-out and evaluation status
`POST /v1/tasks/:id/manual-review` (`operate`) SHALL set the opt-out and `POST /v1/tasks/:id/manual-review/clear` SHALL clear it under the passkey rule. The task view SHALL include the opt-out and the latest evaluation state and reason. The merge preview SHALL mark automatically reviewed tasks. (DW-024; ADR-018, ADR-046)

#### Scenario: Fallback visible
- **WHEN** a task fell back
- **THEN** its view holds state `fallback` and the reason

#### Scenario: Unknown task
- **WHEN** the opt-out names an unknown task
- **THEN** the API answers 404
