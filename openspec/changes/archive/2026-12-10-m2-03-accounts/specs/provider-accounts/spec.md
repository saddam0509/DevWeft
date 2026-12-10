## MODIFIED Requirements

### Requirement: Accounts store identity reference and sign-in state only, never credentials
The system SHALL store in `accounts` only the account id, provider, `signedIn` boolean and sign-in timestamp. It SHALL NOT persist API keys, passwords, OAuth tokens or subscription credentials, which live only in the OS keychain via the `SecretStore` port (ADR-021, ADR-018, ADR-031; DW-006, DW-023).

#### Scenario: Credentials never written to the store
- **WHEN** an account is added
- **THEN** no secret material is written to any table; only the identity reference and sign-in state are stored

#### Scenario: Account CLI reports sign-in state only
- **WHEN** a user runs `devweft account status --id <account-id>`
- **THEN** the output shows provider, `signedIn` and any pause from `limit_pauses`, and no credential material

### Requirement: Subscription access goes through native sign-in only
The system SHALL support `subscription-cli` access only via the agent CLI's own native sign-in; DevWeft SHALL NOT handle web sessions, cookies or credential scraping (ADR-021, ADR-015, ADR-038; DW-006). Eligibility consequences (`access-unverified` for web-session access) are specified in `provider-eligibility`.

#### Scenario: Subscription account used via runner sign-in
- **WHEN** a user signs in with the native agent CLI for a subscription provider
- **THEN** the account is recorded as signed-in in `accounts`

### Requirement: Limit pauses and reset are stored once, in limit_pauses only
The system SHALL store pause state in `limit_pauses` (account id, `pausedUntil`), sourced only from official stores or documented endpoints, and SHALL NOT duplicate `pausedUntil` in `accounts`. No probing model calls SHALL be made to check limits (ADR-021; DW-006, DW-023). Eligibility consequences (`limit-paused`) are specified in `provider-eligibility`.

#### Scenario: Paused account waits for reset
- **WHEN** `limit_pauses.pausedUntil` is in the future
- **THEN** eligibility reports `limit-paused` (see `provider-eligibility`) and no model call is attempted against that account

#### Scenario: Expired pause becomes eligible again
- **WHEN** `ctx.now` reaches or passes `pausedUntil`, AND the account remains signed in
- **THEN** `limit-paused` clears and eligibility is re-evaluated from the stored state

## ADDED Requirements

### Requirement: Account mutations require a human principal at the CLI boundary
Account writes via `devweft account` SHALL require a human principal with `local` scope (ADR-018 admission `Principal`); a non-human principal SHALL be refused before any write, and no account command SHALL accept credential material (ADR-021, ADR-018; DW-006, DW-011).

#### Scenario: Non-human principal cannot mutate accounts
- **WHEN** an agent principal without `local` scope attempts `devweft account sign-in` or `pause`
- **THEN** the command is refused and no account or pause row changes

#### Scenario: Human principal records sign-in state
- **WHEN** a human at the local CLI records `devweft account sign-in --id <account-id>`
- **THEN** `signedIn` becomes true with a sign-in timestamp, and no credential is stored
