## Decision
Parallelism is a scheduler fact, so prove it from scheduler evidence: max(first `attempt-launched` of t1, t2) < min(first `attempt-exited`). The stand-in sleeps 2 s so overlap does not depend on scheduler timing luck. Verified the assertion fails with `maxWorkers: 1` (sequential) and passes 3/3 with `maxWorkers: 2`.
