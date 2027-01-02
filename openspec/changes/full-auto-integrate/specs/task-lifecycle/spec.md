# Spec Delta

## MODIFIED Requirements

### Requirement: Review queue and ai/integration integration
The system SHALL queue completed tasks for review, let the architect record pass/fail, let the architect integrate `reviewed` work into `ai/integration` (or the controller, under an opted-in integration mode), and require human approval for any merge to a protected branch; failed and rejected work stays traceable. (PRD DW-009, DW-014; ADR-028)

#### Scenario: Review pass integrates to ai/integration
- **WHEN** the architect marks an `awaiting-review` task as passed
- **THEN** the task becomes `reviewed` and may be integrated into `ai/integration`

#### Scenario: Review fail sets rejected
- **WHEN** the architect marks an `awaiting-review` task as failed
- **THEN** the task becomes `rejected` and remains readable with its review events

#### Scenario: Protected-branch merge needs human approval
- **WHEN** any actor attempts to merge `ai/integration` or a task branch to a protected branch
- **THEN** the merge happens only with explicit human approval; agents and the architect cannot self-approve

#### Scenario: Controller passes under full mode
- **WHEN** every gate of the `full` integration mode passes for an `awaiting-review` task
- **THEN** the controller records the pass and integrates the task into `ai/integration`

### Requirement: Permissions
The system SHALL enforce: the scheduler (controller) alone assigns leases (eligible candidate + capacity); the architect plans tasks, reviews work and integrates reviewed work into `ai/integration`, which the controller may also do under an opted-in integration mode; workers act only inside their own task checkout via `checkpoint`/`task_complete`; the human alone approves protected-branch merges and may override scheduler assignment. (Trust zones TECHNICAL-ARCHITECTURE.md §5; PRD DW-009, DW-014)

#### Scenario: Agent confined to its checkout
- **WHEN** an agent attempts a store write outside its own task or a merge to a protected branch
- **THEN** the action is refused

#### Scenario: Scheduler assigns leases, not the architect
- **WHEN** the architect asks for a specific worker to take a task
- **THEN** no lease is created by that request; the scheduler leases per eligibility and capacity, and only a human may override

#### Scenario: Architect integrates, human approves
- **WHEN** the architect integrates `reviewed` work into `ai/integration`
- **THEN** integration succeeds; the subsequent protected-branch merge requires the human's explicit approval
