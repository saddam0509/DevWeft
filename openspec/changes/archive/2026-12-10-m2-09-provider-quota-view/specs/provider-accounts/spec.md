## ADDED Requirements

### Requirement: Quota view shows only known quota with its source
The system SHALL show, per account, the provider, sign-in state, availability with any limit-pause reset time and its source, and DevWeft attempts in the last 24 hours. Remaining quota SHALL appear only when a quota reader reports it, with source and time; otherwise it SHALL read unknown and never be estimated. (DW-006; DW-008; ADR-021)

#### Scenario: Limit-paused account shows its reset
- **WHEN** an account is limit-paused until a stored reset time
- **THEN** the view shows it unavailable until that time, with the reset source

#### Scenario: No reader means unknown, not a guess
- **WHEN** no quota reader is configured for a provider
- **THEN** its remaining quota reads unknown, and no number is shown

#### Scenario: Reader figure is shown with source and time
- **WHEN** a configured reader reports remaining quota for an account
- **THEN** the view shows that figure with the reader's name and the time it was read

#### Scenario: Quota view is read-only
- **WHEN** a client with read scope requests the quota view
- **THEN** the view is returned and no account, pause or event changes
