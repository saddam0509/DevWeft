# Proposal

## Why

`python3 scripts/ops/devweft_watchdog.py lease handover --to <name>` increments the lease epoch but writes `holder: null` (and history `to: null`). Cooperative transfer to Codex therefore leaves the fleet without a resolvable architect ID, breaking `lease check`, Git guards and activation. Owner authorised an urgent, narrowly scoped repair so leadership can transfer to the existing `architect-backup` session.

## What Changes

- Fix cooperative `lease handover --to` so it resolves the target's live Agent Manager session ID, validates roster eligibility and safe-checkpoint conditions, updates the lease atomically with a non-null `holder`, records history `to`, and delivers activation/standby messages.
- Refuse invalid targets, ambiguous/duplicate live names, missing sessions, unsafe git checkpoints, and non-holder callers — without writing a partial lease.
- Add isolated regression tests (success, invalid target, duplicates, failed ack path, precondition rollback).
- No change to automatic failover transfer path (already sets `to_id`), systemd supervision, or local Cursor delivery workarounds.

## Capabilities

### New Capabilities

- `development-architect-lease`: development-time watchdog architect lease CLI (ADR-040), specifically cooperative handover correctness.

### Modified Capabilities

- (none)

## Traceability

- PRD: DW-007, DW-010 (leadership continuity — development ops analogue)
- ADR: ADR-039, ADR-040
- GitHub issue: none yet (ops hotfix under owner urgent authorisation 2026-12-11)
- EXECUTION.md scenarios: none (development tooling, not product runtime)

## Out of scope

- Priority-based failover redesign, native Grok roster migration, Agent Manager rest-detect / status-detection fixes, notification UX, product `architect-leadership` store lease, M12-01 review, manual lease-file edits, Agent Manager database writes.

## Owner approval

Owner authorised immediate repair and transfer to Codex (2026-12-11). No new dependency, spend, or ADR amendment required.