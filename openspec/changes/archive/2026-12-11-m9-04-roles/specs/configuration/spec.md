## ADDED Requirements

### Requirement: The roles key holds RolesConfig and tightens only
The schema SHALL declare a `roles` key holding the RolesConfig object (version 1, six role assignments); a project file SHALL only tighten it relative to the user file — no wider chain, looser rule, or re-enabled role — and wider project values SHALL be ignored and reported. (ADR-031; ADR-041 decision 6; DW-022)

#### Scenario: Project roles tighten a chain
- **WHEN** the user chain for coder is `a/x, b/y` and the project chain is `a/x`
- **THEN** the effective coder chain is `a/x` from source `project`

#### Scenario: Project roles widening a chain is ignored and reported
- **WHEN** the project coder chain adds a model absent from the user chain and no approval is recorded
- **THEN** the effective chain stays the user value and the widening is reported

#### Scenario: Project cannot loosen a role rule
- **WHEN** the user sets coder `freeOnly: true` and the project sets `freeOnly: false`
- **THEN** the effective rule stays `true` and the widening is reported

#### Scenario: Malformed roles values fail validation
- **WHEN** a config file sets `roles` with a negative ceiling, an unknown role, or a chain entry without provider/model shape
- **THEN** validation fails naming the key path, and none of its values become effective
