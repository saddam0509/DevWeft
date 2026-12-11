## MODIFIED Requirements

### Requirement: Automatic succession uses merit ranking over eligible architects
In automatic mode the controller SHALL choose the next leader as the top of `rank()` over architect candidates that pass `eligible()` with the architect role, using the same stored evidence as worker scheduling; when the architect role configures a non-empty chain, the candidate pool SHALL be that chain's eligible members instead (DW-007, DW-008; ADR-021; ADR-041 decision 6).

#### Scenario: Limit pause hands leadership to the ranked deputy
- **WHEN** the current leader's account gets a limit pause and another architect candidate is eligible
- **THEN** after the anti-flap hold, leadership transfers to the highest-ranked eligible candidate with a new fencing token

#### Scenario: No eligible architect records vacancy
- **WHEN** every architect candidate is ineligible
- **THEN** the project's leadership becomes vacant, ready tasks continue, and finished work waits in the review queue

#### Scenario: Architect chain bounds the leadership pool
- **WHEN** the architect role configures a chain and leadership reconciles
- **THEN** only chain members are leadership candidates, a non-chain candidate never leads, and vacancy is recorded when no chain member is eligible
