# ADR-034 — Plugin interface: declarative manifests and out-of-process plugins; no third-party code in the controller

Date: 2026-12-08 | Status: **Accepted** (owner delegated on 2026-12-08: "From now on, go for your recommandation for the remaining tasks."; resolves TECHNICAL-ARCHITECTURE §7 question 6; implementation at M7) | Decision owner: DevWeft product owner.

> **Amended 2026-12-09 by [ADR-038](ADR-038-INTEGRATION-FIRST.md):** `WorkerAdapter` and Ordewell runner manifests read as `ExecutionBackend` adapters; agent-CLI definitions replace Ordewell manifests.

## Context

- ROADMAP M7: community plugins with documented public interfaces and a security policy.
- Extension points already exist as ports (TECHNICAL-ARCHITECTURE §2): `WorkerAdapter` (runners), `SkillScanner`, `KnowledgeIndex`, `BrowserEngine`, `Gateway`.
- Ordewell runners are already declarative manifests plus a generic ACP connector (ADR-014); optional adapters such as SkillSpector already run as separate processes inside L2 (ADR-024).
- The controller holds the store, keychain access and the bearer token; code loaded into it gets all of that.
- ADR-024 already provides quarantine, inventory and tree-digest pinning for third-party content; ADR-029 reserves `packages/plugin-api`.

## Alternatives

A. In-process JavaScript plugins loaded from npm. Rejected: plugin code would run with the controller's full privileges (store, secrets, token).
B. **Declarative manifests where possible; otherwise out-of-process plugins over stdio JSON-RPC, sandboxed. Chosen.**
C. No plugins; contributions only by pull request. Rejected: conflicts with M7 and with community adapters for new agent CLIs.

## Decision

- **Kind 1 — manifests (no code):** new agent runners as runner manifests (Ordewell format behind `WorkerAdapter`), model-overlay entries (ADR-021) and gate definitions. Validated by JSON Schema.
- **Kind 2 — process plugins:** an executable that speaks JSON-RPC 2.0 over stdio, implementing one port (`SkillScanner`, `KnowledgeIndex`, `BrowserEngine` or `Gateway`). Where the port is a tool surface, MCP is used.
- **Plugin manifest** (`devweft-plugin.json`): name, version, licence, port, protocol version, entry command, declared capabilities (filesystem paths, network origins, max memory/time). Undeclared access is denied by the sandbox.
- **Isolation:** process plugins run in the L1 sandbox (ADR-022) with only their declared paths and origins; they never receive secrets, the bearer token or store access; inputs and outputs pass through the controller, and outputs go through the ADR-033 redactor.
- **Intake:** same path as skills (ADR-024): quarantine, inventory, licence check, tree-digest pin, user approval showing the declared capabilities; re-verified before each start. No automatic updates.
- **Versioning:** `packages/plugin-api` publishes the TypeScript types and JSON Schemas; protocol is versioned, and DevWeft refuses plugins declaring an unsupported major version.
- **Windows:** process plugins run with L0 isolation (ADR-022) and are labelled reduced isolation at approval.

## Consequences

- Plugins can be written in any language.
- Stdio round-trips add latency; acceptable for scanners, indexes, browsers and gateways, not for hot controller paths (none are pluggable).
- Built-in implementations use the same ports, so the interface is exercised before M7.

## Reversal

An in-process tier for vetted plugins could be added later behind the same port interfaces; manifests and the process protocol stay.
