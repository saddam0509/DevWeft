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

### Requirement: Configured gateway feeds route evidence to the controller
When `gatewayBaseUrl` is set, an `allowedRunners` entry whose provider is the gateway SHALL be resolved through the `Gateway` port and the route-member checks, so the alias is eligible only if every member is. With no gateway set, no gateway request is made (ADR-015 as amended by ADR-038, ADR-021; DW-011).

#### Scenario: No gateway configured makes no gateway request
- **WHEN** `gatewayBaseUrl` is empty
- **THEN** the controller makes no gateway request and gateway aliases have no route evidence

#### Scenario: Gateway alias with an ineligible member is ineligible
- **WHEN** a gateway alias resolves to two members and one has paid or unknown price under `free-only`
- **THEN** the alias candidate is ineligible and the member reasons are recorded

#### Scenario: Unreachable gateway leaves the alias unknown
- **WHEN** the configured gateway is unreachable
- **THEN** the alias resolves as unknown topology and is ineligible, and the controller keeps running

### Requirement: Gateway token is read only from an owner-only file
The optional gateway token SHALL be read only from `gateway-token` under the user config root, refused unless owned by the current user and not group- or world-readable, and SHALL never be stored, logged, placed in config or returned by any API; `doctor` SHALL warn that it is a file fallback (ADR-021 §4; DW-023).

#### Scenario: Group-readable token file is refused
- **WHEN** `gateway-token` has mode 0644
- **THEN** no token is used, `doctor` reports the refusal, and no gateway request carries a token

#### Scenario: Token never appears in output
- **WHEN** a gateway request fails while a token is configured
- **THEN** logs, events and API responses contain no part of the token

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

### Requirement: Governor provider records carry no credential

A registered provider record SHALL hold routing metadata only (id, kind, name, base URL, enabled); accounts keep using the existing identity-only rows, and vault keys reference it by id. No credential SHALL ever be stored on the record. A bound key SHALL be used only against its registered origin; changing `baseUrl` (incl. `known`→`custom`) SHALL unbind it and require re-entry. (UF-07; DW-006, DW-023; ADR-021, ADR-041)

#### Scenario: Account for a registered provider uses the existing flow

- **WHEN** a human signs in for a registered provider through the existing account path
- **THEN** the account row holds id, provider and sign-in state only, exactly as for an unregistered provider

#### Scenario: Provider record never echoes a key

- **WHEN** a provider is created with a vault key reference
- **THEN** the stored record and every API response contain the key id only, never the secret or its fingerprint derivation inputs

#### Scenario: Base URL change unbinds the key

- **WHEN** a human edits a provider's `baseUrl` to a different host
- **THEN** the record's key binding is cleared, the dialog requires the key again, and the old secret is never sent to the new host

### Requirement: Deleting an in-use provider is refused or reassigned

Deleting a provider still named by an account, vault key, overlay row or role reference SHALL be refused `409 provider-in-use` unless `reassignTo` names an enabled provider. Reassignment moves tasks and routing only — vault keys SHALL never be reassigned between providers. `allowedRunners` is config, outside the store: the store move commits first, then the config rewrite; a config failure names stale entries in the response and one audit event. (UF-07; DW-006; ADR-017, ADR-021)

#### Scenario: In-use delete without reassignment is refused

- **WHEN** a human deletes a provider an account still names, with no `reassignTo`
- **THEN** the API answers `409 provider-in-use` naming the reference count, and nothing changes

#### Scenario: Reassignment moves routing references, never keys

- **WHEN** a human deletes that provider with `reassignTo` an enabled provider
- **THEN** accounts, overlay rows and role references name the target, vault keys still name the deleted provider (and cannot be used until re-registered), and the record is gone

#### Scenario: Config rewrite failure is named, not hidden

- **WHEN** the store-side reassignment commits but rewriting `allowedRunners` in config fails
- **THEN** the response names the stale config entries, one audit event records the partial state, and the provider record is not resurrected
