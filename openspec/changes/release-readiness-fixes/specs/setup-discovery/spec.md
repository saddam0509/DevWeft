# setup-discovery delta

## MODIFIED Requirements

### Requirement: Discovered agents seed manageable records

On first start after registration exists, each installed discovered agent (OpenCode, Claude Code, Codex) SHALL seed one agent record (`kind=discovered`) with the sandbox level this host can run (`L1` when the sandbox reports L1 available, otherwise the serve-selected `L0`); seeding is idempotent, never overwrites an edited record, and discovered records accept enable/disable only. An explicit owner/agent level above the host level still refuses at start (`sandbox-unavailable`). (UF-08; DW-005; ADR-022, ADR-041, ADR-042)

#### Scenario: Installed agents are seeded once

- **WHEN** the controller starts with discovery reporting OpenCode installed
- **THEN** one enabled `discovered` record exists for it, and a restart creates no duplicate

#### Scenario: Host without L1 seeds discovered agents at L0

- **WHEN** the controller starts on a host where the sandbox reports L1 unavailable (for example no bubblewrap, or Windows)
- **THEN** each seeded discovered record carries `sandboxLevel: "L0"` so the serve-selected worker level can launch it instead of failing with `sandbox-unavailable`

#### Scenario: Discovered record refuses deletion

- **WHEN** a scoped client deletes a `discovered` agent record
- **THEN** the API refuses it naming discovery as the manager, and the record stays
