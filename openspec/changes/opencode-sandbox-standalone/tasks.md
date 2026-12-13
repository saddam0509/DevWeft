## 1. Keep OpenCode inside the sandbox

- [x] 1.1 Test: the OpenCode argument list includes `--standalone` (it failed before the fix)
- [x] 1.2 Real-bubblewrap test: a planted `service.json` is unreadable inside L1, the state folder stays writable, and the host file is unchanged. It failed before the fix with `SERVICE-LEAKED`.
- [x] 1.3 Pass `--standalone`; add `maskedHomeFiles` and the fail-closed mask binds
- [ ] 1.4 Re-run the real OpenCode end-to-end run on the rebuilt binary and record the evidence
