# Proposal: ops-watchdog-probe-ack-scrolled-banner

## Why

Master programme R-B01 (MASTER-PROGRAMME MM-03/MM-04). At the epoch 10→11 transition on
2026-12-13, Claude's quota reset passed at 15:00 Asia/Dhaka, the watchdog probed Claude at
15:03:11 and Claude acknowledged with the correct nonce at 15:03:21 (after the reset and after
its last recorded failure). Automatic handback never followed: `check()` sets `verified_ts`
on a correlated acknowledgement only when the *historical* quota banner is still visible with
the same hash (`sig and sig == banner_hash`). The owner had already woken Claude, the banner
scrolled away (`sig is None`), verification never occurred, the D1 overlay kept classifying
Claude `quota`, and leadership stayed with Codex until a manual `lease handover`.

The intent of the hash check is "no **new** quota banner since the acknowledgement". A missing
banner is stronger evidence of recovery than an unchanged one, not weaker.

## What changes

- A correlated post-reset probe acknowledgement verifies recovery when the pane shows either
  no quota banner or the unchanged historical banner, with no later failure. A different
  (new) banner still refuses verification.
- The current holder is never probed; its epoch acknowledgement at or after the reset is the equivalent correlated evidence (live: Claude acked epoch 11 at 15:16:48 and was failed over as `quota` at 15:19).
- Regression tests for each case.

## Out of scope

R-B02 (probing a recovered primary that is `working`), message-hold detection (R-B03). No
ADR change, no new dependency.

Trace: ADR-040, ADR-036, DW-010, DW-024; living spec `development-architect-lease`.
