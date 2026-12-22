# configuration Specification Delta

## ADDED Requirements

### Requirement: Recipe apply updates user allowedRunners through validated setter
When a recipe apply confirms overlay entries, the controller SHALL merge each entry's `provider/model` key into user `allowedRunners` through the validated config setter (`setConfigValue`), preserving existing entries and rejecting invalid updates without modifying `config.json`. (ADR-031, ADR-041; DW-005, DW-022)

#### Scenario: Confirmed recipe apply expands user allowedRunners
- **WHEN** `devweft recipe apply <id> --confirm-overlay` applies overlay entries not yet in `allowedRunners`
- **THEN** `<config>/config.json` includes the union of existing `allowedRunners` and the overlay `provider/model` keys

#### Scenario: Duplicate or already-listed runner keys are not duplicated
- **WHEN** all overlay `provider/model` keys are already present in `allowedRunners`
- **THEN** `config.json` is left unchanged without duplicate entries
