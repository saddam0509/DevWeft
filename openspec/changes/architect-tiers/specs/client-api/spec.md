# Client API delta

## ADDED Requirements

### Requirement: The architect plan is readable over the loopback API

The system SHALL serve `GET /v1/architecture` on the read scope, returning the
architecture source, any validation issues, the task weight used for the view
and the plan (active architect, model step, backup state and hand-back time).
An unwired seam SHALL answer 501, a throwing seam SHALL answer 503 with code
`architecture-unavailable`, and a request without a token SHALL be refused. The
route SHALL be read-only and SHALL NOT start work or write the config or the
store. (ADR-017, ADR-018)

#### Scenario: The plan is served read-only

- **WHEN** a read-scope client requests `GET /v1/architecture` with a valid token
- **THEN** it receives the same plan `devweft architect status --json` reports

#### Scenario: An unwired or broken seam is named

- **WHEN** serve passes no seam, or the seam throws
- **THEN** the route answers 501 or 503 with a clear code and no plan
