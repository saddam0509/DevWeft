## MODIFIED Requirements

### Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
DevWeft SHALL read reviewed overlay entries only from the user-level `reviewed-overlay.json` (never a project), SHALL write it only through the confirmed write path (UI or CLI explicit acknowledgement, ADR-041 decision 3), and SHALL use an entry as owner-reviewed evidence (access, price, limit, tool calls, listing) where stored evidence is missing. It SHALL refuse the whole file (no overlay candidates, a `doctor` failure) if it is not owner-only, is invalid, lacks `reviewedBy`/`reviewedAt`/`evidence`, or declares a gateway route. (ADR-021, ADR-038, ADR-041 decision 3; DW-006, DW-023)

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

#### Scenario: Confirmed write stores the entry owner-only and the controller reloads it
- **WHEN** a user confirms an overlay entry through the UI or CLI write path
- **THEN** the file is written atomically at owner-only permissions with `reviewedBy`, `reviewedAt` and `evidence` from the confirmation, and the running controller uses the entry on its next scheduling pass without a restart

#### Scenario: Unconfirmed or gateway entries are never written
- **WHEN** a write lacks the explicit acknowledgement, or the entry declares a gateway route
- **THEN** nothing is written and the existing file is unchanged

## ADDED Requirements

### Requirement: Overlay writes reuse the loader rules atomically
Every overlay write SHALL validate the entry with the same rules the loader enforces (authorised access, required review fields, finite costs, positive context), SHALL refuse gateway routes, and SHALL replace the file atomically (temp plus rename) keeping it owner-only. (ADR-041 decision 3; ADR-021; DW-006)

#### Scenario: Malformed entry is refused without touching the file
- **WHEN** an entry to write has a bad access class, a negative cost, or a missing review field
- **THEN** the write is refused naming the field and the existing file stays byte-identical

#### Scenario: Re-adding a provider/model replaces its entry in place
- **WHEN** an entry for an already-stored provider/model is confirmed and written
- **THEN** the file holds exactly one entry for that provider/model with the new values, and other entries are unchanged
