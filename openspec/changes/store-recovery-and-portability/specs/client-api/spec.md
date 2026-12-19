# Client API delta

## ADDED Requirements

### Requirement: Read-only recovery report route

The loopback API SHALL serve `GET /v1/recovery` at read scope from an injected
controller seam returning the store health report and snapshot inventory. The
route SHALL NOT restore, delete or write anything. An unwired seam SHALL answer
501, a throwing seam SHALL answer 503 with code `recovery-unavailable`, and a
missing bearer token SHALL answer 401. (ADR-018, ADR-017; DW-002)

#### Scenario: Report is served to an admitted caller

- **WHEN** a local caller with the bearer token requests `GET /v1/recovery`
- **THEN** the response is 200 with the health report and its snapshots

#### Scenario: Admission and unwired states are honest

- **WHEN** the request has no token, or the seam is absent, or the seam throws
- **THEN** the answers are 401 without report data, 501, and 503 with
  `recovery-unavailable` respectively

#### Scenario: Repeated reads change nothing

- **WHEN** `GET /v1/recovery` is requested twice
- **THEN** both responses are equal and the store is unchanged
