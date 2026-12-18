# client-api delta

## ADDED Requirements

### Requirement: Bearer token creation is race-safe
When the bearer token file is absent, `requireBearerToken` SHALL create it with mode `0600` using an exclusive create (`wx`); if another process wins that create (`EEXIST`), the loser SHALL keep the winner's file, read the winner's token with bounded retries, and return that same token. It SHALL never unlink or regenerate an existing token file, and an existing empty file SHALL still be refused. (DW-003, DW-022; ADR-018; release-readiness-fixes)

#### Scenario: Concurrent creators share one token and keep the file
- **WHEN** several processes call `requireBearerToken` on the same absent token path at the same time
- **THEN** every caller returns the same non-empty token, the file still exists with mode `0600`, and a later client authenticates with it

#### Scenario: Existing empty token file is still refused
- **WHEN** the token file exists but contains only whitespace
- **THEN** `requireBearerToken` throws and does not regenerate or delete it
