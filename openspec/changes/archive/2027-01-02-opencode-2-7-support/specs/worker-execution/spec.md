## ADDED Requirements

### Requirement: OpenCode 2.7 config is passed as a private file
For OpenCode 2.7.0 and later, the system SHALL write the per-run OpenCode config (DevWeft MCP server and any per-run providers) in the 2.7 layout to a private file outside the work tree, SHALL point `OPENCODE_CONFIG` at it, SHALL keep secrets out of the file as `{env:NAME}` references resolved from the worker environment, and SHALL remove the file when the attempt ends. Earlier versions keep `OPENCODE_CONFIG_CONTENT`. (DW-005, DW-024; ADR-014, ADR-020)

#### Scenario: OpenCode 2.7 worker gets the DevWeft tools
- **WHEN** a worker starts through OpenCode 2.7.0
- **THEN** `OPENCODE_CONFIG` names a file whose `mcp.servers.devweft` runs the DevWeft MCP server, and `OPENCODE_CONFIG_CONTENT` is not set

#### Scenario: No secret in the file
- **WHEN** the per-run config includes a provider with an API key
- **THEN** the file holds `{env:NAME}` for the key and the value is only in the worker environment

#### Scenario: Older OpenCode unchanged
- **WHEN** a worker starts through OpenCode 2.6.x
- **THEN** the config is passed in `OPENCODE_CONFIG_CONTENT` exactly as before

## MODIFIED Requirements

### Requirement: Opencode testedRange extended to <2.7.0
`opencodeDefinition().testedRange` SHALL be `'>=2.4.0 <2.8.0'` (was `'>=2.4.0 <2.7.0'`), reflecting verified opencode 2.7.x compatibility through the 2.7 config file. (DW-024; ADR-020)

#### Scenario: testedRange accepts 2.6.x
- **WHEN** the opencode eligibility check reads `testedRange`
- **THEN** it reports opencode 2.6.6 as within the tested range

#### Scenario: testedRange accepts 2.5.x
- **WHEN** the opencode eligibility check reads `testedRange`
- **THEN** it reports opencode 2.5.x as within the tested range

#### Scenario: testedRange accepts 2.7.x and stops at 2.8.0
- **WHEN** the opencode eligibility check reads `testedRange`
- **THEN** it reports opencode 2.7.0 as within the tested range and 2.8.0 as outside it
