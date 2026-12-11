# Design: ops-lease-handover-holder-id

## Context

See proposal.md — Why. Confirmed defect in `scripts/ops/devweft_watchdog.py` `cmd_lease`/`handover`: sets `current["holder"] = None` and history `to: None`. Automatic failover `_apply_lease_action(transfer)` already sets `holder` from `to_id`. Real lease epoch 5 (`2cdb5708`) must remain untouched until corrected handover is validated under isolated `DEVWEFT_WATCHDOG_HOME`.

## Goals / Non-Goals

**Goals:** fix cooperative handover; resolve AM session ID via snapshot/roster; safe-checkpoint gates; activation/standby delivery; isolated unittest coverage; deploy script in place (systemd continues to run the same path).

**Non-Goals:** redesign failover priority; Grok migration; AM rest-detect; product store leadership; manual lease overwrite; AM DB edits.

## Approach

1. Add `_resolve_architect_session(name, cfg)` that builds a roster view from `am_json("snapshot")["sessions"]` (fixture-safe) with fallback to `state.json` roster cache for unit tests; use the same live-vs-archived selection rules as `_find_by_name` (refuse when `len(live) > 1`).
2. Before `_mutate_lease`: require holder; validate roster membership; resolve target ID; refuse self-transfer; check `_git_state_for_integration` (no merge, clean); check no REVIEW `in_progress` owned by current holder via `am_json("task","list")` when available (fixture/tasks optional — skip claim check when tasks unavailable only in fixture without tasks file? Prefer: try/except AmError → treat as no claims for isolated unit tests without tasks.json).
3. Inside mutate: set `holder`/`holder_name`/`role`/`epoch`/`acked_epoch=epoch-1`/`reason=handover`/`state=active`; history `to`/`to_name`/`from`/`from_name`.
4. After successful mutate: `am_deliver` activation to new holder and standby to old (reuse `activation_text`/`standby_text` with class `handover`); message failure is logged, lease not rolled back (matches automatic transfer).
5. Preserve `DIRECT_TYPE_TOOLS` / systemd-run type path for Cursor targets.

## Platform

Linux development machine (owner). Script remains stdlib Python; no new deps.

## Risks

- Dirty `docs/foundation` during the ops commit itself — commit before live transfer.
- Duplicate archived Cursor sessions — `_find_by_name` already prefers unique live session.

## Open questions

None — owner authorised immediate apply and live transfer after validation.