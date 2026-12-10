# merit-ranking Specification

## Purpose
Defines DW-008 merit ranking of already-eligible candidates: its declared inputs, deterministic ordering and tie-break, explainability, and the free-only single-model reduction (DW-008; ADR-021).

## Requirements

### Requirement: Ranking runs only on the eligible set

`rank()` SHALL filter its input through `eligible()` in `provider-eligibility` before scoring; an ineligible candidate SHALL NOT appear in the result or become assignable (DW-008; ADR-021).

#### Scenario: Ineligible high-merit candidate is excluded

- **WHEN** a candidate would rank first on merit inputs but `eligible()` reports it ineligible
- **THEN** it does not appear in the ranking and cannot be assigned

#### Scenario: Ranking adds no candidate

- **WHEN** the eligible set is empty
- **THEN** the ranking returns an empty list and no assignment is made

### Requirement: Ranking order is deterministic with stable ties

The system SHALL return a stable ordering for identical inputs; score ties SHALL break by preference index ascending, then `provider/model` key ascending, then candidate id ascending (DW-008).

#### Scenario: Equal scores resolve deterministically

- **WHEN** two eligible candidates have equal total score
- **THEN** they are ordered by the tie-break, and repeated calls give the same order

#### Scenario: Identical inputs give identical ranking

- **WHEN** `rank()` is called twice with identical candidates, context and recorded outcomes
- **THEN** both rankings are identical, including scores and contributions

### Requirement: Ranking inputs are declared and inspectable

The system SHALL compute each score only from: task required capabilities, catalogue data (context, reasoning, tool calls), recorded outcomes per role (review pass rate), user preference order, and current account headroom (DW-008; ADR-021).

#### Scenario: Capability fit raises the capability input

- **WHEN** two eligible candidates differ in capability fit for the task's required capabilities
- **THEN** the better-fitting candidate scores higher on the capability input

#### Scenario: Review pass rate contributes

- **WHEN** recorded outcomes show different review pass rates per role for two candidates
- **THEN** the pass-rate input differs between their scores

#### Scenario: Account headroom contributes

- **WHEN** one eligible candidate's account has less recorded headroom than another's
- **THEN** the headroom input differs between their scores without making either ineligible

### Requirement: Ranking is explainable

The system SHALL return, for each ranked candidate, per-input numeric contributions, and `explain()` SHALL report the tie-break comparisons that decided its position, from stored inputs only (DW-008).

#### Scenario: Contributions sum to the score

- **WHEN** a ranking result is inspected
- **THEN** each candidate's per-input contributions sum to its total score

#### Scenario: Explanation needs no model call

- **WHEN** `explain` is requested for a ranked candidate
- **THEN** the explanation is produced from the stored inputs with no model or network call

### Requirement: Free-only single-model mode ranks one model sequentially

In free-only single-model mode the system SHALL rank only that one model and run tasks sharing it sequentially, with no paid call (DW-008; ADR-021).

#### Scenario: Single-model ranking returns one entry

- **WHEN** the project is free-only with exactly one eligible model
- **THEN** the ranking contains only that model

#### Scenario: No paid fallback is introduced

- **WHEN** the single eligible model is unavailable for a task
- **THEN** the task waits in `ready` per `controller-recovery` and no paid candidate is ranked or used
