## ADDED Requirements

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
