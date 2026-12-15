# Design: ops-watchdog-past-reset-quota-hold

## Context

Live 2026-12-15: Claude (`92f67aac`) carried durable `quota_evidence` with `reset_ts` in the **past** and `verified_ts: null`. `_quota_overlay_should_block` returned True → classification stayed `quota` → false transfer / handback targeting Codex. Owner then directed Grok to `lease hold` for ~7d; hold only short-circuits **after** the voluntary handback path in `plan_lease`, so `handback-pending` to Codex was re-issued despite an active hold.

## Goals / Non-Goals

Goals:
1. Past/due `reset_ts` alone does not overlay `quota`.
2. Active hold fences voluntary handback and cancels pending handback on `lease hold`.

Non-goals: changing probe nonce correlation, transfer limits, or primary roster order.

## Decisions

### D1: Past reset clears the overlay gate

In `_quota_overlay_should_block(name, evidence_by_name, now)`:

- Keep: no evidence / non-numeric `reset_ts` → False
- Keep: `verified_ts >= reset_ts` → False
- **Add:** if `reset_ts <= now` → False (episode deadline has passed; do not classify as quota solely on stale reset)
- Keep: `reset_ts > now` → True (future deadline still overlays until verified)

A **new** banner after the window still opens a new episode via `_record_classifications` (unchanged).

### D2: Hold fences voluntary handback first

Move `_hold_active(lease, now)` check to immediately after the frozen/paused/no-lease early returns (before ordered-recovery / handback-pending). While hold is active, return `[{kind: "nothing", "reason": "hold"}]` and do not emit `handback-pending`, `handback-request`, or `handback`.

Involuntary failover while hold is active remains blocked (same early return).

### D3: `lease hold` cancels pending handback

In the `lease hold` mutate path, also set:

- `state` → `"active"` if it was `"handback-pending"`
- `handback_ready` → False; `handback_ready_meta` → None
- `handback_target` / `handback_target_id` → None
- `handback_requested` → False

Record a history event noting hold-cancelled-handback.

## Platform notes

Linux host only for watchdog runtime today; behaviour is pure Python time compare (ISO `hold_until` / float `reset_ts`) — no OS-specific paths.

## Open questions

None — owner directed both behaviours 2026-12-15.
