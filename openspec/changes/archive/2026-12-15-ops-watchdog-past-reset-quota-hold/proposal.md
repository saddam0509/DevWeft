# Proposal

## Why

On 2026-12-15 a past `reset_ts` quota banner still classified Claude as `quota` (no `verified_ts`), which drove a false failover transfer to Grok and left voluntary handback targeting a stuck Codex session. Owner decision: Grok keeps the lease while Claude is near weekly limit; `lease hold` must actually prevent handback, and a past reset must not keep overlaying `quota`.

## What Changes

- Past (due) `reset_ts` without a fresh banner SHALL NOT keep `_quota_overlay_should_block` true; only a **future** reset (or a new uncleared episode) overlays `quota`.
- Active `lease hold` SHALL fence **voluntary** handback/handback-pending (not only involuntary failover): while `hold_until` is in the future, `plan_lease` returns `{kind: nothing, reason: hold}` before ordered-recovery handback.
- `lease hold` SHALL cancel an in-flight `handback-pending` (clear target/ready flags) so owner “keep this backup” holds take effect immediately.
- Unit tests cover past-reset non-block, future-reset still-block, and hold fencing voluntary handback.

## Capabilities

### New Capabilities

_(none)_

### Modified Capabilities

- `development-architect-lease`: past-reset quota overlay; hold fences voluntary handback and cancels pending handback

## Impact

- Code: `scripts/ops/devweft_watchdog.py` (`_quota_overlay_should_block`, `plan_lease` hold placement, `lease hold` mutate), `scripts/ops/test_devweft_watchdog.py`
- Ops: owner hold for weekly-limit periods works as intended; fewer false transfers after reset windows
- No new dependency, spend, or GitHub settings

## Out of scope

- Changing roster order, probe budgets, or R-B01 scrolled-banner ack rules beyond past-reset overlay
- Agent Manager product changes
- Gemini install (OA-37)

## Owner approval required

None (routine watchdog behaviour fix under continuous-development mandate; owner already directed the fix 2026-12-15).

## Traceability

- PRD: DW-010 (architect lease / failover)
- ADR: ADR-040, ADR-039
- GitHub issue: none yet
- EXECUTION.md scenarios: none (ops tooling)
- Owner decision: 2026-12-15 — Grok leads while Claude near weekly limit; past `reset_ts` must not classify as quota
