# Tasks

- [x] 1.1 Test (RED): working primary with quota history, passed reset, no new banner — planner admits exactly one bounded `probe-primary`; delivered via queued `send` (via=`send`, never `type`)
- [x] 1.2 Test (RED): working primary showing a NEW banner signature is not verified/handed back
- [x] 1.3 Test (RED): probe bounds — no second probe inside `probe_interval_s`, none over per-epoch budget, none before a known future reset
- [x] 1.4 Implement `_bounded_probe` working admission + queued-only probe delivery for working targets (scripts/ops/devweft_watchdog.py)
- [x] 1.5 Implement sustained-working verification in `check()` (durable working-run start, `verified_ts` on ≥`handback_stable_s` with no new banner / no later failure)
- [x] 1.6 End-to-end fixture test: owner-woken working primary goes probe → ack → verified → handback-pending/handback; brief-working variant stays `quota`
- [x] 1.7 Full suite green: `cd scripts/ops && python3 -m unittest test_devweft_watchdog` — 219 tests OK (212 baseline + 7 new)
- [x] 1.8 `openspec validate ops-watchdog-working-primary-recovery --strict` passes with zero warnings
