# Design

## Context

See proposal.md for motivation. This change specifies the plugin envelope (ADR-034) over ports whose behaviour is already owned by their capabilities: `SkillScanner` (`skill-intake`), `KnowledgeIndex` (`knowledge-search`, `knowledge-index`), `BrowserEngine` (`browser-manager`), and `Gateway` (`provider-accounts`). It consumes `worker-sandbox` (`SandboxBackend.run(spec, 'L1')`, `levels()`), the `skill-intake`/`skill-registry` flow and `skill.*` events, `client-api` `admit()` with the `local` scope, and the `logging` redactor and writer. No new dependency; future home is `packages/plugin-api` plus a `PluginHost` module (proposal Impact).

## Goals / Non-Goals

**Goals:**

- Define the two plugin kinds, the `devweft-plugin.json` manifest, the JSON-RPC envelope, and plugin states so ports can be hosted uniformly.
- Keep sandboxing, secrets isolation, intake, approval, and failure handling owned by the existing capabilities, referenced by name.

**Non-Goals:**

- Behaviour of any individual port (owned by its capability spec).
- A plugin marketplace or discovery, and in-process plugins (proposal Out of scope).
- Marketplaces, in-process execution, or new port behaviour.

## Shared contracts

Copied verbatim from proposal.md (Shared contracts):

### Manifest

- The manifest `devweft-plugin.json`: `{ name, version, licence, port: SkillScanner|KnowledgeIndex|BrowserEngine|Gateway, protocol: "1.x", entry: string[], capabilities: { paths: { read: string[], write: string[] }, origins: string[], maxMemoryMb, maxTimeMs } }`.

### JSON-RPC envelope

- The JSON-RPC envelope: requests `{ jsonrpc: "2.0", id, method: "<port>.<operation>", params }`, and error codes `-32600..-32603` plus `-32000 capability-denied`.

### Plugin states

- Plugin states: `quarantined | approved | running | stopped | failed | revoked`.

## Decisions

- **Kind 1 vs Kind 2.** Manifests carry no code and are validated by JSON Schema (ADR-034); Kind 2 processes implement one port over stdio JSON-RPC. Alternative in-process loading was rejected in ADR-034 because plugin code would inherit the controller's store, keychain, and bearer token.
- **One port per plugin** (proposal Shared contracts). The manifest `port` field admits exactly one of the four ports, keeping a plugin's capability surface auditable at approval.
- **Envelope-first hosting.** All controller↔plugin traffic passes through the controller: inputs are constructed by the host (no secrets, token, or store handle), outputs are validated as JSON-RPC 2.0 and passed through the `logging` redactor before storage, logging, or return (ADR-033, ADR-034).
- **Fail-closed termination.** Crash, timeout past `maxTimeMs`, and malformed JSON-RPC terminate the process and mark the port unavailable — no silent fallback to another implementation (proposal; `skill-intake` incomplete-scan rule by analogy).
- **Intake reuse.** Plugin intake reuses the `skill-intake`/`skill-registry` path verbatim (quarantine, inventory, licence check, tree-digest pin, re-verification before start, full re-intake on upgrade), adding only the capability-showing approval display (ADR-024, ADR-034).
- **Platforms.** Linux/macOS: L1 via `SandboxBackend.run(spec, 'L1')` where available (capability `worker-sandbox`). Native Windows: L0 labelled "reduced isolation", shown at approval (ADR-022, ADR-034). WSL2 follows `worker-sandbox` rules and is not restated here.
- **L1 unavailable on Linux/macOS (lead architect decision, resolving the former ADR-034 vs `worker-sandbox` open question).** When L1 cannot start, the process plugin does NOT start and its port reports unavailable with the reason. DevWeft offers L0 under the "reduced isolation" label, and the plugin runs at L0 only after an explicit local opt-in recorded per plugin and digest. It never falls back silently. This follows `worker-sandbox` and is consistent with ADR-034.

## Port-method mapping

Each `SkillScanner`, `KnowledgeIndex`, `BrowserEngine`, and `Gateway` method below is carried over the JSON-RPC envelope as method `"<port>.<operation>"`, except where the port is a tool surface and MCP is used (ADR-034). The mapping names the owning capability contract; plugin-host does not redefine its behaviour.

