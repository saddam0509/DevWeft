## Context

The tests follow `failover-continuation-e2e.test.ts`. Workers are sandboxed, so evidence comes from the event log, CLI `--json` and git.

## Decisions

- The reset time is the next whole local minute about two minutes ahead, so no timezone offset is assumed.
- The F07 stand-in commits once; a later launch that sees the commit adds `RESUMED` on top, which proves neither loss nor duplication.
- F08 pairs a Claude leader with an OpenAI backup, so the Claude pause forces a transfer while concurrent `leader set` processes write.

## Risks / Trade-offs

- The tests found a product bug: a limit pause recorded at run time did not reach the scheduler candidates (`cli/serve.ts` `schedulerCandidates`), so the paused account was relaunched and retries were consumed. Change `runtime-limit-pause-respected` fixes it; the waiting test is no longer skipped. The first F07 test now waits for the real reset (about two minutes) before the retry.
