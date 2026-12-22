# continuous-scheduling Specification Delta

## ADDED Requirements

### Requirement: Recipe-applied candidates are picked up without restart
The scheduler SHALL pick up updated `allowedRunners` and reviewed overlay candidates immediately after a recipe is applied through the serve-layer reload mechanism, without requiring a process restart. (DW-004, DW-009; ADR-014, ADR-041)

#### Scenario: Applied recipe candidates become eligible immediately
- **WHEN** a recipe is applied with `--confirm-overlay` while `devweft serve` is running
- **THEN** the next scheduler tick evaluates the rebuilt candidate set and may lease ready tasks to the newly eligible runner

#### Scenario: Unconfirmed apply does not make overlay runners schedulable
- **WHEN** a recipe is applied without `--confirm-overlay`
- **THEN** the overlay runner is not added to `allowedRunners` or reviewed overlay and is not leased by the scheduler
