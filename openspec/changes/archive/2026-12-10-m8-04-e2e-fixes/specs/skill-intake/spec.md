# skill-intake Specification

## ADDED Requirements

### Requirement: Empty skill list is stated
When `devweft skill list` returns no skills, the human output SHALL print `(no skills)` and exit `0`; `--json` output SHALL be unchanged (no line). (DW-012; ADR-020)

#### Scenario: Empty skill list prints a marker
- **WHEN** a user runs `devweft skill list` and the controller holds no skills
- **THEN** stdout carries `(no skills)` and the exit code is `0`
