# Decisions

| ID | Status | Decision |
|---|---|---|
| DW-ADR-001 | Confirmed | Product name DevWeft; public repository; Apache License 2.0 |
| DW-ADR-002 | Confirmed | Terminal-first, local web interface, Linux/Ubuntu, Windows and macOS where possible |
| DW-ADR-003 | Confirmed | Multi-project, multi-provider, multiple authorised accounts, dynamic architect roles |
| DW-ADR-004 | Confirmed | Independent development while architects unavailable; OpenCode/gateway as primary and fallback when eligible |
| DW-ADR-005 | Confirmed | Review skills before registration; safe additions under policy, flag uncertain ones |
| DW-ADR-006 | Confirmed | Optional onboarding, GitHub approval, hardware-aware infrastructure approval, low-cost optional remote access |
| DW-ADR-007 | Confirmed | Replace fragmented management experience with one open-source application |
| DW-ADR-008 | Proposed | Independent controller, one scheduler and durable state, per-task checkout isolation (shared clones, [ADR-022](ADR-022-WORKER-ISOLATION.md)) and explicit approval gates |
| DW-ADR-009 | Confirmed (language/runtime ADR-016, database ADR-017, IPC/adapter ADR-018, web UI ADR-019, TUI/CLI ADR-020) | Core stack resolved |
| DW-ADR-010 | Confirmed (gateway ADR-015; catalogue, eligibility and accounts ADR-021) | Keychain access method open |
| DW-ADR-011 | Confirmed (sandbox/isolation ADR-022, OS matrix ADR-023, skill intake ADR-024, knowledge backend ADR-025, browser manager ADR-026, remote access ADR-027) | Adapter installs and real-transport tests remain open items |
| DW-ADR-012 | Confirmed ([ADR-028](ADR-028-RELEASES-GATES-BRANCH-POLICY.md)) | Applying the GitHub ruleset and agent GitHub access remain with the owner |
| DW-ADR-013 | Confirmed | [Option C: modular open-source component reuse, not a wholesale fork or complete rewrite](ADR-013-MODULAR-REUSE.md) |
| DW-ADR-014 | Confirmed | [Execution boundary: DevWeft-owned controller; Ordewell runner layer reused as pinned library behind a DevWeft worker interface](ADR-014-EXECUTION-BOUNDARY.md) |
| DW-ADR-015 | Confirmed | [Provider gateway optional and replaceable; default none (OpenCode native providers); Magpie first adapter, API-key/local only; Free Claude Code optional; OmniRoute catalogue reference only](ADR-015-PROVIDER-GATEWAY.md) |
| DW-ADR-016 | Confirmed | [Core language/runtime: strict TypeScript on Node.js 24 LTS+, controller and Ordewell runner layer in one supervised process; SEA distribution with npm fallback](ADR-016-CORE-LANGUAGE-RUNTIME.md) |
| DW-ADR-017 | Confirmed | [Durable store: `node:sqlite` behind a DevWeft Store port; WAL, single writer, fencing-token leases, event table; `better-sqlite3` fallback](ADR-017-DURABLE-STORE.md) |
| DW-ADR-018 | Confirmed | [IPC and adapter protocol: loopback HTTP/JSON + SSE with one admission function (token, Host, Origin, one-time UI bootstrap); MCP for agents and tools; ACP via Ordewell](ADR-018-IPC-ADAPTER-PROTOCOL.md) |
| DW-ADR-019 | Confirmed | [Local web UI: React 19 + Vite + strict TypeScript SPA embedded in the SEA, strict CSP; selected Ordewell components copied and adapted; Preact fallback](ADR-019-WEB-UI-FRAMEWORK.md) |
| DW-ADR-020 | Confirmed | [Terminal interface: Ink 8 TUI with bounded live views; plain CLI commands and `logs -f`; SEA embeds Node 26 LTS with an ES module entry (amends ADR-016)](ADR-020-TUI-AND-CLI.md) |
| DW-ADR-021 | Confirmed | [Provider catalogue (models.dev snapshot + live listing + reviewed overlay), deterministic eligibility (unknown price = paid, per-project training consent), native-sign-in accounts without same-provider failover, keychain secrets](ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md) |
| DW-ADR-022 | Confirmed | [Worker isolation: per-task `git clone --shared` with read-only main object store; whole worker process in bubblewrap/Seatbelt (L1), sealed runs (L2), opt-in containers (L3); Windows labelled reduced isolation](ADR-022-WORKER-ISOLATION.md) |
| DW-ADR-023 | Confirmed | [OS support matrix: Tier 1 Linux glibc x64/arm64 and macOS arm64; Tier 2 Windows x64 (reduced isolation) and WSL2; Tier 3 best effort; per-adapter capability matrix generated from CI](ADR-023-OS-SUPPORT-MATRIX.md) |
| DW-ADR-024 | Confirmed | [Skill intake: DevWeft-owned quarantine, Agent Skills validation, inventory and tree-digest pinning; optional scanners (SkillSpector first, static, sealed) behind a port; never labelled safe](ADR-024-SKILL-INTAKE-AND-SCANNING.md) |
| DW-ADR-025 | Confirmed | [Knowledge backend: per-project SQLite FTS5 index (BM25; trigram opt-in) via an MCP search tool; XERJ and Graphify optional adapters; no embeddings by default](ADR-025-KNOWLEDGE-BACKEND.md) |
| DW-ADR-026 | Confirmed | [Browser manager: capability-routed engines (Lightpanda for DOM, Playwright Chromium for visual/E2E), per-task contexts, route-level origin allowlist, hashed evidence](ADR-026-BROWSER-MANAGER.md) |
| DW-ADR-027 | Confirmed | [Remote access: loopback listener behind SSH same-port forward or a private VPN with HTTPS proxy; opt-in remote mode with host allowlist, local pairing codes, `__Host-` cookies, read+approve scopes, revocation and 12 h expiry](ADR-027-REMOTE-ACCESS.md) |
| DW-ADR-028 | Confirmed | [Releases 0.1–1.0 mapped to milestones and EXECUTION scenarios; per-PR and release gates; `main` ruleset with no agent bypass; branch naming; opt-in automatic integration into `ai/integration` and user-chosen pull request targets on Git hosts (amended 2027-01-02)](ADR-028-RELEASES-GATES-BRANCH-POLICY.md) |
| DW-ADR-029 | Confirmed | [Source layout: two-package npm workspace (`packages/devweft` for core, CLI and TUI; private `packages/web`); module boundaries by lint rule; `plugin-api` at M7](ADR-029-SOURCE-LAYOUT.md) |
| DW-ADR-030 | Confirmed | [Ordewell consumed as an exact-pinned `@ordewell/core` npm dependency behind `WorkerAdapter`; gated upgrades; bundle checks; vendoring triggers](ADR-030-ORDEWELL-CONSUMPTION.md) |
| DW-ADR-031 | Confirmed | [Configuration: JSON files with a published schema; user file plus optional repository file that may only tighten trust settings without local approval; no secrets in files](ADR-031-CONFIGURATION.md) |
| DW-ADR-032 | Confirmed | [Data roots: native per-OS locations split into config, data, logs and cache; `DEVWEFT_HOME` single-folder override](ADR-032-DATA-ROOTS.md) |
| DW-ADR-033 | Confirmed | [Logging: own JSON-lines writer, one redactor for logs, evidence and UI streams, size rotation, local-only retention](ADR-033-LOGGING.md) |
| DW-ADR-034 | Confirmed (delegated) | [Plugin interface: declarative manifests or sandboxed out-of-process stdio JSON-RPC plugins with declared capabilities; no third-party code in the controller; M7](ADR-034-PLUGIN-INTERFACE.md) |
| DW-ADR-035 | Confirmed (delegated) | [No telemetry; no automatic network calls the user did not configure; manual update checks](ADR-035-TELEMETRY.md) |
| DW-ADR-036 | Confirmed | [OpenSpec mandatory for every feature, behaviour or architectural change: propose, approve, apply, validate, archive; traceability rules in `openspec/config.yaml`](ADR-036-OPENSPEC-WORKFLOW.md) |
| DW-ADR-037 | Confirmed | [Graphify (local deterministic graph, project-level Claude Code and OpenCode integration) and a reviewed development skill inventory](ADR-037-GRAPHIFY-AND-SKILLS.md) |
| DW-ADR-038 | Confirmed | [Integration-first: DevWeft is the governance layer with one authoritative task store; Agent Manager is the execution substrate behind `ExecutionBackend`; Ordewell deferred; amends ADR-013/014/015/020/022/025/029](ADR-038-INTEGRATION-FIRST.md) |
| DW-ADR-039 | Confirmed | [Development operations: Agent Manager queue with IMPL/REVIEW task pairs, dynamic worker pool, manual architect lease and Codex standby, model allocation; amends ADR-036 concurrency](ADR-039-DEVELOPMENT-OPERATIONS.md) |
| DW-ADR-040 | Confirmed | [Architect lease file with deterministic failover and handback (Codex, then Cursor backups), fencing by epoch and git hooks; amends ADR-039 §5](ADR-040-ARCHITECT-FAILOVER.md) |
| DW-ADR-041 | Confirmed | [Guided setup, key vault (OS keychain tools), roles designer, recipes, UI-confirmed overlay writes, premium web UI (Motion, Radix, Lucide) and terminal mission control; amends ADR-021](ADR-041-GUIDED-SETUP-AND-PREMIUM-UX.md); amended 2027-01-02 for Git tokens |
| DW-ADR-042 | Confirmed | [TokenEconomizer (cost control, propose-only tool pruning, owner exception for its OpenCode plugin) and Elephant-Goldfish Model (fresh-context design review) installed for development and integrated into the product: detect and offer in setup, EGM review step, savings shown from TokenEconomizer's own reports](ADR-042-TOKENECONOMIZER-AND-EGM.md) |
| DW-ADR-043 | Confirmed | [Freeze the `pack.json` envelope (v1) and folder-only import](ADR-043-PACK-FORMAT-FREEZE.md) |
| DW-ADR-044 | Confirmed | [Live agent sessions on a private tmux server](ADR-044-LIVE-AGENT-SESSIONS.md) |
| DW-ADR-045 | Confirmed | [DevWeft owns a local free-model router: Kilo built in after consent, OpenCode Zen only via OpenCode, DSH opt-in, no impersonation or account pooling](ADR-045-FREE-MODEL-ROUTER.md) |
| DW-ADR-046 | Confirmed | [Phone control: installable web app, operate scope, passkey re-confirm, Web Push (amends ADR-027); passkey for raising the integration mode and undoing an integration (amended 2027-01-02)](ADR-046-PHONE-CONTROL.md) |

New decisions must state context, alternatives, decision owner, status, evidence, consequences and reversal plan. No technology is selected merely by appearing in the register.
