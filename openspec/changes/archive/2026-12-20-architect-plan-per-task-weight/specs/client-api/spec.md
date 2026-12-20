## ADDED Requirements

### Requirement: The architect plan accepts a task weight

`GET /v1/architecture` SHALL accept an optional `weight` query parameter naming one of `trivial`, `small`, `standard`, `heavy`, `critical`. An unknown value SHALL be refused with 400. When omitted, the plan is built for `standard`. (ADR-017, ADR-018)

#### Scenario: A valid weight builds that plan

- **WHEN** a read-scope client requests `GET /v1/architecture?weight=heavy`
- **THEN** the response carries `weight: "heavy"` and the plan's step for the heavy weight

#### Scenario: An unknown weight is refused

- **WHEN** a read-scope client requests `GET /v1/architecture?weight=foo`
- **THEN** the route answers 400 and no plan is returned