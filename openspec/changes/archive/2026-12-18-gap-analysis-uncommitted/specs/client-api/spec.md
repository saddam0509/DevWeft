# client-api delta

## ADDED Requirements

### Requirement: Bootstrap token TTL is 1 hour
`mintBootstrapToken()` SHALL record `bootstrapCreatedAt = now()` and the bootstrap route SHALL treat a token older than `BOOTSTRAP_TTL_MS = 60 * 60_000` (1 hour) as stale, serving the expiry guidance page instead of the UI. A single-use token that is not stale still answers the UI; a consumed or unknown token answers the expiry page. (DW-003; ADR-018; gap-analysis-uncommitted)

#### Scenario: Stale bootstrap token serves expiry page
- **WHEN** a bootstrap token was minted more than `BOOTSTRAP_TTL_MS` ago and is presented to the bootstrap route
- **THEN** the response is the expiry guidance page (401, HTML, no script, no token) telling the user to run `devweft ui` again

#### Scenario: Fresh bootstrap token still answers the UI
- **WHEN** a bootstrap token was minted less than `BOOTSTRAP_TTL_MS` ago and matches `unusedBootstrap`
- **THEN** the response is the DevWeft UI as before
