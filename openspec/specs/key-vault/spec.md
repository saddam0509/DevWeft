# key-vault Specification

## Purpose
Keep provider API keys safe on the user's own machine: secrets live in the operating system's keychain tool (Linux Secret Service, macOS Keychain, Windows DPAPI) or an AES-256-GCM file unlocked by a passphrase, travel only on stdin and in POST bodies, are shown only by their last four characters, are redacted everywhere, and are scanned for in task diffs before review (ADR-041 decision 2; PRD DW-006, DW-023).

## Requirements

### Requirement: Secrets are stored through the operating system's own tools, or an encrypted fallback
The system SHALL store each secret through the OS keychain tool for its platform (Linux `secret-tool`, macOS `/usr/bin/security`, Windows DPAPI via absolute System32 `powershell.exe`), with argv arrays at absolute paths and the secret only on stdin. Without a usable tool, the system SHALL fall back to an AES-256-GCM file (scrypt key, owner-only, clearly warned); with no usable backend, nothing SHALL be stored. The database SHALL hold metadata only. (ADR-041 decision 2; ADR-021, DW-006)

#### Scenario: Linux backend receives the secret on stdin only
- **WHEN** a key is added on Linux with `secret-tool` available
- **THEN** `secret-tool store` runs with attributes `service=devweft` and `key=<id>`, the secret arrives on stdin, and no argv element, environment entry or log line contains the secret

#### Scenario: macOS backend uses the Keychain security tool
- **WHEN** a key is added on macOS
- **THEN** `/usr/bin/security add-generic-password -U` runs with the secret on stdin, and lookup/remove use the same absolute tool

#### Scenario: Windows backend writes a DPAPI file via PowerShell
- **WHEN** a key is added on Windows
- **THEN** `powershell.exe` at the absolute System32 path converts the stdin secret with `ConvertFrom-SecureString` into an owner-only file for that key, and no secret appears in argv

#### Scenario: Encrypted-file fallback round-trips and refuses a wrong passphrase
- **WHEN** no keychain tool is usable and a passphrase is set, a key is added and later read back
- **THEN** the stored file is AES-256-GCM ciphertext (owner-only), the read returns the secret, and reading with a different passphrase is refused

### Requirement: Vault status reports the detected backend
The system SHALL report detection in `GET /v1/vault/status` as `{ backend, detail, locked }` with backend one of `secret-service`, `keychain`, `dpapi`, `encrypted-file` or `unavailable`. `locked` SHALL be true only for an encrypted-file fallback without a usable passphrase. (ADR-041 decision 2; DW-006)

#### Scenario: Status names the detected backend
- **WHEN** a client GETs `/v1/vault/status` on a Linux host with `secret-tool`
- **THEN** the response is `{ backend: 'secret-service', detail: <non-empty>, locked: false }`

#### Scenario: No usable backend reports unavailable
- **WHEN** no keychain tool is usable and no fallback passphrase is set
- **THEN** the status reports `unavailable` and adding a key is refused without storing anything

### Requirement: Vault metadata is stored without the secret
The system SHALL store per-key metadata (id, provider, label, account, fingerprint, created, last-used, last-verified, expiry, reminder, usedBy) in the durable store, where fingerprint is the last 4 characters of the secret only (e.g. `…a9F2`). The store SHALL NOT contain the secret value. (ADR-017, ADR-041 decision 2; DW-006)

#### Scenario: Metadata row carries only the last four characters
- **WHEN** a key with secret ending `a9F2` is added
- **THEN** the metadata row and every API/CLI read show fingerprint `…a9F2` and no field contains any other part of the secret

#### Scenario: List returns metadata for every key
- **WHEN** a client GETs `/v1/vault/keys` after two keys are added
- **THEN** both `VaultKey` rows are returned with provider, label, account and timestamps, and neither secret appears

### Requirement: Vault mutations require local admission and a human principal
The system SHALL gate `POST /v1/vault/keys`, `POST /v1/vault/keys/:id/commands`, `DELETE /v1/vault/keys/:id`, `POST /v1/vault/export` and `POST /v1/vault/import` behind `local` scope admission and the server-side human-principal check; a refusal SHALL change nothing. (ADR-017, ADR-018; DW-006)

#### Scenario: Remote principal cannot mutate the vault
- **WHEN** a remote principal POSTs to `/v1/vault/keys`
- **THEN** the request is refused (403) and no metadata row or backend entry is created

