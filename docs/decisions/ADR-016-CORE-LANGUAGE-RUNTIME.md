# ADR-016 — Core language and runtime: TypeScript on Node.js, one process

Date: 2026-12-08 | Status: **Accepted** (resolves the language/runtime part of DW-ADR-009) | Decision owner: DevWeft product owner.

## Context

ADR-014 reuses Ordewell's runner layer (`StructuredRunner`, runner manifests, `OrdewellMcpServer`, accounts, limit readers), which runs on Node.js ≥20.3. ADR-015 makes the gateway an optional separate process. The controller's language decides whether DevWeft calls that layer directly or across a process boundary.

## Evidence

- Runner surface DevWeft would otherwise have to proxy (Ordewell `IRunner.ts`, commit `71e8bf0`): `IRunnerSession` has 25 members; spawn options have 37 fields, 9 of them host callbacks invoked mid-task (`readTask`, `post`, `waitFor`, `applyPatch`, `savePatch`, `checkHandoff`, `onNotice`, `onAttaching`, `cancelled: AbortSignal`); 14 streamed event variants. The task-tool MCP server DevWeft hosts is itself Node code.
- Ordewell packages its CLI as a Node single executable (SEA), code-signed, with CI on Windows and Linux images. The ADR-014 gate test ran the runner layer on Node v24.21.0.
- Node.js release table (nodejs/Release, read 2026-12-08): 26 Active LTS (EOL 2029-04-30); 24 Maintenance LTS (EOL 2028-04-30); 22 Maintenance LTS (EOL 2027-04-30).
- Node docs (v26.14.0): `node:sqlite` stability 1.2 Release candidate, unflagged since 22.13.0/23.4.0; SEA stability 1.1 Active development, CI-tested on Windows, Linux (not Alpine, not s390x) and macOS arm64 only; native addons need extraction to a temporary file.

## Alternatives

A. **TypeScript on Node.js, one process. Chosen.** Direct calls into the runner layer; shared types with a web UI; largest contributor and student pool; one toolchain.
B. Go controller + Node worker sidecar. Rejected: Node remains mandatory; requires a versioned bidirectional RPC for the surface above against an upstream releasing several times a day; two toolchains and duplicated types.
C. Rust controller + Node sidecar. Rejected: B's costs plus a steeper contributor learning curve.
D. TypeScript on Bun or Deno. Rejected for now: Ordewell targets Node and uses `node:sqlite`; Bun/Deno compatibility unverified.

## Decision

- Controller, CLI/TUI and worker integration are written in **strict TypeScript** and run on **Node.js 24 LTS or newer**; CI tests 24 and 26. Node 22 is excluded (EOL 2027-04-30).
- Controller, Ordewell runner layer and task-tool MCP server run in **one supervised process**; crash recovery relies on the durable store and lease reconciliation already required (EXECUTION.md scenario 9).
- Distribution: Node SEA single executable where supported; npm package as the fallback (and the only path for macOS x64 until SEA supports it). **Amended 2026-12-08 by [ADR-020](ADR-020-TUI-AND-CLI.md):** the SEA embeds Node 26 LTS, built with `node --build-sea` and an ES module entry (`"mainFormat": "module"`), because Node 24 SEA accepts only a CommonJS main script and Ink 8 needs top-level `await`; Node 24 LTS stays the minimum for the npm package.
- Go is used only for the optional Magpie gateway process (ADR-015). Gas Town (Go) stays a design reference; its patterns are reimplemented, not linked.

## Consequences

- Long-running JavaScript process: needs supervision, memory monitoring and restart reconciliation.
- SEA is not yet stable; keep npm working and revisit when SEA reaches stability 2.
- Follow-up decisions: durable store (ADR-017), IPC/adapter protocol (ADR-018), web UI (ADR-019), TUI and SEA runtime (ADR-020).
- Not verified: SEA build containing the Ordewell runner layer; Windows/macOS runtime; controller memory/CPU footprint on low-end student hardware.

## Reversal

The worker-adapter interface (ADR-014) and gateway contract (ADR-015) are process-agnostic. A later move of the controller to another language would put the Ordewell runner layer behind a Node sidecar implementing the same interface.
