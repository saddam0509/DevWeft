## ADDED Requirements

### Requirement: Leadership is configured through the controller by a human
Per-project leadership configuration SHALL be read through `GET /v1/projects/:id/leadership` and changed only through `POST /v1/projects/:id/leadership` by a local human principal; `devweft leader show|set|auto` SHALL use these routes and never open the store (ADR-017, ADR-018; DW-007).

#### Scenario: Human sets named candidates
- **WHEN** a human runs `devweft leader set --project p1 A B`
- **THEN** the stored configuration for `p1` lists `A` then `B`, and a leadership event is recorded

#### Scenario: Non-human principal cannot change leadership
- **WHEN** an agent or remote principal posts to `/v1/projects/p1/leadership`
- **THEN** the request is refused and the stored configuration is unchanged

#### Scenario: Leader CLI without a controller
- **WHEN** `devweft leader show` runs while no controller is running
- **THEN** it reports the controller unreachable without opening the store

### Requirement: Automatic succession uses merit ranking over eligible architects
In automatic mode the controller SHALL choose the next leader as the top of `rank()` over architect candidates that pass `eligible()` with the architect role, using the same stored evidence as worker scheduling (DW-007, DW-008; ADR-021).

#### Scenario: Limit pause hands leadership to the ranked deputy
- **WHEN** the current leader's account gets a limit pause and another architect candidate is eligible
- **THEN** after the anti-flap hold, leadership transfers to the highest-ranked eligible candidate with a new fencing token

#### Scenario: No eligible architect records vacancy
- **WHEN** every architect candidate is ineligible
- **THEN** the project's leadership becomes vacant, ready tasks continue, and finished work waits in the review queue

### Requirement: Leadership is opt-in per project
A project with no stored leadership configuration SHALL have no architect gate: the controller SHALL NOT reconcile, elect or record vacancy for it, and reviews proceed as without leadership (DW-007; ADR-021).

#### Scenario: Unconfigured project keeps M1 behaviour
- **WHEN** a project has no leadership configuration and the controller ticks
- **THEN** no leadership lease or leadership event exists for it, and a review is not refused for lack of a leader
