## 1. Implementation

- [x] 1.1 `provider_error_waits()`: detect, nudge, expire; called before `assess()`
- [x] 1.2 `assess()`: skip `worker-failed` for a session in an unexpired provider wait
- [x] 1.3 Runtime model check accepts "(Free)" labels
- [x] 1.4 Tests: suppression and expiry, nudge interval, non-provider errors, free label; suite green
- [x] 1.5 Plugin fix (outside repo) verified with a stub OpenCode: compaction 413 → freellmapi/auto, then DSH
