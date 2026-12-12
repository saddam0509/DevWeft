## ADDED Requirements

### Requirement: Web project registration uses the controller

The web shell SHALL offer an authorised project registration action and select a project only after controller confirmation. Refusals SHALL preserve entered non-secret fields and show a useful error (DW-003, ADR-019, ADR-041).

#### Scenario: First web project is registered

- **WHEN** an authorised user submits valid project metadata
- **THEN** the controller registers the project and the shell selects its returned ID

#### Scenario: Registration is refused

- **WHEN** the controller rejects the request
- **THEN** the shell shows the error and does not select an unknown ID
