# Spec Delta

## ADDED Requirements

### Requirement: CLI integration mode and opt-out
`devweft project add` SHALL accept `--auto-integrate=full`, and `devweft project auto-integrate <id> [off|on|full]` SHALL set the mode, with `on` meaning `after-review`. `devweft task manual-review <id> [on|off]` SHALL set or clear the opt-out, and `devweft task status <id>` SHALL show the evaluation state. (DW-003, DW-014; ADR-020)

#### Scenario: Create in full mode
- **WHEN** a person runs `devweft project add demo /repo --auto-integrate=full`
- **THEN** the project is created in `full` mode and the output says to confirm checks

#### Scenario: Plain flag
- **WHEN** `--auto-integrate` is given without a value
- **THEN** the mode is `after-review`

#### Scenario: Unknown value
- **WHEN** `--auto-integrate=always` is given
- **THEN** the command exits 2 and sends nothing

#### Scenario: Unavailable
- **WHEN** the controller refuses `full`
- **THEN** the command prints the reason and exits non-zero
