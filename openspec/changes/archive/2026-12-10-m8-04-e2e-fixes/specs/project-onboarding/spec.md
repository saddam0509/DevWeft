# project-onboarding Specification

## ADDED Requirements

### Requirement: Project registration offers onboarding and runs none
Registering a project through `devweft project add` SHALL print the onboarding choices (`skip|analyse|import|manual` via `devweft onboard --project <id>`) after the add succeeds and SHALL run none of them; recording the choice stays with `devweft onboard`. (DW-015; ADR-028)

#### Scenario: Choices offered after add, nothing runs
- **WHEN** a user adds a project with `devweft project add`
- **THEN** the four choices are printed with the `devweft onboard` command naming the project, and no sync, import or task creation occurs from the add itself
