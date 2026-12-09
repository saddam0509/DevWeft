# Spec Delta

## Purpose

Settings files, schema validation, precedence with the tighten-only rule for project files, and the `devweft config` commands that edit them.

## ADDED Requirements

### Requirement: M1 key inventory, defaults and widening-hash approval binding
The published schema SHALL declare every M1 key with its built-in default and, for each trust setting, which direction is wider; widening project values SHALL be approved only through a binding of project and a hash of the widening values. (ADR-031; PRD DW-022, DW-023)

#### Scenario: Every trust setting declares a wider direction
- **WHEN** the published schema document is inspected
- **THEN** `allowedRunners`, `egressAllowlist`, `budgetCeiling`, `approvalMode`, `spendPolicy` and `preset` each declare the wider direction (set growth, higher number, or order position), so the tighten-only check is mechanical

#### Scenario: Approval bound to the widening hash takes effect
- **WHEN** widening values exist and the injected approver approves the (project, hash) binding for exactly those values
- **THEN** the project values become effective from source `project`, and `explain` reports the widening as approved

#### Scenario: Changed widening values lose the approval
- **WHEN** a widening value changes after approval, so the hash differs
- **THEN** the stored approval no longer applies and the widening is ignored and reported again

#### Scenario: Approval does not transfer to another project
- **WHEN** widening was approved for project A and project B has the same widening values with no approval recorded for B
- **THEN** project B's widening is ignored and reported

#### Scenario: Unknown schema identifier is rejected
- **WHEN** a config file declares a `"$schema"` other than the published v1 identifier
- **THEN** validation fails naming that file, and none of its values become effective
