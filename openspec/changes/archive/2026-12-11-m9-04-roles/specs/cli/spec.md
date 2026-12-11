## ADDED Requirements

### Requirement: Roles subcommands manage the designer through the loopback API
The CLI SHALL provide `roles show [--json]`, `roles set <role> <model…> [--free-only] [--budget n] [--tools]`, `roles enable|disable <role>` and `roles preview`, through the loopback client only — never by opening the store. (DW-003, DW-024; ADR-020 as amended by ADR-038; ADR-041 decision 6)

#### Scenario: Roles show renders the configuration
- **WHEN** a user runs `devweft roles show` while admitted and the controller is reachable
- **THEN** each role's chain and rules print to stdout, or one JSON object with `--json`, exiting `0`

#### Scenario: Roles set writes a chain through the API
- **WHEN** a user runs `devweft roles set coder a/x b/y --free-only`
- **THEN** the coder assignment carries that chain and rule, persisted by the controller, exiting `0`

#### Scenario: Roles with no controller is unreachable, never a store fallback
- **WHEN** a user runs any `roles` command with no controller running
- **THEN** the command exits `4` with the standard unreachable message and opens no store
