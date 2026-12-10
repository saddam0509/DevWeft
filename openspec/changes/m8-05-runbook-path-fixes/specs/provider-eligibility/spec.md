# provider-eligibility Specification

## MODIFIED Requirements

### Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
DevWeft SHALL read reviewed overlay entries only from the user-level `reviewed-overlay.json`, never from a project, SHALL never write it, and SHALL treat a loaded entry as owner-reviewed evidence (access, price, limit, tool calls, listing) for its `provider/model` in rebuilt controller candidates when stored evidence for that field is missing. The whole file SHALL be refused, yielding no overlay candidates and a `doctor` failure, when it is not owner-only, fails validation, lacks `reviewedBy`, `reviewedAt` or `evidence` on an entry, or declares a gateway route. (ADR-021, ADR-038; DW-006, DW-023)

#### Scenario: Owner-only reviewed entry makes an allowed runner eligible
- **WHEN** the owner-only file has a reviewed `local` entry with zero cost for a runner in `allowedRunners`
- **THEN** `eligible()` passes that candidate under free-only and the scheduler can lease to it

#### Scenario: World-readable file is refused
- **WHEN** the file mode grants any group or other permission
- **THEN** no overlay candidate is produced and `doctor` reports the refusal

#### Scenario: Entry without review evidence is refused
- **WHEN** an entry lacks `reviewedBy`, `reviewedAt` or `evidence`
- **THEN** the file is refused and the runner stays ineligible

#### Scenario: Gateway route needs M2 route evidence
- **WHEN** an entry declares `gateway: true`
- **THEN** the file is refused with reason `gateway-route-evidence-required`

#### Scenario: Missing cost stays unknown
- **WHEN** a reviewed entry has no `cost`
- **THEN** its price class is `unknown` and free-only mode keeps it ineligible

#### Scenario: Reviewed file evidence fills missing stored evidence without a catalogue snapshot
- **WHEN** no catalogue snapshot or overlay rows are stored, AND the owner-only reviewed file has a zero-cost `local` entry with tool calls for a runner in `allowedRunners`, AND the live listing lists it
- **THEN** the rebuilt candidate carries the file's cost, limit, tool-call and access evidence and is eligible under free-only

#### Scenario: Stored evidence wins over reviewed file evidence
- **WHEN** stored catalogue or overlay-row evidence states a field for a runner AND the reviewed file entry states a different value for the same field
- **THEN** the rebuilt candidate carries the stored value and the file value is ignored for that field

### Requirement: Controller candidates are built from stored evidence and ranked
The running controller SHALL build each scheduler candidate for an `allowedRunners` entry from the stored catalogue snapshot, overlay rows, account state, live-listing evidence and the startup-loaded reviewed overlay file evidence through the resolver, and SHALL order the eligible set with merit ranking. Absent evidence SHALL stay absent, never inferred (ADR-021; DW-005, DW-008, DW-023).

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

#### Scenario: Reviewed file evidence makes the documented owner path eligible
- **WHEN** `allowedRunners` names a runner, no snapshot or overlay rows are stored, AND the owner-only reviewed file has a reviewed entry for it
- **THEN** the controller's candidate is eligible under free-only and the task leases to it without any catalogue refresh

### Requirement: Live listing comes from the runner and the gateway
Live-listing evidence SHALL come from a `ListingSource` port: the runner's own model list (OpenCode `opencode models`, read-only, with a timeout) and, for gateway aliases, the gateway's routes. A reviewed overlay entry also counts, recorded with source `overlay`, whether it reached the controller as a stored overlay row or as startup-loaded reviewed-file evidence. A failed listing source lists nothing (ADR-021; DW-005, DW-011).

#### Scenario: Runner model list marks models listed
- **WHEN** the OpenCode listing returns `acme/model-a`
- **THEN** the candidate `acme/model-a` has listing evidence with source `runner`

#### Scenario: Listing source failure lists nothing
- **WHEN** the runner listing times out, exits non-zero or prints malformed output
- **THEN** no model gains listing evidence from it, the failure is recorded as an event, and the controller keeps running

#### Scenario: Reviewed overlay entry still counts as listed
- **WHEN** an allowed runner has a reviewed overlay entry and no runner listing
- **THEN** the candidate has listing evidence with source `overlay`, so release 0.1 setups stay eligible
