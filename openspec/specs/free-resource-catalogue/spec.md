# free-resource-catalogue Specification

## Purpose
Provides a reviewed evidence and recommendation layer for project resources beyond model inference — hosting, databases, storage, CI, design tools, source control and optional APIs — with honest cost classes, cost estimates, provisioning preflight and manual/local alternatives, so DevWeft never presents a trial or an unknown price as permanently free.

## Requirements

### Requirement: Every resource has exactly one cost class; trials and unknown prices are never free

The system SHALL classify each resource as exactly one of `local/open-source`, `free tier`, `trial/credits`, `already-owned subscription`, `metered/paid`, `unknown` or `unavailable`. A trial or an unknown price SHALL never be presented as permanently free (DW-005, DW-023; ADR-021; FR-01).

#### Scenario: Trial is not shown as permanently free

- **WHEN** a resource record's cost class is `trial/credits`
- **THEN** any display or recommendation labels it as a trial with its expiry, never as permanently free

#### Scenario: Unknown price is never free

- **WHEN** a resource has no evidenced price
- **THEN** its cost class is `unknown` and it is not presented as free

#### Scenario: An open-source licence does not make a hosted service free

- **WHEN** an open-source tool is offered as a hosted metered service
- **THEN** the hosted offer is classified `metered/paid` and the local use is classified separately

#### Scenario: Already-owned subscription is distinct from free tier

- **WHEN** a resource is usable only under a subscription the user already owns
- **THEN** its cost class is `already-owned subscription`, not `free tier`

### Requirement: Resource records hold non-secret reviewed evidence, handled conservatively when stale

Each resource record SHALL hold only non-secret fields: `resource_id`, `category`, `provider`, `plan`, `license_or_terms`, `cost_class`, `currency`, `known_limits`, `usage_status`, `requires_card`, `regions`, `commercial_use`, `data_policy`, `expires_at`, `last_verified_at`, `source_urls`, `trust_state`, `alternatives`, `approval_scope`. Stale or unknown evidence SHALL be handled conservatively (DW-012, DW-023; FR-02).

#### Scenario: Record without source URLs is not trusted

- **WHEN** a record has an empty `source_urls` list or no `last_verified_at`
- **THEN** its `trust_state` is not trusted and it is not recommended for automated use

#### Scenario: Stale evidence blocks automated trust

- **WHEN** `last_verified_at` is beyond the project's review horizon
- **THEN** the record is treated as stale: shown with its age, never as currently verified

#### Scenario: No secret is stored in a resource record

- **WHEN** a record is saved
- **THEN** it contains no credential, token or account secret; credentials stay in the existing secret/account services

#### Scenario: Expired trial evidence is not eligible

- **WHEN** a `trial/credits` record's `expires_at` is in the past
- **THEN** the record is not eligible for free-only automated provisioning and the evidence gap is shown (QA-11)

### Requirement: Cost estimates show assumptions and confidence, distinct from billing

The system SHALL display estimated incremental monthly and one-off costs with their assumptions, confidence and quota status where evidenced. An estimate SHALL be labelled a forecast and SHALL NOT be presented as actual billing (DW-023, DW-024; FR-03).

#### Scenario: Estimate carries assumptions and confidence

- **WHEN** a resource plan shows an estimated monthly cost
- **THEN** the estimate lists its assumptions and confidence next to the figure

#### Scenario: Forecast is not billing

- **WHEN** no actual bill or usage record from the provider exists
- **THEN** the figure is labelled an estimate/forecast, never actual billing

#### Scenario: Unknown price has no invented estimate

- **WHEN** a resource's cost class is `unknown`
- **THEN** no numeric cost is invented for it; the estimate shows the unknown price as a gap to verify

### Requirement: Preflight blocks DevWeft-initiated provisioning or use under uncertainty

DevWeft SHALL NOT initiate external provisioning or usage of a resource when its cost or terms are uncertain, approval is missing, quota is exhausted, or a paid fallback is possible under free-only. The block SHALL name the failing condition (DW-023; ADR-021, ADR-031; FR-04, QA-11).

#### Scenario: Uncertain terms block provisioning

