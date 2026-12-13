# Design: ops-watchdog-held-message-surface

## Context

See proposal.md. Current mechanics in `scripts/ops/devweft_watchdog.py`:

- `_message_delivery_state(mid, fixture)` reads `agent-manager message-status`
  (live or fixture `message-status.json`) and returns
  `queued|held|delivered|dropped|answered|unknown`; it discards every field
  except `state`. Only `dropped` is terminal (`_delivery_terminal`).
- `_send_lease_message` sends each lease message once (dedupe key
  `sent_lease_messages`, ids in `lease_message_ids`, states in
  `lease_message_delivery`) and on a dedupe hit refreshes that key — but only
  when the lease planner re-emits the action.
- `_apply_lease_plan` treats `activated == False` (dedupe hit) as "already
  recorded" and stays silent; `held` therefore never surfaces.
- `_reconcile_activation_delivery` refreshes the activation key only while the
  epoch is unacked and an `activation_failed` record exists; a `held` refresh
  just updates the map and returns the lease unchanged.
- `_reconcile_continuations` refreshes the continuation record; `held` leaves it
  pending forever (correct no-resend), again silent.
- Findings come from the pure `assess()`; `plan_notifications` dedupes them by
  `key` through the persisted `notified` map. `check()` additionally persists
  `open_findings` keys and `cmd_status` prints `state.json` verbatim.

So `held` is already *tracked* in durable state but never *reported*. The gap
this change closes is purely observability: refresh the tracked set every pass,
report parked `held` records as findings, and stop posting to a blocked pane.

## Goals / Non-Goals

**Goals:**

- Every parked `held` tracked delivery appears as a `held-delivery` finding
  (lease holder path) and a `held_deliveries` entry in `status`.
- One wake per held message episode; automatic clearing on any proven exit
  from `held`; transient `held` reports never wake.
- No behaviour change to resend/failover/continuation dedupe semantics.

**Non-Goals:**

- Answering dialogs, reviving sessions, or changing ack-deadline failover.
- Changing which states are terminal, or the continuation fingerprint.
- New manager calls beyond the existing read-only `message-status`.

## Decisions

### D1 — Refresh the tracked set every pass, before assessment

New `_refresh_tracked_deliveries(state, fixture)` runs in `check()` before
`assess()`: for each key in `lease_message_ids` with a persisted delivery that
is still live (`queued`/`held`/`unknown`/`delivered`), re-query
`_message_delivery_state_with_reason`; non-`unknown` verdicts overwrite
`lease_message_delivery[key]`. The continuation record's
`last_message_id`/`delivery` is refreshed the same way (`_reconcile_continuations`
already does this later in the pass — keep both; reconcile still owns ack
semantics). Durable `lease_message_targets[key] = session_id` is recorded at
send time so the affected session is known for every key, including after a
watchdog restart and for the (holder-named) pre-ack activation whose recipient
is not inferable from the key alone.

Rejected: refreshing only inside `_send_lease_message` dedupe hits (the planner
may not re-emit the action for many passes, which is exactly the silent case)
and only inside `_reconcile_activation_delivery` (misses standby/probe/
handback-request keys and acked epochs).

### D2 — Findings are synthesised in `assess()` from durable state

`assess()` builds `held-delivery` findings from `state` (the tracked delivery
maps + continuation record) plus a small `held_deliveries` result list. `assess`
stays pure: it never calls the manager; `check()` seeds the state view first
(D1). A parked record produces:

- one finding per `held` record with `key` stable while held (keyed by
  epoch+kind+message id, or session+message when no id exists), `kind`
  `held-delivery`, `session`/`message_id`/`delivery_key`/`reason` fields, and
  text naming the session, message id, key, and reason when known;
- `result["held_deliveries"]` entries `{session, message_id, key, reason}`
  for `status`.

Surfacing gate (one wake per episode, no transient spam): a held record is
*visible* in findings/`status` immediately, but the finding joins the
notification stream only once it is *parked* — either the record has been
continuously `held` for ≥ `held_dwell_s` (default 60 s, anchored at its first
held observation, stored durably) **or** the current holder has acked the lease
epoch. Findings dedupe by key through the existing `notified` map, so a parked
finding wakes exactly once and clears (key leaves `live`, episode ends) when
the record exits `held`. Terminating an episode also clears its dwell anchor,
so a *new* held episode for a different message surfaces afresh.

