## Approach

Follow the `failover-continuation-e2e` pattern: temporary `DEVWEFT_HOME`, stand-in `opencode` on PATH, real `devweft serve` (Store port and restart reconciliation, ADR-017).

- The stand-in commits and calls `task_complete` through `$DEVWEFT_MCP_SERVER`.
- A dependency is satisfied only by a passed review, so the test acts as reviewer after each worker exits. It never resumes, retries or relaunches a task.
- Order and overlap come from controller events only; sandboxed workers have a private `/tmp` and home.
- G02 fills both worker slots before planning the task to hold, so `task hold` sees it `ready` without a race.
- G03 pairs each `attempt-launched` with the `attempt-exited` or `attempt-interrupted` of the same token.

## Platform

Linux only (L1 sandbox, SIGTERM, process identity). Skipped on macOS and Windows.

## Open questions

A worker process can outlive its `task_complete`; its slot is free from that moment, so more than `maxWorkers` processes can exist briefly.
