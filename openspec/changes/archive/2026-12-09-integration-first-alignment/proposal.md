## Why

The owner directed an integration-first architecture on 2026-12-09. [ADR-038](../../../docs/decisions/ADR-038-INTEGRATION-FIRST.md) and the [integration matrix](../../../docs/architecture/INTEGRATION-MATRIX.md) record the verified findings:
- Ordewell (`@ordewell/core`) was never installed and is deferred.
- Agent Manager 0.50.0 (Apache-2.0) runs agent CLIs in visible, revivable sessions. Its launch commands are built into its binary, so DevWeft cannot sandbox those sessions.

The living specs still name an Ordewell `WorkerAdapter`, so they must change before M1-10 is implemented.

## What Changes

- `worker-execution`:
  - Workers start through an `ExecutionBackend` port.
  - The default `process` adapter runs the agent CLI headless through `SandboxBackend`.
  - The opt-in `agent-manager` adapter is labelled `runner-native` and refused where L1 is required.
  - The environment allowlist applies to the `process` adapter. For `agent-manager`, the task record reports that DevWeft did not clear the environment.
- `worker-sandbox`: every process DevWeft spawns goes through `SandboxBackend`; the `agent-manager` adapter is the one labelled exception.
- `task-lifecycle`: the MCP task tools are hosted by DevWeft's MCP server, not an Ordewell server.
- `provider-accounts`:
  - Subscription sign-in is the agent CLI's own.
  - OmniRoute is the first gateway adapter, with Magpie as an alternative.
  - The existing restrictions stay.

No requirement is removed. Security guarantees are unchanged for the default path.

## Impact

- Capabilities: worker-execution, worker-sandbox, task-lifecycle, provider-accounts.
- PRD: DW-006, DW-009, DW-011, DW-022, DW-023.
- ADRs: ADR-038 (amends ADR-014, ADR-015, ADR-022; defers ADR-030).
- GitHub: #26 (M1-10).
- EXECUTION.md scenario 9 (crash recovery and sandbox): unchanged in meaning.
- Development plan: M1-10 becomes the `process` adapter; the `agent-manager` adapter moves to M2 (owner item OA-3).
