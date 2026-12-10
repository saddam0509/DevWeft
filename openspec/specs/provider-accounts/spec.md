# provider-accounts Specification

## Purpose
Lets the DevWeft controller know the sign-in state of each configured account and its paused-until time, so a signed-out or limit-paused account is recognised as a failure state without the controller ever holding credentials. It owns the `accounts` and `limit_pauses` tables, native sign-in, the no-same-provider-failover/pooling/warm-up rules, the optional gateway contract, and human-only permission changes (ADR-021; DW-006).

## Requirements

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

### Requirement: No failover to another account of the same provider; no pooling or warm-up
The system SHALL NOT perform subscription pooling, warm-up, cross-agent plan sharing, or same-provider account failover; recovery moves work to another provider or model only, via `recoveryCandidates` in `provider-eligibility` (ADR-021, ADR-015; DW-006).

#### Scenario: Recovery skips same-provider accounts
- **WHEN** the failed task ran on provider `acme` and another candidate is also `acme` on a different account
- **THEN** that candidate is absent from `recoveryCandidates` (see `provider-eligibility`)

#### Scenario: Recovery may use a different provider
- **WHEN** an eligible candidate exists on provider `beta`
- **THEN** it is present in `recoveryCandidates` (see `provider-eligibility`)

### Requirement: Gateway is optional and behind its contract
The system SHALL default to no gateway; when configured it SHALL sit behind the `Gateway` port (ADR-015), first adapter OmniRoute (Magpie as an alternative) restricted to `api-key` and `local` providers only, with no subscription pooling, plan sharing, warm-up, or same-provider account failover (ADR-015; ADR-038; DW-011).

#### Scenario: Gateway disabled by default
- **WHEN** no gateway is configured
- **THEN** OpenCode native providers and agent CLI accounts are used directly, and eligibility is unaffected

#### Scenario: Gateway present with subscription provider is ineligible for task routing
- **WHEN** the configured gateway's provider list contains a subscription account
- **THEN** the gateway is marked ineligible for task routing

#### Scenario: Gateway enabled with API-key providers
- **WHEN** a Magpie gateway is configured with only API-key and local providers
- **THEN** requests route through the `Gateway` port while eligibility, spend policy and failover remain owned by the controller

### Requirement: Only a human may change spend, consent, lists and approvals
The system SHALL allow changes to `project_settings.spend_policy`, `training_consent`, `allow_list`, `deny_list` and `approved_unknown` only from a human at the local CLI/TUI/UI or a paired remote device with the settings scope (ADR-018, ADR-021, ADR-031; DW-007, DW-023).

#### Scenario: Agent cannot widen spend policy
- **WHEN** an architect or worker agent attempts to change `spend_policy` to `budget` or approve an unknown-price model
- **THEN** the change is refused and the approval requires a human

#### Scenario: Human may change spend policy and lists
- **WHEN** the owner sets `spend_policy` to `budget` and approves a `provider/model` key locally
- **THEN** the approval is stored, and eligibility re-evaluates under `provider-eligibility`

#### Scenario: Project file may tighten but not widen
- **WHEN** a repository project file attempts to widen an approval beyond the user's settings
- **THEN** the widening value is ignored and reported until the user approves it locally (ADR-031)

#### Scenario: Human-reviewed local overlay entry approves a model before upstream verification
- **WHEN** no verified upstream overlay entry exists, AND a human has reviewed and added a local overlay entry giving an authorised access class
- **THEN** the model is explicitly approved and `access-unverified` does not appear (see `provider-eligibility`)

### Requirement: Account mutations require a human principal at the CLI boundary
Account writes via `devweft account` SHALL require a human principal with `local` scope (ADR-018 admission `Principal`); a non-human principal SHALL be refused before any write, and no account command SHALL accept credential material (ADR-021, ADR-018; DW-006, DW-011).

#### Scenario: Non-human principal cannot mutate accounts
- **WHEN** an agent principal without `local` scope attempts `devweft account sign-in` or `pause`
- **THEN** the command is refused and no account or pause row changes

#### Scenario: Human principal records sign-in state
- **WHEN** a human at the local CLI records `devweft account sign-in --id <account-id>`
- **THEN** `signedIn` becomes true with a sign-in timestamp, and no credential is stored

### Requirement: Gateway route evidence is read-only and fails closed on unknown topology
The `Gateway` port SHALL resolve one alias to route evidence by read-only GET requests to a loopback gateway, registering the destination with the platform; unknown, partial or unreachable topology SHALL yield unknown members, never an empty or guessed list (ADR-015; ADR-038; ADR-021; DW-011).

#### Scenario: OmniRoute combo members become route evidence
- **WHEN** the gateway lists a combo whose authored steps each name a provider and model
- **THEN** `resolveRoute` returns those members in order, with the canonical provider only where the step states one explicitly

#### Scenario: Unknown or partial topology stays unknown
- **WHEN** the alias is absent, dynamic, nested or wildcarded, or the gateway is unreachable, times out or answers malformed data
- **THEN** `resolveRoute` returns members undefined and the resolver treats the route as unknown topology

#### Scenario: Non-loopback gateway is refused
- **WHEN** the configured gateway base URL is not a loopback host
- **THEN** no request is made and the route resolves as unknown topology
