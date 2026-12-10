## ADDED Requirements

### Requirement: Configured gateway feeds route evidence to the controller
When `gatewayBaseUrl` is set, an `allowedRunners` entry whose provider is the gateway SHALL be resolved through the `Gateway` port and the route-member checks, so the alias is eligible only if every member is. With no gateway set, no gateway request is made (ADR-015 as amended by ADR-038, ADR-021; DW-011).

#### Scenario: No gateway configured makes no gateway request
- **WHEN** `gatewayBaseUrl` is empty
- **THEN** the controller makes no gateway request and gateway aliases have no route evidence

#### Scenario: Gateway alias with an ineligible member is ineligible
- **WHEN** a gateway alias resolves to two members and one has paid or unknown price under `free-only`
- **THEN** the alias candidate is ineligible and the member reasons are recorded

#### Scenario: Unreachable gateway leaves the alias unknown
- **WHEN** the configured gateway is unreachable
- **THEN** the alias resolves as unknown topology and is ineligible, and the controller keeps running

### Requirement: Gateway token is read only from an owner-only file
The optional gateway token SHALL be read only from `gateway-token` under the user config root, refused unless owned by the current user and not group- or world-readable, and SHALL never be stored, logged, placed in config or returned by any API; `doctor` SHALL warn that it is a file fallback (ADR-021 §4; DW-023).

#### Scenario: Group-readable token file is refused
- **WHEN** `gateway-token` has mode 0644
- **THEN** no token is used, `doctor` reports the refusal, and no gateway request carries a token

#### Scenario: Token never appears in output
- **WHEN** a gateway request fails while a token is configured
- **THEN** logs, events and API responses contain no part of the token
