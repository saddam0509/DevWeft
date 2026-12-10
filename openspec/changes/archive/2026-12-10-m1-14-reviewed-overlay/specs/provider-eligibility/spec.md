## ADDED Requirements

### Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
DevWeft SHALL read reviewed overlay entries only from the user-level `reviewed-overlay.json`, never from a project, and SHALL never write it. The whole file SHALL be refused, yielding no overlay candidates and a `doctor` failure, when it is not owner-only, fails validation, lacks `reviewedBy`, `reviewedAt` or `evidence` on an entry, or declares a gateway route. (ADR-021, ADR-038; DW-006, DW-023)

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
