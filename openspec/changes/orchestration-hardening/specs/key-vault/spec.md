## ADDED Requirements

### Requirement: The encrypted fallback can be unlocked over the API
`POST /v1/vault/unlock` SHALL, behind the vault mutation gate, unlock the encrypted-file fallback with a passphrase of at least 8 characters held only in memory. It SHALL refuse to replace an OS keychain, and a wrong passphrase SHALL leave the vault locked. (DW-023; ADR-041)

#### Scenario: Wrong passphrase
- **WHEN** an existing fallback file is unlocked with a wrong passphrase
- **THEN** the request is refused and the vault stays locked
