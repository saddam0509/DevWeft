## RENAMED Requirements

- FROM: `### Requirement: Opencode testedRange extended to <2.6.0`
- TO: `### Requirement: Opencode testedRange extended to <2.7.0`

## MODIFIED Requirements

### Requirement: Opencode testedRange extended to <2.7.0
`opencodeDefinition().testedRange` SHALL be `'>=2.4.0 <2.7.0'` (was `'>=2.4.0 <2.6.0'`), reflecting verified opencode 2.6.x compatibility: the run flags DevWeft passes, including `--standalone`, are unchanged in 2.6.6. (DW-024; ADR-020)

#### Scenario: testedRange accepts 2.6.x
- **WHEN** the opencode eligibility check reads `testedRange`
- **THEN** it reports opencode 2.6.6 as within the tested range and 2.7.0 as outside it

#### Scenario: testedRange accepts 2.5.x
- **WHEN** the opencode eligibility check reads `testedRange`
- **THEN** it reports opencode 2.5.x as within the tested range
