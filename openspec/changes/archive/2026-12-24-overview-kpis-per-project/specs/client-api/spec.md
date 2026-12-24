## ADDED Requirements

### Requirement: Dashboard overview can be scoped to one project
`GET /v1/dashboard` SHALL accept an optional `projectId` and, when given, compute the overview KPIs from that project's tasks, reviews and events only, echoing it in `overview.projectId`; without it the overview stays workspace-wide. (DW-003, DW-024; ADR-019)

#### Scenario: Empty project shows no other project's numbers
- **WHEN** project A has a passed review and project B has none, and the client reads `/v1/dashboard?projectId=B`
- **THEN** `overview.firstPassRate` and `overview.reviewQueue` are null and `overview.projectId` is `B`

#### Scenario: No project keeps the workspace view
- **WHEN** the client reads `/v1/dashboard` without `projectId`
- **THEN** the overview covers every project and `overview.projectId` is null

#### Scenario: Unknown project is refused
- **WHEN** the client reads `/v1/dashboard?projectId=missing`
- **THEN** the response is 404 `not-found`
