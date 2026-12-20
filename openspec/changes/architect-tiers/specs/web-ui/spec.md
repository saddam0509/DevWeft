# Web UI delta

## ADDED Requirements

### Requirement: The Web UI shows the architect plan

The Web UI SHALL show a read-only architect-plan panel under Settings over
`GET /v1/architecture`. It SHALL name the active architect (primary or backup),
its model, the model step for the task weight and the hand-back time when a
backup is active, and SHALL show validation issues when the config is invalid. A
failed request SHALL show an honest error, never invented data. (PRD DW-011)

#### Scenario: The primary and the step are visible

- **WHEN** the plan reports the primary architect and a standard task
- **THEN** the panel names the primary, its model and the standard step, and
  says no hand-back is pending

#### Scenario: A failed request is honest

- **WHEN** `GET /v1/architecture` fails
- **THEN** the panel shows the error and no plan facts
