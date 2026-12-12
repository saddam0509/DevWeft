# Tasks: ops-watchdog-quota-hardening

Implementation is a separate IMPL task after lead-architect review of this change. All
code tasks touch only `scripts/ops/devweft_watchdog.py` and
`scripts/ops/test_devweft_watchdog.py` (plus `docs/operations/ARCHITECT-HANDOVER.md` in
task 6.1 if the architect asks for it). No live-account tests; deterministic fixtures only.

## 1. Reset parsing (Codex absolute + Claude calendar)

- [x] 1.1 Extend `_RESET_CLOCK_RE`/`parse_quota_reset` and `_quota_banner` continuation folding in `scripts/ops/devweft_watchdog.py` so `try again at Dec 13th, 2026 3:12 AM` (ordinal suffix, optional comma, wrapped form) parses in the configured `quota_timezone`/explicit zone, and invalid dates/zones return `None` without overwriting anchors. Verify: new `QuotaResetParsing`/ordinal fixture tests pass (`Dec 13th, 2026 3:12 AM` → 2026-12-13 03:12 Asia/Dhaka epoch; wrapped variant identical; Claude `resets Dec 13, 3pm (Asia/Dhaka)` regression green) via the watchdog test suite.
- [x] 1.2 Pin invalid-input behaviour with tests in `scripts/ops/test_devweft_watchdog.py` (out-of-range hour, unknown timezone, missing ampm/minute) asserting `parse_quota_reset` returns `None` and a previously anchored `reset_ts` in `quota_evidence` is preserved. Verify: targeted test class run green.

## 2. Per-name persistent deadlines

- [x] 2.1 Add name-keyed durable quota evidence (`quota_evidence_by_name` per roster name: `reset_ts, banner_hash, first_ts, last_ts, verified_ts, session_id`) in `_record_classifications`/`_quota_resets` in `scripts/ops/devweft_watchdog.py`, lazily migrating legacy per-session-ID records for the session resolving to each roster name without losing anchors; keep legacy map read-compatible. Verify: fixture test — Claude future deadline + Codex expired deadline coexist independently; respawn under same roster name (new session ID) keeps deadline/hash; repeated polls do not drift.
- [x] 2.2 Switch planner probe gating in `plan_lease._bounded_probe` to the by-name deadline lookup (tracked target = roster name, Claude > Codex > native Grok; no Cursor name ever probed). Verify: existing probe tests still pass plus a new independent-deadline planner fixture (Codex due while Claude gated → probe targets Codex only).

## 3. Confirmed quota dominates `working`; correlated recovery

- [x] 3.1 Apply the quota-episode overlay in `check()` (post-`classify`, beside the existing verified-banner reconciliation ~line 2612): a roster architect with an uncleared confirmed episode (future deadline, or passed deadline without correlated verification) is classified `quota` even when status is `working`; no-history working sessions remain `available`. Verify: fixture — Codex `working` + confirmed future-reset episode → classification `quota`, not eligible for transfer/handback; worker-message-then-working fixture stays `quota`.
- [x] 3.2 Tighten correlated recovery so bare `working` never clears confirmed quota: recovery requires probe-this-epoch + ack (session ID + nonce + epoch) or probe-correlated working via `_record_probe_ack`, evidence time ≥ reset, unchanged banner hash, no later `last_fail`; probe-ack before reset records an observable refusal and does not verify. Verify: fixtures for (a) post-reset ack recovers + survives handback epoch, (b) pre-reset ack refused, (c) later failure event invalidates verification, (d) changed banner invalidates — all green; existing `QuotaRecoveryEvidence`/`ActualTerminalRecovery` suites still pass.
- [x] 3.3 Gate probes in `_bounded_probe`: no probe before the target's own reset; no quota-recovery probe when the deadline is missing/unparsable (record `probe-gated` refusal); due reset makes next probe due within existing per-epoch count/interval budget. Verify: planner fixtures — future reset → no probe; missing reset → no probe + refusal reason; due reset → exactly one bounded probe.

## 4. Exhausted-target suppression and short continuations

- [x] 4.1 In `check()` notify path in `scripts/ops/devweft_watchdog.py`: suppress notifications/continuations to a target classified `quota|context|dead|errored-sustained-candidate` (post-overlay classification) with a structured `notify-suppressed`/refusal log naming target, classification, deadline, reason; the planner's single due post-reset probe remains the only permitted wake. Verify: fixture check with quota-classified acked holder → no message sent, refusal recorded in state/logs.
- [x] 4.2 Bound the continuation wake-up to one `Continuation:` line (configured max length in `DEFAULTS`; item truncation to task ids/counts) via `_continuation_line`, keeping fingerprint+epoch dedup. Verify: fixture — multi-item condition emits a single line ≤ bound, unchanged fingerprint+epoch resends nothing.

## 5. Stale REVIEW non-blocking; dirty-tree-preserving failover

- [x] 5.1 Pin stale-REVIEW behaviour with planner/assess fixtures in `scripts/ops/test_devweft_watchdog.py`: REVIEW claimed by dead/quota/non-holder architect surfaces a `stale-claim` finding for the current holder in the same pass as unrelated ready IMPL/REVIEW findings, and another architect's stale REVIEW does not set the holder's `review_held` handback gate. Verify: both fixtures green; no claim-release behaviour added.
- [x] 5.2 Pin dirty-tree behaviour: involuntary failover (confirmed-failed holder + dirty integration tree + verified next architect) emits `transfer` with no stash/commit/clean action and records a `git` snapshot in lease history; voluntary handback with dirty tree/merge still returns `dirty-tree`/`merge-in-progress` refusals. Verify: planner fixtures green; cooperative `lease handover` clean-tree refusal unchanged.

## 6. Observability

- [x] 6.1 Add per-roster-name quota view to `cmd_status` in `scripts/ops/devweft_watchdog.py` (`classification, session_id, reset_ts, banner_hash prefix, episode first_ts, probe n/budget/last/acked, verified_ts, last refusal`) and structured refusal log records at probe-gate, notify-suppression, probe-ack-before-reset, and handback-gate points; keep existing raw `quota_evidence`/`architect_classifications` fields. Verify: status fixture test asserts fields for a quota-classified architect and refusal reasons after a gated probe + suppressed notification.

## 7. Validation and handover

- [x] 7.1 Run the full watchdog suite (`scripts/ops/test_devweft_watchdog.py`) and `openspec validate ops-watchdog-quota-hardening --strict`; record results in this tasks file. Verify: suite green, strict validation clean.
  - Result (IMPL worker, 2026-12-13): `python3 -m unittest scripts.ops.test_devweft_watchdog` — 195 tests OK; `openspec validate ops-watchdog-quota-hardening --strict` — valid. `grep -i cursor` over the changed watchdog code shows only pre-existing retirement comments/tests (no new Cursor roster/probe/spawn path). 7.2 left for the lead architect.
- [x] 7.2 Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` with the hardening outcome, test counts, and any ADR-040 §3 amendment recorded at review (lead architect owns these edits at integration). Verify: diff names both files; no Cursor behaviour introduced anywhere in the diff (`grep -i cursor` over changed watchdog code shows only pre-existing retirement comments/tests).

## Workflow follow-up

- Lead architect reviews the IMPL diff against this change's specs/design, decides the ADR-040 §3 amendment question (design.md Open Questions), then integrates, commits, pushes (never force), and archives the change with `openspec archive` + `openspec validate --all --strict` clean.
- After integration, kill then archive the IMPL worker session; refresh Graphify (`graphify update .`) per repo rules.
