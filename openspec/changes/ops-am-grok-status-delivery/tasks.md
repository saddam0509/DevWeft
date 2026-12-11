## 1. Implementation and cutover

- [x] 1.1 Update scripts/ops/devweft_watchdog.py and test_devweft_watchdog.py for one native tertiary, agent-host recognition and verified native queued delivery. Test standby fencing, duplicate detection and rollback with isolated state.
- [ ] 1.2 Confirm CLI visibility approval, supported local conversation resume and existing account entitlement. Verify the replacement only, using the existing Agent Manager probe as prior evidence.
- [ ] 1.3 Apply the supported roster cutover with the current lease acknowledged. Preserve the old session and its inbox via stop and archive after verification. Record rollback steps.
- [ ] 1.4 Independently review and run watchdog tests and openspec validate --strict. Update ADR-040, PROJECT-STATUS.md and SESSION-HANDOVER.md with verified results.
