## MODIFIED Requirements

### Requirement: Subscription access goes through native sign-in only
The system SHALL support `subscription-cli` access only via the agent CLI's own native sign-in; DevWeft SHALL NOT handle web sessions, cookies or credential scraping (ADR-021, ADR-015, ADR-038; DW-006). Eligibility consequences (`access-unverified` for web-session access) are specified in `provider-eligibility`.

#### Scenario: Subscription account used via runner sign-in
- **WHEN** a user signs in with the native agent CLI for a subscription provider
- **THEN** the account is recorded as signed-in in `accounts`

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
