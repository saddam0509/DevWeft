# Spec Delta: web-ui

## ADDED Requirements

### Requirement: Task sheet shows a task-scoped conversation

The task sheet SHALL show a Conversation section after the Task contract, merging owner notes, worker checkpoint progress and controller transitions from `GET /v1/tasks/:id/conversation`, labelled Owner, Worker or Controller, with a pending or delivered tag on notes. (R-H13)

#### Scenario: Notes show delivery state
- **WHEN** an owner note has no delivery event
- **THEN** it is tagged "pending delivery" and becomes "delivered" after the worker pulls it

### Requirement: Owner can steer a task with a note

The task sheet SHALL offer a "Steer this task" composer that posts to `POST /v1/tasks/:id/notes`, states that delivery happens when the worker next calls the controller, shows refusals inline, and is disabled with a reason for terminal tasks. (R-H13)

#### Scenario: Terminal task
- **WHEN** the task is integrated or rejected
- **THEN** the composer is disabled and says the task can no longer be steered
