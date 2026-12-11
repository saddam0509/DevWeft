## ADDED Requirements

### Requirement: The dispatcher chooses the worker model from the coder role chain
When the coder role configures an enabled non-empty chain, serve SHALL launch the preview's active coder candidate for each leased task; when the chain has no eligible member the launch SHALL be refused naming the role; with an empty chain serve SHALL resolve the launch candidate exactly as today. (ADR-041 decision 6; ADR-021; DW-023)

#### Scenario: Coder chain primary is launched
- **WHEN** the coder chain's primary is eligible and a task is leased
- **THEN** the dispatcher launches that model and the lease owner is unchanged

#### Scenario: Blocked coder chain refuses the launch
- **WHEN** every coder chain member is ineligible
- **THEN** the attempt is refused with reason `no-eligible-candidate` naming role `coder`, and no worker starts

#### Scenario: Empty coder chain keeps today's resolution
- **WHEN** the coder role has an empty chain (the default)
- **THEN** the launch candidate resolves from the lease owner exactly as before this change
