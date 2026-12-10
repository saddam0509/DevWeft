# plugin-intake Specification

## ADDED Requirements

### Requirement: Empty plugin list is stated
When `devweft plugin list` returns no plugins, the human output SHALL print `(no plugins)` and exit `0`; `--json` output SHALL be unchanged (no line). (DW-012; ADR-020)

#### Scenario: Empty plugin list prints a marker
- **WHEN** a user runs `devweft plugin list` and the controller holds no plugins
- **THEN** stdout carries `(no plugins)` and the exit code is `0`
