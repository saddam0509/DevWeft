## ADDED Requirements

### Requirement: Overview shows the current architect lease
The Overview inspector SHALL show a "Current architect" panel listing each project's leadership lease holder, epoch and a status of Live lease, Lease expired or Vacant, taken from the dashboard `architects` field. When the field is absent or empty it SHALL show "No architect lease reported." and SHALL NOT invent a holder.

#### Scenario: Live lease
- **WHEN** the dashboard reports an architect with a holder and an unexpired lease
- **THEN** the panel shows the holder, "epoch N" and "Live lease"

#### Scenario: Older controller
- **WHEN** the dashboard response has no `architects` field
- **THEN** the panel shows "No architect lease reported."
