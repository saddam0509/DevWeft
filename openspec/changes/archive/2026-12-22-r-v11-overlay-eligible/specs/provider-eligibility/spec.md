## ADDED Requirements

### Requirement: A reviewed overlay entry rescues a gateway route the gateway cannot evaluate

When a gateway route's members cannot be resolved (the listing is refused, e.g. HTTP 401 without a token), a reviewed overlay entry for that route in `allowedRunners` that declares tool calls SHALL list the route with `listingSource: overlay` and the entry's own cost, context and access. When the gateway returns members and judges them ineligible, its verdict SHALL stand. (DW-005; ADR-017)

#### Scenario: Gateway refuses the listing

- **WHEN** `gatewayBaseUrl` answers 401 and `omniroute/coding-free-fallback` has a reviewed overlay entry with `toolCall: true` and is in `allowedRunners`
- **THEN** the candidate is listed from the overlay with a finite cost, passes `eligible()`, and a planned task launches

#### Scenario: Gateway reports an ineligible member

- **WHEN** the gateway resolves the route to a paid or otherwise ineligible member
- **THEN** the candidate stays not listed even with the overlay entry

#### Scenario: Entry outside allowedRunners

- **WHEN** the overlay entry's key is not in `allowedRunners`
- **THEN** no candidate is created for it
