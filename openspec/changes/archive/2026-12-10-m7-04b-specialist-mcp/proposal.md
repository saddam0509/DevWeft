# Proposal: M7-04b specialist tools on the per-attempt MCP server

## Why

M7-04 activated approved specialist adapters for a leased task and fenced
their `callTool` path (`specialists/activate.ts`), but the worker's
per-attempt MCP server (`packages/devweft/src/mcp/`) still lists only the
fixed built-in tools and refuses every other call. The leased task's
worker therefore cannot see or call the specialists activated for it, so
the living `specialist-integrations` requirement "Per-task activation
scope" (DW-025) is not complete end to end: activation exists, exposure
does not. This change wires the activator's existing fenced path into the
per-attempt MCP surface the worker already talks to.

## What Changes

- `packages/devweft/src/mcp/index.ts`: an optional controller-side
  `specialists` seam (structural: `activationFor(taskId)` + fenced
  `callTool(taskId, owner, token, plugin, tool, args)`). The direct MCP
  server lists, after the fixed built-ins, one entry per tool of the
  specialists active for this attempt's task — named
  `specialist.<plugin>.<tool>` — and forwards those calls through the
  seam. Results come back as the activator's redacted data labelled
  `source: 'data'`; failures (not active, stale token, after lease end)
  surface as clear tool errors, never raw adapter output. The stdio
  socket forwarder asks the controller socket for the live tool list
  (capability-authenticated `tools/list` request), caches nothing across
  calls, and forwards specialist calls unchanged — so tools appear only
  while activated and disappear at lease end without any stale listing.
- `packages/devweft/src/specialists/activate.ts` (small accessor only):
  the activator additionally exposes the tool descriptors captured at
  activation, so the MCP listing can carry each tool's description and
  input schema, not just names.
- `packages/devweft/src/cli/serve.ts` (minimal wiring): the dispatcher
  passes its existing `specialists` activator to each attempt socket
  server, next to `knowledge` and `browser`, following the same pattern.

No new API routes, no store schema change, no new dependency. A task
whose specialists were not activated sees exactly the built-in tools it
sees today; a worker of another task can neither list nor call this
task's specialist tools because listing and the fence both key on this
attempt's task/owner/token only.

## Out of scope

- Choosing or building any particular specialist tool, marketplace, or
  per-task plugin host (recorded M7-04 follow-ups).
- Listing specialists over the loopback API or CLI (plugin-routes work).
- Applying specialist file outputs as evidence from MCP calls
  (`recordFileOutput` stays an activator-internal path).
- Changing the fixed built-in tools or the socket capability protocol
  beyond the authenticated listing request.

## Capabilities

### Modified Capabilities

- (none — the behaviour is already specified in the living spec
  `openspec/specs/specialist-integrations/spec.md` requirements
  "Per-task activation scope", "Deactivation at lease end" and "Outputs
  are redacted data"; `skip_specs: true`. Every scenario is mapped to a
  named test in `design.md`.)

## Traceability

- PRD: DW-025 (design and specialist integrations), DW-022 (professional
  quality), DW-023 (cost and privacy — redacted outputs).
- ADRs: ADR-034 (plugin interface; tool surface over MCP), ADR-014
  (MCP task-tool server), ADR-017 (single writer — the controller runs
  activation and the socket server), ADR-018 (MCP for agents), ADR-033
  (redactor), ADR-022 (worker isolation).
- GitHub issue: #71.
- EXECUTION.md scenarios: none (no EXECUTION.md rows name specialist
  MCP exposure).
