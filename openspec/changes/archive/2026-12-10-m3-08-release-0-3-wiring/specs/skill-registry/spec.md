## ADDED Requirements

### Requirement: Dispatch activates selected skills or refuses the attempt
Before a worker starts, the controller SHALL activate each skill selected in the task through the registry into the task checkout. If any selected skill is unapproved, revoked, missing or fails re-verification, the controller SHALL refuse the attempt, record the reasons, and not start the worker. (DW-012; DW-022; ADR-024)

#### Scenario: Approved skills are present when the worker starts
- **WHEN** a task selects an approved, verified skill and is dispatched
- **THEN** the skill is copied into the checkout's agent skill path before the worker starts

#### Scenario: Unapproved selected skill blocks launch
- **WHEN** a task selects a skill that is not approved or was revoked
- **THEN** the attempt is refused with the skill name and reason recorded, and no worker process starts

#### Scenario: Task with no selected skills is unaffected
- **WHEN** a task selects no skills
- **THEN** dispatch proceeds as before and no skill is activated
