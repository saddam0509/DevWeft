## ADDED Requirements

### Requirement: Owner adds a skill through the controller
A local human SHALL add a skill from a local folder through the controller: it lands in quarantine, is inspected, runs the configured scanners (built-in only by default) and receives a risk decision, returning the intake id and verdict. Agent and remote principals SHALL be refused with nothing landed. (DW-012; ADR-024; ADR-017)

#### Scenario: Owner adds a local skill folder
- **WHEN** the local owner runs the add command with a skill folder
- **THEN** the skill is quarantined and inspected, and the intake id, risk and verdict label are returned without activating it

#### Scenario: Non-human principal cannot add a skill
- **WHEN** an agent or remote principal requests a skill add
- **THEN** the request is refused and no intake is created
