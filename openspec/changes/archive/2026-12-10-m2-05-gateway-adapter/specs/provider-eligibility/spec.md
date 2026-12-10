## MODIFIED Requirements

### Requirement: Eligibility candidates are backed by provider evidence
The resolver SHALL derive candidate capability, access and cost only from the catalogue, live listing and reviewed overlay evidence. A free-only gateway route SHALL be eligible only if each upstream member it can select is eligible under the current policy. (ADR-021, ADR-038; DW-005, DW-011, DW-023)

#### Scenario: Configured model has missing evidence
- **WHEN** a configured model has missing cost or approved access evidence
- **THEN** the resolver yields the corresponding ineligibility and does not infer local or free access

#### Scenario: Gateway alias hides an unverified fallback
- **WHEN** a gateway alias can pick an upstream member with paid, missing or unverified eligibility evidence
- **THEN** the free-only route is ineligible

#### Scenario: Verified gateway members pass the same policy
- **WHEN** every route member is identified with verified eligibility under the current free-only policy
- **THEN** the resolver returns the eligible members and their evidence

## ADDED Requirements

### Requirement: Gateway adapter evidence feeds the resolver without guessing topology
The OmniRoute adapter SHALL feed `resolveGatewayRoute` only members it can state completely from the gateway's own read response; incomplete evidence SHALL surface as unknown topology, and an explicitly empty combo SHALL surface as an empty route (ADR-015; ADR-021; DW-005, DW-011).

#### Scenario: Adapter members resolve through the existing policy
- **WHEN** the adapter returns complete members for an alias
- **THEN** `resolveGatewayRoute` applies the current policy to each member exactly as for fixture evidence

#### Scenario: Adapter unknown topology blocks the route
- **WHEN** the adapter cannot state complete topology for an alias
- **THEN** the route is ineligible with reason `gateway-topology-unknown`

#### Scenario: Adapter empty combo blocks as empty route
- **WHEN** the gateway states a combo with no models
- **THEN** the route is ineligible with reason `gateway-route-empty`
