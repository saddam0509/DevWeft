# architect-leadership Specification Delta

## ADDED Requirements

### Requirement: Architect command warns on missing ladder models
The architect CLI command SHALL report any architecture ladder model keys absent from `allowedRunners` via a stderr note in human mode and `missingAllowedRunners` in `--json` mode, so operators see why ladder steps cannot match before dispatch fails. (DW-007; ADR-021)

#### Scenario: Unlisted ladder model emits warning
- **WHEN** `devweft architect` executes and a ladder model is absent from `allowedRunners`
- **THEN** stderr names the missing ladder models and `--json` includes them in `missingAllowedRunners`

#### Scenario: All ladder models listed emits no warning
- **WHEN** `devweft architect` executes and every ladder model is present in `allowedRunners`
- **THEN** no missing-ladder warning is emitted to stderr and `missingAllowedRunners` is empty
