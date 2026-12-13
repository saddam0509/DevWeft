## 1. Agents receive their task contract

- [x] 1.1 Dispatch test: the prompt carries the objective, acceptance criteria, scope-out and `task_complete` (it failed before the fix: empty prompt)
- [x] 1.2 `buildTaskPrompt` with a unit test (empty fields omitted, length cap)
- [x] 1.3 `serve` passes the prompt; check 2130/0
- [ ] 1.4 Concurrent real re-run: every agent implements its own contract
