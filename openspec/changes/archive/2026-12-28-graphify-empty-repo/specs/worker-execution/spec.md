## ADDED Requirements

### Requirement: An empty repository is not a Graphify build failure
When `graphify update .` reports that it found no code files, the background graph build SHALL count as successful with no graph and SHALL NOT record a `quality-warning`; any other non-zero exit SHALL still be recorded as a build failure. (DW-022, ADR-037)

#### Scenario: New project with no code files
- **WHEN** a project with only a README and `openspec/` is registered and graphify exits non-zero with "No code files found"
- **THEN** `buildGraph` returns ok and no `graphify build failed` warning is recorded

#### Scenario: A real build failure is still reported
- **WHEN** graphify exits non-zero with any other output
- **THEN** `buildGraph` returns not ok with that output and the warning is recorded
