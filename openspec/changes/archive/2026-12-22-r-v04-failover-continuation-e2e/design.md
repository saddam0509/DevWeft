# Design

## Context

The controller already detects provider-stop lines in worker output (`src/architect/profiles.ts`), records `provider-stop-detected` events with a `disguised` flag (`src/cli/serve.ts` onOutput hook), pauses accounts until the named reset (`store.setLimitPause`), and plans architect failover to the backup with an automatic hand-back at the reset (`src/architect/failover.ts`). The leadership layer stores one fenced lease per project with `leadership.acquired` / `leadership.transferred` events and an epoch token (`src/leadership/leadership.ts`, `GET /v1/projects/:id/leadership`). What is missing is a single real-process E2E test that drives `devweft serve` loopback with a stand-in agent and asserts F02–F09 and M03 end-to-end through the event log, API and CLI `--json`.

## Decisions

### D1. Real process, loopback only

The test spawns `MAIN = packages/devweft/src/main.ts` (`devweft serve`) as a real child process with `DEVWEFT_HOME` pointing at a scratch dir, waits for `livedata.json`, then talks to the loopback API over `127.0.0.1` with the bearer token from `config/api-token`. CLI commands run via `spawnSync(process.execPath, [MAIN, ...args])` with the same home env. No network, no real provider calls, no credentials. Linux only; skipped when git is missing.

### D2. Stand-in agent on a private PATH

Like `journey-e2e.test.ts` / `limit-fallback-e2e.test.ts`, the agent is a `#!/bin/sh` script on PATH that prints `--version`, `models`, then on run writes a marker, optionally emits a provider-limit line (including a disguised purchase line), sleeps briefly if needed, commits an empty git commit, and exits 0. This makes every stop deterministic: we control exactly when the limit line appears and when the worker exits.

### D3. No product code changes

Per the task constraint, product code is not edited. Where the product lacks a behaviour the catalogue demands, the test asserts the pass criterion and marks the case `test.todo` with a named product gap (one-line reason), listed per-scenario in the report. No workaround is built into the test.

### D4. Scenarios are deterministic, no wall-clock sleeps > 5s

Every scenario uses injected reset times parsed by `parseResetTime` (local clock forms like `resets 3:45pm`, `resets in 2h`, epoch offsets), so pause lengths are bounded by the injected clock difference, never real elapsed time. Any wait uses `waitFor` with a deadline and short polls. No test sleeps more than 5s of real time.

### D5. Assert through event log / API / CLI `--json`

- Events: `GET /v1/events` via `LoopbackClient.followEvents` (same helper pattern as `logs.ts` `readEventsOnce` / cli.test.ts) and `logs --events --json` one-shot.
- Leadership: `GET /v1/projects/:id/leadership` (holder, token, epoch, history newest-first) and `leader show --json`.
- Account status: `account status --id ... --json` and `GET /v1/accounts/:id`.
- Tasks: `task list --project ... --json` and `GET /v1/tasks`.
- Architect view: `architect status --json`.

## Platform differences

- Linux: `chmodSync` on the stand-in agent script; full path.
- macOS / Windows: same code, but the test skips (`skip: process.platform !== 'linux || gitMissing`) because it relies on `git` commits in the stand-in agent and on `livedata.json` loopback.

## Risks / Trade-offs

- A stand-in agent cannot reproduce a real agent's exact limit wording; the test controls the line precisely so detection is deterministic, but real-wording coverage lives in `architect/profiles.test.ts`.
- The controller may not yet implement every F-scenario (e.g. reset auto-clear, no-probe-before-reset, split-brain fencing). Each such case is marked `test.todo` with a named gap instead of asserting product behaviour that does not exist yet.

## Open Questions

- None blocking.

## Migration Plan

No schema change, no data migration. The test only reads and asserts existing stores/events.
