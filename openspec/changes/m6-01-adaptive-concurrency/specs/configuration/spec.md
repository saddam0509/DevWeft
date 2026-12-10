## ADDED Requirements

### Requirement: maxWorkers caps parallel workers
The configuration SHALL provide `maxWorkers`, a positive integer with default 2, that caps parallel worker attempts. A repository file MAY only lower it. (ADR-031; DW-021)

#### Scenario: Repository file cannot raise the cap
- **WHEN** the user file sets `maxWorkers` to 4 and the repository file sets 8
- **THEN** the effective value is 4 and a widening issue is reported

#### Scenario: Default cap
- **WHEN** no file sets `maxWorkers`
- **THEN** the effective value is 2
