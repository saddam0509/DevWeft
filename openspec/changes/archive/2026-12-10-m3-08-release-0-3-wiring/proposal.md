## Why

Release 0.3 (ADR-028) is accepted on EXECUTION scenarios 6 and 7. The M3 modules are integrated, but two links are missing:

- Dispatch passes a task's `selectedSkills` to the worker by name only. The skill registry (M3-05) never activates or checks them, so scenario 6 ("unsafe skills are never activated") is not enforced at launch.
- The browser manager (M3-07) and test evidence (M3-06) are not reachable from a running task, so scenario 7 cannot produce evidence or an explicit unsupported result.

Traceability: DW-012, DW-013, DW-017, DW-022, DW-024; ADR-017, ADR-024, ADR-026, ADR-028; EXECUTION scenarios 6 and 7; GitHub issue opened for M3-08.

## What Changes

- Dispatch activates each selected skill through the registry into the task checkout before the worker starts. If any selected skill is unapproved, revoked, missing or fails re-verification, the attempt is refused with the reasons and the worker never starts.
- A task-scoped MCP tool `browser.check` runs a check through the controller-owned browser manager and records the result as evidence for that task and attempt. With no engine installed (OA-14 pending), the result is `unsupported` with a reason, never passed.
- `docs/operations/RELEASE-0.3-RUNBOOK.md`: owner steps for scenarios 6 and 7, noting which parts wait on OA-14.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `skill-registry`: dispatch-time activation and refusal (ADDED requirement).
- `browser-manager`: task access through the controller with evidence (ADDED requirement).
- `skill-intake`: owner adds a skill through the controller (ADDED requirement); without it scenario 6 cannot be run by the owner.

## Impact

- Code: `packages/devweft/src/cli/serve.ts` (dispatch and MCP wiring), `packages/devweft/src/mcp/` (tool), small exports in `skills/` and `browser/` if needed. No migration, no new dependency, no engine adapter.
- Docs: the release 0.3 runbook.
