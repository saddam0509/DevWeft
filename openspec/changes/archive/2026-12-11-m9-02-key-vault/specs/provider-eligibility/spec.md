## ADDED Requirements

### Requirement: API keys are accessed only through the settling keychain method
Provider API keys SHALL be stored and read only through the OS keychain method settled by ADR-041 decision 2 (Linux `secret-tool`, macOS `/usr/bin/security`, Windows DPAPI via `powershell.exe`), invoked with argv arrays at absolute paths and secrets only on stdin, falling back to a warned AES-256-GCM encrypted file (scrypt, owner-only) with no new dependency. Only metadata is held in the database; detection is reported to the user. (ADR-021 as amended by ADR-041 decision 2; DW-006)

#### Scenario: Keychain access method is detected and reported
- **WHEN** the controller starts on a host with a usable OS keychain tool
- **THEN** vault status reports that backend by name, and no fallback file is used

#### Scenario: Fallback is warned, never silent
- **WHEN** no OS keychain tool is usable and an encrypted-file fallback with a user passphrase is active
- **THEN** vault status reports `encrypted-file` with a detail warning, and keys still round-trip

#### Scenario: No backend means no storage
- **WHEN** neither an OS keychain tool nor a fallback passphrase is available
- **THEN** adding a key is refused, nothing is stored in the database or on disk, and eligibility evidence is unchanged
