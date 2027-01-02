# Spec Delta

## ADDED Requirements

### Requirement: Passkey re-confirm before turning auto-integrate on
A remote principal SHALL present a single-use passkey assertion, verified within the last 2 minutes for that session and for enabling auto-integrate, before turning auto-integrate on. Without a registered passkey the action SHALL be refused remotely. Turning it off and local principals need no assertion. (ADR-046; DW-019, DW-022)

#### Scenario: No assertion
- **WHEN** a remote principal enables auto-integrate without an assertion
- **THEN** it gets 403 `reconfirm-required` and the setting is unchanged

#### Scenario: Fresh assertion
- **WHEN** the principal verifies an assertion for enabling auto-integrate and then enables it within 2 minutes
- **THEN** the setting is on

#### Scenario: Reused or unrelated assertion
- **WHEN** the assertion was already used, has expired or was verified for another action
- **THEN** it gets 403 `reconfirm-required` and the setting is unchanged
