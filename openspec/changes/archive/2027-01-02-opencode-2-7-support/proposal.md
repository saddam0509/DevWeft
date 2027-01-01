# OpenCode 2.7 support

## Why
OpenCode 2.7.0 (`@opencode/cli`) changed its config format. DevWeft refuses it today (tested range `>=2.4.0 <2.7.0`), so anyone who updates OpenCode cannot run workers. Measured on 2.7.0 (2027-01-02, evidence in design.md):
- `OPENCODE_CONFIG_CONTENT` no longer loads MCP servers, in either layout.
- MCP servers moved from `mcp.<name>` (`enabled`) to `mcp.servers.<name>` (`disabled`).
- A file named by `OPENCODE_CONFIG` with `mcp.servers` loads, and a 20 s tool call returns.
- The documented default tool-call (execution) timeout is 12 hours, so long acceptance checks inside `task_complete` are not cut off.

## What changes
- Tested range becomes `>=2.4.0 <2.8.0`.
- For OpenCode 2.7 and later, DevWeft writes the per-run OpenCode config to a private file outside the work tree and points `OPENCODE_CONFIG` at it, using the 2.7 layout (`mcp.servers`, `providers` with `package` and `settings`). Secrets never enter the file: values are `{env:NAME}` references resolved from the worker's own environment. The file is removed when the attempt ends.
- OpenCode 2.4 to 2.6 keep the current `OPENCODE_CONFIG_CONTENT` path unchanged.

## Traceability
PRD DW-005, DW-024. ADR-014, ADR-020, ADR-038. Living spec `worker-execution` (version-gated definitions; OpenCode config injection, ORC-14). GitHub issue: none yet.

## Out of scope
New OpenCode features; changing the global OpenCode config (never touched).

## Approval
Routine compatibility fix under the continuous-development mandate. No new dependency, no spend.
