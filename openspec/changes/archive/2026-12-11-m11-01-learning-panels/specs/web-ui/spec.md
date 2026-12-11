## ADDED Requirements

### Requirement: Learning panels in task and failure views

When admitted and the learning layer is on, the web UI SHALL show learning content from `GET /v1/learning/explanations` and `GET /v1/learning/project/:projectId/aids` inside the existing task/diff and failure views: a labelled explanation (or an explicit empty state), Git command equivalent text for the relevant action, and a debug checklist offer for a failed check; when learning is off or the routes return 501 without a seam, those panels SHALL be omitted. (DW-003, DW-021; ADR-019, ADR-041)

#### Scenario: Explanation label on a completed task

- **WHEN** learning is on and `GET /v1/learning/explanations` returns an explanation for the open task
- **THEN** the task/diff view shows the generated label and a link to the same task and diff

#### Scenario: Git aid on a Git action surface

- **WHEN** learning is on and aids include a Git command equivalent for the action being shown
- **THEN** the view shows that command text as inert labelled help

#### Scenario: Checklist on failed check

- **WHEN** learning is on and a failed check is shown with a checklist from aids
- **THEN** the failure view offers that checklist without changing task state

#### Scenario: Learning off omits panels

- **WHEN** aids report learning off, or learning routes return 501
- **THEN** the task and failure views show no learning panels
