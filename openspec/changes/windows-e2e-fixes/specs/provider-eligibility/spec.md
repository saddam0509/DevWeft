## MODIFIED Requirements

### Requirement: Live listing comes from the runner and the gateway
Live-listing evidence SHALL come from a `ListingSource` port: the runner's own model list (OpenCode `opencode models`, read-only, with a 30 s bounded timeout) and, for gateway aliases, the gateway's routes. A reviewed overlay entry also counts, recorded with source `overlay`, whether it reached the controller as a stored overlay row or as startup-loaded reviewed-file evidence. A failed listing source lists nothing (ADR-021; DW-005, DW-011).

#### Scenario: Runner model list marks models listed
- **WHEN** the OpenCode listing returns `acme/model-a`
- **THEN** the candidate `acme/model-a` has listing evidence with source `runner`

#### Scenario: Listing source failure lists nothing
- **WHEN** the runner listing times out, exits non-zero or prints malformed output
- **THEN** no model gains listing evidence from it, the failure is recorded as an event, and the controller keeps running

#### Scenario: Slow first listing on Windows still lists models
- **WHEN** the first `opencode models` call on Windows takes longer than 10 s while the OpenCode background service initializes, but completes within 30 s
- **THEN** the listing succeeds, models gain listing evidence with source `runner`, and no `listing-failed` event is recorded

#### Scenario: Reviewed overlay entry still counts as listed
- **WHEN** an allowed runner has a reviewed overlay entry and no runner listing
- **THEN** the candidate has listing evidence with source `overlay`, so release 0.1 setups stay eligible
