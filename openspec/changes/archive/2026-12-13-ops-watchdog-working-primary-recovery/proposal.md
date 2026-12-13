# Proposal: ops-watchdog-working-primary-recovery

## Why

Master programme R-B02 (observed live 2026-12-13). When a higher-priority
architect (Claude primary) was quota-failed, the lease moved to a backup. The
owner later woke the primary by typing into its pane, so it recovered and
stayed `working` — but the watchdog never probed it: probe and handback
eligibility gate on the candidate being at rest (`_bounded_probe` only admits
quota/context/errored classes or an idle/finished sustained-available member;
`_sustained_available` refuses a quota-history member without a recorded
post-probe ack; the `check()` D1 overlay force-classifies an uncleared
quota episode as `quota` even while `working`). The stale classification
therefore never cleared and the lease never returned, although being busy is
itself positive evidence that the session is not quota-blocked.

## What changes

- A recovered higher-priority member that is `working` becomes eligible for
  the existing bounded probe: the planner admits `working` quota-history
  members, and the probe is delivered only via Agent Manager's queued `send`
  (never direct `type`, never keys), so it lands at the next rest and its
  nonce ack verifies recovery exactly as in R-B01.
- As a backstop, `check()` records sustained-`working` recovery evidence: a
  member whose quota reset has passed, which has been classified `available`
  (working) for at least `handback_stable_s`, shows no new quota banner, and
  has no later failure event is verified (`verified_ts` set) even if no probe
  was ever delivered — without weakening the no-new-banner, epoch-fencing,
  single-leader, or bounded-retry properties.
- Regression tests: working primary with no new banner is verified and handback
  proceeds; working primary with a NEW banner is not; probe-delivery bounds
  (queued `send` only, budget/interval) are respected.

Follows R-B01 (`2026-12-13-ops-watchdog-probe-ack-scrolled-banner`): a missing
or unchanged banner never withholds verification; only a NEW banner does.

## Out of scope

R-B03 message-hold detection. No ADR change, no new dependency (stdlib only),
no change to lease fencing, probe nonce correlation, or handback checkpoint
rules. No live-watchdog operation in this change.

## Capabilities

### Modified Capabilities

- `development-architect-lease`: recovery evidence for a `working` candidate
  (queued bounded probe + sustained-working backstop).

## Impact

- `scripts/ops/devweft_watchdog.py`: `_bounded_probe` admission, probe delivery
  routing for working targets, `_sustained_available`/`_verified_available`
  interplay, `check()` D1-overlay sustained-recovery carve-out.
- `scripts/ops/test_devweft_watchdog.py`: new end-to-end fixture tests in the
  R-B01 style (`QuotaHardeningEndToEnd`).

## Traceability

- PRD: DW-010 (durable recovery and leadership handover), DW-024
  (observability and control).
- ADR: ADR-040 (architect lease, failover and handback), ADR-036 (OpenSpec),
  ADR-039 (development operations). Cited, not edited.
- Master programme: R-B02 (P1), depends on R-B01.
- GitHub issue: none yet.
- EXECUTION.md scenarios: none affected (development-operations tooling).
