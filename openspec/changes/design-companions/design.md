## Context

DevWeft already has a specialist-integration framework (capability `specialist-integrations`): a manifest block, capability matching, deterministic adapter selection, an approval and digest gate that is off by default, per-task activation, model eligibility, declared origins and outputs linked as evidence. Design companions are specialists of kind `design`, so this change adds catalogue data and probes rather than a new framework (TECHNICAL-ARCHITECTURE §2: every external tool sits behind a DevWeft-owned port).

## Decisions

### D1. Catalogue entries (verify each at implementation; ADR-028)

| Companion | Licence (as researched 2026-12-14) | Cost class | Role | Default order |
|---|---|---|---|---|
| OpenDesign (`nexu-io/open-design`) | Apache-2.0 | free, local | screens, mobile mockups, slides from a brief, driven by the user's coding agent (OpenCode supported) | 1 |
| Excalidraw | MIT | free | wireframes and flow sketches | 2 |
| Penpot | MPL-2.0 (self-host free; official MCP server) | free | design systems, components, handoff | 3 |
| Open CoDesign | MIT | free, bring-your-own model | desktop alternative generator | 4 |
| Pencil.dev / pen.dev | proprietary | possibly paid (unknown = paid, ADR-021) | design canvas beside code, local MCP | 5, labelled |
| Mermaid | MIT (already used by the Web UI) | free, built in | diagrams as code in docs and git | always available |
| OpenPencil (`open-pencil/open-pencil`) | verify | verify | scriptable editor, CLI/MCP handoff | candidate (P1) |
| Pencil Project (`evolus/pencil`) | verify | free | accessible wireframes | candidate (P1) |
| Doop (`doop-design/doop`) | verify | verify (server, auth) | human/AI canvas | candidate (P2) |

Candidates are listed only after their register entry is `approved`. Inkscape and Blender stay manual workflows for now (brief §6.2).

Forks and mirrors of OpenDesign exist; detection accepts only the canonical project's release artefacts or a user-confirmed path.

### D2. Detection

Read-only probes, no network calls to third parties: a configured URL answering on loopback (OpenDesign's local server, a self-hosted Penpot), a known desktop install path, or a binary on PATH. Results carry `found | not-found | unknown` with the evidence used. Platform paths differ (Linux XDG paths and PATH; macOS `/Applications`; Windows `%LOCALAPPDATA%` and Program Files); each probe names its platform.

### D3. Launch and install guidance

Launch opens the companion's local URL or desktop app with an explicit user action. When a companion is missing, DevWeft shows owner-run install steps and the licence line. It never downloads or runs an installer.

For OpenDesign, the install steps point only to the source and Docker routes, which send no telemetry (owner decision 2026-12-14). The official macOS and Windows desktop builds send safety and reliability telemetry that cannot be turned off (upstream PRIVACY.md, v0.27.4). They are mentioned only with that fact stated. Linux has no desktop build. `od mcp install` is never run, because it writes into global agent configuration.

### D4. Evidence

Files the user saves from a companion into the task's checkout (for example `design/` screens or `.pen`/`.penpot` exports) are linked as task evidence through the existing "File outputs linked as evidence" requirement.

### D5. Companion inference and manual route

Upstream agent and MCP claims are treated as unproven until a pinned local smoke test passes. Before dispatching to a companion that calls a model, DevWeft checks that its route is eligible (ADR-021). An unknown or paid route is refused before dispatch, and the panel shows the eligible alternatives (brief QA-07). With no companion found, the panel offers import of exported files (PNG, SVG, `.excalidraw`, `.penpot`) and Mermaid (QA-06).

PoC finding (2026-12-14, [evidence](../../../docs/research/evidence/opendesign-poc-2026-12-14/README.md)):
- OpenDesign 0.27.4's OpenCode adapter fails on OpenCode v2.4.4, and its UI cannot pin a free model.
- Its "Local AI" step preselects Claude Code and tests it immediately.

Detection therefore includes a version and a smoke-test result, and launch guidance names the free path and warns about the paid default.

### D6. MCP

Connecting a companion's MCP server is a specialist activation and uses the existing approval and digest gate per task. No standing connection.

Implementation (R-P01i, task 3.2): `companions/mcp.ts` — `createCompanionMcpPort` over the existing `SpecialistActivator` port. The caller presents the digest approved for the task; it must exactly match the gate-pinned digest (supplied by serve binding from plugin intake's `verifyBeforeStart` re-verification, never the request body alone). Only then does the activator run (intake approval re-verified, live lease fence) with the companion's catalogue capability tag (`design.mcp.penpot`, `design.mcp.pencil`); a connection is registered for that task only, and `disconnect` deactivates the specialist — no standing connection. Companions without an MCP declaration, non-loopback endpoints, absent/mismatched digests and activator refusals all fail closed with alternatives.

## Open questions

- Should Excalidraw be offered as a hosted link (excalidraw.com) or only a self-hosted or desktop copy? Default: local or self-hosted only, hosted link shown as an option the user chooses.
