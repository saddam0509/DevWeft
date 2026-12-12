## ADDED Requirements

### Requirement: Native Grok tertiary architect

The watchdog SHALL recognise a single eligible native Grok tertiary behind Claude and Codex, observe its native activity, and verify queued delivery through Agent Manager. Migration SHALL preserve session history and the current lease and use the existing authorised account (ADR-039, ADR-040).

#### Scenario: Verified replacement in standby

- **WHEN** the replacement has verified identity, working and finished status, message delivery and a standby lease check
- **THEN** the configured tertiary slot can point to it as the sole tertiary while the active holder remains unchanged

#### Scenario: Resume or delivery validation fails

- **WHEN** the replacement cannot verify local history, account, status or delivery
- **THEN** the current tertiary remains available and the obsolete session and its inbox are preserved

#### Scenario: Obsolete messages remain queued

- **WHEN** the prior Cursor session is retired after validation
- **THEN** its session and inbox remain archived and superseded leadership commands are not replayed on Grok
