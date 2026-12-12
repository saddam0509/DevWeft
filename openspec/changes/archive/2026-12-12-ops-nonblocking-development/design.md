## Context

The watchdog already observes ready and claimed work, screen activity and agent liveness. Queue eligibility comes from Agent Manager. It cannot infer an owner decision from idle status or infer roadmap completion from an empty queue.

## Decisions

Reuse assess and supported Manager session, task and message operations. Combine actual process and activity evidence with reported terminal state. Classify explicit question or approval evidence when available and report ambiguous dialogs for architect inspection. Recover task association only from explicit assignment evidence. Preserve each dependency and claim. Surface completed and ready work independently of blocked tasks.

Track actionable findings by task, session, blocker identity and epoch, with durable acknowledgements for unchanged blockers across transfer. Reconcile queued, held, delivered and terminal failure using message-status. Use bounded backoff and avoid duplicate sends while an existing message is pending. Route alerts only to the acknowledged current holder. Do not answer dialogs or alter claims automatically.

Record owner-only questions and resume instructions in OWNER-ACTIONS. An empty queue triggers an architect roadmap check, not automatic task creation. Simulate dependencies, handover and restart using isolated state. Verify real dialog and delivery behaviour using a disposable Manager session on Ubuntu without paid calls. Other operating systems retain the existing observation limits.
