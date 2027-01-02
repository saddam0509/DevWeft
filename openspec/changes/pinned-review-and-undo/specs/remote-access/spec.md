# Spec Delta

## ADDED Requirements

### Requirement: Passkey re-confirm before undoing an integration
A remote principal SHALL present a single-use passkey assertion, verified within the last 2 minutes for that session and for undo, before undoing an integration. Local principals need none. (ADR-046; DW-019, DW-022)

#### Scenario: No assertion
- **WHEN** a remote principal calls undo without an assertion
- **THEN** it gets 403 `reconfirm-required` and `ai/integration` is unchanged

#### Scenario: Fresh assertion
- **WHEN** the principal presents a fresh assertion for undo
- **THEN** the undo runs
