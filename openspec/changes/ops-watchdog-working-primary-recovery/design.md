# Design: ops-watchdog-working-primary-recovery

## Context

See proposal.md. Current gates (scripts/ops/devweft_watchdog.py at c5c71ed):

- `classify()` returns `available` for `working` before any pane check.
- `check()` (~l.3215-3227) then D1-overlays an uncleared quota episode back to
  `quota` unless a sustained-`available`+`working` carve-out fires; the
  carve-out's `_since_of(history, name)` reads the last class-history entry,
  which is still `quota` precisely because the overlay keeps rewriting it —
  so the carve-out can only fire for members whose overlay never applied
  (the EndToEnd baseline fixture), never for a live working primary.
- `_verified_available()` (~l.442) refuses `working` while
  `_quota_overlay_should_block` is true.
- `_sustained_available()` (~l.487-545) for quota-history members requires a
  recorded probe ack, or a nonce-less probe entry with working-since ≥ probe
  time (legacy shape). A working member with no probe entry never verifies.
- `_bounded_probe()` (~l.883-941) admits only quota/context/errored classes,
  or class `available` + quota history + not sustained + status in
  idle/finished. A `working` member is skipped, so no probe is ever issued
  and the ack path (R-B01) can never run for it.
- Probe delivery (`_apply_lease_plan`, ~l.3025) routes through
  `_send_lease_message` → `am_deliver`, which uses direct `type` for
  cursor-tool sessions. A probe typed into a working pane would inject text
  mid-turn — explicitly forbidden by safety property (a).

## Goals / Non-Goals

Goals: a recovered `working` higher-priority member becomes verifiable and
handback-eligible, preserving (a) no mid-turn injection, (b) new-banner
withholding, (c) single leader + epoch fencing, (d) bounded retries.

Non-goals: changing nonce correlation, checkpoint/handback fencing, transfer
limits, or R-B03 held-delivery handling.

## Decisions

### D1: Adopt option (3) — both mechanisms, probe primary, sustained backstop

- (2) Queued probe while working is the primary mechanism: it reuses the
  existing per-target per-epoch budget/interval, nonce correlation and R-B01
  verification wholesale. Agent Manager queues `send` until rest, so the
  probe is delivered at the next rest and acked then; `check()` verifies on
  the ack (missing/unchanged banner OK, new banner withholds — R-B01).
- (1) Sustained-working evidence is the backstop only: if the probe cannot be
  delivered/acked (e.g. budget spent pre-reset, or the member stays busy for
  hours), `check()` verifies after `handback_stable_s` of continuous
  classified-`available` working with no new banner and no later failure.
  Duration plus banner absence is strong evidence; either alone is not.

Alternatives rejected: option (1) alone (discards the correlated-ack
machinery and weakens DW-010 evidence); option (2) alone (a member busy for
hours, or whose budget was spent before reset, never recovers — the live
failure mode); removing the D1 overlay for working members (a bare working
report would then clear a confirmed episode, violating the living spec).

### D2: Probe admission for working members

In `_bounded_probe`, admit class `available` + quota history + not sustained
+ status `working` (adding `working` to the existing idle/finished tuple).
Existing `before-reset` gating applies unchanged: a known future reset still
suppresses the probe. Budget (`max_probes`) and interval
(`probe_interval_s`) checks are shared with all other targets — no storm.
Note: in `check()` the D1 overlay currently rewrites a working member to
`quota` before planning, which already admits it via the quota class; the
admission change covers planner-level callers (tests, no-architect path)
where classifications are supplied directly.

### D3: Working-target probes always use queued `send`

In the `probe-primary` branch of `_apply_lease_plan`, when the target's
current status is `working`, force queued delivery: temporarily suppress the
direct-`type` route (`am_send` instead of `am_deliver`) regardless of tool.
Idle/finished targets keep today's routing (cursor direct-type is needed
where AM rest-detection misses). No keys are ever sent for probes.

### D4: Sustained-working verification in `check()`

Replace the dead carve-out with a real one. Track the run start: the
overlay must not rewrite the class every pass before history can show a
sustained `available` run, so compute the candidate's working run from the
durable class history plus the current observation. Verification fires only
when ALL hold: reset passed (known `reset_ts` ≤ now); no `verified_ts`
needed but none contradicts; current status `working`; resident class before
overlay `available`; the member has been continuously working/available for
≥ `handback_stable_s` (measured from the history entry that began the current
available run, which the overlay stops overwriting once this path exists);
banner signature is None or unchanged; `last_fail` ≤ run start. On fire:
record `verified_ts = run start` (≥ reset required), classify `available`,
log a structured `working-recovery` event. A different banner signature
starts a new episode via existing `_record_classifications` and withholds
verification (property b). Until the window elapses the overlay stays:
brief working never verifies (spec scenario).

Implementation sketch: keep a per-name working-run start in state
(`working_since` recorded when a quota-history member is first observed
working with reset passed and no new banner; cleared on any non-available /
new-banner / failure observation). Using durable state rather than class
history avoids rewriting history semantics for other consumers.

### D5: `_sustained_available` working-without-probe branch

Once `check()` records `verified_ts`, the overlay clears and
`_verified_available` accepts working. Planner-level tests that call
`plan_lease` directly with classifications already `available` and an
evidence record carrying `verified_ts` ≥ reset must verify via the existing
ack path unchanged. No separate planner rule is added; the backstop lives in
`check()` where pane/banner evidence exists. (Planner tests pin admission
and bounds; end-to-end tests pin verification.)

## Safety mapping

- (a) Queued `send` only for working probe targets (D3); never `type`/keys;
  AM holds the message until rest. The sustained backstop sends nothing.
- (b) New banner signature ⇒ no verification from ack (R-B01, unchanged) and
  no sustained verification (D4 requires sig None/unchanged); new episode
  anchored by existing code.
- (c) Handback still requires acked holder, clean checkpoint, explicit
  readiness meta, epoch-fenced revalidation — all unchanged. Probe ack
  confers no authority (existing spec).
- (d) Probe budget/interval unchanged and shared (D2); sustained path is
  passive (no messages); one outstanding probe per target+epoch interval.

## Risks / Trade-offs

- A working member briefly showing the OLD banner in scrollback blocks the
  backstop only if the signature differs; unchanged sig still verifies —
  matches R-B01 semantics.
- `working_since` state could go stale across watchdog restarts → recompute
  conservatively: missing run start = not yet sustained (fails safe).
- Long-running working turns delay probe ack, but the backstop covers them;
  delay is bounded by `handback_stable_s` (600s default).

## Migration Plan

Code-only change to the two watchdog files plus this OpenSpec change. No
state migration: new `working_since` keys are optional in existing
state.json. Rollback: revert the commit; live watchdog restart is an
architect operation, not part of this change.

## Open Questions

None blocking. `handback_stable_s` reuse (600s) is deliberate: it is the
existing "sustained available" window, avoiding a new config knob.
