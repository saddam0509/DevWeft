## MODIFIED Requirements

### Requirement: Loopback-only versioned contract
The client and controller SHALL speak over loopback HTTP/JSON on `127.0.0.1` only, versioned under `/v1/`; the CLI client SHALL refuse a contract-major mismatch before issuing any other request. (ADR-018; PRD DW-003, DW-024)

#### Scenario: Version match connects
- **WHEN** the CLI calls `GET /v1/version` and the contract major matches
- **THEN** the requested subcommand proceeds normally

#### Scenario: Major mismatch refused
- **WHEN** the CLI calls `GET /v1/version` and the contract major differs
- **THEN** the CLI reports both versions, exits `1`, and sends no further requests
