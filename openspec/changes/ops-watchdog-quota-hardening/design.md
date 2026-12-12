# Design: ops-watchdog-quota-hardening

## Context

Current state (verified against `scripts/ops/devweft_watchdog.py` and its tests on this
branch; line numbers will drift, symbols are stable):

- `classify()` returns `"available"` for every `working` session before any pane-text check
  (line ~255). ADR-040 §3 codifies this ("`working` is always available"). The owner mandate
  §3 failure — Codex quota-exhausted while Agent Manager reports `working` — therefore
  bypasses quota state entirely. There is a narrow Codex `idle/finished/waiting`
  "Upgrade to Pro" special case (line ~263) but no equivalent for `working`.
- `parse_quota_reset()` + `_RESET_CLOCK_RE` (lines ~285–379) already handle Claude clock
  banners with explicit zones, Codex relative banners, and month/day/clock forms anchored
  to the first observation. `_quota_banner()` (line ~295) folds up to 3 wrapped continuation
  lines matching a narrow prefix set. **Gap:** Codex absolute `try again at Dec 13th, 2026
  3:12 AM` (ordinal suffix, year, local/configured zone) has no test and no dedicated
  handling; `ActualTerminalRecovery` covers `resets Dec 13, 3pm (Asia/Dhaka)` and a wrapped
  Codex `try again at\n2:41 AM` but not the ordinal+year form.
- Quota evidence lives in `state["quota_evidence"][session_id]` with
  `{last_ts, reset_ts, banner_hash, first_ts, verified_ts}` (`_record_classifications`,
  line ~1980; `_quota_resets`, line ~2040). Keying by session ID means a respawn under the
  same roster name loses the anchored deadline and hash. Classification history
  (`lease_class_history`) is already keyed by roster **name**.
