## 1. Implementation

- [x] 1.1 `_handle_model_mismatch`: spawn phase with no earlier mismatch re-queues the entry once and notifies "retrying"; otherwise escalate as before
- [x] 1.2 Tests: first spawn mismatch re-queues; second escalates; runtime mismatch still escalates; unobservable spawn label retries once

## 2. Verification

- [x] 2.1 `python3 -m unittest scripts/ops/test_devweft_watchdog.py` green
- [x] 2.2 `openspec validate watchdog-spawn-mismatch-retry --strict`
