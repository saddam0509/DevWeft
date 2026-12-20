## ADDED Requirements

### Requirement: OpenCode listing works on Windows

The TUI's opencode model listing SHALL succeed on Windows by resolving the `opencode` binary through the shell (PATHEXT) rather than by invoking a quoted shim path that hangs. A failed listing SHALL return an error result; a successful listing SHALL return the model list. (DW-003, DW-024; ADR-020, ADR-023)

#### Scenario: Listing succeeds on Windows

- **WHEN** the TUI requests opencode models on Windows
- **THEN** the listing returns a non-empty model list instead of a `listing-failed` error

#### Scenario: Listing failure is reported

- **WHEN** the opencode binary is unavailable
- **THEN** the listing returns an error result and no empty-but-successful list