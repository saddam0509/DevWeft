## 1. Watchdog and verification

- [ ] 1.1 In scripts/ops/devweft_watchdog.py, implement ordered candidate selection and bounded quota and session recovery evidence. Test stale quota, reset and ambiguous status with a fake clock in test_devweft_watchdog.py.
- [ ] 1.2 In the planner and transition writer, fence automatic handback with explicit readiness and fresh target validation. Test both backup routes, changed target, dirty tree and stale epoch.
- [ ] 1.3 In Agent Manager delivery and lease reconciliation, handle undelivered activation, acknowledgement expiry, notification deduplication and all-unavailable recovery. Test restart and transfer limits with isolated state.
- [ ] 1.4 Independently review, run watchdog unittest and an isolated runtime drill, and validate this change with openspec validate --strict.
- [ ] 1.5 Update ADR-040, PROJECT-STATUS.md and SESSION-HANDOVER.md after independent verification.
