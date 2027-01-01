# Live E2E: acceptance gate with an OpenCode 2.7.0 worker (2027-01-02)

- Machine: Ubuntu, OpenCode `@opencode/cli` 2.7.0, L1 bubblewrap sandbox.
- DevWeft: source of branch `task/opencode-2-7` (commit 04027e81) on top of `dev` 546619f5; own scratch `DEVWEFT_HOME`, own controller on a random loopback port (stopped by PID afterwards).
- Route: only `omniroute/coding-free-fallback` (owner's OpenCode sign-in; no OpenCode, OmniRoute or DSH config changed). Scratch overlay `trainsOnPrompts: false` (unverified claim, scratch only).
- Project: disposable git repo (`math.js` `add`, `math.test.js`).
- Confirmed checks: `test` = `node --test`; `build` = a 90 s `node -e setTimeout(...)` (long-check probe); time limit 300 s; AI review on.

## Task e1 "Add sub to math.js"
- running → awaiting-review, attempt 1, no retries.
- The worker called `task_complete` (DevWeft MCP tools reached through the 2.7 `OPENCODE_CONFIG` file); the gate recorded run 1: passed, level L1; `test` passed in 84 ms; `build` passed in 90 117 ms. No MCP tool-call timeout (OpenCode 2.7 documents a 12 h execution default).
- Diff: `exports.sub = (a, b) => a - b;` and `test('sub', ...)`, matching the acceptance criteria.
- AI review: `failed`, model `omniroute/coding-free-fallback`, reason: the DevWeft router answered 503 "No free model is available" (no router source connected in the scratch home). Recorded on the run; the task still reached review, as designed.

## Before the fix (same machine)
OpenCode 2.7.0 ignored `OPENCODE_CONFIG_CONTENT` for MCP servers in both layouts and the old `mcp.<name>` layout from a file; DevWeft refused 2.7.0 as outside its tested range. Probe table in `openspec/changes/opencode-2-7-support/design.md`.

## Not covered
Provider blocks (`devweft/*` router workers, overlay providers) loading from the 2.7 file; the web UI pages (no browser available this session).
