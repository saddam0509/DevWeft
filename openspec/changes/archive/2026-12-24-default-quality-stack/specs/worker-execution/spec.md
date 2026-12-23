## ADDED Requirements

### Requirement: Quality stack installed by default
DevWeft SHALL install OpenSpec as a dependency, initialise `openspec/` in a newly registered project unless the person opts out, write the credited Ponytail rules into the project's agent instruction files without installing hooks, and offer a one-click Graphify install that builds the graph locally without any model backend.

#### Scenario: New project gets OpenSpec and Ponytail
- **WHEN** a project without `openspec/` is registered
- **THEN** `openspec/` exists afterwards, the project's AGENTS.md contains the credited Ponytail block, and `GET /v1/projects/:id/quality` reports both installed

#### Scenario: Graphify not installed
- **WHEN** graphify is not on PATH
- **THEN** the quality route reports `graphify.installed: false`, worker prompts omit the Graphify rule, and Setup offers the install action

### Requirement: Ponytail level per project
Each project SHALL have a Ponytail level of off, lite, full or ultra (default full) that `PUT /v1/projects/:id/quality` changes and that worker prompts follow.

#### Scenario: Level off
- **WHEN** the level is set to off
- **THEN** new worker prompts contain no Ponytail rule and the quality route reports level off
