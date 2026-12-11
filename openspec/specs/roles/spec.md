# roles Specification

## Purpose
Let the user decide which model plays each development role (architect, planner, coder, reviewer, tester, docs), with an ordered fallback chain and per-role rules (free-only, budget ceiling, tool calls), evaluated by the existing eligibility and ranking engine so the user can preview who runs now and why (ADR-041; PRD DW-007, DW-008).

## Requirements

### Requirement: Roles configuration assigns each role a chain and rules
The system SHALL hold a `roles` configuration: for each of the six roles, a `provider/model` chain (first = primary) and rules `freeOnly`, `budgetCeiling`, `requireToolCalls`, exactly as UX-API-CONTRACTS defines, with a default that reproduces today's ranked-eligible behaviour. (ADR-041 decision 6; DW-011)

#### Scenario: Default config reproduces today's behaviour
- **WHEN** no `roles` value is configured
- **THEN** every role resolves from ranked eligible candidates, exactly as today

#### Scenario: Unknown role ids and malformed chains are rejected
- **WHEN** a `roles` value names an unknown role, repeats a role, or carries a chain entry without a provider/model shape
- **THEN** validation fails naming the issue, and no value becomes effective

#### Scenario: Reviewer egmReview rule defaults off and invalid values are rejected
- **WHEN** a stored reviewer assignment omits `egmReview`, or carries a value other than `off`/`before-start`
- **THEN** omission resolves to `off` (stored configs stay valid), and any other value fails validation naming the rule with no value becoming effective (ADR-042; DW-011)

### Requirement: Preview resolves each role through eligibility plus role rules
`previewRoles` SHALL, per role, pick the first chain member that passes `eligible()` and the role's rules; an empty chain SHALL fall back to ranked eligible candidates; a role with no eligible member SHALL report `active: null` with per-member reasons. (ADR-041 decision 6; ADR-021; DW-011)

#### Scenario: Eligible primary wins
- **WHEN** the primary chain member is eligible under the role rules
- **THEN** the preview reports it active with reason `chain-primary`

#### Scenario: Ineligible primary falls back in chain order
- **WHEN** the primary is ineligible and the second member is eligible
- **THEN** the preview reports the second member active, reason `chain-fallback`, and the primary's reasons in `fallbacks`

#### Scenario: Whole chain blocked reports reasons and no active model
- **WHEN** no chain member is eligible
- **THEN** `active` is null, reason is `chain-blocked`, and every member's reasons are reported

#### Scenario: Free-only rule excludes paid and unknown prices
- **WHEN** `freeOnly` is set and a chain member is paid or unknown-price
- **THEN** that member is ineligible with a spend reason, even under a budget spend policy

#### Scenario: Budget-ceiling rule excludes priced candidates above the ceiling
- **WHEN** a ceiling is set and a member's stated input-plus-output cost exceeds it, or its price is unknown
- **THEN** that member is ineligible with an over-ceiling or unknown-price reason

#### Scenario: Tool-calls rule requires catalogue tool support
- **WHEN** `requireToolCalls` is set and a member's entry lacks tool calls
- **THEN** that member is ineligible with a `no-tool-calls` reason, for architect and reviewer roles too

#### Scenario: Disabled role reports no active model
- **WHEN** a role assignment is disabled
- **THEN** the preview reports `active: null` with reason `disabled` and no fallbacks

#### Scenario: Preview surfaces the reviewer egmReview rule without changing eligibility
- **WHEN** the reviewer assignment carries `egmReview: before-start` and a preview is computed
- **THEN** the preview output and the roles read surface the effective `egmReview` value, while eligibility outcomes are exactly as without the rule (ADR-042; DW-011)

### Requirement: A blocked role chain emits one no-eligible-candidate event naming the role
When a configured role chain has no eligible member, scheduling SHALL emit exactly one `no-eligible-candidate` event per blocked state naming the role, never one per tick with an unchanged payload. (ADR-041 decision 6; ADR-021; DW-023)

#### Scenario: Blocked coder chain emits once
- **WHEN** the coder chain is set, no member is eligible, and the scheduler ticks repeatedly with unchanged reasons
- **THEN** exactly one `no-eligible-candidate` event naming role `coder` exists for that blocked state

#### Scenario: Changed chain reasons emit a fresh event
- **WHEN** the coder chain's eligibility reasons change while the task stays blocked
- **THEN** a new `no-eligible-candidate` event naming role `coder` is emitted
