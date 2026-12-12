## 1. Existing watchdog

- [x] 1.1 Update assessment in scripts/ops/devweft_watchdog.py and deterministic tests to distinguish dialogs, actual activity, ready independent work, completed workers, stale claims and empty or fully blocked queues.
- [x] 1.2 Update finding delivery and persistence in the watchdog and tests. Cover verified delivery, held wake-up, acknowledgement, duplicate/restart behaviour and lease fencing.
- [x] 1.3 Validate all twelve owner scenarios using isolated fixtures and a disposable Agent Manager drill. Run targeted unittest and strict OpenSpec validation.
- [x] 1.4 Worker cleanup requires completion evidence (integration delta `20d8e48`): alert-only cleanup-candidate finding for running unarchived workers with matching architect-recorded integration/audit evidence and no outstanding claim; finished alone never flags; archived-running cleanup preserved; never auto-kill/archive unarchived workers.

### Evidence (2026-12-12, baseline 568e91c)

Implemented in `scripts/ops/devweft_watchdog.py` + `scripts/ops/test_devweft_watchdog.py` (isolated fixtures only; no live watchdog, lease, systemd, config, dependency or Git change):

- Assessment distinguishes actual turn end (`finished` + running = immediately actionable; idle still takes the stall threshold; working never woken) from inactivity, and surfaces ready work, blocked workers and completed implementations together in a structured `continuation` block (Manager task/session records only; no prose scraping, no dialog answering, no claim mutation).
- Empty queue with a non-working holder raises `roadmap-check` (explicit ROADMAP.md/DEVELOPMENT-PLAN checkpoint wording, no automatic task creation); a fully blocked queue stays the consolidated `queue-deadlock` blocker with no roadmap check.
- Delivery is tracked durably per condition fingerprint (ready ids + blocked task/session pairs + queue state) and lease epoch/holder: message id + actual `queued|held|delivered|dropped|answered` state via `message-status`, ack on delivered/answered or observed working progress, bounded retries (`wake_max_retries`, `wake_cooldown_s`) after terminal `dropped`/`send-failed`, epoch fencing (new holder woken once; old record never acked cross-epoch), unchanged-blocker dedupe (stale-claim keys now include the owner session).
- General findings are now sent only to the acknowledged holder (`acked_epoch == epoch`); unacked-holder sends are suppressed and logged (`holder-unacked`). Ready findings fold into one aggregated continuation line stating an individual completed report is not roadmap completion.

Twelve owner scenarios (fixture drill, `ContinuationWakeup` + `ContinuationEndToEnd`):

| # | Scenario | Evidence |
|---|---|---|
| 1 | Finished holder + ready work woken immediately | `test_finished_holder_ready_work_is_immediately_actionable`, `test_finished_holder_woken_once_then_working_no_repeat` |
| 2 | Idle alone does not prove stop; stall threshold applies | `test_finished_holder_ready_work_is_immediately_actionable` |
| 3 | Working holder never woken | both tests above (working pass: no send) |
| 4 | Blocked worker + independent ready work + completed impl in one message | `test_blocked_worker_and_independent_ready_work_surface_together` |
| 5 | Empty queue → roadmap check; fully blocked → consolidated blocker | `test_empty_queue_roadmap_check_and_fully_blocked_suppression` |
| 6 | Delivered/answered wake acked, never repeated | `test_delivered_wake_once_no_repeat_and_progress_ack`, `test_held_and_unacked_delivered_go_stale_after_ack_timeout` |
| 7 | Held wake never duplicated while pending | `test_held_and_unacked_delivered_go_stale_after_ack_timeout` |
| 8 | Dropped wake retried with cooldown up to bound, then silence | `test_dropped_wake_retries_bounded_with_cooldown`, `test_restart_reconcile_queued_to_dropped_then_retry` |
| 9 | Restart reloads persisted tracking; queued→dropped reconciled without resend spam | `test_restart_reconcile_queued_to_dropped_then_retry` |
| 10 | Epoch fencing: new holder woken once; foreign record never acked | `test_epoch_fence_new_holder_gets_unchanged_condition_once` |
| 11 | Observed working progress acks; cleared condition clears the record | `test_delivered_wake_once_no_repeat_and_progress_ack` |
| 12 | Unacked holder receives nothing until `lease ack` | `test_wake_suppressed_until_holder_acks_epoch` |

Checks: `python3 -m unittest scripts.ops.test_devweft_watchdog` → 149 tests OK (139 pre-existing + 10 new); `openspec validate ops-nonblocking-development --strict` valid. RED first: the 10 new tests failed before implementation (4 failures, 6 missing-API errors). Disposable drill = `ContinuationEndToEnd` fixture through `check()` (finished → delivered wake-up → working → no-repeat → fresh wake-up on next turn end); no live Manager drill was run from this worker.

### Task 1.4 evidence (2026-12-12, same claim)

Implemented alongside the wake-up in the same files: `load_completion_evidence()` reads the architect-written `$DEVWEFT_WATCHDOG_HOME/completion-evidence.json` register (`session -> {kind: integration|audit, revision, t}`; `{}` when absent). `assess()` emits a `cleanup-candidate` finding (and `cleanup_candidates` list) only for a running, unarchived, relevant worker whose session id matches the register, with kind+revision present and no outstanding claim (`held`). Finished status alone never flags (worker awaiting review or without evidence is preserved); the existing archived-running native stop is untouched and separate. `check()` passes the register into `assess()` and surfaces candidate session ids; no kill/archive path exists for unarchived candidates.

