# Spec Delta

## MODIFIED Requirements

### Requirement: AI review off by default
The optional AI review of a task diff by the reviewer role SHALL be off by default per project and SHALL follow the project spend policy (ADR-021). In the `full` integration mode it SHALL always run.

#### Scenario: Free-only project
- **WHEN** AI review is on and the reviewer chain has only paid or unknown-price models
- **THEN** the review is skipped with the free-only reason and the task still reaches human review

#### Scenario: Full mode
- **WHEN** a project is in `full` mode with the AI review option off
- **THEN** evaluated tasks still get an AI review
