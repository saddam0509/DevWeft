# Design

## Setup

- `allowedRunners`: `anthropic/claude-haiku-4-5` (primary) and `openai/gpt-5-mini` (deputy); reviewed overlay `chmod 0600`; accounts `claude-main` (anthropic) and `codex-main` (openai), both signed in.
- Leadership: `POST /v1/projects/alpha/leadership {candidateIds:[primary, deputy], minHoldMs: 35000}` through `LoopbackClient` (the CLI `leader set` sends candidates only; the hold rides on the same human-gated route).
- Limit line: `You've hit your session limit · Resets in 0h0m15s` (countdown form accepted by `parseResetTime`).
- Stand-in mode `once`: the task's first launch prints the limit line (marker file in the persistent task checkout); later launches commit and call the real MCP `task_complete`.
- A handover point is any scheduler reconcile tick: `reconcileLeadership` transfers with reason `succession` once `now - acquiredAt >= minHoldMs` and the earlier named candidate is eligible.

## Evidence

Only `logs --events --json`, `leader show --json`, `account status --json` and `task status --json`; workers are sandboxed with a private /tmp and home.

## Product bug found (test.skip)

`packages/devweft/src/cli/serve.ts:818`: `byKey` is keyed `provider/model`, but `lease.owner` is account-qualified (`openai/gpt-5-mini/codex-main`), so `byKey.get(lease.owner)` misses and falls back to `candidatesAtDispatch[0]`, the paused primary. The retry leased to the deputy (`attempt-launched owner=openai/...`) runs `opencode --model anthropic/claude-haiku-4-5`, re-hits the limit (three `provider-stop-detected` for one task) and the task ends `failed` with `retries-exhausted`. Mode `model` of the stand-in reproduces it.

## Limits

- The hold and reset are wall-clock (about 50 s per test); the controller has no clock injection for `serve`.
- "Unlisted eligible candidates follow named ones" (`evaluateCandidates`), so the no-deputy break removes the deputy runner, not just its candidate id.

## Fix (architect, 2026-12-22)
`serve.ts` dispatch now resolves the launch candidate by the account-qualified lease owner (`provider/model/account`, as controller `ownerFor`) before the `provider/model` fallback. The formerly skipped test fails without the fix ("task t1 reaches the review queue (status failed)") and passes with it.