| # | Scenario | Evidence |
|---|---|---|
| 13 | Integrated/audit worker remains running → holder alerted to verify, stop, archive | `test_matching_evidence_no_claim_is_flagged`, `CleanupCandidateEndToEnd.test_alert_only_never_kills_unarchived_worker` |
| 14 | Finished worker awaiting review / no evidence → preserved | `test_finished_without_evidence_and_claimed_workers_preserved`, `test_held_claim_by_other_task_blocks_flag` |
| 15 | Archived-running cleanup unchanged and separate; unarchived never auto-killed | `test_archived_running_cleanup_is_preserved_and_separate`, `test_archived_running_still_stopped_natively` |
| 16 | Evidence register is architect-written, watchdog-read; absent register flags nothing | `test_evidence_loader_reads_watchdog_home_register`, `test_finished_without_evidence_and_claimed_workers_preserved` |

Checks: 7 new tests RED first (6 errors + 1 failure), then GREEN; full suite `python3 -m unittest scripts.ops.test_devweft_watchdog` → 156 tests OK; `openspec validate ops-nonblocking-development --strict` valid (spec delta synced from integration `20d8e48`).

### Review corrections (2026-12-12, independent review of the first pass)

Four defects found and fixed, with regressions (RED first: 5 failures):

1. **Self-prompt loop**: `plan_notifications` cleared the continuation record whenever the holder was `working`, so the same ready ids re-woke on every return to `finished`. The record now persists across working→finished turns until the actionable condition actually changes; working progress acknowledges but never clears. Evidence: `test_same_queue_across_repeated_turns_no_self_prompt_loop`, `test_empty_roadmap_reminder_once_across_turns` (same queue/reminder across repeated turns: exactly one wake per condition; a new ready id wakes afresh).
2. **Trigger gating**: continuation bypassed the computed stall threshold (blocked-worker-alone or below-threshold empty queue woke). It is now gated on actual actionable findings (`ready-not-started`/`review-waiting` past threshold or just-finished holder, or the `roadmap-check` durable checkpoint finding); fully blocked queues never wake. Evidence: `test_continuation_gated_on_actionable_findings_not_blocked_alone`.
3. **Delivery vs acknowledgement**: `delivered` was conflated with acked and queued/held flipped to `send-failed` on the ack deadline, enqueueing duplicates. Now `answered` is the acknowledgement, `delivered` is receipt kept refreshed (delivered→answered observed), and queued/held are never deadline-flipped — only terminal `dropped` retries (bounded). Evidence: updated `test_delivered_wake_once_no_repeat_and_progress_ack`, `test_held_and_unacked_delivered_go_stale_after_ack_timeout`, E2E no-repeat assertions.
4. **Duplicate roadmap prose**: the `roadmap-check` finding now folds into the single continuation line like ready findings. Evidence: `test_empty_roadmap_reminder_once_across_turns`.

Normal changed-work wake and new-epoch wake verified unchanged (`test_epoch_fence_new_holder_gets_unchanged_condition_once`, changed-work step in the loop test). Full suite → 159 tests OK; strict OpenSpec valid. Lifecycle addition (1.4) re-verified green in the same run.

### Review correction 2 (2026-12-12, last pre-drill blocker): gated roadmap evidence

`assess` still raised `roadmap-check` for every empty queue after the stall, even when all roadmap work was owner-blocked or finished. The empty-queue wake now requires explicit architect-recorded roadmap evidence (same register pattern as 1.4, no Markdown scraping):

- Field/register: `$DEVWEFT_WATCHDOG_HOME/roadmap-evidence.json` (`ROADMAP_EVIDENCE_FILE`), shape `{"checkpoint": "<version/checkpoint id>", "eligible": ["<item id>", ...], "t": ...}`, written only by the architect; `load_roadmap_evidence()` reads it (absent/unreadable → `None`).
- Gate: `_valid_roadmap_evidence()` requires a non-empty checkpoint and a non-empty eligible id list. Absent, malformed, or an empty eligible list (roadmap complete or owner-blocked) means **no automatic empty-queue wake**; the finding is still stall-gated and names the checkpoint and eligible ids.
- Fingerprint: checkpoint identity + eligible ids are included in `_condition_fingerprint`, so the same checkpoint wakes once (persisting across turns) and a changed checkpoint/eligible set wakes afresh. `continuation` now carries `checkpoint`/`eligible`, and the continuation line names them.
- Normal queue-ready wake is preserved without evidence (finished holder + ready task still wakes immediately).

Evidence (RED first: 2 failures + 4 errors): `test_roadmap_wake_requires_explicit_checkpoint_evidence` (absent/malformed/withdrawn silent; active fires once; changed checkpoint and changed eligible set wake afresh; ready-work wake preserved), `test_roadmap_evidence_loader_reads_watchdog_home_register`, `ContinuationEndToEnd.test_empty_queue_never_wakes_without_roadmap_evidence` (no register → no send; register → one send naming `M13-01`; withdrawn → silence + record cleared). Full suite → 162 tests OK; strict OpenSpec valid.

## 2. Review and records

- [ ] 2.1 Independently review the diff and runtime evidence, update ADR-039/040, PROJECT-STATUS.md and SESSION-HANDOVER.md, then validate with openspec validate --strict.
