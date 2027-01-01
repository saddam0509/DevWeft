## 1. Implementation
- [ ] 1.1 Tested range `>=2.4.0 <2.8.0`; layout chosen from the probed version (2.7+ → file + `OPENCODE_CONFIG`; older → `OPENCODE_CONFIG_CONTENT`).
- [ ] 1.2 2.7 config builder: `mcp.servers.devweft` with `{env:…}` values; provider blocks translated to `providers` (`package`, `settings`), literal keys moved to worker env vars; private file (mode 600) outside the work tree, bound read-only at L1, removed on exit.
- [ ] 1.3 Tests: builder output for both layouts, no secret in the file, range accepts 2.7.x.

## 2. Verification
- [ ] 2.1 Live: OpenCode 2.7.0 worker on a disposable project reaches `task_complete` and the acceptance gate runs (including a long check).

## 3. Docs
- [ ] 3.1 Website + wiki: supported OpenCode versions.
