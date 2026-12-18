# Tasks: release-readiness-fixes

## 1. Token creation race (F1)

- [x] 1.1 `packages/devweft/src/api/token.ts`: never unlink on `EEXIST`; read the winner's token with bounded retries; keep `0600`; remove `unlinkSync`.
- [x] 1.2 `packages/devweft/src/api/token.test.ts`: multi-process concurrency test (6 creators, one token, file survives, mode `0600`).

## 2. Discovered agent sandbox level (F7 root cause)

- [x] 2.1 `packages/devweft/src/cli/serve.ts`: compute the host-available seed level (L1 if available, else L0 / injected level) and seed discovered agents with it.
- [x] 2.2 Re-run the two `packages/devweft/src/cli/project-e2e.test.ts` real-serve dispatch tests on this L0 host; live run reached `awaiting-review` with a real worker process at L0.

## 3. Watchdog refusal record (F6)

- [x] 3.1 `scripts/ops/devweft_watchdog.py`: `_record_quota_refusal` keeps a primary `last_refusal` (`probe-ack-before-reset`, `probe-gated`) when the later reason is `notify-suppressed`; the suppression is still logged.
- [x] 3.2 `python3 -m unittest scripts.ops.test_devweft_watchdog` → 292 tests, OK.

## 4. Gate and test hygiene (F4/F5/F7)

- [x] 4.1 `packages/devweft/src/cli/serve-lifecycle.test.ts`: deterministic `deviceProbe`, remove leftover `seed` occupant, shut the dispatcher down in `finally`.
- [x] 4.2 Lint clean-up in `tui/app.ts`, `tui/model.ts`, TUI tests, `projectfiles`, `knowledge`, `mcp` tests; remove the unreachable duplicate `search-open`/`search-set` switch cases.
- [x] 4.3 `npm run lint` → 0 errors; `npm run typecheck` → exit 0; `node --test packages/devweft/src/cli/serve-lifecycle.test.ts` → 6/6; token tests → 4/4.
- [x] 4.4 `packages/devweft/src/cli/cli.test.ts`: repo-local + child-env Git identity, so live-serve tests run without host Git config (targeted 5/5 pass).

## 5. Docs and OpenSpec sync (F8)

- [x] 5.1 README: learning and design-companion status matches the source build; remove the stale "planned/not yet available" claims; fix the roadmap checklist.
- [x] 5.2 Add the required `--change demo` flag to `task plan` examples in README, `docs/operations/FIRST-10-MINUTES.md`, `docs/operations/MANUAL-TEST-GUIDE.md` and `packages/website/src/pages/HowItWorks.tsx`.
- [x] 5.3 Tick the implemented tasks in `tui-lifecycle-commands`, `cli-task-lifecycle-subcommands` and `gap-analysis-uncommitted`; archive them after validation.
- [x] 5.4 Update `PROJECT-STATUS.md`, `SESSION-HANDOVER.md` and the review report/evidence with the fixes and the live run.