Rejected: wall-clock-only gating (an unacked activation must be visible now,
per spec scenario "Unacknowledged holder is still reported", and a holder
blocked on a transcript view needs the signal promptly) and immediate waking
(transient held flicker would spam every pass). The dwell+ack disjunction
satisfies both.

### D3 — Never post to the blocked pane

`check()`'s notification send already refuses when not acked/unavailable. Add:
compute the set of sessions with a parked held record this pass; when the
notification target is in that set (only possible when the held message is
addressed to the acked holder itself — an activation held for a *different*
session still notifies the holder normally), skip the send, log a structured
`notify-suppressed` refusal naming the held session/message, and do **not**
mark the finding notified (so the next unblocked pass still delivers it).
`plan_notifications` output itself is unchanged (the finding text stays in the
result/`status`), only the `check()` send is gated — mirroring the existing
exhausted-holder suppression which logs `_record_quota_refusal` without
mutating the findings.

### D4 — Honest unknowns, reasons, and id-less records

`_message_delivery_state` gains `_message_delivery_state_with_reason` returning
`(state, reason)`: live `message-status --json` `reason` (and fixture entries
`{"state": "held", "reason": ...}` / `{"288": {"state": ...}}`) is surfaced
when present; absent reason yields `None`. A refresh verdict of `unknown`
never overwrites a persisted verdict (last proven state wins, per spec). A
held record with a missing/unusable `lease_message_ids` entry still surfaces:
`message_id` is reported as unavailable, the session (from
`lease_message_targets` or the continuation holder) and delivery key (or
`continuation`) are named. `check()` persists the surfaced
`held_deliveries` list into `state.json` (via the existing `state.update`
surface), so `cmd_status` shows it without any manager call; `cmd_status`
adds the field with a `[]` default for older state files.

### D5 — Scope of "tracked"

Tracked = every key ever recorded in `lease_message_ids` whose persisted
delivery is live, the continuation record, and (defensively) any persisted
`held` delivery whose key has no id entry. Terminal (`dropped`) and proven
receipt (`answered`) entries are not refreshed for held purposes (existing
reconcile paths own dropped-retry/answered-ack), which bounds manager calls
per pass to live deliveries only. `delivered` lease keys are refreshed so a
delivered→held regression is still caught; continuation `delivered` stays
owned by `_reconcile_continuations` (receipt-only), D1 only *adds* held
detection before assessment.

## Risks / Trade-offs

- [Manager cost per pass] One read-only `message-status` per live tracked
  delivery per pass; bounded by the live set (continuation + current-epoch
  lease keys in practice). → Refresh skips terminal/answered entries (D5);
  fixture/live behaviour identical.
- [Duplicate wake across epoch change] A held key from a foreign epoch could
  wake the new holder. → Findings are computed for the *current* holder's
  tracked set (current epoch keys, current continuation record, keys recorded
  against the current holder's session); foreign-epoch records neither block
  nor wake (epoch fencing, consistent with `_continuation_pending`).
- [Dwell anchor survives restart] `held_since` is persisted in state, so a
  watchdog restart mid-episode neither re-wakes nor resets the dwell. →
  Anchors cleared when the record exits `held` (D2).
- [False held from stale manager data] An incorrectly-reported `held` would
  surface a spurious finding. → The finding is explicitly informational
  ("reconcile via message-status; do not resend"), auto-clears on the next
  proven verdict, and never changes transfer behaviour.

## Migration Plan

Additive only: new state keys (`lease_message_targets`, `held_since`,
`held_deliveries`) and new `status` field default to empty/absent on older
state, so an existing watchdog home upgrades in place. Rollback is a plain
revert of `devweft_watchdog.py` + tests; persisted additive fields are ignored
by the older code. No lease-file format change, no config change, no live
workload experiment — verification is the deterministic unittest suite plus
`openspec validate --strict`.

## Open Questions

None blocking. The dwell default (`held_dwell_s=60`) is a tunable in
`DEFAULTS`, pinned by tests; the architect may retune it at review without
changing any spec'd behaviour.
