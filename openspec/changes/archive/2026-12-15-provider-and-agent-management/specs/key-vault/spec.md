# key-vault Specification

## MODIFIED Requirements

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
