## Context

The planner currently gates handback on the primary only and can accept a request flag as readiness. The no-architect state short-circuits planning. Cooperative handover already resolves a unique live session ID and checks the Git and queue checkpoint.

## Decisions

Select eligible targets by configured priority and session incarnation. A bounded post-reset probe needs positive evidence of recovery and a fresh liveness observation. An old quota banner and an idle classification cannot serve as recovery evidence. Keep unknown status conservative. Track probe budget and delivery state per target and epoch.

Store handback readiness against the source epoch and target. Check explicit readiness, a clean tree, no incomplete Git operation, no holder REVIEW claims and current target availability before the locked transition. Invalidate readiness when the target changes. Preserve unavailable-holder failover without requiring a response from that holder. Use the existing acknowledgement window and transfer limit for recovery and terminal delivery failures. Deduplicate sends across watchdog restarts.

Keep the Python standard library, state directory and supervised loop. Test transitions with fake clocks, Agent Manager and Git. Runtime drill uses isolated state and disposable sessions on Ubuntu. macOS and Windows live supervision are outside this drill.
