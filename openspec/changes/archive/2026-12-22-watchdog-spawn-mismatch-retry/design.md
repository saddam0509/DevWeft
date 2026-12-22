## Decisions

- **Retry budget = 1, spawn phase only.** A spawn mismatch happens before the worker can claim the task (the claim is the worker's first instruction and the footer is verified within the bounded wait), so re-queueing cannot strand a claim. A runtime mismatch may follow a claim, so it keeps the fail-closed escalation.
- **Mechanism:** set the entry `state` back to `queued`; the existing fresh-launch path applies every gate and spawns with the standard prompt. `model_mismatches` still increments, so the existing recovery-limit checks keep counting it.
- **Unobservable label** at spawn is treated like any spawn mismatch (one retry), since the same OpenCode startup fault produces it.
- **Notices:** retry → one message naming the retry; second mismatch → the existing escalation message. Fail closed is preserved: a wrong-model session never does work.