#### Scenario: Unauthenticated request changes nothing
- **WHEN** a POST to `/v1/vault/keys` arrives without credentials
- **THEN** the request is refused (401) and the vault is unchanged

### Requirement: Secrets are accepted only in POST bodies and never returned
The system SHALL accept a secret only in POST request bodies, SHALL never return it in any response, error or event, SHALL register it with the shared redactor, and SHALL exclude secret-carrying bodies from logging. Errors SHALL NOT echo the secret. A provider created with a key reference SHALL store only the returned key id on its record. (ADR-018, ADR-033; DW-023; UF-07)

#### Scenario: No response echoes the secret
- **WHEN** a key is added, verified, rotated, listed and removed, and an error is forced with the secret in the body
- **THEN** no response body, error message or stored event contains the secret value

#### Scenario: Rotate replaces the stored secret
- **WHEN** `POST /v1/vault/keys/:id/commands` runs with `command: 'rotate'` and a new secret
- **THEN** the backend holds the new secret, the fingerprint updates to its last 4 characters, and the old secret is gone

#### Scenario: Provider creation stores a key id, never the secret

- **WHEN** a human creates a provider in the dialog with a password-field key
- **THEN** exactly one vault POST carries the secret, the field clears, and the provider record holds only the returned key id

### Requirement: Verify goes through an injected connection-test seam
The system SHALL verify a key through an injected `testConnection(provider, secret)` port and record the outcome in metadata (`lastVerifiedAt`, `lastVerifiedOk`). Until a live test exists, the stub SHALL return unknown (`ok: null`, detail `connection test not available yet`) and metadata SHALL record unknown, never failure. (ADR-021; DW-006)

#### Scenario: Stub verify records unknown, not failure
- **WHEN** verify runs with the stub seam
- **THEN** the result is `{ ok: null, detail: 'connection test not available yet' }`, `lastVerifiedOk` stays `null`, and no network call is made

#### Scenario: Injected test result is recorded
- **WHEN** verify runs with an injected test returning `ok: true`
- **THEN** `lastVerifiedOk` is `true`, `lastVerifiedAt` is stamped, and the result is returned to the caller

### Requirement: Encrypted export and import move keys between machines
The system SHALL export an AES-256-GCM encrypted (scrypt-derived key) base64 bundle of metadata and secrets under a caller-supplied passphrase, and import such a bundle under the same passphrase, skipping ids that already exist. A wrong passphrase SHALL refuse the import and change nothing. (ADR-041 decision 2; DW-006)

#### Scenario: Export then import round-trips a key
- **WHEN** a key is exported under a passphrase and imported into an empty vault under the same passphrase
- **THEN** the key is present with the same provider and label and the secret reads back equal

#### Scenario: Wrong passphrase refuses import
- **WHEN** an import runs with a different passphrase than the export
- **THEN** the import is refused and the vault is unchanged

#### Scenario: Duplicate ids are skipped on import
- **WHEN** an import bundle contains an id already in the vault
- **THEN** that key is counted as skipped and the vault copy is unchanged

### Requirement: The CLI manages keys through the loopback API only
The system SHALL expose `devweft key add|list|verify|rotate|remove|export|import` through the loopback API (never opening the store), reading the secret from a hidden prompt or stdin and never from argv. (ADR-017, ADR-020; DW-003, DW-006)

#### Scenario: Secret never travels in argv
- **WHEN** a user runs `devweft key add <provider> --label <l>` and provides the secret at the prompt
- **THEN** the secret is sent in the POST body only, and no process argv or shell history entry contains it

#### Scenario: Controller down is the standard unreachable outcome
- **WHEN** `devweft key list` runs with no controller listening
- **THEN** it exits with the controller-unreachable code (4) and touches no store

### Requirement: The encrypted fallback can be unlocked over the API
`POST /v1/vault/unlock` SHALL, behind the vault mutation gate, unlock the encrypted-file fallback with a passphrase of at least 8 characters held only in memory. It SHALL refuse to replace an OS keychain, and a wrong passphrase SHALL leave the vault locked. (DW-023; ADR-041)

#### Scenario: Wrong passphrase
- **WHEN** an existing fallback file is unlocked with a wrong passphrase
- **THEN** the request is refused and the vault stays locked
