## ADDED Requirements

### Requirement: Recipe apply reads the current config file

Recipe apply SHALL compute the `allowedRunners` union from the config file as it is on disk at apply time, not from the running controller's earlier in-memory copy. (ADR-017; R-V05)

#### Scenario: Config edited outside the controller

- **WHEN** `allowedRunners` was removed with `devweft config unset` after `serve` started, and `recipe apply <id> --confirm-overlay` runs
- **THEN** the config file's `allowedRunners` contains the recipe's overlay runner keys
