## ADDED Requirements

### Requirement: The Web Architect plan panel supports a per-task weight

The Web Architect plan panel SHALL provide a weight selector covering `trivial`, `small`, `standard`, `heavy` and `critical`. Changing it refetches the plan with `?weight=`. (ADR-019)

#### Scenario: Selecting a weight refetches the plan

- **WHEN** the user selects `heavy` in the panel
- **THEN** the panel requests `GET /v1/architecture?weight=heavy` and renders that plan