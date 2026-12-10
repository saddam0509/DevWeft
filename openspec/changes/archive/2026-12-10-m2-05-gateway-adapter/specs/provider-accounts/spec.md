## MODIFIED Requirements

### Requirement: Gateway is optional and behind its contract
The system SHALL default to no gateway; when configured it SHALL sit behind the `Gateway` port (ADR-015), first adapter OmniRoute (Magpie as an alternative) restricted to `api-key` and `local` providers only, with no subscription pooling, plan sharing, warm-up, or same-provider account failover (ADR-015; ADR-038; DW-011).

#### Scenario: Gateway disabled by default
- **WHEN** no gateway is configured
- **THEN** OpenCode native providers and agent CLI accounts are used directly, and eligibility is unaffected

#### Scenario: Gateway present with subscription provider is ineligible for task routing
- **WHEN** the configured gateway's provider list contains a subscription account
- **THEN** the gateway is marked ineligible for task routing

#### Scenario: Gateway enabled with API-key providers
- **WHEN** a Magpie gateway is configured with only API-key and local providers
- **THEN** requests route through the `Gateway` port while eligibility, spend policy and failover remain owned by the controller

## ADDED Requirements

### Requirement: Gateway route evidence is read-only and fails closed on unknown topology
The `Gateway` port SHALL resolve one alias to route evidence by read-only GET requests to a loopback gateway, registering the destination with the platform; unknown, partial or unreachable topology SHALL yield unknown members, never an empty or guessed list (ADR-015; ADR-038; ADR-021; DW-011).

#### Scenario: OmniRoute combo members become route evidence
- **WHEN** the gateway lists a combo whose authored steps each name a provider and model
- **THEN** `resolveRoute` returns those members in order, with the canonical provider only where the step states one explicitly

#### Scenario: Unknown or partial topology stays unknown
- **WHEN** the alias is absent, dynamic, nested or wildcarded, or the gateway is unreachable, times out or answers malformed data
- **THEN** `resolveRoute` returns members undefined and the resolver treats the route as unknown topology

#### Scenario: Non-loopback gateway is refused
- **WHEN** the configured gateway base URL is not a loopback host
- **THEN** no request is made and the route resolves as unknown topology
