# Spec Delta

## ADDED Requirements

### Requirement: Setup flag and palette walk live routes

`devweft tui --setup` and the mission-control palette Setup action SHALL fetch the discovery, vault, recipes and roles routes over the loopback client, project results through the terminal setup wizard model, print or show each step in order, treat a 404 step as 'available after update' without failing the walk, and SHALL NEVER read or display secret values. (DW-001, DW-003, DW-024; ADR-020, ADR-041 decision 7)

#### Scenario: CLI --setup walks present routes
- **WHEN** the operator runs `devweft tui --setup` while setup routes answer successfully
- **THEN** the wizard walks discovery, vault, recipes and roles in order and reports each step's result before exiting successfully

#### Scenario: CLI --setup degrades missing routes
- **WHEN** one setup route answers 404 during `devweft tui --setup`
- **THEN** that step is reported as 'available after update' and the remaining steps still run

#### Scenario: Palette Setup uses the same walk
- **WHEN** the operator chooses Setup from the TUI command palette while interactive
- **THEN** the same step walk runs against the live routes (or degraded 404 handling) without leaving the admitted session

#### Scenario: Setup walk never shows secrets
- **WHEN** vault or discovery responses include key metadata during a setup walk
- **THEN** only non-secret fields (backend name, locked flag, key names/counts) are shown — never key material
