## Constraints

ADR-017 gives one controller process write authority and one durable store. ADR-018 keeps the normal client API on loopback with central admission. ADR-038 puts execution behind `ExecutionBackend`; ADR-022 keeps worker filesystem, process and network controls. The M1-10 MCP stdio executable currently opens the same controller database outside the controller process. Closing the race in that executable alone would keep two writer processes and does not meet ADR-017.

## Startup and dispatch

1. Before dispatch, read durable lease and attempt evidence using Store and reconciliation ports. Record process identity using an attempt-bound identity or verified process birth identity. A numeric PID alone cannot prove a match after restart.
2. For an attempt confirmed gone, release the exact old lease and transition the task to `ready` with an interruption event in a single transaction. Preserve the checkout and latest checkpoint. Repeated startup must not repeat the interruption or create a second active attempt. A later scheduler acquisition produces the next fencing token.
3. For live or ambiguous attempts, prevent overlapping use of their checkout. Use the process backend's supported supervision facilities to stop or retain verified live work under policy. Surface ambiguous identity for reconciliation and leave that checkout blocked until safe recovery is possible. A legacy record with no provable identity follows this rule.
4. Dispatch through the existing eligibility and capacity checks, with fail-closed pricing and account policy. Use the checkout and execution ports for process launch and collect exit results against the actual lease. Failed launch, timeout, cleanup and cancellation must leave an actionable task state and event. Preserve checkpointed work and independent review.

## Worker IPC

Keep stdio MCP for the worker-facing interface. Have that child forward the named task tools to a controller-owned, attempt-scoped local endpoint. Bind the authorization to task, owner, lease and allowed operations. The client proves possession of a per-attempt capability in addition to using the fencing value. Do not send the host DB path, a controller admin credential or any elevated network access to workers.

Prefer an existing local transport if its scope can be proven using the current admission and platform policy. A private local socket with a per-attempt capability is a candidate for Linux and macOS. Windows named-pipe parity and permissions must be made explicit. The architect must settle the transport and prove the worker sandbox can reach it without broader privileges before approving implementation. The public API's existing Host, Origin, bearer and scope rules still apply to any API route.

The controller performs fencing validation and the protected mutation in the same transaction. Expired, replaced, wrong-owner and revoked attempts cannot mutate task or checkpoint state. Count and report stale refusals according to the living recovery spec. Keep tokens out of Git and logs. Leased attempts that have no usable endpoint remain safe and recoverable.

## Verification

Use deterministic fixture runners, local temporary data roots and existing Node tests. Exercise controller death, restart, repeated restart, a worker that cannot be positively identified, a resumed task using preserved checkout/checkpoint, and a stale MCP attempt following re-lease. Use the public CLI against one real local controller without contacting provider models. Verify reject paths preserve earlier review and approval semantics.
