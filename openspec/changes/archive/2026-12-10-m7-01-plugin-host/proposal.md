# Proposal: M7-01 plugin host core

## Why

ADR-034 and the living `plugin-host` spec define two plugin kinds — declarative
manifests with no code, and out-of-process plugins over stdio JSON-RPC running
inside the sandbox — but no host code exists yet. This change implements the
host core (manifest validation, protocol refusal, sandboxed process start,
JSON-RPC client, fail-closed termination, redacted output) in a new
`packages/devweft/src/plugins/` module, from the already-approved
`plugin-host` living spec. Plugin intake/approval is a later task; this host
accepts an already-approved manifest object as input.

## What Changes

- New `plugins/` module: manifest validation (`name`, `version`, `licence`,
  `port`, `protocol`, `entry`, `capabilities` incl. `paths`, `origins`,
  `maxMemoryMb`, `maxTimeMs`); `Kind 1` manifests validated as data only, no
  executable started.
- Protocol major-version refusal before start against `SUPPORTED_PROTOCOL_MAJOR`
  (host supports `1.x`).
- Kind 2 process plugins started **only** through `SandboxBackend.run()`
  (`sandbox/index.ts`): env cleared to the manifest-declared map only, declared
  read/write paths and origins → `network` flag, `maxMemoryMb`/`maxTimeMs` →
  sandbox limits. No secret, bearer/session token or store handle is ever
  passed; plugin stdio is strictly line-delimited JSON-RPC 2.0 with method
  `<port>.<operation>` and error codes `-32600..-32603` plus `-32000`.
- MCP tool surfaces: a `KnowledgeIndex` plugin is served over MCP
  (`tools/list`/`tools/call` with tool name `knowledge.search`, capability
  `knowledge-search`), using the envelope shapes in `mcp/index.ts`.
- Windows: plugins run at L0 only, labelled "reduced isolation"; Linux/macOS
  prefer L1 and never silently fall back to L0 (explicit per-plugin/digest
  opt-in required).
- Crash, timeout past `maxTimeMs`, or malformed JSON-RPC terminates the plugin,
  marks it `failed`, and marks its port unavailable — no silent fallback.
- Plugin output passes through the shared redactor (`log/index.ts`) before it
  is returned, stored or logged.
- **No CLI, API or serve wiring in this task.**

## Capabilities

### Modified Capabilities

- (none — the behaviour is already specified in the living spec
  `openspec/specs/plugin-host/spec.md`; `skip_specs: true`. Every living-spec
  scenario is mapped to a named test or a design deferral note.)

## Traceability

- PRD: DW-005 (extensible providers and harnesses), DW-012 (evolving
  capabilities library), DW-022 (professional quality), DW-023 (cost and
  privacy — redact credentials).
- ADRs: ADR-034 (plugin interface), ADR-022 (worker isolation / sandbox
  levels), ADR-024 (skill intake), ADR-033 (logging/redactor), ADR-018 (IPC /
  adapter protocol — MCP), ADR-017 (durable store — single writer; plugins
  never touch the store).
- GitHub issue: #54.
- EXECUTION.md scenarios: none (no EXECUTION.md rows name plugin hosting).

## Out of scope

Plugin intake, quarantine, inventory, licence review, tree-digest pinning and
user approval (later task; this host takes an already-approved manifest
object). CLI/API/serve wiring. `packages/plugin-api` publication of types and
JSON Schemas (future; the manifest schema lives in this module for now). Any
concrete `BrowserEngine`/`Gateway` operation list (still open in the living
spec's archived design). Network behaviour of a plugin beyond the sandbox
spec handed to `SandboxBackend`.

## Owner approval required

None: no new dependency (Node 24 built-ins only), no ADR change, no spend, no
install, no GitHub settings change. Application development was authorised
2026-12-09 (ADR-038).
