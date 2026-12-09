# Proposal

## Why

DW-025 asks for optional adapters for design, research, media, architecture simulation and security tools, activated by capability. ADR-034 already gives the mechanism: process plugins where "the port is a tool surface, MCP is used", plus the shared intake. What remains unspecified is how such a tool is described, how a task asks for it, and how it is activated only for that task.

## What Changes

- **specialist-integrations:**
  - A specialist adapter is a process plugin (capability `plugin-host`) that exposes MCP tools.
  - Its manifest adds a `specialist` block: a category (`design`, `research`, `media`, `simulation` or `security`), the capability tags it provides, and whether it needs network access (declared origins) or a model (which is then subject to `eligible()`).
  - A task declares the specialist capabilities it needs. When the task is leased, DevWeft activates only approved adapters whose tags cover those needs, and exposes their tools only to that task's worker.
  - When no approved adapter covers a need, the task shows "capability unavailable" with the missing tags. It never falls back to an unapproved tool.
  - Adapter outputs are data, pass through the redactor, and are linked to the task as evidence where they are files.
  - Adapters are off by default and installed only through plugin intake with the user's approval.

## Capabilities

### New Capabilities

- `specialist-integrations`: the specialist manifest block, capability matching, per-task activation, the unavailable state, output handling.

### Modified Capabilities

- (none). `plugin-host` and `plugin-intake` keep their rules; this change adds a manifest block and activation on top.

## Shared contracts

Owned here:

- The manifest block `specialist: { category: design|research|media|simulation|security, provides: string[], needsModel: boolean }`. Network needs use the existing `capabilities.origins`.
- `activateSpecialists(taskId, needs: string[]) -> { active: [{ plugin, tools: string[] }], missing: string[] }`. It activates only approved plugins with a matching digest, for that task only.

Consumed:

- The plugin manifest, states, sandbox and intake (capabilities `plugin-host`, `plugin-intake`).
- `eligible()` for adapters that need a model (capability `provider-eligibility`).
- The task contract and leases (capability `task-lifecycle`).
- `Evidence.record` (capability `test-evidence`).
- `redact()`.

## Impact

- Future `Specialists` module. No dependency, and no specific adapter is chosen or installed.
- M0: documentation only.

## Traceability

- PRD: DW-025, DW-012, DW-022, DW-023.
- ADRs: ADR-034, ADR-024, ADR-021, ADR-022.
- GitHub issue: #16.
- EXECUTION.md scenarios: 6 (intake), 7 (an unsupported capability is marked explicitly).

## Out of scope

Choosing or building any particular design, research, media or security tool. Adapter marketplaces.

## Owner approval required

None.

## Acceptance criteria

1. Matching scenarios: needs fully covered; partly covered, with the missing tags listed; no approved adapter (capability unavailable, no fallback); an unapproved or digest-mismatched adapter never activated.
2. Activation scenarios: tools are exposed only to the leased task's worker and removed when the lease ends; another task cannot call them.
3. An adapter needing a model uses only an eligible model, and one with no eligible model reports unavailable. Network use is limited to declared origins.
4. The contracts appear verbatim in design.md.
5. `openspec validate specialist-integrations --strict` passes.
