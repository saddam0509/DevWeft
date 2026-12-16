# worker-execution delta

## ADDED Requirements

### Requirement: Opencode testedRange extended to <2.6.0
`opencodeDefinition().testedRange` SHALL be `'>=2.4.0 <2.6.0'` (was `'>=2.4.0 <2.5.0'`), reflecting verified opencode 2.5.x compatibility. (DW-024; ADR-020; gap-analysis-uncommitted)

#### Scenario: testedRange accepts 2.5.x
- **WHEN** the opencode eligibility check reads `testedRange`
- **THEN** it reports opencode 2.5.x as within the tested range
