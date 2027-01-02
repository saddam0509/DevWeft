# Spec Delta

## ADDED Requirements

### Requirement: CLI sets auto-integrate
`devweft project add` SHALL accept `--auto-integrate`, and `devweft project auto-integrate <id> [on|off]` SHALL show or change the setting through the loopback API. (DW-003, DW-014; ADR-020)

#### Scenario: Add with the flag
- **WHEN** a person runs `devweft project add demo /repo --auto-integrate`
- **THEN** the project is registered with auto-integrate on and the output says so

#### Scenario: Add without the flag
- **WHEN** a person runs `devweft project add demo /repo`
- **THEN** the request and output are the same as before this change

#### Scenario: Show and change
- **WHEN** a person runs `devweft project auto-integrate demo on` and then `devweft project auto-integrate demo`
- **THEN** both print that auto-integrate is on for `demo`

#### Scenario: Bad argument
- **WHEN** a person runs `devweft project auto-integrate demo maybe`
- **THEN** the command exits 2 with usage and sends nothing

#### Scenario: Unknown project
- **WHEN** the controller answers 404
- **THEN** the command prints the message and exits non-zero

### Requirement: CLI review reports automatic integration
`devweft task review` SHALL print the outcome of an automatic integration after the task line and SHALL include `autoIntegration` in `--json` output. A refused attempt SHALL keep exit code 0 because the review was recorded. (DW-003, DW-024; ADR-020)

#### Scenario: Integrated
- **WHEN** the response reports an automatic integration
- **THEN** the output names `ai/integration` and the short merge SHA

#### Scenario: Refused
- **WHEN** the response reports a refused attempt
- **THEN** the output says the review passed but integration did not happen, gives the reason and names `devweft task integrate <id>`, and the exit code is 0
