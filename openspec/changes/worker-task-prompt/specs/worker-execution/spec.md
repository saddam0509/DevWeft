## ADDED Requirements

### Requirement: Each attempt's prompt is its task contract
The prompt passed to an attempt SHALL contain the task id and branch, and its non-empty title, objective, acceptance criteria, scope in and out, expected tests and source requirement. It SHALL end with the completion step (commit on the branch, then call `task_complete`). A prompt over 64 KiB SHALL be truncated with a marker. (R-C02)

#### Scenario: Agent learns its objective
- **WHEN** a task with an objective and acceptance criteria is dispatched
- **THEN** the worker's prompt contains both, together with the `task_complete` instruction
