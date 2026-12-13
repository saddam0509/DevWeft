# Tasks: ops-watchdog-held-message-surface

## 1. Failing tests first (TDD)

- [x] 1.1 Add `HeldDeliverySurface` unittest class in `scripts/ops/test_devweft_watchdog.py` proving: a tracked activation reported `held` surfaces a `held-delivery` finding with session + message id (and reason when staged), is visible in `status` output, and never resends (`_send_lease_message` dedupe / `plan_lease` unchanged). Verify: the new tests FAIL against the current watchdog (no `held-delivery` kind exists yet).
- [x] 1.2 Extend the same class: held continuation wake-up surfaces (not only waits); transient held (immediate release, unacked holder) does not wake; parked held wakes exactly once per message; release to `delivered`/`answered` and to `dropped` clears finding + `status` entry; `unknown` refresh neither creates nor clears; id-less held record still surfaces with session + key. Verify: tests fail before implementation for every surfacing case.

## 2. Implementation in `scripts/ops/devweft_watchdog.py`

- [x] 2.1 Add `held_dwell_s` (default 60) to `DEFAULTS`; add `_message_delivery_state_with_reason()` returning `(state, reason)` while keeping `_message_delivery_state()` behaviour (fixture dict entries and live JSON `reason` honoured). Verify: existing `DeliveryStatusQuery` tests still pass.
- [x] 2.2 Record `lease_message_targets[key] = session_id` in `_send_lease_message` (new sends and dedupe hits) so the affected session survives restart. Verify: test 1.1's restart-reload case resolves the session from persisted state.
- [x] 2.3 Add `_refresh_tracked_deliveries(state, fixture)` called in `check()` before `assess()`: refresh live tracked lease keys and the continuation record via `message-status`; `unknown` never overwrites a persisted verdict; maintain durable `held_since` anchors (set on first held observation, cleared on any proven exit from held). Verify: fixture-stage queued→held→answered across passes in test 1.2.
- [x] 2.4 In `assess()`, synthesise `held-delivery` findings + a `held_deliveries` result list from state (current-epoch/holder-scoped; parked only — dwell ≥ `held_dwell_s` or holder acked — joins the findings stream; all held records listed in `held_deliveries`). Text names session, message id, delivery key/kind, and reason when known. Verify: test 1.1/1.2 finding assertions pass; no finding for non-held states.
- [x] 2.5 In `check()`, persist `held_deliveries` to `state.json`; gate the notification send when the target session itself holds the parked delivery (log structured `notify-suppressed` refusal, leave the finding un-notified for the next pass). In `cmd_status()`, print `held_deliveries` (default `[]`). Verify: test 1.2 blocked-pane case shows the refusal and no `sent.jsonl` entry to the held session; `status` JSON contains the field.

## 3. Verification

- [x] 3.1 Run the full suite: `python3 -m unittest scripts/ops/test_devweft_watchdog.py` — all pass, incl. existing held/dedupe/continuation regressions (no resend while held, epoch fencing). Paste the summary line in the finish report.
- [x] 3.2 Run `openspec validate ops-watchdog-held-message-surface --strict` — must pass. Paste the summary line in the finish report.

## Workflow follow-up

- Architect reviews the diff, reruns the suite + validate, integrates, archives the change (updates living `development-architect-lease` spec), and restarts only the watchdog via its supported start path.
