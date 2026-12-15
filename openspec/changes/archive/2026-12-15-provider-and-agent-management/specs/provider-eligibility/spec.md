# provider-eligibility Specification

## MODIFIED Requirements

### Requirement: Reasons form a closed set, are all reported, in canonical order
The system SHALL produce reasons only from the closed set `access-unverified | not-listed | spend-paid | spend-unknown | price-unknown-unapproved | no-tool-calls | context-too-small | no-reasoning | training-consent-missing | signed-out | provider-disabled | limit-paused | denied | not-allowed`, SHALL report every applicable reason in one call, and SHALL order them as declared here (ADR-021).

#### Scenario: Multiple failures reported together in canonical order
- **WHEN** a candidate is unlisted, paid under `free-only`, and signed out
- **THEN** reasons are exactly `[not-listed, spend-paid, signed-out]` in that order

#### Scenario: All applicable reasons reported together
- **WHEN** a candidate fails access, listing, spend, capability, consent, account and list checks at once
- **THEN** every applicable reason appears in the one result, in canonical order, and no reason outside the closed set appears

#### Scenario: Disabled provider reports provider-disabled in position

- **WHEN** a candidate is otherwise eligible, signed out, and its provider is disabled
- **THEN** reasons are exactly `[signed-out, provider-disabled]` in that order

## ADDED Requirements

### Requirement: Disabled providers are withheld from eligibility and recovery

A candidate whose provider is disabled SHALL be ineligible with reason `provider-disabled`; `providerEnabled` is supplied by the caller, keeping `eligible()` pure. Re-enabling restores ordinary evaluation, and disabling never kills a running task. (UF-07; DW-005, DW-010, DW-023; ADR-021)

#### Scenario: Otherwise-eligible model on a disabled provider is withheld

- **WHEN** a free, listed, tool-calling candidate carries `providerEnabled: false`
- **THEN** `eligible()` returns exactly `{ eligible: false, reasons: [provider-disabled] }`

#### Scenario: Recovery never moves work to a disabled provider

- **WHEN** the failed provider differs from a disabled provider's eligible-looking candidate
- **THEN** that candidate is absent from `recoveryCandidates()`

#### Scenario: Re-enabled provider evaluates normally again

- **WHEN** the same candidate is re-evaluated with `providerEnabled: true` and all other checks pass
- **THEN** `eligible()` returns eligible with no reasons

#### Scenario: Disable racing the lease is rechecked in the lease transaction

- **WHEN** a provider is disabled between candidate build and lease commit
- **THEN** the lease transaction re-reads `enabled` and refuses the lease, so no new work starts on the disabled provider

### Requirement: Custom provider models are unpriced until owner-attested

Models declared on a custom provider SHALL be stored as listing evidence with no cost (price class `unknown`); under free-only they stay ineligible until a human principal attests cost `0/0` through the existing `appendOverlayEntry` path (explicit confirmation, `reviewedBy`, `reviewedAt`, `evidence`), audited like any overlay write. A `baseUrl` change SHALL invalidate the attestation. `eligible()` itself is unchanged. (UF-07; DW-023, DW-005; ADR-021, ADR-041)

#### Scenario: Declared custom model is unknown-priced under free-only

- **WHEN** a custom provider declares a model with no stated cost and the run is free-only
- **THEN** its candidate carries `spend-unknown` and is not leased

#### Scenario: Registration alone never routes

- **WHEN** a custom provider record exists with no catalogue, overlay or listing evidence
- **THEN** no candidate for it is eligible and no model call is made

#### Scenario: Owner attestation makes the model routable

- **WHEN** a human confirms `appendOverlayEntry` with cost `0/0`, `reviewedBy`, and evidence for the custom model
- **THEN** the entry is written owner-only, one audit event is appended, and the candidate loses the spend reason on the next pass

#### Scenario: Base URL change invalidates the attestation

- **WHEN** the provider's `baseUrl` changes after an attestation
- **THEN** the model's candidate returns to `spend-unknown` until attested again
