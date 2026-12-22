## Why

On 2026-12-22 three workers (R-V02, R-V04, R-V05) went `errored` on a provider capacity error: OmniRoute's `coding-free-fallback` combo had every target locked out except a Groq model whose free tier rejects requests over 7,000 tokens (HTTP 413), and the OpenCode `model-failover` plugin did not rescue them. The watchdog counted each as a recovery attempt, so one transient provider outage used up R-V02's two recoveries. Owner decisions 2026-12-22: treat provider errors as transient ("do what is best"); workers may run on the free fallbacks (FreeLLMAPI, DSH, OpenCode's own free models).

## What Changes

- An errored worker whose screen ends in a provider capacity error (413/429, "Request too large", "All models failed", rate limit, quota) is not reported as `worker-failed` and does not consume a recovery. The watchdog sends it one continue nudge per 10 minutes for at most one hour; then normal recovery applies.
- The runtime model check also accepts any OpenCode footer label ending in "(Free)", alongside the existing approved fallback labels. The spawn check stays strict.
- Outside the repository (owner-approved, recorded here): the `model-failover` plugin now handles `session.compaction.failed` and `session.step.failed`, records each session's model on every request, restores a rescued session to its own model only after the cooldown, and adds OpenCode free models to its chain; cooldown raised to 10 minutes.

## Impact

- `scripts/ops/devweft_watchdog.py`, `scripts/ops/test_devweft_watchdog.py`; spec `development-architect-lease`. Traces ADR-039, ADR-040, WORKER-PROCEDURE Recovery, R-N17.
