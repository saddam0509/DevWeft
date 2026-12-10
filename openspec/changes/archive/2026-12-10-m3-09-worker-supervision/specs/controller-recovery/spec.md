## ADDED Requirements

### Requirement: Stalled workers are stopped and retried within the budget
The controller SHALL track each running attempt's last activity (output, checkpoint or MCP call). An attempt with no activity for `stallMinutes` SHALL have its whole process tree stopped, be recorded as `attempt-stalled`, and its task SHALL become retryable, consuming one attempt. (DW-005; ADR-022)

#### Scenario: Silent worker is stopped
- **WHEN** a running attempt produces no activity for longer than `stallMinutes`
- **THEN** its process tree is stopped, `attempt-stalled` is recorded with the idle time, and the task is retryable

#### Scenario: Active worker is left alone
- **WHEN** a running attempt keeps producing output within `stallMinutes`
- **THEN** it is not stopped

### Requirement: Exhausted tasks are escalated for review
When a task becomes `failed` after its attempt budget, the controller SHALL record `supervision.escalated` with the reasons of its last attempts, once per failure. (DW-010)

#### Scenario: Repeated crashes escalate once
- **WHEN** a task's final allowed attempt crashes and the task becomes failed
- **THEN** one `supervision.escalated` event lists the crash reasons of its attempts

### Requirement: Supervision view is read-only
The system SHALL provide a read-scope supervision view listing running attempts with last-activity age, and recent stalls, crashes and escalations with reasons, without changing state. (DW-005; ADR-018)

#### Scenario: View lists a stalled attempt
- **WHEN** an attempt was stopped as stalled
- **THEN** the supervision view lists it with its task, idle time and reason
