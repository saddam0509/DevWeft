## MODIFIED Requirements

### Requirement: Owner can steer a task with a note

The task sheet SHALL offer a "Steer this task" composer that posts to `POST /v1/tasks/:id/notes`, states that delivery happens when the worker next calls the controller, and shows refusals inline. It SHALL be enabled only while another worker attempt can still run (draft, ready, leased, running, checkpointed, blocked, retryable); otherwise it is disabled with the reason, and the route returns 409. (R-H13, R-K16 F4)

#### Scenario: Terminal task
- **WHEN** the task is integrated or rejected
- **THEN** the composer is disabled and says no further worker attempt will read a note

#### Scenario: Task awaiting review
- **WHEN** the task is awaiting review
- **THEN** the composer is disabled and a POST to the notes route returns 409
