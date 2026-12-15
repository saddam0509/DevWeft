# provider-accounts Specification

## ADDED Requirements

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
