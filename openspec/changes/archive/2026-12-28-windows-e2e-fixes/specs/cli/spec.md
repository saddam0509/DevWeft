## ADDED Requirements

### Requirement: Vault key writes use a longer loopback idle timeout
The CLI loopback client SHALL allow a 60 s idle window for POST requests that
write vault keys (`/v1/vault/keys` and `/v1/vault/keys/<id>/commands`), while
other non-model requests keep 10 s. Slow OS keychain writes (Windows DPAPI via
PowerShell) SHALL NOT be reported as `controller unreachable` while the
controller is still completing the write. (DW-003, DW-006, DW-022; ADR-020,
ADR-041)

#### Scenario: Vault key add waits past the short loopback limit
- **WHEN** the CLI POSTs `/v1/vault/keys` and the controller takes longer than 10 s to write the DPAPI file
- **THEN** the client idle timeout is 60 s and the request completes with the stored key instead of a timeout error

#### Scenario: Vault key rotate waits for the slow write
- **WHEN** the CLI POSTs `/v1/vault/keys/<id>/commands` to rotate a secret
- **THEN** the client idle timeout is 60 s

#### Scenario: Other requests keep the 10 s limit
- **WHEN** the CLI sends a GET to `/v1/vault/keys` or a POST to another route that is not ideation or vault key writes
- **THEN** the client idle timeout is 10 s
