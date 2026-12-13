## 1. Lease renewal for live attempts

- [x] 1.1 Test: with a 60 s lease and an active worker, 120 s of ticks leave the task `running`, with no `lease-expiry` and one launch. It fails before the fix: the task is re-leased.
- [x] 1.2 Renew each live, unstalled attempt's lease on every dispatcher tick, before `controller.tick()`
- [ ] 1.3 Re-run the real OpenCode end-to-end run on the rebuilt binary and record the evidence
