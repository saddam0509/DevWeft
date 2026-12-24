## ADDED Requirements

### Requirement: Router configuration keys

The system SHALL define user-only keys `routerEnabled` (boolean, default true), `routerPort` (number, default 42107, 1024–65535) and `routerSignalsRefresh` (boolean, default false). A project file SHALL NOT set or widen any of them. (DW-023; ADR-031, ADR-045)

#### Scenario: Project file cannot move the router

- **WHEN** a repository config sets `routerPort` or `routerSignalsRefresh: true`
- **THEN** the value is ignored with a user-only warning and the user value stays in effect

#### Scenario: Invalid port

- **WHEN** the user sets `routerPort` to 80
- **THEN** validation refuses it with the allowed range