- **WHEN** a resource's cost class is `unknown` or its terms are unevidenced
- **THEN** preflight refuses provisioning and names the uncertainty

#### Scenario: Exhausted quota blocks use

- **WHEN** a resource's quota status shows exhausted capacity
- **THEN** preflight refuses new DevWeft-initiated use of that resource

#### Scenario: Possible paid fallback blocks free-only use

- **WHEN** exceeding a free limit could silently bill under free-only
- **THEN** preflight refuses the action instead of allowing a paid fallback

#### Scenario: Verified free resource with approval passes preflight

- **WHEN** a resource is evidenced `free tier` within limits, quota remains, terms are reviewed and approval is recorded
- **THEN** preflight allows the DevWeft-initiated action and records the evidence used

### Requirement: External creation or publication needs explicit approval

DevWeft SHALL NOT create a cloud account or resource, or publish a deployment, without explicit approval recorded in the record's `approval_scope`. Local preview and a written deployment plan SHALL remain available without that approval (DW-023, DW-024; ADR-031; QA-12).

#### Scenario: No approval, no cloud creation

- **WHEN** deployment approval is absent
- **THEN** no cloud account or resource is created and nothing is published

#### Scenario: Local path stays available without approval

- **WHEN** deployment approval is absent
- **THEN** a local preview and deployment plan are still offered

#### Scenario: Recorded approval permits the scoped action only

- **WHEN** approval is recorded for a named resource and action
- **THEN** only that scoped action is permitted; other resources still need their own approval

### Requirement: Manual and local alternatives are always shown; exhaustion pauses only affected work

The system SHALL always present manual or local alternatives for a resource need. When all eligible capacity is exhausted it SHALL checkpoint and pause only the affected work, and SHALL never cycle accounts or evade provider terms (DW-006, DW-010, DW-023; FR-05).

#### Scenario: Alternative is shown for every need

- **WHEN** a plan needs hosting, storage, CI or a design tool
- **THEN** at least one manual or local alternative is shown alongside the hosted candidate

#### Scenario: Exhaustion pauses only affected work

- **WHEN** all eligible capacity for one resource is exhausted
- **THEN** only work depending on that resource is checkpointed and paused; unrelated work continues

#### Scenario: No account cycling on exhaustion

- **WHEN** quota for a resource is exhausted
- **THEN** DevWeft does not create or rotate accounts to evade the limit and does not advise doing so

### Requirement: Refresh is opt-in with change warnings; no silent migration or mandatory lookup

Catalogue refresh SHALL be opt-in only, SHALL warn about material changes, and SHALL never silently migrate user data or switch service accounts. No mandatory cloud lookup or telemetry SHALL occur (DW-005, DW-014, DW-023; ADR-035; FR-06).

#### Scenario: No refresh without opt-in

- **WHEN** opt-in refresh is off
- **THEN** no network lookup is made to update resource records

#### Scenario: Material change warns before any replacement

- **WHEN** an opted-in refresh finds a changed price, limit or terms
- **THEN** the change is shown as a warning with the old and new evidence before any plan adopts it

#### Scenario: Refresh never migrates silently

- **WHEN** a refreshed record recommends a different resource
- **THEN** adoption requires an explicit reviewed plan; user data and accounts are not migrated automatically

### Requirement: Apartment-plan seed entries carry sources and review dates, never invented limits

First-party seed entries SHALL cover the brief §7.2 apartment plan needs (development/design, source control, frontend hosting, auth/data, backup, tests, mobile access, operations), each with `source_urls` and `last_verified_at`. Any limit not evidenced SHALL read "verify at implementation" (DW-005, DW-012, DW-023; FR-02).

#### Scenario: Every seed entry has sources and a review date

- **WHEN** the seed catalogue is loaded
- **THEN** every §7.2 seed entry has at least one source URL and a `last_verified_at` date

#### Scenario: Unknown limit is marked for verification, not invented

- **WHEN** a seed entry's usage limit has no evidenced source
- **THEN** its `known_limits` states "verify at implementation" instead of a number

#### Scenario: Seed entry is illustrative, not a deployment

- **WHEN** a seed entry names a hosted candidate such as a free hosting or database plan
- **THEN** it is presented as a candidate path to verify, and no resource is created from the seed alone
