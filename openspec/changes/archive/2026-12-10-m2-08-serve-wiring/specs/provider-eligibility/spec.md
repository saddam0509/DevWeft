## ADDED Requirements

### Requirement: Controller candidates are built from stored evidence and ranked
The running controller SHALL build each scheduler candidate for an `allowedRunners` entry from the stored catalogue snapshot, overlay rows, account state and live-listing evidence through the resolver, and SHALL order the eligible set with merit ranking. Absent evidence SHALL stay absent, never inferred (ADR-021; DW-005, DW-008, DW-023).

#### Scenario: Evidence-backed candidate is eligible and ranked
- **WHEN** an allowed runner has a free-priced catalogue entry, a reviewed overlay access class and a live listing
- **THEN** the controller's candidate is eligible and appears in ranked order

#### Scenario: Missing listing keeps the candidate ineligible
- **WHEN** an allowed runner has catalogue and overlay evidence but no listing source lists it
- **THEN** the candidate is ineligible with reason `not-listed`, recorded in the scheduler event

#### Scenario: Limit pause from the accounts store applies
- **WHEN** the account bound to an allowed runner has a live limit pause in `limit_pauses`
- **THEN** that candidate is ineligible for the pause duration and the task stays `ready` or moves to another eligible candidate

#### Scenario: Evidence changes take effect without restart
- **WHEN** the catalogue is refreshed, the overlay reloaded or an account state changes through the controller
- **THEN** the next scheduling pass uses the rebuilt candidates

### Requirement: Live listing comes from the runner and the gateway
Live-listing evidence SHALL come from a `ListingSource` port: the runner's own model list (OpenCode `opencode models`, read-only, with a timeout) and, for gateway aliases, the gateway's routes. A reviewed overlay entry also counts, recorded with source `overlay`. A failed listing source lists nothing (ADR-021; DW-005, DW-011).

#### Scenario: Runner model list marks models listed
- **WHEN** the OpenCode listing returns `acme/model-a`
- **THEN** the candidate `acme/model-a` has listing evidence with source `runner`

#### Scenario: Listing source failure lists nothing
- **WHEN** the runner listing times out, exits non-zero or prints malformed output
- **THEN** no model gains listing evidence from it, the failure is recorded as an event, and the controller keeps running

#### Scenario: Reviewed overlay entry still counts as listed
- **WHEN** an allowed runner has a reviewed overlay entry and no runner listing
- **THEN** the candidate has listing evidence with source `overlay`, so release 0.1 setups stay eligible
