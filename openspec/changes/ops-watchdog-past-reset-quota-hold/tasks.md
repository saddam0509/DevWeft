# Tasks: ops-watchdog-past-reset-quota-hold

## 1. Past-reset quota overlay

- [x] **1.1** Change `_quota_overlay_should_block` in `scripts/ops/devweft_watchdog.py` so `reset_ts <= now` returns False (future reset still True; verified_ts ≥ reset still False). Verify: unit test `PastResetDoesNotOverlay` in `scripts/ops/test_devweft_watchdog.py` green; future-reset case still overlays.
- [x] **1.2** Add regression: durable evidence with past `reset_ts`, no `verified_ts`, no new banner → classification path does not force `quota` from overlay alone. Verify: targeted unittest green.

## 2. Hold fences voluntary handback

- [x] **2.1** In `plan_lease`, evaluate `_hold_active` immediately after frozen/paused/no-lease early returns and before ordered-recovery handback; return `[{kind: "nothing", "reason": "hold"}]`. Verify: fixture with verified primary + active hold emits no handback-* actions.
- [x] **2.2** Confirm involuntary failover also remains blocked under hold (existing or new test). Verify: unittest green.

## 3. Hold cancels pending handback

- [x] **3.1** Extend `lease hold` mutate in `cmd_lease` / hold path to clear `handback-pending` → `active`, clear target/ready/`handback_requested`, keep `hold_until` + reason; record history. Verify: CLI fixture or mutate-unit test green.
- [x] **3.2** Re-run hold against a synthetic handback-pending lease in tests. Verify: state active, targets null, hold_until set.

## 4. Validate and status

- [x] **4.1** `python3 -m unittest test_devweft_watchdog` from `scripts/ops` (full suite green).
- [x] **4.2** `openspec validate ops-watchdog-past-reset-quota-hold --strict` clean.
- [x] **4.3** Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` with the change id, evidence, and deploy note (watchdog restart after merge).
