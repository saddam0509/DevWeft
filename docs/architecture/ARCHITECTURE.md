# Proposed architecture

Status: conceptual, not implementation-selected. [Option C — modular component reuse](../decisions/ADR-013-MODULAR-REUSE.md) is approved; no particular candidate has been approved for embedding. Concrete modules, ports, data and flows: [TECHNICAL-ARCHITECTURE.md](TECHNICAL-ARCHITECTURE.md) (Point 2, final).

```mermaid
flowchart TD
  U[Human owner] --> UI[CLI / TUI / Local web]
  UI --> C[Independent controller]
  C <--> A[Lead / deputy / specialist architects]
  C <--> Q[(Durable task and event store)]
  C <--> P[Provider and model registry / quotas]
  C <--> K[Skills and knowledge registry]
  C --> W[Independent worker adapters]
  W --> N[Native coding CLIs / compatible API harnesses]
  W --> G[Isolated task checkouts and checkpoints]
  W --> T[Testing / browser / tool adapters]
  G --> R[Review queue]
  T --> R
  R --> A
  A --> I[AI integration branch]
  I --> H[Human review and approved merge]
```

## Subsystems

- **Control plane:** durable local task/event store, dependency graph, leases and heartbeats, deterministic scheduling, multi-project resource limits, cancellation, review queue, leadership handover. The service does not depend on an active model session.
- **Architecture plane:** configurable architect roles (single, deputy, specialist, free-only). Prepare enough independent tasks ahead; select suitable models and exact skill versions; resolve design questions, review evidence; hand over written decisions at safe points.
- **Execution plane:** native CLI/SDK adapters for Claude Code, Codex, Cursor, Antigravity, OpenCode, Cline and future harnesses; distinguish harness, underlying model, provider, gateway and account. Capture actual execution identity where observable. OpenCode plus compatible free/paid/local model gateway is a first-class worker and eligible fallback.
- **Provider plane:** adapter catalogue, authorised authentication methods, availability, quota group mapping, routing, limits, cost policy and model capabilities. Separate model-request fallback from task-level recovery. No routing loops, no provider impersonation or unsupported subscription usage.
- **Knowledge plane:** project-scoped standards, specs, task history, code graph and selective retrieval; avoid duplicating indexes. No cross-project leakage. Decided: per-project SQLite FTS5 index via an MCP search tool, optional XERJ/Graphify adapters ([ADR-025](../decisions/ADR-025-KNOWLEDGE-BACKEND.md)).
- **Capability plane:** policies, portable skills, agent-specific extensions, workflows, knowledge services, executable tools, infrastructure adapters, discovery sources. Versioned capabilities and task selection; security gating. Skill intake: quarantine, Agent Skills validation, digest pinning, optional scanners ([ADR-024](../decisions/ADR-024-SKILL-INTAKE-AND-SCANNING.md)).
- **Environment plane:** OS adapters, hardware sensing, safe per-task checkouts (shared clones), whole-process sandbox and permission scopes ([ADR-022](../decisions/ADR-022-WORKER-ISOLATION.md)), bounded processes, test services and browser sessions (capability-routed browser manager, [ADR-026](../decisions/ADR-026-BROWSER-MANAGER.md); OS tiers, [ADR-023](../decisions/ADR-023-OS-SUPPORT-MATRIX.md)). Prefer OS-native integration; use WSL2 when appropriate and disclosed.
- **Presentation plane:** CLI/TUI, local web UI with Markdown/diagram/diff rendering, task board, agent logs, provider and skill management, test evidence; optional private remote access. Bind to loopback by default; remote mode via SSH or private VPN with paired, scoped sessions ([ADR-027](../decisions/ADR-027-REMOTE-ACCESS.md)).
- **Integration plane:** Git commits, branch isolation, optional approved mutations on Git hosts, optional OpenSpec and existing project workflows. Human retains merge authority for protected targets.

## Selection principles

The approved approach is modular source/component reuse. Per [ADR-038](../decisions/ADR-038-INTEGRATION-FIRST.md) (integration-first, amending [ADR-014](../decisions/ADR-014-EXECUTION-BOUNDARY.md)), DevWeft owns the control plane and governance; workers start through a DevWeft `ExecutionBackend` over the agent CLIs themselves (`process`) or Agent Manager (`agent-manager`, opt-in), and Ordewell is deferred ([matrix](INTEGRATION-MATRIX.md)); Claw Orchestrator, Gas Town and Agetor are references for failover, scheduling and recovery. Compare remaining candidates only when evidence warrants it. See [selected source review](../research/FOUNDATION-EVALUATION.md). DevWeft must retain one authoritative control plane. The provider gateway is optional and replaceable ([ADR-015](../decisions/ADR-015-PROVIDER-GATEWAY.md)). The controller, CLI and worker integration are strict TypeScript on Node.js 24 LTS+ in one supervised process ([ADR-016](../decisions/ADR-016-CORE-LANGUAGE-RUNTIME.md)). Do not combine multiple competing schedulers. Prefer thin adapters over forks unless documented gaps require changes. The durable store is `node:sqlite` behind a DevWeft Store port with a single writer ([ADR-017](../decisions/ADR-017-DURABLE-STORE.md)). Clients drive the controller over loopback HTTP/JSON with SSE events; agents and tool adapters use MCP; ACP agents are reached via Ordewell ([ADR-018](../decisions/ADR-018-IPC-ADAPTER-PROTOCOL.md)). The local web UI is a React 19 + Vite + TypeScript SPA embedded in the SEA, adapting selected Ordewell components ([ADR-019](../decisions/ADR-019-WEB-UI-FRAMEWORK.md)). Terminal clients are plain CLI commands plus an Ink 8 TUI with bounded live views; the single executable embeds Node 26 LTS ([ADR-020](../decisions/ADR-020-TUI-AND-CLI.md)). Model eligibility is one deterministic controller filter over a models.dev snapshot, live listings and a reviewed DevWeft overlay; accounts use native sign-in without same-provider failover ([ADR-021](../decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md)).

## Continuity and failure

Architect unavailable: dispatch already approved unblocked tasks, enqueue reviews, do not invent new architectural decisions. Both unavailable: continue through eligible workers; wait only for genuine dependencies or unavailable capabilities. Worker unavailable: checkpoint, release lease safely, reassign eligible remainder. All providers unavailable: preserve and wait for legitimate availability. Quota recovery is not a promise of instant or seamless resumption; use explicit reset signals and bounded retries.
