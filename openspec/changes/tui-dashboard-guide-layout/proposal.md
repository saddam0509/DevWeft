# Proposal

## Why

Owner review against brand-guide §04 (Mission Control, MASTER MM-15) found the TUI never reads `GET /v1/dashboard`: the app always derived fixtures from the task list, so the runs block showed free —, paid —, providers —, and the header lacked the architect epoch and a next action.

## What Changes

- The TUI fetches `GET /v1/dashboard` on the task refresh cadence and maps agents, providers, free/paid runs and architect leases into the model. A 404 keeps the existing task-derived fixtures; any other error keeps the last-known values.
- Provider status copy is honest: signed in, paused or unknown, never healthy/active.
- The header shows `epoch N` (and the holder when it fits) for the selected project's live architect lease, nothing otherwise.
- The detail pane shows a NEXT ACTION line derived from real task counts; the runs block gains a LAST UPDATE relative time.

## Capabilities

### Modified Capabilities
- `tui`: adds live dashboard reading and the next-action / architect-epoch display; the 404 fixture fallback requirement is unchanged.

## Impact

`packages/devweft/src/tui/**` plus a one-line seam wiring in `packages/devweft/src/cli/tui.ts`. No API change, no new dependency. Traces to DW-024, ADR-018, ADR-020, MASTER MM-15.
