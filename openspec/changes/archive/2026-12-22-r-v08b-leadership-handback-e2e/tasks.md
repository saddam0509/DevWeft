# Tasks

## 1. Acceptance tests

- [x] 1.1 F02: stop moves leadership primary to deputy with a higher fencing token (`leadership.transferred` + `leader show --json`)
- [x] 1.2 F05: pause clears at the reset; no reclaim inside the hold; handback by `succession` after it; no primary launch before reset
- [x] 1.3 M03: ordered trail stop, transfer, handback; the task resumes on the deputy and reaches `awaiting-review`
- [x] 1.4 Record the dispatch-owner bug, fix it in serve.ts dispatch, and run its test (fails without the fix)

## 2. Verification

- [x] 2.1 Each assertion broken once (no deputy runner, no reset, hold 1 s, hold 300 s) and seen to fail
- [x] 2.2 Three isolated runs, typecheck, boundaries, `openspec validate --strict`
