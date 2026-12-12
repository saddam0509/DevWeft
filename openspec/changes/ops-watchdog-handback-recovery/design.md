# Design — ops-watchdog-handback-recovery

## Context

Live epoch 9: holder `architect-backup-grok` (`f1c1843a`), `handback_requested=true`,
`handback_target=architect-backup`. Codex (`4a0d0f77`) shows `reset_ts: null` after its
03:12 AM recovery window, yet no probe fires. Status shows Grok inheriting Codex's
`banner_hash_prefix` / `first_ts` / `last_ts`. Running PID 13954 started 2026-12-12
22:27 — before `db5ecc4` landed — so even corrected source on disk is inert until a
watchdog-only restart.

## Decisions

### D1 — Tried-name scope = failed activation sequence only

`_tried_names(lease)` today unions `tried` + `to_name` from **every** `transfer` event
in the current epoch. Epoch 9's transfer from Codex→Grok recorded Codex inside `tried`,
so recovery probes permanently skip Codex.

**Change:** For recovery/probe paths (`holder_role == backup` + `_bounded_probe` /
handback verification), exclude only names that belong to the **current undelivered or
unacked activation attempt** (activation_failed for this epoch, plus ack-timeout retry
targets). Do **not** treat names on the successful transfer that installed the current
acked holder as permanent exclusions for later higher-priority recovery.

Keep the broader tried set for the immediate failover sweep that advances after a
terminal activation failure / ack-timeout (that sequence still needs to avoid re-picking
the same failed target in the same attempt).

### D2 — Unknown reset → bounded periodic verification

`_bounded_probe` currently `continue`s with `probe-gated` / `no-reset` when
`reset_at is None`. Replace that permanent gate with the same budget/interval path used
after a due reset: allow a probe when `n < budget` and interval elapsed. Keep
`before-reset` hard gate when `now < reset_at` for a known future deadline.

### D3 — Strict evidence identity

`_quota_evidence_for_name`: never iterate `legacy.values()` matching `session_id == sid`
when `sid` is None (that matches missing-id records indiscriminately). Prefer
authoritative `quota_evidence_by_name[name]`; legacy fallback only when `sid` is a
non-empty string and the legacy record's session id equals it **and** any embedded
roster name (if present) matches. Add a reconcile step in status/check that drops
cross-attributed banner/hash/timestamps when the owning session belongs to another
roster name.

### D4 — Restart discipline (architect, post-integrate)

After merge to `docs/foundation`: `python3 scripts/ops/devweft_watchdog.py stop` then
`start` (health timer will also call `start`). Verify `status` reports
`source_sha256` equal to `sha256(scripts/ops/devweft_watchdog.py)`. Do not kill AM
workers, do not `lease handover`, do not touch OmniRoute/DSH.

## Tests (required)

Add focused cases in `scripts/ops/test_devweft_watchdog.py`:

1. Epoch-9 history fixture (transfer tried includes Codex) → planner still probes /
   considers Codex for recovery under Grok holder.
2. Codex absolute banner text (as seen live) with `reset_ts=None` after window →
   bounded probe allowed (not permanent `no-reset`).
3. Known future Claude reset still suppresses premature probe.
4. Cross-architect contamination: legacy/by-name mix must not put Codex hash under Grok.
5. Grok→Codex automatic handback plan when Codex verified + checkpoint meta valid.

## Risks

- Over-narrowing tried exclusions could re-activate a just-failed target in the same
  activation attempt — mitigate by keeping failed-activation tried for that branch only.
- Periodic probes with unknown reset must stay budget-bounded to avoid notification spam.
