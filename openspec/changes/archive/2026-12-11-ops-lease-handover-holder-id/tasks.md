## 1. Fix cooperative lease handover

- [x] 1.1 Add session resolution helper and rewrite `lease handover` in `scripts/ops/devweft_watchdog.py` (real holder ID, eligibility, safe-checkpoint, activation/standby). Verify: isolated HOME reproduction no longer yields `holder is None`.
- [x] 1.2 Extend `scripts/ops/test_devweft_watchdog.py` for success, invalid target, duplicate live sessions, unsafe checkpoint, non-holder, and unacked epoch. Verify: `python3 -m unittest scripts.ops.test_devweft_watchdog` — 66/66 OK.
- [x] 1.3 `openspec validate ops-lease-handover-holder-id --strict`; update PROJECT-STATUS / SESSION-HANDOVER briefly; commit and push on `docs/foundation`.
- [x] 1.4 After green tests and push: run corrected `lease handover --to architect-backup` from holder `2cdb5708`; confirm Codex `4a0d0f77` receives activation and `lease ack` for the new epoch. Verify: `lease show` holder=`4a0d0f77`, Codex ack.
