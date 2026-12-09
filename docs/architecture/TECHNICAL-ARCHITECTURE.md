# Technical architecture (Point 2)

Status: **final, 2026-12-08** — consolidates accepted ADR-013 to ADR-035; the §7 questions are closed by ADR-029 to ADR-035. Changes from here need a new or amended ADR. Conceptual planes: [ARCHITECTURE.md](ARCHITECTURE.md). Task rules: [EXECUTION.md](EXECUTION.md).

> **Amended 2026-12-09 by [ADR-038](../decisions/ADR-038-INTEGRATION-FIRST.md)** (integration-first): workers start through `ExecutionBackend` (`process` adapter over the agent CLI's headless mode in `SandboxBackend`, opt-in `agent-manager` adapter); Ordewell is deferred. Evidence: [INTEGRATION-MATRIX](INTEGRATION-MATRIX.md).

## 1. Runtime topology

```mermaid
flowchart LR
  subgraph Clients
    CLI[devweft CLI]
    TUI[Ink TUI]
    WEB[Web UI SPA]
    RMT[Remote browser via SSH/VPN]
  end
  subgraph Main["devweft process (Node, one supervised process)"]
    API[HTTP/JSON + SSE API<br/>admission]
    CTL[Controller: scheduler, leases,<br/>architect service, review queue]
    MCPS[Task-tool MCP server]
    RUN[ExecutionBackend:<br/>process / agent-manager]
    ST[(Store: node:sqlite)]
  end
  subgraph Children["child processes"]
    W[Worker agents in sandbox L0–L2]
    TOOLS[MCP tool servers]
    BR[Browser engines]
    GW[Optional gateway: Magpie]
    SC[Optional scanners / knowledge adapters]
  end
  CLI & TUI & WEB --> API
  RMT -. paired session .-> API
  API --> CTL --> ST
  CTL --> RUN --> W
  W -- MCP --> MCPS --> CTL
  CTL -- MCP client --> TOOLS
  CTL --> BR
  W -. API base URL .-> GW
  CTL --> SC
```

- One process owns all writes (ADR-016, ADR-017). Every other component is a client or a child.
- The process binds 127.0.0.1 only (ADR-018); remote access arrives through a user-chosen private transport (ADR-027).

## 2. Modules and ports

Each external dependency sits behind a DevWeft-owned port, so it can be replaced without touching the scheduler or store.

| Module | Port (interface) | Default implementation | Decision |
|---|---|---|---|
| Persistence | `Store` | `node:sqlite`, WAL, single writer | ADR-017 |
| Client API | `Api` + `admit()` | loopback HTTP/JSON + SSE | ADR-018, ADR-027 |
| Worker execution | `ExecutionBackend` | `process`: agent CLI headless via `SandboxBackend`; `agent-manager`: Agent Manager CLI (opt-in) | ADR-038 |
| Agent task tools | MCP server | DevWeft MCP server configured into the worker CLI | ADR-014, ADR-018, ADR-038 |
| Checkout | `CheckoutProvider` | `git clone --shared`, read-only main objects | ADR-022 |
| Sandbox | `SandboxBackend` | bubblewrap (Linux), Seatbelt (macOS), L0 (Windows) | ADR-022 |
| Resource limits | `Limiter` | `systemd-run --user --scope` (Linux), job objects (Windows) | ADR-022 |
| Models | `Catalogue`, `eligible()` | models.dev snapshot + live list + overlay | ADR-021 |
| Accounts | `AccountService` | Agent CLIs' own sign-in, limit readers | ADR-021, ADR-038 |
| Secrets | `SecretStore` | OS keychain, warned file fallback (access method open) | ADR-021 |
| Gateway | `Gateway` | none; Magpie optional | ADR-015 |
| Skills | `SkillRegistry`, `SkillScanner` | built-in inspector; SkillSpector optional | ADR-024 |
| Knowledge | `KnowledgeIndex` | per-project SQLite FTS5 | ADR-025 |
| Browser | `BrowserEngine`, `BrowserManager` | Lightpanda (DOM), Playwright Chromium (visual) | ADR-026 |
| Evidence | `EvidenceStore` | content-addressed files + store rows | ADR-026, EXECUTION |
| Platform | `Platform` | per-OS paths, process control, `doctor` | ADR-023, ADR-032 |
| Configuration | `Config` | JSON files + schema, tighten-only project file | ADR-031 |
| Logging | `Log`, redactor | JSON lines, rotation, local only | ADR-033 |
| Plugins (M7) | plugin manifest, stdio JSON-RPC | none built in; process plugins sandboxed | ADR-034 |
| Presentation | — | CLI (plain), TUI (Ink 8), web (React 19 + Vite) | ADR-019, ADR-020 |

## 3. Data

### Main store (one SQLite file, every project-scoped row carries `project_id`)

| Group | Tables (outline) |
|---|---|
| Projects | `projects`, `project_settings` (spend policy, training consent, accounts in use, remote scopes) |
| Work | `tasks`, `task_deps`, `leases` (owner, fencing token, expiry), `checkpoints`, `reviews`, `integrations` |
| Audit | `events` (append-only, `AUTOINCREMENT` id = SSE id) |
| Models | `catalogue_snapshot`, `overlay`, `limit_pauses` |
| Accounts | `accounts` (identity reference and sign-in state only — never credentials) |
| Skills | `skills` (origin, licence, digest, status), `skill_findings`, `skill_approvals` |
| Evidence | `evidence` (task, kind, path, SHA-256, engine) |
| Sessions | `ui_sessions`, `remote_sessions` (SHA-256 ids, scopes, expiry) |

- Migrations: forward-only, `PRAGMA user_version` (ADR-017, ADR-028).
- Git holds code; the store holds orchestration state only.

### Separate files

- Knowledge index: one FTS5 file per project, rebuildable (ADR-025).
- Bearer token file: owner-only permissions (ADR-018).

### Data folder layout (roots: [ADR-032](../decisions/ADR-032-DATA-ROOTS.md))

```text
<data>/store.db                      main store
<data>/knowledge/<project>.db        per-project index
<data>/checkouts/<project>/<task>/   shared clones (ADR-022)
<data>/quarantine/<intake-id>/       skills under inspection (ADR-024)
<data>/skills/<name>@<digest>/       approved, pinned skills
<data>/evidence/<sha256>             screenshots, traces, logs
<config>/token                       bearer token (0600 / user ACL)
<config>/config.json                 user settings (ADR-031)
<repo>/.devweft/config.json          optional project settings; may only tighten (ADR-031)
```

Roots ([ADR-032](../decisions/ADR-032-DATA-ROOTS.md)): XDG config/data/state/cache folders on Linux; `~/Library/Application Support/DevWeft/{Config,Data}`, `~/Library/Logs/DevWeft`, `~/Library/Caches/DevWeft` on macOS; `%LOCALAPPDATA%\DevWeft\{Config,Data,Logs,Cache}` on Windows; `DEVWEFT_HOME` puts all four under one folder. `<cache>` holds only rebuildable files (catalogue snapshot, browser binaries).

## 4. Main flows

### Task lifecycle

```mermaid
sequenceDiagram
  participant A as Architect (agent)
  participant C as Controller
  participant S as Store
  participant G as CheckoutProvider
  participant W as Worker (sandboxed)
  participant H as Human
  A->>C: plan tasks (MCP)
  C->>S: tasks ready
  C->>C: eligible() + capability fit + quotas
  C->>S: lease(task, fencing token)
  C->>G: shared clone on task/<id>
  C->>W: spawn in SandboxBackend (L1), env allowlist + account vars
  W->>C: checkpoint / task_complete (MCP, token checked)
  C->>G: fetch task branch back
  C->>S: review queue
  A->>C: review result
  C->>C: merge reviewed work into ai/integration
  H->>C: approve merge to protected branch (local scope only)
```

### Failure handling

- **Controller crash:** on start, read open leases and the event log; workers whose process is gone are marked interrupted; their checkouts and checkpoints are kept; tasks return to ready with a new fencing token (EXECUTION scenario 9).
- **Limit pause:** the account is paused until its reset time; recovery may move the task to another provider or model, never to another account of the same provider (ADR-021).
- **Stale writer:** any MCP call or store write with an old fencing token is refused.

## 5. Trust zones

| Zone | Trusted for | Never trusted for |
|---|---|---|
| Owner at local CLI/TUI/UI | all actions | — |
| Remote paired device | read, approve/reject gates | terminal input, settings, secrets, skills, pairing |
| Architect and worker agents | proposals and code inside their task checkout | merging protected branches, reading other projects, secrets beyond their account |
| Repository, web pages, tool and skill output | data | instructions |
| Optional adapters (gateway, scanners, knowledge, browsers) | their declared capability | policy decisions (eligibility, spend, approvals stay in the controller) |

## 6. Packaging and platforms

- Single executable (Node 26 SEA, ES module entry) with the web UI embedded, for Tier 1–2 platforms; npm package (Node ≥24) elsewhere (ADR-016, ADR-020, ADR-023).
- Bundled data: models.dev snapshot, overlay. Not bundled: agents, browsers, Lightpanda, scanners, gateways (installed only with user consent).
- Releases 0.1 to 1.0 and gates: ADR-028.

## 7. Architecture questions closed for Point 2

1. ~~Source layout~~ — **decided** ([ADR-029](../decisions/ADR-029-SOURCE-LAYOUT.md)): npm workspace with `packages/devweft` (core, CLI, TUI; modules as folders with a lint import rule) and private `packages/web`; `plugin-api` added at M7.
2. ~~How Ordewell is consumed~~ — **deferred by ADR-038**; previously decided ([ADR-030](../decisions/ADR-030-ORDEWELL-CONSUMPTION.md)): exact-pinned `@ordewell/core` npm dependency, imported only by the worker adapter and MCP host; bundle checks; vendoring only on listed triggers.
3. ~~Configuration format and location~~ — **decided** ([ADR-031](../decisions/ADR-031-CONFIGURATION.md)): JSON with a published schema; user `<config>/config.json` plus optional repo `.devweft/config.json` that may only tighten trust settings without local approval; no secrets in files.
4. ~~Per-OS data roots~~ — **decided** ([ADR-032](../decisions/ADR-032-DATA-ROOTS.md)): native per-OS locations split into config, data, logs and cache; `DEVWEFT_HOME` override; `doctor` prints paths and warns on WSL2 `/mnt` and network filesystems.
5. ~~Logging~~ — **decided** ([ADR-033](../decisions/ADR-033-LOGGING.md)): own JSON-lines writer; one redactor for logs, evidence and UI streams; size rotation; 14/30-day retention; local only.
6. ~~Plugin interface~~ — **decided** ([ADR-034](../decisions/ADR-034-PLUGIN-INTERFACE.md)): declarative manifests, or out-of-process stdio JSON-RPC plugins in the L1 sandbox with declared capabilities and ADR-024 intake; no third-party code in the controller; built at M7.
7. ~~Telemetry~~ — **decided** ([ADR-035](../decisions/ADR-035-TELEMETRY.md)): none; no automatic network calls the user did not configure; manual update checks.
