## 1. Fix

- [x] 1.1 Controller candidates accessor; serve passes live account state through `architectCandidates`
- [x] 1.2 An attempt that paused an account exits as `limit` (no retry consumed)
- [x] 1.3 Pause expiry resumes recovery leasing on the paused account itself

## 2. Verification

- [x] 2.1 Unit test in `controller/scheduler.test.ts` (fails before, passes after)
- [x] 2.2 F07 "no relaunch on the paused account before the reset" un-skipped and passing
