## Approval and coordination

- [ ] The lease holder reviews the design, resolves the IPC transport and restart identity rules, records approval, and creates `task/m1-12-restart-reconciliation` from a verified baseline containing M1-11. The queue must depend on the M1-11 REVIEW task.
- Worker model: `omniroute/coding-free-fallback` through Agent Manager. Skills: API and interface design, security and hardening, test-driven development, debugging, and OpenSpec apply. Start with Graphify queries for “controller crash restart reconciliation”, “store fenced leases and checkpoints”, “process ExecutionBackend” and “MCP task-tool single writer”. Confirm graph locations against source.

## Implementation and checks

- [ ] Specify durable attempt identity, interruption record and atomic release in `store/` and `controller/`; add restart tests for gone, live, ambiguous, legacy and repeated recovery.
- [ ] Route the stdio frontend through scoped controller IPC in `mcp/`, `execution/` and the approved controller ingress; prove the worker has no SQLite path or general CLI credential. Test live checkpoint/completion, stale and wrong-attempt refusal, and durable refusal event count.
- [ ] Wire `cli/serve.ts` to the controller, checkout and execution ports after recovery. Add Node fixture-worker tests for eligible launch, per-attempt evidence, checkout/checkpoint preservation, completion awaiting review, and no launch for unknown cost or incompatible sandbox.
- [ ] Run the targeted Node tests for the changed ports, `npm run check` and `openspec validate m1-12-restart-reconciliation --strict`. Report exact files, test evidence, proxy isolation, platform limits, and remaining questions.
- [ ] Independent architect review on the actual integration baseline. After approval, archive and validate all specs, refresh the deterministic graph, and update PROJECT-STATUS.md and SESSION-HANDOVER.md.
