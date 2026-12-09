# ADR-030 — Consuming Ordewell: exact-pinned npm dependency

Date: 2026-12-08 | Status: **Accepted** (owner chose "Option 1" on 2026-12-08; resolves TECHNICAL-ARCHITECTURE §7 question 2; refines ADR-014, which allowed pinning or vendoring) | Decision owner: DevWeft product owner.

> **Deferred 2026-12-09 by [ADR-038](ADR-038-INTEGRATION-FIRST.md):** no `@ordewell/core` in M1–M6. Agent Manager is the execution substrate; these pinning rules apply if Ordewell returns as a second `ExecutionBackend`.

## Context

ADR-014 reuses Ordewell's runner layer (`StructuredRunner`, runner manifests, account folders) and `OrdewellMcpServer` behind the DevWeft `WorkerAdapter`, and excludes the orchestrator, planner, plan store, supervisor and `createSession`. ADR-019 copies selected `@ordewell/ui` components instead of depending on that package; this ADR covers `@ordewell/core` only.

## Evidence (npm registry metadata, read 2026-12-08; nothing installed)

- `@ordewell/core` 0.16.0, Apache-2.0, `engines.node >=20.3`.
- 104 published versions between 2026-08-01 and 2026-12-08; latest published 2026-12-08.
- 87 files, ~35 MB unpacked (built output, not sources).
- Runtime dependencies: `zod`, `uuid`, `markdown-it`, `openai`, `@google/genai`, `@anthropic-ai/sdk`, `@modelcontextprotocol/sdk` — all on the ADR-028 licence allowlist.
- Exports: `.`, `./parsing`, `./testing`, `./plan-utils`, `./daemon-client`. The runner layer and MCP server are reached through the root entry, which also contains the excluded orchestrator code.
- Earlier source analysis (FOUNDATION-EVALUATION.md): `StructuredRunner` closure 257 files (~57k lines), `OrdewellMcpServer` 58 files, neither loading the excluded modules.

## Alternatives

A. **Exact-pinned npm dependency behind `WorkerAdapter`. Chosen:** runner manifests track fast-changing agent CLIs, and upstream maintains them.
B. Vendor the selected source at a pinned commit. Rejected: DevWeft would own ~57k lines and port upstream fixes by hand.
C. Pin now with written vendoring triggers. Folded into A as the reversal conditions below.

## Decision

- `packages/devweft` depends on `@ordewell/core` at an exact version (no range), verified by the root lockfile's integrity hash.
- Only the `WorkerAdapter` and MCP-host modules may import `@ordewell/core`; the ADR-029 lint import rule enforces it.
- Upgrades are deliberate pull requests that run the worker-adapter and MCP evidence gates; no automatic bumps.
- CI checks on the SEA bundle: it contains no orchestrator, planner, plan-store, supervisor or `createSession` code; its size stays under a recorded budget.
- Apache-2.0 NOTICE text is carried in DevWeft's third-party notices.

## Not yet verified (needs a local install, which needs owner approval)

- Whether importing the root entry has side effects at load time.
- How much `@ordewell/core` adds to the SEA bundle after tree-shaking, which sets the size budget.

## Consequences

- Upstream runner-manifest fixes arrive through reviewed version bumps.
- Unused provider SDKs are installed with the package; whether they reach the SEA bundle depends on tree-shaking (unverified).
- Fast upstream churn means bumps must be batched and gated, not followed per release.

## Reversal

Switch to vendoring the verified runner and MCP-server modules (with the NOTICE kept) if any of these holds: the excluded code cannot be stripped from the bundle; the root entry has load-time side effects that cannot be avoided; an upstream release breaks the adapter contract with no fix within one milestone; or the package licence changes. `WorkerAdapter` keeps the swap local.
