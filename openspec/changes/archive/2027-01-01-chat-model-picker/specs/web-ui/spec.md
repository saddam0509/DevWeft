## ADDED Requirements

### Requirement: Chat picker lists the free router's real models
The chat picker SHALL offer the DevWeft free router's live models from `GET /v1/router/models`, with `devweft/auto` first and labelled "Auto (best available free model)", then `devweft/coding`, then each source model. Free-only refusal of paid and unknown routes SHALL stay unchanged.

#### Scenario: Real models with Auto first
- **WHEN** the free router is running with ready sources
- **THEN** the router route lists `devweft/auto`, `devweft/coding` and the sources' models, Auto first

#### Scenario: Router not running
- **WHEN** `GET /v1/router/models` is called while the router is stopped
- **THEN** it answers 503 with a plain message

### Requirement: Chat picker remembers the last choice per project
A new chat SHALL start with the person's last route and model for that project while that route is still offered, and otherwise with the first route.

#### Scenario: Stored route still offered
- **WHEN** the stored route is in the route list
- **THEN** the new chat uses it, with the stored model if the route still lists it

#### Scenario: Stored route gone
- **WHEN** the stored route is no longer offered
- **THEN** the new chat uses the first route
