## Why

The 2026-12-18 production-readiness review (`docs/research/evidence/production-readiness-2026-12-18/REPORT.md`) found release blockers that a real user hits before any owner-gated release work:

1. **Token creation race (F1):** `requireBearerToken` unlinked the token file after `EEXIST`, so the loser of a first-run race deleted the winner's token; every later client then failed with 401 or "could not be created".
2. **Discovered agents seeded at L1 on L0-only hosts (F7 root cause):** `serve` seeded every discovered agent (`opencode`, `claude-code`, `codex`, …) with `sandboxLevel: 'L1'` even when bubblewrap/L1 is unavailable. Dispatch stamps `max(agent level, floor)`, so the documented fake-runner path (and all real workers on Windows/L0 Linux) failed closed with `sandbox-unavailable` and never ran; the two `project-e2e` tests timed out for this reason.
3. **Test host-state dependence (F5/F7):** the lifecycle stop-seam fixture assumed host capacity ≥ 2 and could leak a dispatcher on failure; CLI tests needed ambient Git identity; the watchdog refusal record was overwritten by `notify-suppressed`.
4. **Gate and docs drift (F4/F8):** `npm run lint` failed with 50 errors; README/guides claimed learning was not implemented and `task plan` examples omitted the required `--change` flag; three implemented OpenSpec changes were unticked.

## What Changes

- **`packages/devweft/src/api/token.ts`**: on `EEXIST`, never unlink; read the winner's token with bounded retries and tighten mode; add a multi-process concurrency test in `token.test.ts`.
- **`packages/devweft/src/cli/serve.ts`**: seed discovered agents at the host-available sandbox level (L1 when available, otherwise the serve-selected L0 / injected level). No fail-closed downgrade at dispatch: explicit agent levels above the host still refuse.
- **Watchdog (`scripts/ops/devweft_watchdog.py`)** and its unit suite: `notify-suppressed` no longer overwrites a primary refusal (`probe-ack-before-reset`, `probe-gated`) in `last_refusal`.
- **Tests**: deterministic device probe and `--change`-free lifecycle fixtures in `serve-lifecycle.test.ts`, dispatcher shutdown in `finally` (no hang after failure); lint clean-up in TUI/test files (no behaviour change).
- **Docs**: README learning/companions status corrected to the source build; `task plan` examples include `--change demo` in README, FIRST-10-MINUTES, MANUAL-TEST-GUIDE and the website HowItWorks command; tick and archive the three implemented changes (`tui-lifecycle-commands`, `cli-task-lifecycle-subcommands`, `gap-analysis-uncommitted`).

## Capabilities

- `client-api` ADDED: bearer token creation is race-safe.
- `setup-discovery` MODIFIED: discovered agents seed at the host-available sandbox level.
- `cli`, `tui`, `website`, `worker-execution` unchanged (the three ticked changes already specified them).

## Impact

- **Code:** `api/token.ts`, `cli/serve.ts`, `scripts/ops/devweft_watchdog.py`, lint-only test/TUI cleanups, docs.
- **Dependencies:** none.
- **Tests:** new token race test; watchdog suite 292; existing e2e tests now exercise the discovered-agent level fix.
- **Security:** fail-closed behaviour is unchanged. An agent explicitly declared at L1 still refuses on an L0-only host; only discovery's default reflects the host level that `serve` already selected and prints.

## Traceability

- **PRD:** DW-003 (local UI/CLI), DW-005 (agent discovery), DW-022 (local API security).
- **ADRs:** ADR-018 (loopback API), ADR-021 (eligibility), ADR-022 (worker isolation), ADR-041/042 (discovered agents).
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** local API admission; release scenario 8 (fake-runner path).

## Owner approval required

None (no dependency, ADR change, install or spend). Worker-network default (F2), backup/restore (F3), release/signing (F9) and event retention (F11) remain separate owner decisions and are not changed here.