- Probes: `plan_lease._bounded_probe` (line ~684) gates on `quota_resets[sid]` future →
  skip, budget (`max_probes`) + interval (`probe_interval_s`), with a `newly_due`
  bypass of the cooldown after reset. Correlated recovery already exists in pieces:
  `_sustained_available` (probe-ack or post-probe `working`), probe-ack verification in
  `check()` (lines ~2608–2636, unchanged-hash + `last_fail <= ack_t` + reset ≤ verified),
  and `_record_probe_ack` / `lease probe-ack` CLI. Gaps: a bare `working` report is
  classified `available` upstream, so the post-probe-`working` evidence frame can be
  satisfied by the very wake-up the probe message caused — correlation must be tightened
  so `working` alone never clears a confirmed episode (spec: "Confirmed quota overrides a
  `working` report").
- Notifications: `check()` already suppresses notify when paused/dry-run/no-target/
  blockers/unacked/non-holder and logs `notify-suppressed` (lines ~2670–2677), and
  continuations are single aggregated lines via `_continuation_line` (line ~1667) with
  fingerprint/epoch dedup. **Gap:** suppression does not key on the target's quota
  classification, and continuation length/target eligibility need explicit bounds + tests
  for the exhausted-holder case.
- Handback/failover planning: `plan_lease` requires clean tree + no merge + holder's own
  REVIEW claims released for voluntary handback (lines ~800–805), while involuntary
  failover from a confirmed-failed holder uses `_highest_priority_verified` /
  `_eligible_backup` without a clean-tree gate in that branch. Stale-claim findings exist
  (`stale-claim` keys, lines ~1469/1485). **Gap:** these behaviours are not pinned as
  quota-hardening contracts (dirty-tree-preserving involuntary failover; another
  architect's stale REVIEW not treated as the holder's block; stale REVIEW not blocking
  unrelated ready work in the same pass).
- Observability: `cmd_status` already prints `quota_evidence` and
  `architect_classifications` raw (lines ~3414–3415). **Gap:** no per-name merged view
  (classification + deadline + hash + probe budget + last refusal), and refusals are not
  uniformly structured.

Constraints: ADR-039/ADR-040 are binding; Cursor is retired (native Grok tertiary,
`architect-backup-grok`); priority Claude > Codex > native Grok; zero routine tokens —
all logic stays deterministic Python in `scripts/ops/devweft_watchdog.py`; no Agent
Manager DB writes; no new dependency (stdlib `zoneinfo` already used); no live quota
tests.

## Goals / Non-Goals

**Goals:**

- A confirmed quota episode (recorded deadline + banner hash) dominates a `working`
  report until correlated post-reset evidence clears it.
- Codex absolute ordinal resets and Claude calendar resets parse deterministically in
  fixtures, anchored to first observation, never drifting.
- One independent persistent deadline per roster name (Claude/Codex/Grok), surviving
  respawn, migrated from the existing per-session-ID evidence without losing anchors.
- No probe/notification/wake to an exhausted architect except the single bounded
  post-reset correlated probe; every refusal observable.
- Dirty integration tree preserved across involuntary failover; voluntary handback still
  clean-gated. Stale REVIEW surfaced, never blocking unrelated work.
- `status` explains, per architect, classification/deadline/probe-budget/refusals so the
  owner need not read code or logs to know why nobody is leading.

**Non-Goals:**

- No watchdog/lease redesign, no second lease authority, no queue-semantics change.
- No live-account quota exhaustion, no paid calls, no new dependencies.
- No Cursor revival of any kind; no roster-order change.
- No product (`packages/*`) changes.

## Decisions

### D1. Confirmed quota dominates `working` (amends behaviour, not yet ADR text)

`classify()` keeps its pure signature, but `check()` applies a quota-episode overlay
**after** classification (mirroring the existing verified-banner overlay at lines
~2632–2636): if the roster name has durable quota evidence with an unexpired-or-uncleared
episode (deadline in the future, or deadline passed without correlated verification) and
no correlated recovery evidence, force classification to `quota` regardless of `working`.
A `working` observation may serve only as the post-probe evidence frame in
`_sustained_available` (probe sent, then `working` observed, ack/verification recorded) —
never as a standalone clear. Worker messages never write evidence, so they cannot clear.

*Rationale:* keeps `classify()` testable in isolation and confines the change to the
durable-evidence layer that already owns `verified_ts`. *Alternative considered:*
making `classify()` itself quota-aware — rejected: it is stateless (no evidence access)
and its existing tests pin pure-function behaviour for no-history sessions.

**ADR note:** ADR-040 §3 says "`working` is always available". This change narrows that
to "working is available unless a confirmed quota episode is uncleared". If the lead
architect judges this needs an ADR-040 amendment, the IMPL task records the amendment
text for approval and does not land the narrowing silently (see Open Questions). The
spec is written to the narrowed behaviour per the owner mandate §3.

### D2. Reset parsing: extend the existing parser, don't replace it

Extend `_RESET_CLOCK_RE`/`parse_quota_reset` and `_quota_banner` continuation folding:

- Ordinal suffixes (`1st|2nd|3rd|4th…31st`) after the day number; optional comma before
  year already partially present — make `Dec 13th, 2026` and `Dec 13th 2026` both parse.
- `try again at` with month form uses configured `quota_timezone` when no explicit zone
  (existing branch at lines ~358–359 already prefers local/config zone for `try…` and
  month+ampm forms — pin with tests, including invalid-zone → `None`, never invent).
- Wrapped banners: the continuation-line regex must also fold a bare time line following
  `try again at` (already partially covered by the `try again|resets?` prefix rule) —
  pin the Dec-12 wrapped Codex fixture plus a new ordinal fixture.
- Year inference when absent: keep current Dec→Jan rollover; with explicit year, no
  inference. Invalid hour/minute/zone → `None` (existing guards), preserving anchors.

*Rationale:* the parser already anchors correctly for Claude/relative forms; the delta is
lexical coverage + tests. *Alternative:* a separate Codex parser — rejected, two parsers
would diverge on anchoring/timezone rules.

### D3. Per-name durable evidence with session-ID migration

Move the authoritative quota record to `state["quota_evidence_by_name"][roster_name]`
with the same fields (`reset_ts, banner_hash, first_ts, last_ts, verified_ts,
session_id_at_anchor`). On load/observation: if only the legacy per-session-ID map has an
entry for a session currently resolving to that roster name, migrate it to the name-keyed
record (keeping `reset_ts`/`banner_hash`/`first_ts`); legacy map is then read-compat only.
`_quota_resets` gains a by-name view `{roster_name: reset_ts}` used by `_bounded_probe`
and status; planner gating switches from session-ID lookup to roster-name lookup
(fallback to legacy ID lookup during transition). One name = one slot: `_roster_names`
already dedups (line ~230); Cursor names are simply absent from the roster.

*Rationale:* the roster slot is the durable identity (ADR-040: "resolves names to live
session ids, so a respawned session keeps its role"); the deadline must follow the slot.
*Alternative:* keep ID keying and copy on respawn detection — rejected: respawn detection
is racy (old ID may vanish before a pass observes both); name keying needs no detection.

### D4. Probe gating: unknown deadline = no probe

`_bounded_probe` currently probes when `reset_at is None` (no known reset) if class/history
qualifies. Tighten: a quota-history target with **no recorded deadline** is not probed as
quota recovery; emit/record refusal `probe-gated:no-reset` instead. Known future deadline →
`probe-gated:before-reset`. Due (`reset <= now`) → probe subject to existing budget/interval,
with the existing `newly_due` cooldown bypass retained. Healthy no-history standbys are
unaffected (they are verified via ordinary idle, not probes).

*Rationale:* probing an architect whose reset is unknown wastes the bounded budget and
wakes an exhausted session (ADR-040 incident: 08:59 wake re-errored). *Alternative:*
probe-after-interval when unknown — rejected by the mandate ("no probe before reset").

### D5. Correlated recovery: keep the existing frame, close the `working` loophole

Recovery requires **all** of: probe issued this epoch for this target; ack matching
session ID + nonce (or post-probe `working` correlated by `_record_probe_ack`); evidence
time ≥ reset; banner hash unchanged; no `last_fail` after evidence time. Bare `working`
with no probe record, or `working` caused by an unrelated worker message, is not evidence
— D1's overlay keeps the classification `quota`, so `_verified_available` /
`_sustained_available` never see `available` to verify. Keep `verified_ts` durable across
epoch/handback (existing behaviour, lines ~2623–2627) and keep new-banner invalidation
(`changed` → pop `verified_ts`, lines ~2022–2025).

### D6. Exhausted-target notification suppression + short continuations

In `check()`'s notify block, after the existing holder-acked gate, add: if the target's
(reconciled, post-overlay) classification is `quota|context|dead|errored-sustained-candidate`
→ suppress with structured refusal (`notify-suppressed` log + status refusal record),
except the single due-probe path in `_apply_lease_plan` (which is planner-driven, not
finding-driven). Continuations: keep `_continuation_line` single-line aggregation; enforce
a configured max length (default bound in `DEFAULTS`, e.g. 500 chars — IMPL picks the
final number and pins it in a test) by truncating item lists to task ids/counts, never
embedding full finding text. `probe_text` stays as-is (it already says "you are NOT the
architect… run only probe-ack/check").

### D7. Stale REVIEW: finding only, holder-scoped handback gate

Keep `stale-claim` findings for REVIEW tasks whose owner is dead/quota/non-holder. Pin
two planner facts with tests: (a) `review_held` in `plan_lease` is already
`owner == holder` — a *different* architect's stale REVIEW must not set it (add a fixture
where Grok holds a stale REVIEW while Claude-holder handback planning proceeds);
(b) stale-claim findings are emitted alongside (not instead of) ready-task findings in
`assess()` output for the same pass. No task claiming/release behaviour changes — the
watchdog never releases another session's claim (ADR-040 fencing; AM 0.50.0 limitation).

### D8. Dirty tree: involuntary failover preserves, voluntary handback gates

`plan_lease` involuntary branches (confirmed-failed holder → transfer/no-architect) do not
consult `git.clean` — pin with a fixture: dirty tree + confirmed quota holder + verified
backup → `transfer` emitted and no tree-mutating action exists in the action vocabulary
(there is no stash/commit/clean action kind; assert the applied actions contain none).
Record `git:{merge_in_progress,clean}` snapshot in the lease history entry for transfers
(additive field). Voluntary handback keeps lines ~800–805 gates (`merge` →
`merge-in-progress`, `review_held` → request, `not clean` → `dirty-tree`) with refusal
reasons surfaced in status/logs. Cooperative `lease handover` keeps its existing
clean-tree refusal (line ~3105) — untouched.

### D9. Observability: per-name status view + structured refusals

Add a `quota_status` (name it in IMPL; suggest `architect_quota`) section to
`cmd_status` output: per roster name `{classification, session_id, reset_ts (ISO or null),
banner_hash_prefix, episode_first_ts, probe:{n,budget,last_t,acked}, verified_ts,
last_refusal:{kind,reason,t}}`. Refusals: introduce `log("quota-refusal", …)` records (or
extend existing `notify-suppressed` with `classification`/`reset_ts` fields) at each
suppression point (probe gate, notify suppression, handback dirty/merge gate,
probe-ack-before-reset). Keep raw `quota_evidence` printed for backward compat during
transition (or emit both maps); tests assert the new fields, not the absence of old ones.

## Risks / Trade-offs

- [ADR-040 §3 conflict: narrowing "`working` is always available"] → IMPL stops and
  records an amendment proposal for lead-architect approval if judged necessary; spec
  already states the narrowed behaviour per owner mandate §3. Do not silently diverge.
- [Forcing `quota` on a `working` Codex that genuinely recovered without a probe]
  → recovery path exists (post-reset probe + ack); healthy no-history sessions unaffected.
  Risk accepted: a false `quota` delays handback, a false `available` strands development.
- [Name-keyed migration collides with two sessions sharing one roster name]
  → `_find_by_name` already requires uniqueness for eligibility; ambiguous names verify
  as unavailable. Migration keeps the live-resolved session's record.
- [Timezone-less Codex absolute time parsed in wrong zone]
  → configured `quota_timezone` (already supported) else host local zone — same rule as
  Claude month+ampm forms; fixture pins `Asia/Dhaka`. Wrong-zone risk is bounded by
  anchoring + banner-hash invalidation on change.
- [Continuation truncation hides actionable detail]
  → line carries task ids + counts; full findings remain in `status`/logs. Short wake-up,
  full evidence on demand.
- [Windows/macOS: `fcntl` lock and `ZoneInfo`]"
  → unchanged from current code (`fcntl` lease lock is POSIX-only today; watchdog runs on
  the owner's Linux host). `zoneinfo` is stdlib on all platforms; no new platform delta.
  Behaviour is identical across OSes for parsing/gating logic (pure functions of text +
  clock), which the fixture tests pin.

## Migration Plan

1. Land code + tests in one IMPL change (tasks below); no config change required
   (`quota_timezone` already read from config; default stays host local zone).
2. State migration is lazy and additive: name-keyed evidence is built from legacy
   per-session records on first observation after deploy; anchors/hashes preserved, so
   in-flight quota episodes keep their deadlines across the upgrade. No lease-file format
   change (probe records already per-target in epoch).
3. Rollback: revert the code commit; legacy `quota_evidence` map was never deleted, so
   pre-change behaviour resumes with episode anchors intact. Lease history additive
   `git` fields are ignored by older code.
4. Verify: `python3 -m pytest`-equivalent — `python3 -m unittest scripts.ops.test_devweft_watchdog`
   (or the repo's existing invocation) fully green, plus
   `openspec validate ops-watchdog-quota-hardening --strict`; no live sessions touched.

## Open Questions

- **ADR-040 §3 amendment:** RESOLVED 2026-12-12 (lease epoch 9, architect-backup-grok):
  yes — ADR-040 §3 now records "working is available unless a confirmed quota episode is
  uncleared". IMPL must implement the narrowed classification; no further ADR stop.
- **Continuation length bound default:** RESOLVED — default ≤500 characters in
  `DEFAULTS`; pin in a test.
