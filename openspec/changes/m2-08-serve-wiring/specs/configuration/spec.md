## ADDED Requirements

### Requirement: M2 key inventory for catalogue refresh and gateway
The schema SHALL declare `catalogueRefresh` (boolean, default false, wider direction `true`) and `gatewayBaseUrl` (string, default empty meaning no gateway). `gatewayBaseUrl` SHALL be user-level only: a project file value is ignored and reported, and a non-loopback URL fails validation. Neither key holds a credential (ADR-021, ADR-031; DW-011, DW-023).

#### Scenario: Defaults keep refresh and gateway off
- **WHEN** no config file sets `catalogueRefresh` or `gatewayBaseUrl`
- **THEN** `config explain` reports `catalogueRefresh` false and `gatewayBaseUrl` empty from source `default`

#### Scenario: Project file cannot widen catalogue refresh
- **WHEN** the user config sets `catalogueRefresh` false and a project file sets it true
- **THEN** the project value is ignored and reported as widening, and the effective value stays false

#### Scenario: Project file cannot set the gateway
- **WHEN** a project file sets `gatewayBaseUrl`
- **THEN** the value is ignored and reported, and the effective value comes from the user config or the default

#### Scenario: Non-loopback gateway URL is rejected
- **WHEN** `config set gatewayBaseUrl https://example.com` is run
- **THEN** validation fails naming the key, and nothing is written
