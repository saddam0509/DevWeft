# Spec Delta

## ADDED Requirements

### Requirement: about licences without Ink

`devweft about --licences` SHALL parse and print third-party notices without requiring Ink or `react` to be installed beside the CLI package. (DW-001, DW-003; ADR-020, ADR-028).

#### Scenario: Scratch package about licences exits 0
- **WHEN** `about --licences` runs from a temporary copy of the CLI `src/` and `package.json` with a fixture notices file and no `node_modules`
- **THEN** the process exits `0` and lists the fixture licence entries (or the documented usage/error path), and MUST NOT fail with a missing `react` or Ink module

#### Scenario: Real package about licences still works
- **WHEN** `devweft about --licences` runs against the installed workspace notices file
- **THEN** it exits `0` and lists NOTICE-carrying entries as today
