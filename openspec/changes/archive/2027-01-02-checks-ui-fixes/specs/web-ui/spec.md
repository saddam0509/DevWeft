## ADDED Requirements

### Requirement: Turning off checks and readable check output
The web UI SHALL let a person turn off a project's saved checks by removing all of them and saving, and SHALL keep check output inside its card (DW-003, DW-024).

#### Scenario: Turn off checks
- **WHEN** a person removes every saved check and presses Turn off checks
- **THEN** an empty list is saved and the card says `Automatic checks are off.`

#### Scenario: Nothing to turn off
- **WHEN** the project has no saved checks and the list is empty
- **THEN** the save button is disabled

#### Scenario: Read-only session
- **WHEN** a read-only session views the card
- **THEN** checks cannot be removed or turned off

#### Scenario: Long output line
- **WHEN** a run's output or AI review contains a long unbroken line
- **THEN** the text wraps inside its card
