## ADDED Requirements

### Requirement: Confirmed project checks
DevWeft SHALL propose test, lint and build commands from project files and SHALL run only commands the person confirmed for that project; a changed command SHALL need confirmation again (DW-022, ADR-023).

#### Scenario: Unconfirmed command
- **WHEN** a detected command has not been confirmed
- **THEN** it never runs and the gate reports no checks configured

### Requirement: AI review off by default
The optional AI review of a task diff by the reviewer role SHALL be off by default per project and SHALL follow the project spend policy (ADR-021).

#### Scenario: Free-only project
- **WHEN** AI review is on and the reviewer chain has only paid or unknown-price models
- **THEN** the review is skipped with the free-only reason and the task still reaches human review
