# Proposal

## Why

DW-005 requires adding runners and adapters without changing the core. ADR-034 decided on two plugin kinds: manifests, and process plugins over JSON-RPC that implement one port. Plugins are sandboxed and go through the same intake as skills. Until now the port contracts were specified one by one (`SkillScanner`, `KnowledgeIndex`, `BrowserManager`). This change specifies the plugin envelope that hosts them.

## What Changes

- **plugin-host:**
  - Kind 1, manifests (no code): runner manifests, model-overlay entries and gate definitions, validated by JSON Schema.
  - Kind 2, process plugins: one executable per plugin, speaking JSON-RPC 2.0 over stdio and implementing exactly one port: `SkillScanner`, `KnowledgeIndex`, `BrowserEngine` or `Gateway`. MCP is used where the port is a tool surface.
  - The `devweft-plugin.json` manifest declares name, version, licence, port, protocol version, entry command, filesystem paths, network origins, and maximum memory and time.
  - Process plugins run in the L1 sandbox with only their declared paths and origins. On Windows they run at L0, labelled "reduced isolation".
  - Plugins never receive secrets, the bearer token or store access. All input and output passes through the controller, and outputs pass through the redactor.
  - A plugin declaring an unsupported protocol major version is refused.
  - A plugin that crashes, hangs past its time limit, or sends malformed JSON-RPC is stopped and reported. The port then reports itself unavailable; there is no silent fallback.
- **plugin-intake:**
  - Plugins go through the skill-intake path: quarantine, inventory, licence check and tree-digest pin.
  - Approval shows the declared capabilities.
  - The digest is re-verified before each start.
  - There are no automatic updates. An upgrade is a full re-intake.

## Capabilities

### New Capabilities

- `plugin-host`: plugin kinds, manifest schema, protocol, sandboxed execution, failure handling, version refusal.
- `plugin-intake`: the intake, approval, pinning and re-verification of plugins, reusing `skill-intake`.

### Modified Capabilities

- (none)

## Shared contracts

Owned here:

- The manifest `devweft-plugin.json`: `{ name, version, licence, port: SkillScanner|KnowledgeIndex|BrowserEngine|Gateway, protocol: "1.x", entry: string[], capabilities: { paths: { read: string[], write: string[] }, origins: string[], maxMemoryMb, maxTimeMs } }`.
- The JSON-RPC envelope: requests `{ jsonrpc: "2.0", id, method: "<port>.<operation>", params }`, and error codes `-32600..-32603` plus `-32000 capability-denied`.
- Plugin states: `quarantined | approved | running | stopped | failed | revoked`.

Consumed:

- `SandboxBackend.run(spec, 'L1')` and `levels()` (capability `worker-sandbox`).
- The intake flow, `SkillScanner` and `skill.*` events (capabilities `skill-intake` and `skill-registry`).
- `redact()`, `log()`, `Config.get()`, `Platform.paths()` and `registerDoctorCheck()`.
- `admit()` with the `local` scope for approval (capability `client-api`).
- The port contracts of `knowledge-search`, `browser-manager` and `skill-intake`.

## Impact

- Future `packages/plugin-api` (TypeScript types and JSON Schemas) and the `PluginHost` module. No new dependency.
- M0: documentation only.

## Traceability

- PRD: DW-005 (extensible providers and harnesses), DW-012, DW-022, DW-023.
- ADRs: ADR-034, ADR-022, ADR-024, ADR-033, ADR-018.
- GitHub issue: #11.
- EXECUTION.md scenarios: 6 (intake path shared with skills).

## Out of scope

A plugin marketplace or discovery. In-process plugins, which are never allowed. The behaviour of each individual port, which its own capability owns.

## Owner approval required

None.

## Acceptance criteria

1. Scenarios cover a manifest failing schema validation, an unsupported protocol major version, access to an undeclared path or origin being denied, a secret or bearer token never reaching the plugin, and Windows L0 labelling.
2. Failure scenarios: a crash, a timeout and malformed JSON-RPC each stop the plugin and mark the port unavailable, with no silent fallback.
3. Intake scenarios: approval shows capabilities; a digest mismatch before start re-quarantines; an upgrade triggers re-intake; a remote principal cannot approve.
4. The contracts appear verbatim in design.md, with a port-method table for the four ports.
5. `openspec validate plugin-interface --strict` passes.
