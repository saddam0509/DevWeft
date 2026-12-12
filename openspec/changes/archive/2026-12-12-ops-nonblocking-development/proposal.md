## Why

A worker dialog held an architect's queued answer while independent work remained. Existing queue findings rely on reported status and claimed tasks. Repeated stale-claim escalations also demonstrate a need for durable acknowledgement.

## What Changes

Extend existing watchdog assessment and delivery reconciliation to surface actionable eligible work and worker blockers independently. Preserve existing Agent Manager ownership, systemd and zero-token monitoring.

## Capabilities

### Modified Capabilities

- `development-architect-lease` gains non-blocking supervision, durable notification tracking and handover continuity.

## Impact

Watchdog and unittest fixtures, ADM queue operations guidance and ADR-039/040. No new runtime, dependency, permission, paid calls or direct database access. Sequence shared-code edits after priority recovery.

## Traceability

DW-011, DW-022, ADR-036, ADR-039, ADR-040. GitHub issue none yet. EXECUTION.md continuity, quota recovery and dependency admission.
