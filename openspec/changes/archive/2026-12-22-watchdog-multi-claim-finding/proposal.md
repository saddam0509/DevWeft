## Why

On 2026-12-22 worker `impl-r-v04-failover-e2e` held three IMPL claims (its own plus R-V01 and R-V03, most likely from a `claim` without a task id). The two extra tasks sat `in_progress` under a dead-end owner, so dispatch never launched them, and nothing reported it: the watchdog keys held tasks by owner, so a second claim was invisible. Owner request 2026-12-22: add a check.

## What Changes

- New report-only finding `multi-claim`: a non-architect session holding more than one non-REVIEW task is reported to the lease holder once per (session, task set). The watchdog never claims, releases or finishes tasks.

## Impact

- `scripts/ops/devweft_watchdog.py` (`assess`), `scripts/ops/test_devweft_watchdog.py`.
- Spec `development-architect-lease`. Traces ADR-039, WORKER-PROCEDURE step 2, MM-05/MM-07.
