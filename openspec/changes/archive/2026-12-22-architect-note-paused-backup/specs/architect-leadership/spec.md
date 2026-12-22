## ADDED Requirements

### Requirement: The plan note names a paused backup

When no architect is available and a listed backup is limit-paused, the architecture plan's note SHALL name that backup and its reset time, and SHALL NOT say that no backup model is listed.

#### Scenario: Primary and backup both paused

- **WHEN** the primary's provider is paused for three hours and the backup's provider for one hour
- **THEN** the note reads "backup codex is limit-paused until <reset>" and contains no "no backup model is listed"
