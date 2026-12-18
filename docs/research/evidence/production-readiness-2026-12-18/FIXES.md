# Production-readiness fixes and live run — 2026-12-18

Follow-up to [REPORT.md](REPORT.md). Work was done on `freebuff/fae827f00fdd7c6d77e7c4dd` at base `1320cf91`; nothing was committed or pushed.

## OpenSpec

- New change `openspec/changes/release-readiness-fixes/` (proposal, design-free delta specs for `client-api` and `setup-discovery`, tasks) — `openspec validate release-readiness-fixes --strict` valid.
- `tui-lifecycle-commands`, `cli-task-lifecycle-subcommands`, `gap-analysis-uncommitted` were already implemented in `bb1e00aa`; their tasks are now ticked with evidence and the changes are archived (`2026-12-18-*`). `openspec validate --all --strict` → 63 passed, 0 failed.

## Findings fixed

| Finding | Change | Evidence |
| --- | --- | --- |
| F1 token race | `api/token.ts` no longer unlinks on `EEXIST`; bounded read-back retries; mode stays `0600` | `api/token.test.ts` 4/4, including a 6-process race test (one token, file survives) |
| F4 lint red | Removed unused imports/vars, unsafe optional chains, duplicate dead `search-open`/`search-set` cases | `npm run lint` → 0 warnings, 0 errors on 763 files |
| F5 lifecycle tests fail/hang | `serve-lifecycle.test.ts`: deterministic `deviceProbe` (host RAM gave capacity 1 and the leftover `seed` task held the only slot), dispatcher shutdown in `finally` | `node --test packages/devweft/src/cli/serve-lifecycle.test.ts` → 6/6 in ~2.7 s |
| F6 watchdog refusal overwritten | `_record_quota_refusal` keeps a primary `last_refusal` when a later `notify-suppressed` is recorded; suppression still logged | `python3 -m unittest scripts.ops.test_devweft_watchdog` → 292 tests, OK |
| F7 root cause of E2E dispatch failures | `serve.ts` seeded every discovered agent at `L1` even on L0-only hosts; dispatch uses `max(agent level, floor)` and failed closed `sandbox-unavailable`. Discovery now seeds at the host-available level (L1 when available, else serve-selected/injected L0). Explicit higher agent levels still refuse. | Live run below reached a real worker at L0; root cause reproduced in a scratch home before the fix (`attempt-exited reason sandbox-unavailable`) |
| F8 docs/OpenSpec drift | README learning/companions status matches the source build; `task plan` examples include the required `--change demo` in README, FIRST-10-MINUTES, MANUAL-TEST-GUIDE and website HowItWorks; three changes ticked and archived | `openspec validate --all --strict`; `website:test` re-run |

## Check results after the fixes

- `npm run lint` → 0 warnings, 0 errors (763 files); `npm run typecheck` → exit 0.
- Targeted: `serve-lifecycle.test.ts`, `tui-lifecycle.test.ts`, `task-lifecycle.test.ts`, `token.test.ts` → 41/41 pass; watchdog `unittest` → 292 OK; `project-e2e.test.ts` dispatch tests → 1/1 + 1/1 pass (they failed before the discovered-level fix); `serve-missions-dir.test.ts` R-P02ad pair → 2/2 pass after the intermediate `dispatchOpts` type fix.
- `npm run website:test` → 191 pass / 0 fail / 2 skipped; `npm run web:build` → ok; `openspec validate --all --strict` → 63/63.
- Full `npm run check` run that overlapped the edits: 3874 tests, 3817 pass, 11 fail, 46 skipped. Of the 11 failures, 4 (the two `project-e2e` tests and the two R-P02ad mission-pack tests) were caused by running mid-edit code and pass on the targeted re-run above. The other 7 are container limits and not related to these changes: L1/plugin sandbox tests need `bwrap` (absent), and the L0 process-group stop tests report `grandchild survived stop` in this container. A clean full-suite run on a host with bubblewrap is still required.

Also fixed for F7: `cli.test.ts` sets a repo-local and child-env Git identity, so it no longer needs the host's global Git config (`seedTestProject` was failing with `Committer identity unknown` without it). The 5 live-serve/log tests pass in a targeted run (5/5); a whole-file run exceeded a 200 s timeout in this container because several tests take 8–20 s each, and the earlier full check had no `cli.test.ts` failures. `logs -f` timing was not changed.

Not changed: F2 worker network default (security design decision tied to real agents needing provider egress), F3 backup/restore, F9 release/signing, F10 secret-scan skips, F11 event index/retention, F12 platform CI.

## Live run (source build, loopback)

Environment: Linux container, 2 CPUs, 4 GB RAM, no `bwrap` (L0 only), no agent CLIs or model keys on PATH.

- Scratch home `/tmp/devweft-live`; repo `/tmp/devweft-live/repo` (`main` with one README commit); reviewed overlay with `local/fake-runner` and `backup/fake-runner` (zero cost, local); `allowedRunners` both.
- Workers: a local Node worker at `/tmp/devweft-live/bin/opencode` answers `--version`/`models`, is discovered by `serve` as the `opencode` agent, writes a module + node:test file in the task checkout, runs the test, commits on the task branch, then calls `task_complete` over the attempt Unix socket with the capability from `DEVWEFT_ATTEMPT_*`. It was also registered as custom-cli agent `local-worker` at `sandboxLevel: "L0"` (the discovered `opencode` row was seeded before the fix at L1).
- `serve --port 3000` printed `sandbox L0 (reduced isolation)`; `project add demo`; three tasks planned with `--change demo-app` (`t1` note normalizer, `t2` tag parser, `t3` summary helper).
- First launches failed with `sandbox-unavailable` because the seeded `opencode` row was L1 (recorded as the F7 root cause). After registering the L0 agent and adding a second provider entry, tasks 1–3 each ran once on attempt 2 as `backup/fake-runner`: `leased → running → awaiting-review`, `review-queued`, `attempt-exited code 0 reason completed`. Worker commits exist on `task/t1-t1`, `task/t2-t2`, `task/t3-t3` in the checkouts; `main` is unchanged.
- `devweft task review t1` → `t1 reviewed` (`review-recorded verdict pass`). The TUI (PTY capture at 80×24) showed `Project demo`, `Review 2`, `Done 1`, `Pass 1/1`, and the live timeline `t1 awaiting-review → reviewed (cli)`.
- Agent capacity on this host is 1 worker (`maxWorkers` 2, free RAM below the 2-worker budget), so the three workers ran one after another, not in parallel.

## Web UI verification limit

The Web UI could not be opened in the chat browser: the browser blocks `127.0.0.1`/`localhost` (`ERR_BLOCKED_BY_ADMINISTRATOR`), and the loopback-only server rejects the preview hostname (`Host` check → 421). Playwright has no installed browser binary in this VM. The same API the Web UI calls (`GET /v1/tasks?project=demo`, authenticated with the local bearer token) returned the same states the TUI showed (`t1 reviewed`, `t2`/`t3 awaiting-review`); the Web UI itself was not visually verified in this run.