| Port | Method (`<port>.<operation>`) | Existing capability contract it carries |
|---|---|---|
| `SkillScanner` | `skill-scanner.scan` | `skill-intake`: "External scanners behind the port" (JSON/SARIF normalised findings), "Incomplete scan is never clean" (DW-012; ADR-024) |
| `KnowledgeIndex` | `knowledge.search` (MCP tool surface) | `knowledge-search`: `knowledge.search` exposed on MCP/CLI/UI, project-scoped, `read`-scope admitted, result shape `{path, kind, snippet, score}` (DW-013; ADR-025, ADR-018); built-in vs adapter behind `KnowledgeIndex` port |
| `BrowserEngine` | `browser-engine.*` operations (acquire/release/check against declared capabilities) | `browser-manager`: capability declaration, cheapest qualifying engine, per-task isolation, origin allowlist, loopback binding (DW-017; ADR-026) — engine-level operations are defined there, not here |
| `Gateway` | `gateway.*` operations (route a request through the configured gateway) | `provider-accounts`: "Gateway is optional and behind its contract" — off by default, `Gateway` port, Magpie restricted to `api-key`/`local`, eligibility/spend/failover owned by the controller (ADR-015; DW-011) |

Notes:

- `SkillScanner.scan` is the only operation name the consumed spec pins down by name; its params/result are the normalised findings shape of `skill-intake`.
- Under `KnowledgeIndex`, the only named surface operation is the MCP tool `knowledge.search` (`knowledge-search`); any non-MCP index operations are those of the `KnowledgeIndex` port in `knowledge-search`.
- `Gateway` is specified in `provider-accounts` as an optional port with the Magpie adapter; no separate operation list exists yet (see Open questions).

## Plugin state transitions

States (proposal Shared contracts): `quarantined | approved | running | stopped | failed | revoked`.

| From | Event | To | Notes |
|---|---|---|---|
| — (new/upgrade) | intake lands plugin in quarantine (capability `skill-intake`) | `quarantined` | never executed during inspection |
| `quarantined` | digest mismatch detected on re-check | `quarantined` | stays quarantined; reported (capability `skill-registry`) |
| `quarantined` | local-scope approval of pinned digest (capability `client-api`) showing declared capabilities | `approved` | approval recorded against that digest only |
| `approved` | host starts process (pre-start digest re-verification passes) | `running` | mismatch at this point returns it to `quarantined` instead |
| `running` | normal stop by host/operator | `stopped` | may be started again after re-verification |
| `stopped` | host starts process again | `running` | digest re-verified before each start |
| `running` | crash, timeout past `maxTimeMs`, or malformed JSON-RPC | `failed` | process terminated; port unavailable; no silent fallback |
| `approved` / `running` / `stopped` | local-scope revocation | `revoked` | never started again |
| `failed` | operator action / re-intake | `quarantined` | requires fresh intake before any restart; no automatic restart |

Kind 1 manifests have no process and therefore no `running`/`stopped`/`failed` states; they move `quarantined → approved` (or `revoked`) only.

## Risks / Trade-offs

- [Stdio round-trip latency (ADR-034)] → Acceptable for scanners, indexes, browsers, gateways; no hot controller path is pluggable.
- [Malformed or hostile JSON-RPC from a plugin] → Envelope validation and fail-closed termination; unparseable output never reaches a caller.
- [Windows L0 weakening] → Labelled "reduced isolation" at approval and in the UI; never presented as L1 (ADR-022).
- [Declared-but-broad capabilities approved by mistake] → Approval shows paths/origins/limits explicitly; sandbox enforces exactly the declared set.

## Migration Plan

Not applicable: M0 is documentation only. Existing built-in port implementations are unaffected; `packages/plugin-api` is future work (proposal Impact).

## Open questions

- **BrowserEngine operation list.** Capability `browser-manager` specifies engine selection, isolation, and origin rules but does not enumerate engine operations; the exact `browser-engine.*` method set needs a follow-up spec before a browser plugin can be implemented. This design does not invent one. Follow-up change.
- **Gateway operation list.** Capability `provider-accounts` specifies that the optional `Gateway` port exists (Magpie, `api-key`/`local` only) but gives no method list; which operations a `Gateway` plugin must implement is unspecified and is not invented here. Follow-up change.
