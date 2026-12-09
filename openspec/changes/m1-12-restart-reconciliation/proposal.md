## Why

M1-10 can start OpenCode through the process backend. M1-11 provides the local controller entry point. M1-12 must connect those paths, preserve interrupted work across a controller restart, and repair the worker MCP entry point so SQLite mutations stay in the controller process.

## What changes

- Reconcile durable attempts and leases before the scheduler dispatches work. Preserve existing checkouts and checkpoints and re-lease only after the old attempt can no longer write or run in the checkout.
- Wire `devweft serve` to the reviewed `process` backend and the existing eligibility, checkout and sandbox ports. Dispatch only eligible leased work.
- Forward worker MCP writes to the controller with attempt-scoped authority and a transactional fencing check. Remove the worker's database access.

## Capabilities

- Modified `controller-recovery` for startup reconciliation and stale-writer handling.
- Modified `worker-execution` for controller-owned task-tool writes and supervised dispatch.

## Traceability

- PRD DW-009, DW-010, DW-011, DW-022, DW-023 and DW-024.
- ADR-017, ADR-018, ADR-021, ADR-022, ADR-028, ADR-036 and ADR-038.
- GitHub #28 and EXECUTION.md scenarios 3, 8 and 9. The owner-run scenario 10 remains in #29.
- Apply depends on reviewed M1-06, M1-09, M1-10 and M1-11 from the integration baseline.

## Out of scope

Agent Manager product adapter, future provider catalogue, adoption of provider defaults or unverified pricing, remote access, protected-branch integration, and owner release execution.

## Approval

Draft pending the holder of the architect lease. The proposed boundaries follow accepted ADRs. Any new dependency, expansion of ADR-018 admission, or reduction of worker isolation requires its own reviewed decision and reserved approval where applicable.
