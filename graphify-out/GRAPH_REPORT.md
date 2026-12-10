# Graph Report - DevWeft  (2026-12-10)

## Corpus Check
- 885 files · ~762,533 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 6, .css 1)

## Summary
- 10827 nodes · 18904 edges · 632 communities (603 shown, 29 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 1608 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6c829d51`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ADDED Requirements
- SESSION-HANDOVER.md
- harness.py
- devweft/package.json
- eligibility_gate.mjs
- ipc_gate.mjs
- skill_intake_gate.mjs
- browser_gate.mjs
- ADDED Requirements
- ADDED Requirements
- Requirements
- Requirements
- specialist-tools.test.ts
- sqlite_gate.mjs
- knowledge_gate.mjs
- Requirement: Interruption and recovery transitions
- Requirement: Interruption and recovery transitions
- ADDED Requirements
- Store
- ADDED Requirements
- Technical architecture (Point 2)
- config.yaml
- Requirements
- ADDED Requirements
- devweft_watchdog.py
- ADDED Requirements
- Foundation candidates — selected source review
- Proposal: task-lifecycle-controller
- Requirements
- ADR-028 — Release milestones, validation gates and branch policy
- DevWeft — session handover
- ADDED Requirements
- eligible
- ADR-015 — Provider gateway: optional, replaceable, API-key/local only
- sea.ts
- home
- Decisions
- Task execution and evidence
- ADR-014 — Execution boundary: DevWeft controller, Ordewell runner layer as library
- ADR-016 — Core language and runtime: TypeScript on Node.js, one process
- ADR-017 — Durable store: node:sqlite behind a DevWeft Store port
- ADR-018 — IPC and adapter protocol: loopback HTTP/JSON + SSE; MCP for agents and tools
- ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components
- ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands
- ADR-021 — Provider catalogue, model eligibility and account policy
- SandboxBackend
- ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities
- ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port
- KnowledgeIndex
- BrowserEngine
- ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions
- ADR-036 — OpenSpec is the mandatory specification-driven workflow
- Proposal: Provider catalogue, model eligibility and accounts
- Requirements
- ADR-013 — Modular open-source component reuse
- ADR-032 — Per-OS data roots with a single-folder override
- Decisions
- test_devweft_watchdog.py
- serve-learning.test.ts
- remote_gate.mjs
- ADR-035 — No telemetry; no automatic network calls the user did not configure
- Research and component selection
- playwright.ts
- mcp/index.ts
- Requirements
- DevWeft — project status
- Requirements
- Requirement: Redactor matches registered secrets and built-in token shapes
- Requirement: Fenced leases and stale-writer refusal
- MODIFIED Requirements
- Requirement: Interruption and recovery transitions
- store/index.ts
- ADDED Requirements
- Requirements
- ADDED Requirements
- Design: Logging module (M1-03c)
- Requirement: Doctor command reports paths, warnings and checks
- Requirement: Exit reasons map to task-lifecycle events
- controller/index.ts
- platform/index.ts
- learning.ts
- Tasks
- store.ts
- accounts/index.ts
- ADDED Requirements
- MODIFIED Requirements
- MODIFIED Requirements
- checkout/index.ts
- Requirement: Global and per-project concurrency limits
- Requirement: Permissions
- Requirement: Review queue and ai/integration integration
- Requirement: Task CLI commands
- Requirements
- ADDED Requirements
- cli/index.ts
- execution/index.ts
- Requirement: Checkpoints
- Requirement: Leases with fencing tokens
- createApiServer
- Requirement: MCP task tools
- Requirement: Per-task checkout
- Requirement: Store schema
- CLAUDE.md
- AGENTS.md
- Spec Delta
- Requirement: Global and per-project concurrency limits
- Requirement: Permissions
- Requirement: Review queue and ai/integration integration
- Requirement: Task CLI commands
- Requirement: Checkpoints
- Requirement: Leases with fencing tokens
- Requirement: Loopback HTTP/JSON and SSE task endpoints
- Requirement: MCP task tools
- Requirement: Per-task checkout
- Requirement: Store schema
- ADDED Requirements
- Requirements
- Requirements
- Requirement: Exit reasons map to task-lifecycle events
- ADDED Requirements
- Requirements
- Requirements
- Decisions
- Decisions
- Decisions
- ADDED Requirements
- Proposal
- tui/index.ts
- SkillRegistry
- onboarding.ts
- Requirements
- ADDED Requirements
- Requirements
- ADDED Requirements
- Requirement: Inspection never executes skill code
- registry.ts
- Requirement: High-severity file inventory findings
- Requirement: High-severity file inventory findings
- Tasks
- Manual test guide (owner)
- Requirement: Agent Skills validation
- Requirement: Tree digest
- browser.ts
- ranking/index.ts
- Requirement: Agent Skills validation
- Requirement: Tree digest
- Requirement: High blocked; owner override per digest
- Requirement: Local-only approval and override
- Requirement: Medium-severity inventory findings and allowed-tools
- Requirement: High blocked; owner override per digest
- Requirement: Local-only approval and override
- Requirement: Medium-severity inventory findings and allowed-tools
- Requirement: External scanners behind the port
- Requirement: Incomplete scan is never clean
- Requirement: Low one-click approval
- Requirement: Medium human review
- Requirement: Never labelled safe
- Requirement: Risk classification
- Requirement: Sealed scanner execution
- Requirement: External scanners behind the port
- Requirement: Incomplete scan is never clean
- Requirement: Low one-click approval
- Requirement: Medium human review
- Requirement: Never labelled safe
- Requirement: Risk classification
- Requirements
- Requirement: Quarantine landing
- PluginHost
- ADDED Requirements
- Requirements
- ADDED Requirements
- Requirements
- ADDED Requirements
- ADDED Requirements
- Requirements
- Requirements
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- Requirements
- Requirements
- Requirements
- ADDED Requirements
- Requirements
- onboard.test.ts
- Requirements
- ADDED Requirements
- Requirements
- ADDED Requirements
- ADDED Requirements
- Requirements
- Requirements
- ADDED Requirements
- Requirements
- ADDED Requirements
- Requirements
- ADDED Requirements
- Requirements
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- Design: presentation-surfaces
- Decisions
- ref_node_http
- localmodels/index.ts
- Requirement: Level detection is probed with reasons, never a false L1
- Decisions
- plugins/index.ts
- Proposal
- Proposal
- Proposal
- Proposal
- Proposal
- config/index.ts
- Proposal
- Proposal
- Proposal
- Proposal
- Proposal
- ordewell-standalone.test.ts
- Decisions
- transparency.ts
- ExecutionBackend
- Product vision
- Tasks
- Tasks
- device/index.ts
- Tasks: presentation-surfaces
- Tasks
- Skills, capabilities and security
- MODIFIED Requirements
- Tasks
- Gateway
- Tasks
- Tasks
- host.test.ts
- Product requirements (initial baseline)
- DevWeft
- release.ts
- compilerOptions
- Requirement: Worker start is adapter-owned and leased-only
- package.json
- Requirement: Modules import each other only through their port file
- Requirement: Level detection is probed with reasons, never a false L1
- src/main.tsx
- Requirement: Modules import each other only through their port file
- MODIFIED Requirements
- .explain
- leadership.ts
- Requirement: MCP task tools
- Design: M1-03a Platform module
- ADDED Requirements
- 2026-12-09-integration-first-alignment/design.md
- ADDED Requirements
- 2026-12-09-m1-01-repository-scaffold/proposal.md
- ADDED Requirements
- 2026-12-09-m1-01-repository-scaffold/design.md
- 2026-12-09-integration-first-alignment/tasks.md
- 2026-12-09-m1-01-repository-scaffold/tasks.md
- mcp/knowledge-search.test.ts
- Store
- Requirements
- createController
- models/index.ts
- log/index.ts
- web/package.json
- Controller
- store/types.ts
- sandbox_gate.mjs
- indexfile.ts
- Design: Configuration module (M1-03b)
- Requirement: Scheduler tick leasing and expiry
- ADDED Requirements
- Requirement: Doctor command reports paths, warnings and checks
- Design — M5-01 web UI foundation
- Tasks: M1-07 Loopback API module
- Design: M1-04 Store module
- Requirement: Leases with fencing tokens
- Requirement: Worker start is adapter-owned and leased-only
- assess
- ADDED Requirements
- DataRoots
- 2026-12-09-m1-13-release-gate/proposal.md
- Decisions
- Decisions
- secret-scan.ts
- openspec-explore/SKILL.md
- Requirement: One redactor runs before every sink
- plugins-view.ts
- Requirement: Release artefacts are deterministic and checksummed
- Proposal
- Proposal
- Proposal
- Decisions
- Requirement: Logs command reads local logs
- omniroute.ts
- Requirement: Doctor command reports paths, warnings and checks
- Proposal
- Requirement: Checkout cloning never exposes main
- sandbox/index.ts
- catalogue/catalogue.ts
- MODIFIED Requirements
- steps
- Requirement: M1 key inventory, defaults and widening-hash approval binding
- Proposal: Logging module (M1-03c)
- Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases
- .get
- Requirement: Per-task checkout
- Requirement: doctor reports available levels with reasons
- Requirement: Controller crash restart reconciliation
- Proposal
- Design: M7-04b specialist tools on the per-attempt MCP server
- Decisions
- Requirement: Account state gates eligibility
- MODIFIED Requirements
- Redactor
- client.ts
- Requirement: Config commands validate before writing
- ADDED Requirements
- Requirement: Interruption and recovery transitions
- Settled decisions
- Requirement: Stale-writer refusal
- Requirement: Store schema
- landSkill
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Requirement: Fenced leadership lease accessors
- Requirement: Training on prompts requires per-project consent, asked once at setup
- Requirement: Task CLI commands
- 2026-12-09-m1-12-restart-reconciliation/proposal.md
- onboarding.test.ts
- MODIFIED Requirements
- Tasks: M1-04 Store module
- Requirement: UI session bootstrap
- ADDED Requirements
- serve.ts
- Requirement: Loopback HTTP/JSON and SSE task endpoints
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- remote/remote.ts
- Decisions
- ADR-031 — Configuration: JSON files with schema; repository files may only tighten
- ADDED Requirements
- test_devweft_watchdog.py
- Requirement: Loopback-only versioned contract
- Upstream
- LeadershipLease
- evidence.ts
- sync.ts
- createRemoteService
- scanners.ts
- 2026-12-09-m1-12-restart-reconciliation/tasks.md
- resolveGatewayRoute
- Requirement: Task contract
- 2026-12-09-m1-03b-configuration/README.md
- 2026-12-09-m1-04-store/README.md
- 2026-12-09-m1-06-task-state-machine/README.md
- checkRelease
- PwPage
- Proposal
- Proposal
- Decisions
- Release 0.2 runbook (owner)
- cmd_lease
- eligible.test.ts
- Decisions
- 2026-12-10-m1-14-reviewed-overlay/design.md
- Tasks: M8-04 end-to-end fixes (GitHub #76)
- plugins/intake.test.ts
- .search
- 2026-12-09-m1-13-release-gate/design.md
- Third-party notices
- Design: Lint gate with oxlint (M1-16)
- plan_notifications
- Requirement: Stale-writer refusal
- Config
- TRACEABILITY.md
- Scope
- Settled implementation decisions
- decisions.test.ts
- Decisions
- ui-gate/main.tsx
- Requirement: Account state gates eligibility
- Decisions
- ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention
- knowledge/index.ts
- createSocketForwarder
- PwPage
- Proposal
- Requirement: Eligibility candidates are backed by provider evidence
- Requirement: CLI subcommands
- Requirements
- catalogue/catalogue.test.ts
- compilerOptions
- Proposal
- Proposal
- Requirement: Fenced leadership lease accessors
- Requirement: Forward-only numbered migrations
- Requirement: Open a WAL single-writer store
- Decisions
- createMcpServer
- .sync
- candidates.ts
- Tasks: M7-04b specialist tools on the per-attempt MCP server
- Proposal: M6-05 macOS and Windows sandbox backends and OS CI
- remote/remote.test.ts
- specialist-tools.test.ts
- Requirement: Plugin approvals in the UI
- Requirement: Append-only events with never-reused ids
- Requirement: Hashed UI sessions in the store
- Requirement: Reviews rows are written and read by the store
- Requirement: Schema tables and project_id
- 2026-12-10-m2-priced-candidate-resolution/tasks.md
- store Specification
- Requirement: Expired leases are readable from the store
- Requirement: UI session bootstrap
- Requirement: Persisted task attempt counter
- check-boundaries.ts
- MODIFIED Requirements
- RemoteService
- gitignore.ts
- Proposal
- Release 0.3 runbook (owner)
- cli/doctor.ts
- Design: M8-04 end-to-end fixes (GitHub #76)
- Tasks
- StoredEvidence
- Proposal
- Design
- ADDED Requirements
- Proposal
- GitRunner
- Requirement: Configured gateway feeds route evidence to the controller
- config.ts
- Proposal
- createRedactor
- Requirement: CI runs the gates on every change
- Tasks
- 2026-12-10-m3-08-release-0-3-wiring/proposal.md
- Requirement: Sandbox-unavailable releases the lease and offers L0
- Requirement: Dispatch activates selected skills or refuses the attempt
- ADDED Requirements
- learn.test.ts
- Requirement: `--json` machine output
- Requirement: M2 key inventory for catalogue refresh and gateway
- Requirement: Catalogue snapshot refresh is opt-in only
- Requirement: Exit reasons map to task-lifecycle events
- execution.test.ts
- ADR-029 — Source layout: two-package npm workspace
- Requirement: Tasks run browser checks through the controller with evidence
- StoredSkillAgentPath
- Requirement: Owner adds a skill through the controller
- Requirement: Exit reasons map to task-lifecycle events
- Requirement: Presets set ordinary, overridable defaults only
- Design
- Requirement: Quarantine landing
- Contributing
- Proposal: M6-06 SEA single-executable packaging
- markdown.ts
- Design
- release.test.ts
- 2026-12-10-m1-02-ci-typecheck/proposal.md
- Settled implementation decisions
- ADDED Requirements
- Proposal: M7-01 plugin host core
- Proposal
- 2026-12-10-m5-01-web-ui-foundation/proposal.md
- Decisions
- Requirement: CI refuses a disallowed or undetectable licence
- Decisions
- Requirement: Quota view shows only known quota with its source
- Decisions
- Requirement: Scheduler tick leasing and expiry
- Proposal
- Decisions
- 2026-12-10-m1-14-reviewed-overlay/proposal.md
- api/remote-access.test.ts
- plugin.test.ts
- Decisions
- 2026-12-10-m3-09-worker-supervision/proposal.md
- 2026-12-10-m6-01-adaptive-concurrency/proposal.md
- Requirement: Scheduler adapts live worker concurrency to the device
- Requirement: Scheduler tick leasing and expiry
- canApprove
- LeaseHooks
- cli/remote-access.test.ts
- plugin.ts
- Proposal: M1-15 TypeScript typecheck to zero
- Proposal: M6-03 third-party transparency completion
- Requirement: maxWorkers caps parallel workers
- overlay.test.ts
- Proposal: M7-04 specialist integrations
- Proposal: M7-04b specialist tools on the per-attempt MCP server
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- serve-plugins.test.ts
- Requirement: Checkout cloning never exposes main
- Design: M6-04 learning support (student preset)
- Typecheck baseline (M1-02)
- Tasks: M6-06 SEA single-executable packaging
- Tasks: CI and typecheck (M1-02)
- ADDED Requirements
- Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B)
- tui.ts
- CliIo
- Requirement: Accessibility baseline
- Requirement: CI refuses a disallowed or undetectable licence
- Design: M1-15 TypeScript typecheck to zero
- Proposal: M6-04 learning support (student preset)
- Proposal
- Proposal: M7-03 remote access (opt-in, paired, scoped)
- Requirement: Widening project values are ignored, reported and approval-bound
- sbom.test.ts
- fixture-plugin.ts
- Requirement: Lint runs as a CI gate
- 2026-12-10-m2-09-provider-quota-view/design.md
- 2026-12-10-m3-09-worker-supervision/design.md
- 2026-12-10-m3-09-worker-supervision/tasks.md
- mermaid.test.ts
- handleToolCall
- Requirement: Accessibility baseline in initial views
- Requirement: Approval UX with scope gate
- Requirement: Approvals view with scope gate
- Requirement: Built assets served only when present
- Requirement: Explicit failure and empty states
- Requirement: Failure states are explicit
- Requirement: Inert Markdown rendering
- Requirement: Live logs virtualised over SSE
- Requirement: Markdown rendered with HTML disabled
- Requirement: Mermaid diagrams sandboxed
- Requirement: Same-origin serving behind admission
- Requirement: Static serving behind admission
- Requirement: Strict CSP
- Requirement: Strict CSP on static responses
- Requirement: Task views over the existing contract
- Requirement: Untrusted content rule
- Requirement: Views cover control surface
- Requirement: Virtualised logs
- Requirement: Controller candidates are built from stored evidence and ranked
- 2026-12-10-m5-03-tui/proposal.md
- Design: M6-03 third-party transparency completion
- Proposal: M7-02 plugin intake core (part A)
- Tasks: M7-03 remote access
- Proposal: M8-01 L2 sealed sandbox runs
- diff.test.ts
- Remote access (owner)
- checkLicences
- 2026-12-10-m5-02-web-ui-views/proposal.md
- Requirement: CLI subcommands
- Requirement: Serve supervises the process adapter
- Tasks: M7-02 plugin intake core (part A)
- Proposal: M8-02 Windows owner-only ACL for data roots
- logs.ts
- Proposal: M8-03 plugin approvals in the web UI (#75)
- 2026-12-10-m2-priced-candidate-resolution/proposal.md
- Requirement: Three-layer catalogue
- serve-device.test.ts
- requireHumanPrincipal
- ADR-030 — Consuming Ordewell: exact-pinned npm dependency
- Tasks
- Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap)
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox)
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- test/api.test.ts
- Design
- Proposal: M2-01 Provider catalogue (#32)
- Requirement: Project registry rows are stored
- Requirement: Licence (About) view
- Requirement: Skill approvals in the UI
- Requirement: Task diff route over checkpoint state
- Requirement: Stream resume and connection state
- Requirement: Level detection is probed with reasons, never a false L1
- 2026-12-10-m1-15-typecheck-zero/tasks.md
- Requirement: SSE streams resume by event id
- SEA packaging
- Tasks
- Design: M8-06 L1 agent paths (GitHub #80)
- Architect handover record
- Requirement: Unsupported platforms report every level unavailable
- Requirement: Project files only tighten trust settings
- Tasks: Lint gate with oxlint (M1-16)
- Tasks
- 2026-12-10-m3-08-release-0-3-wiring/design.md
- Design: M2-01 Provider catalogue
- Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- Requirement: UI session bootstrap
- Requirement: M1 key inventory, defaults and widening-hash approval binding
- Requirement: Three-layer catalogue
- Requirement: Controller candidates are built from stored evidence and ranked
- Requirement: Spend policy gates price classes; unknown under budget needs approval
- Requirement: Plugin approvals in the UI
- Requirement: L2 sealed runs are offline and read-only
- preset.test.ts
- Design: Project onboarding (M4-02)
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- Requirement: Agent definitions declare home sign-in folders, resolved at launch
- Requirement: Presets set ordinary, overridable defaults only
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Requirement: Capability fits the role
- Requirement: Training on prompts requires per-project consent, asked once at setup
- Requirement: L1 confines the whole worker process where available
- Requirement: Windows offers L0 only, labelled reduced isolation
- Approval and dependencies
- Requirement: CLI bearer token
- Requirement: Live listing comes from the runner and the gateway
- Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry
- Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free
- Requirement: Project allow and deny lists filter eligibility, deny wins
- Requirement: Recovery candidates are eligible models on a different provider
- Requirement: Project registry rows are stored
- Requirement: All processes start only through SandboxBackend
- Requirement: doctor reports available levels with reasons
- Requirement: L0 is always available with clone, allowlist, group kill and limits
- Requirement: L0 runs on Linux with cleared env, group kill and reported limits
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- Requirement: L2 runs on Linux sealed by bubblewrap
- Requirement: L2 runs on macOS sealed by Seatbelt
- Requirement: Unavailable L1 is reported, L0 offered under its label, never silent
- Requirement: Import reads GitHub issues only with read-issues scope
- Requirement: Import creates draft tasks from existing specs
- Requirement: Reasons form a closed set, are all reported, in canonical order
- Requirement: Licence detection and unknown licence
- Requirement: Owner adds a skill through the controller
- Requirement: Work continues without an architect
- Requirement: Full-network acknowledgement in the UI
- Requirement: Plugin text rendered inert
- Requirement: L0 runs on Windows labelled reduced isolation
- Requirement: L1 runs on macOS confined by Seatbelt

## God Nodes (most connected - your core abstractions)
1. `eligible()` - 183 edges
2. `openStore()` - 146 edges
3. `Store` - 132 edges
4. `ServeHandler` - 119 edges
5. `Store` - 101 edges
6. `DataRoots` - 98 edges
7. `createApiServer()` - 97 edges
8. `loadConfig()` - 73 edges
9. `sanitize()` - 70 edges
10. `createController()` - 65 edges

## Surprising Connections (you probably didn't know these)
- `D3. Writer and files; paths passed in (ADR-033, ADR-032)` --references--> `now()`  [INFERRED]
  openspec/changes/archive/2026-12-09-m1-03c-logging/design.md → docs/research/evidence/remote_gate.mjs
- `D3. Accounts module (`src/accounts/`)` --references--> `AccountsError`  [INFERRED]
  openspec/changes/archive/2026-12-10-m2-03-accounts/design.md → packages/devweft/src/accounts/accounts.ts
- `Promotion (spec: Registry promotes only after approval)` --references--> `requireHumanPrincipal()`  [INFERRED]
  openspec/changes/archive/2026-12-10-m3-05-skill-registry/design.md → packages/devweft/src/accounts/accounts.ts
- `Revoke / rollback (local-only)` --references--> `requireHumanPrincipal()`  [INFERRED]
  openspec/changes/archive/2026-12-10-m3-05-skill-registry/design.md → packages/devweft/src/accounts/accounts.ts
- `Testing notes` --references--> `createApiServer()`  [INFERRED]
  openspec/changes/archive/2026-12-10-m5-01-web-ui-foundation/design.md → packages/devweft/src/api/api.ts

## Import Cycles
- 2-file cycle: `packages/devweft/src/models/index.ts -> packages/devweft/src/models/resolve.ts -> packages/devweft/src/models/index.ts`
- 2-file cycle: `packages/devweft/src/execution/agentmanager/index.ts -> packages/devweft/src/execution/index.ts -> packages/devweft/src/execution/agentmanager/index.ts`
- 2-file cycle: `packages/devweft/src/learning/learning.ts -> packages/devweft/src/learning/present.ts -> packages/devweft/src/learning/learning.ts`

## Communities (632 total, 29 thin omitted)

### Community 0 - "ADDED Requirements"
Cohesion: 0.18
Nodes (11): ADDED Requirements, Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: Task contract, Requirement: Work continues without an architect, Scenario: Architect plans a task in draft state, Scenario: Eligible candidate is leased, Scenario: Incomplete draft stays out of the scheduler (+3 more)

### Community 2 - "harness.py"
Cohesion: 0.13
Nodes (6): free_port(), main(), post(), free_port(), main(), winsize()

### Community 3 - "devweft/package.json"
Cohesion: 0.06
Nodes (34): m, target, follow(), metricsWriter(), ADR-0018, App(), App(), count0() (+26 more)

### Community 4 - "eligibility_gate.mjs"
Cohesion: 0.09
Nodes (20): ADR-0010, all, AUTHORISED_ACCESS, catalog, failed, freeTool, has(), ineligibility() (+12 more)

### Community 5 - "ipc_gate.mjs"
Cohesion: 0.18
Nodes (12): freePort(), lanAddress(), rand(), readEvents(), request(), run(), same(), SELF (+4 more)

### Community 6 - "skill_intake_gate.mjs"
Cohesion: 0.10
Nodes (18): c2, c3, clean, copy, d0, dl, frontmatter(), has() (+10 more)

### Community 7 - "browser_gate.mjs"
Cohesion: 0.10
Nodes (13): CHROMIUM_ONLY, domTask, engines, leaked, log, ADR-0026, posted, results (+5 more)

### Community 8 - "ADDED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, Purpose, Requirement: Accounts store identity reference and sign-in state only, never credentials, Requirement: Limit pauses and reset are stored once, in limit_pauses only, Requirement: No failover to another account of the same provider; no pooling or warm-up, Requirement: Only a human may change spend, consent, lists and approvals, Requirement: Subscription access goes through native sign-in only, Scenario: Account CLI reports sign-in state only (+11 more)

### Community 9 - "ADDED Requirements"
Cohesion: 0.10
Nodes (20): ADDED Requirements, Purpose, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue, Scenario: Bundled snapshot always present in a release (+12 more)

### Community 10 - "Requirements"
Cohesion: 0.05
Nodes (38): provider-accounts Specification, Purpose, Requirement: Account mutations require a human principal at the CLI boundary, Requirement: Accounts store identity reference and sign-in state only, never credentials, Requirement: Configured gateway feeds route evidence to the controller, Requirement: Gateway route evidence is read-only and fails closed on unknown topology, Requirement: Gateway token is read only from an owner-only file, Requirement: Limit pauses and reset are stored once, in limit_pauses only (+30 more)

### Community 11 - "Requirements"
Cohesion: 0.11
Nodes (17): provider-catalogue Specification, Purpose, Requirement: Catalogue reads and refresh go through the running controller, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirements, Scenario: Bundled snapshot always present in a release (+9 more)

### Community 12 - "specialist-tools.test.ts"
Cohesion: 0.05
Nodes (43): Activation scope and deactivation (lease-tied), Context, World, McpToolDescriptor, McpToolOutcome, ActiveSpecialist, CandidateRow, createSpecialistActivator() (+35 more)

### Community 13 - "sqlite_gate.mjs"
Cohesion: 0.12
Nodes (14): a, a2, acquire, b, blocked, child, db, db2 (+6 more)

### Community 14 - "knowledge_gate.mjs"
Cohesion: 0.12
Nodes (10): A, B, dbA, dbB, lat, ADR-0025, n0, nNoop (+2 more)

### Community 15 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (18): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running, Scenario: ready to blocked when a decision is needed (+10 more)

### Community 16 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (19): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running (+11 more)

### Community 17 - "ADDED Requirements"
Cohesion: 0.07
Nodes (29): ADDED Requirements, Purpose, Requirement: Config commands validate before writing, Requirement: One validation path for CLI and web UI, Requirement: Schema rejects secrets, remote-access and runtime state, Requirement: Schema validation reports file and key path, Requirement: Widening project values are ignored, reported and approval-bound, Scenario: A fresh clone grants nothing extra (+21 more)

### Community 18 - "Store"
Cohesion: 0.02
Nodes (84): ApiInternals, Fixture, Fixture, Fixture, isPosix(), readTokenFile(), requireBearerToken(), ADR-0018 (+76 more)

### Community 19 - "ADDED Requirements"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Purpose, REMOVED Requirements, Requirement: Controller crash restart reconciliation, Requirement: Limit-pause recovery, Requirement: No eligible model, Requirement: Stale-writer refusal, Scenario: Account limit pause recovery (+5 more)

### Community 20 - "Technical architecture (Point 2)"
Cohesion: 0.17
Nodes (12): 1. Runtime topology, 3. Data, 4. Main flows, 5. Trust zones, 6. Packaging and platforms, 7. Architecture questions closed for Point 2, Data folder layout (roots: [ADR-032](../decisions/ADR-032-DATA-ROOTS.md)), Failure handling (+4 more)

### Community 21 - "config.yaml"
Cohesion: 0.15
Nodes (12): guidance, guidance, context, operations, apply, archive, rules, design (+4 more)

### Community 22 - "Requirements"
Cohesion: 0.07
Nodes (26): controller-recovery Specification, Purpose, Requirement: Controller crash restart reconciliation, Requirement: Exhausted tasks are escalated for review, Requirement: Leadership stale refusal, Requirement: Limit-pause recovery, Requirement: No eligible model, Requirement: Stale-writer refusal (+18 more)

### Community 23 - "ADDED Requirements"
Cohesion: 0.04
Nodes (45): ADDED Requirements, Purpose, Requirement: A logging failure never stops a task, Requirement: JSON-lines log format, Requirement: Log files for controller and workers, Requirement: Logs command reads local logs, Requirement: One redactor runs before every sink, Requirement: Redactor matches registered secrets and built-in token shapes (+37 more)

### Community 24 - "devweft_watchdog.py"
Cohesion: 0.04
Nodes (60): _ack_pending(), activation_text(), agent_alive_fn(), alive(), am_json(), am_kill(), _am_revive(), am_screen_digest() (+52 more)

### Community 25 - "ADDED Requirements"
Cohesion: 0.05
Nodes (43): ADDED Requirements, Purpose, Requirement: Account state gates eligibility, Requirement: Capability fits the role, Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry, Requirement: Only listed models are eligible, Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free, Requirement: Project allow and deny lists filter eligibility, deny wins (+35 more)

### Community 26 - "Foundation candidates — selected source review"
Cohesion: 0.18
Nodes (11): Agetor — quota/recovery/discovery reference, Claw Orchestrator — execution candidate, Execution boundary evaluation (2026-12-08), Foundation candidates — selected source review, Gas Town — scheduler/recovery patterns, Ordewell — application/task foundation candidate, Other foundations, Provider gateway evaluation (2026-12-08) (+3 more)

### Community 27 - "Proposal: task-lifecycle-controller"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: task-lifecycle-controller, Traceability (+2 more)

### Community 28 - "Requirements"
Cohesion: 0.18
Nodes (10): Purpose, Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: Loopback HTTP/JSON and SSE task endpoints, Requirements, Scenario: Eligible candidate is leased, Scenario: SSE resume replays only missing events, Scenario: Task status via GET (+2 more)

### Community 29 - "ADR-028 — Release milestones, validation gates and branch policy"
Cohesion: 0.18
Nodes (11): ADR-028 — Release milestones, validation gates and branch policy, Alternatives, Amendment 2026-12-10: licence expressions, Branch policy, Consequences, Context, Decision, Evidence (+3 more)

### Community 30 - "DevWeft — session handover"
Cohesion: 0.20
Nodes (10): 1. Project identity and authority, 2. Product vision and confirmed scope, 3. Non-negotiable execution behaviour, 4. Why this matters — lessons from prior tooling, 5. Shared capabilities and skills, 6. Approved foundation strategy and source findings, 7. Read these documents in order, 8. Exact next conversation task (+2 more)

### Community 31 - "ADDED Requirements"
Cohesion: 0.05
Nodes (42): ADDED Requirements, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+34 more)

### Community 32 - "eligible"
Cohesion: 0.03
Nodes (92): Anti-flap hold time (Config), Context, Decisions, Design, Goals / Non-Goals, Handover sequence, Leadership lease storage and fencing, Open Questions (+84 more)

### Community 33 - "ADR-015 — Provider gateway: optional, replaceable, API-key/local only"
Cohesion: 0.25
Nodes (8): ADR-015 — Provider gateway: optional, replaceable, API-key/local only, Alternatives, Consequences, Context, Decision, Gate result, Open conditions (before Magpie is enabled by default anywhere), Reversal

### Community 34 - "sea.ts"
Cohesion: 0.09
Nodes (33): Impact, Out of scope, Owner approval required, What Changes, Why, buildSea(), buildSeaConfig(), checksumLine() (+25 more)

### Community 35 - "home"
Cohesion: 0.09
Nodes (23): cmd_hook(), cmd_logs(), cmd_mode(), cmd_pause(), cmd_start(), cmd_status(), cmd_stop(), ensure_home() (+15 more)

### Community 36 - "Decisions"
Cohesion: 0.13
Nodes (14): Context, Decisions, Design: Task lifecycle controller, Goals / Non-Goals, Leases and fencing tokens (ADR-017, ADR-018), Migration Plan, Open questions, Per-task checkout (ADR-022) (+6 more)

### Community 37 - "Task execution and evidence"
Cohesion: 0.29
Nodes (7): Evidence and efficiency, Git and review, Lifecycle, Minimum end-to-end acceptance scenarios, Scheduling, Task contract, Task execution and evidence

### Community 38 - "ADR-014 — Execution boundary: DevWeft controller, Ordewell runner layer as library"
Cohesion: 0.29
Nodes (7): ADR-014 — Execution boundary: DevWeft controller, Ordewell runner layer as library, Alternatives, Consequences, Context, Decision, Gate result, Reversal

### Community 39 - "ADR-016 — Core language and runtime: TypeScript on Node.js, one process"
Cohesion: 0.25
Nodes (8): ADR-016 — Core language and runtime: TypeScript on Node.js, one process, Alternatives, Consequences, Context, Decision, Evidence, Reversal, waitFor()

### Community 40 - "ADR-017 — Durable store: node:sqlite behind a DevWeft Store port"
Cohesion: 0.29
Nodes (7): ADR-017 — Durable store: node:sqlite behind a DevWeft Store port, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 41 - "ADR-018 — IPC and adapter protocol: loopback HTTP/JSON + SSE; MCP for agents and tools"
Cohesion: 0.29
Nodes (7): ADR-018 — IPC and adapter protocol: loopback HTTP/JSON + SSE; MCP for agents and tools, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 42 - "ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components"
Cohesion: 0.33
Nodes (6): ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components, Alternatives, Consequences, Context, Decision, Reversal

### Community 43 - "ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands"
Cohesion: 0.29
Nodes (7): ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 44 - "ADR-021 — Provider catalogue, model eligibility and account policy"
Cohesion: 0.29
Nodes (7): ADR-021 — Provider catalogue, model eligibility and account policy, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 45 - "SandboxBackend"
Cohesion: 0.05
Nodes (38): Agent Manager versus Ordewell for execution, Integration-first decision matrix, Requirements, Verified components (2026-12-09, this machine), ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform, Alternatives, Consequences, Context (+30 more)

### Community 46 - "ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities"
Cohesion: 0.29
Nodes (7): ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 47 - "ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port"
Cohesion: 0.29
Nodes (7): ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 48 - "KnowledgeIndex"
Cohesion: 0.15
Nodes (13): ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters, Alternatives, Consequences, Context, Decision, Evidence, Reversal, M3 and M4 tasks (release 0.3) (+5 more)

### Community 49 - "BrowserEngine"
Cohesion: 0.05
Nodes (41): ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist, Alternatives, Consequences, Context, Decision, Evidence, Reversal, ADR-034 — Plugin interface: declarative manifests and out-of-process plugins; no third-party code in the controller (+33 more)

### Community 50 - "ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions"
Cohesion: 0.29
Nodes (7): ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 51 - "ADR-036 — OpenSpec is the mandatory specification-driven workflow"
Cohesion: 0.29
Nodes (7): ADR-036 — OpenSpec is the mandatory specification-driven workflow, Alternatives, Consequences, Context, Decision, Enforcement, Reversal

### Community 52 - "Proposal: Provider catalogue, model eligibility and accounts"
Cohesion: 0.07
Nodes (27): 1. Tests first (port of the Point 1 gate), 2. Implementation, 3. Verification, Out of scope (later tasks), Accounts (`provider-accounts`, ADR-021, ADR-015), Catalogue layer (`provider-catalogue`, ADR-021), Data model (columns and keys), Design: Provider catalogue, model eligibility and accounts (+19 more)

### Community 53 - "Requirements"
Cohesion: 0.05
Nodes (37): learning-support Specification, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+29 more)

### Community 54 - "ADR-013 — Modular open-source component reuse"
Cohesion: 0.33
Nodes (6): ADR-013 — Modular open-source component reuse, Alternatives, Consequences, Context, Decision, Reversal

### Community 55 - "ADR-032 — Per-OS data roots with a single-folder override"
Cohesion: 0.33
Nodes (6): ADR-032 — Per-OS data roots with a single-folder override, Alternatives, Consequences, Context, Decision, Reversal

### Community 56 - "Decisions"
Cohesion: 0.10
Nodes (16): D10. Work continues without an architect, D1. One transition chokepoint; illegal edges refused with an event, no write, D2. Fenced worker calls fence first, then transition, D3. Task contract validation and completion (settles archived Q2 slug detail), D4. Scheduler tick order (deterministic), D5. Eligibility ctx, actors and caps, D6. Review queue recording — store-port gap, D7. Attempt accounting — store-port gap (+8 more)

### Community 57 - "test_devweft_watchdog.py"
Cohesion: 0.16
Nodes (11): classify(), mem_available_gib(), memory_level(), Architect, assess(), kinds(), LeaseClassify, Memory (+3 more)

### Community 58 - "serve-learning.test.ts"
Cohesion: 0.03
Nodes (41): MAIN, PKG, REPO_ROOT, RunResult, TWO_ENTRIES, MAIN, REPO_ROOT, cliPrincipal (+33 more)

### Community 59 - "remote_gate.mjs"
Cohesion: 0.29
Nodes (7): clock, controller(), admit(), ADR-0027, now(), results, sha()

### Community 60 - "ADR-035 — No telemetry; no automatic network calls the user did not configure"
Cohesion: 0.33
Nodes (6): ADR-035 — No telemetry; no automatic network calls the user did not configure, Alternatives, Consequences, Context, Decision, Reversal

### Community 61 - "Research and component selection"
Cohesion: 0.33
Nodes (6): Current research checkpoint, Known failure pattern motivating design, Method, Priority questions, Priority research groups, Research and component selection

### Community 62 - "playwright.ts"
Cohesion: 0.06
Nodes (40): D12. Test strategy, D3. Optional dependency, dynamic import, honest absence, optionalDependencies, playwright@1.65.2, defaultPlaywrightImporter(), PwBrowser, PwChromium, PwImporter (+32 more)

### Community 63 - "mcp/index.ts"
Cohesion: 0.07
Nodes (24): BROWSER_CAPABILITIES, BROWSER_KINDS, identityFromEnv(), JsonRpcRequest, KNOWLEDGE_KINDS, KNOWN_TOOLS, McpKnowledgeSeam, McpListedTool (+16 more)

### Community 64 - "Requirements"
Cohesion: 0.20
Nodes (9): provider-eligibility Specification, Purpose, Requirement: Eligibility candidates are backed by provider evidence, Requirement: Only listed models are eligible, Requirements, Scenario: Configured model has missing evidence, Scenario: Gateway alias hides an unverified fallback, Scenario: Unlisted model is excluded (+1 more)

### Community 65 - "DevWeft — project status"
Cohesion: 0.33
Nodes (6): DevWeft — project status, Known limitations, Parked for the owner (needs a decision, download, account or settings change), Planning sequence, Point 3 detailed functional specifications (complete), Repository rules

### Community 66 - "Requirements"
Cohesion: 0.05
Nodes (37): configuration Specification, Purpose, Requirement: Config commands validate before writing, Requirement: M2 key inventory for catalogue refresh and gateway, Requirement: maxWorkers caps parallel workers, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings, Requirement: Schema rejects secrets, remote-access and runtime state (+29 more)

### Community 67 - "Requirement: Redactor matches registered secrets and built-in token shapes"
Cohesion: 0.04
Nodes (45): logging Specification, Purpose, Requirement: A logging failure never stops a task, Requirement: JSON-lines log format, Requirement: Log files for controller and workers, Requirement: Logs command reads local logs, Requirement: One redactor runs before every sink, Requirement: Redactor matches registered secrets and built-in token shapes (+37 more)

### Community 68 - "Requirement: Fenced leases and stale-writer refusal"
Cohesion: 0.29
Nodes (7): Requirement: Fenced leases and stale-writer refusal, Scenario: Acquire is compare-and-set, Scenario: Foreign-key violations are refused, Scenario: Released or expired lease cannot write, Scenario: Renewal extends expiry and keeps the token, Scenario: Stale token write is refused and recorded, Scenario: Tokens strictly increase across leases

### Community 69 - "MODIFIED Requirements"
Cohesion: 0.05
Nodes (43): MODIFIED Requirements, Requirement: Account state gates eligibility, Requirement: Capability fits the role, Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry, Requirement: Only listed models are eligible, Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free, Requirement: Project allow and deny lists filter eligibility, deny wins, Requirement: Reasons form a closed set, are all reported, in canonical order (+35 more)

### Community 70 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.05
Nodes (41): MODIFIED Requirements, Requirement: Allowed state transitions, Requirement: Checkpoints, Requirement: Eligibility-gated leasing, Requirement: Global and per-project concurrency limits, Requirement: Interruption and recovery transitions, Requirement: Review queue and ai/integration integration, Requirement: Task contract (+33 more)

### Community 71 - "store/index.ts"
Cohesion: 0.04
Nodes (50): ADR-0031, OverlayDoctorInfo, badAcl, okAcl, skipWin, dirs, dirs, dirs (+42 more)

### Community 72 - "ADDED Requirements"
Cohesion: 0.05
Nodes (41): ADDED Requirements, Purpose, Requirement: Activation refuses unapproved or mismatched skills, Requirement: Agent paths unverified until tested, Requirement: Approved-skill record, Requirement: Local-only registry writes, Requirement: Per-task activation copies selected skills only, Requirement: Pinned storage path (+33 more)

### Community 73 - "Requirements"
Cohesion: 0.04
Nodes (45): Purpose, Requirement: Activation refuses unapproved or mismatched skills, Requirement: Agent paths unverified until tested, Requirement: Approved-skill record, Requirement: Dispatch activates selected skills or refuses the attempt, Requirement: Local-only registry writes, Requirement: Per-task activation copies selected skills only, Requirement: Pinned storage path (+37 more)

### Community 74 - "ADDED Requirements"
Cohesion: 0.06
Nodes (30): ADDED Requirements, client-api Specification, Purpose, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin (+22 more)

### Community 75 - "Design: Logging module (M1-03c)"
Cohesion: 0.12
Nodes (16): Context, D1. Redaction kind labels (settles archived open question 3), D2. One redactor, applied at the sink boundary (ADR-033, DW-023), D3. Writer and files; paths passed in (ADR-033, ADR-032), D4. Rotation and retention from options (ADR-033, ADR-031), D5. Best-effort writes and failure reporting (settles archived open question 8), D6. Registered-secret source (settles archived open question 4), D7. Level filtering (+8 more)

### Community 76 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.05
Nodes (38): MODIFIED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Doctor lists configured outbound destinations, Requirement: Folders are created user-only and cache is deletable, Requirement: Per-OS data roots, Requirement: Single-folder override and absolute-only XDG, Scenario: A configured provider destination is listed (+30 more)

### Community 77 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.05
Nodes (42): ADDED Requirements, MODIFIED Requirements, Requirement: Agent CLI definitions are small and version-gated, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: Exit reasons map to task-lifecycle events, Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Requirement: Sandbox-unavailable releases the lease and offers L0, Requirement: Stop and crash kill the whole process tree (+34 more)

### Community 78 - "controller/index.ts"
Cohesion: 0.07
Nodes (42): D3. `serve` wiring, ServeDispatcher, ALLOWED, branchFor(), buildSupervisionView(), escapeRegExp(), SATISFIED, slugify() (+34 more)

### Community 79 - "platform/index.ts"
Cohesion: 0.06
Nodes (68): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-03a Platform module, Mechanism — acl.ts in the platform module, What Changes, Results (+60 more)

### Community 80 - "learning.ts"
Cohesion: 0.06
Nodes (41): 2. The `learning/` module (ADR-017, ADR-021, ADR-025, ADR-029), ChecklistStep, DebugChecklist, debugChecklistFor(), GENERIC_STEPS, GIT_AIDS, GitAction, GitAid (+33 more)

### Community 81 - "Tasks"
Cohesion: 0.50
Nodes (3): 1. Documentation completeness, 2. Validation, Tasks

### Community 82 - "store.ts"
Cohesion: 0.03
Nodes (33): AccountDbRow, AttemptDbRow, CatalogueSnapshotDbRow, CheckpointDbRow, EventDbRow, EvidenceDbRow, KNOWN_REMOTE_SCOPES, LeadershipConfigDbRow (+25 more)

### Community 83 - "accounts/index.ts"
Cohesion: 0.06
Nodes (44): Capabilities, Impact, Modified Capabilities, What Changes, Why, 1. Quota view, 2. Review, AccountsError (+36 more)

### Community 84 - "ADDED Requirements"
Cohesion: 0.06
Nodes (33): ADDED Requirements, Purpose, Requirement: Append-only events with never-reused ids, Requirement: Checkpoints save without changing status, Requirement: Crash safety under SIGKILL, Requirement: Fenced leases and stale-writer refusal, Requirement: Forward-only numbered migrations, Requirement: Open a WAL single-writer store (+25 more)

### Community 85 - "MODIFIED Requirements"
Cohesion: 0.07
Nodes (29): MODIFIED Requirements, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin, Requirement: Single error envelope, Requirement: SSE streams resume by event id (+21 more)

### Community 86 - "MODIFIED Requirements"
Cohesion: 0.06
Nodes (32): MODIFIED Requirements, Requirement: Approval scope gate, Requirement: CLI exit codes, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history, Requirement: Non-TTY degradation, Requirement: Untrusted output rendered as data (+24 more)

### Community 87 - "checkout/index.ts"
Cohesion: 0.09
Nodes (26): 1. Tests first, 2. Implementation, 3. Verification, Out of scope (later tasks), git(), gitEnv, makeFixture(), makeMainRepo() (+18 more)

### Community 88 - "Requirement: Global and per-project concurrency limits"
Cohesion: 0.50
Nodes (4): Requirement: Global and per-project concurrency limits, Scenario: Global cap reached in another project, Scenario: No cross-project reads, Scenario: Per-project cap limits only its project

### Community 89 - "Requirement: Permissions"
Cohesion: 0.50
Nodes (4): Requirement: Permissions, Scenario: Agent confined to its checkout, Scenario: Architect integrates, human approves, Scenario: Scheduler assigns leases, not the architect

### Community 90 - "Requirement: Review queue and ai/integration integration"
Cohesion: 0.50
Nodes (4): Requirement: Review queue and ai/integration integration, Scenario: Protected-branch merge needs human approval, Scenario: Review fail sets rejected, Scenario: Review pass integrates to ai/integration

### Community 91 - "Requirement: Task CLI commands"
Cohesion: 0.40
Nodes (5): Requirement: Task CLI commands, Scenario: Agent or architect cannot approve-merge, Scenario: Checkout command renders branch and path as data, Scenario: Human approves a protected-branch merge, Scenario: Task list shows per-project status

### Community 92 - "Requirements"
Cohesion: 0.06
Nodes (30): client-api Specification, Purpose, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin, Requirement: Project registry endpoints, Requirement: Remote session cookie admission (+22 more)

### Community 93 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, remote-access Specification, Requirement: Allowed hosts are exact and changes need https Origin, Requirement: Bearer token never accepted remotely, Requirement: Default remote scopes are read and approve, Requirement: No remote settings in files, Requirement: Pairing codes are local, single-use, 5-minute (+27 more)

### Community 94 - "cli/index.ts"
Cohesion: 0.09
Nodes (73): runAbout(), fail(), printStatus(), runAccountCommand(), printSnapshot(), runDeviceCommand(), remoteDoctorInfo(), runDoctor() (+65 more)

### Community 95 - "execution/index.ts"
Cohesion: 0.05
Nodes (64): D2. Start sequence and the lease gate, D3. Exit-reason mapping, What Changes, 2. Implementation, Checkout, agentPathsL1Info(), FakeAmState, freeCandidate() (+56 more)

### Community 96 - "Requirement: Checkpoints"
Cohesion: 0.50
Nodes (4): Requirement: Checkpoints, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Resume from latest checkpoint

### Community 97 - "Requirement: Leases with fencing tokens"
Cohesion: 0.40
Nodes (5): Requirement: Leases with fencing tokens, Scenario: Acquire while leased is refused, Scenario: Lease renewal extends expiry, Scenario: Renew with a stale token is refused, Scenario: Tokens increase across a task's leases

### Community 98 - "createApiServer"
Cohesion: 0.03
Nodes (96): D6. UI sessions: hash computed by the api, storage owned by the store (ADR-018), 3. Implement (GREEN), 2. API route (api), 3. API via injected seam (ADR-017, ADR-018), What Changes, Architect review (2026-12-10), Context, Decisions (+88 more)

### Community 99 - "Requirement: MCP task tools"
Cohesion: 0.67
Nodes (3): Requirement: MCP task tools, Scenario: checkpoint during work saves a row and keeps running, Scenario: task_complete with valid token

### Community 100 - "Requirement: Per-task checkout"
Cohesion: 0.25
Nodes (8): Requirement: Per-task checkout, Scenario: A commit in the clone does not move main, Scenario: Checkout created on lease, Scenario: Cleanup leaves main untouched, Scenario: Existing task branch and checkout are reused on resume, Scenario: Invalid task id, project id or slug is refused before git runs, Scenario: Provider returns the sandbox mount paths, Scenario: Removal is idempotent and touches only the clone

### Community 101 - "Requirement: Store schema"
Cohesion: 0.40
Nodes (5): Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 103 - "AGENTS.md"
Cohesion: 0.06
Nodes (35): Development operating model (ADR-036, ADR-037), DevWeft agent instructions, General rules, graphify, OpenSpec is mandatory ([ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md)), ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development, Alternatives, Consequences (+27 more)

### Community 104 - "Spec Delta"
Cohesion: 0.50
Nodes (3): Purpose, REMOVED Requirements, Spec Delta

### Community 105 - "Requirement: Global and per-project concurrency limits"
Cohesion: 0.50
Nodes (4): Requirement: Global and per-project concurrency limits, Scenario: Global cap reached in another project, Scenario: No cross-project reads, Scenario: Per-project cap limits only its project

### Community 106 - "Requirement: Permissions"
Cohesion: 0.50
Nodes (4): Requirement: Permissions, Scenario: Agent confined to its checkout, Scenario: Architect integrates, human approves, Scenario: Scheduler assigns leases, not the architect

### Community 107 - "Requirement: Review queue and ai/integration integration"
Cohesion: 0.50
Nodes (4): Requirement: Review queue and ai/integration integration, Scenario: Protected-branch merge needs human approval, Scenario: Review fail sets rejected, Scenario: Review pass integrates to ai/integration

### Community 108 - "Requirement: Task CLI commands"
Cohesion: 0.50
Nodes (4): Requirement: Task CLI commands, Scenario: Agent or architect cannot approve-merge, Scenario: Human approves a protected-branch merge, Scenario: Task list shows per-project status

### Community 109 - "Requirement: Checkpoints"
Cohesion: 0.67
Nodes (3): Requirement: Checkpoints, Scenario: Checkpoint during work keeps running, Scenario: Resume from latest checkpoint

### Community 110 - "Requirement: Leases with fencing tokens"
Cohesion: 0.67
Nodes (3): Requirement: Leases with fencing tokens, Scenario: Lease renewal extends expiry, Scenario: Tokens increase across a task's leases

### Community 111 - "Requirement: Loopback HTTP/JSON and SSE task endpoints"
Cohesion: 0.67
Nodes (3): Requirement: Loopback HTTP/JSON and SSE task endpoints, Scenario: SSE resume replays only missing events, Scenario: Task status via GET

### Community 112 - "Requirement: MCP task tools"
Cohesion: 0.67
Nodes (3): Requirement: MCP task tools, Scenario: checkpoint during work saves a row and keeps running, Scenario: task_complete with valid token

### Community 113 - "Requirement: Per-task checkout"
Cohesion: 0.67
Nodes (3): Requirement: Per-task checkout, Scenario: Checkout created on lease, Scenario: Cleanup leaves main untouched

### Community 114 - "Requirement: Store schema"
Cohesion: 0.67
Nodes (3): Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id

### Community 115 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Doctor lists configured outbound destinations, Requirement: Folders are created user-only and cache is deletable, Requirement: No telemetry and no unconfigured network calls, Requirement: Per-OS data roots, Requirement: Platform module needs no dependency (+27 more)

### Community 116 - "Requirements"
Cohesion: 0.04
Nodes (48): platform Specification, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Doctor lists configured outbound destinations, Requirement: Folders are created user-only and cache is deletable, Requirement: No telemetry and no unconfigured network calls, Requirement: Per-OS data roots, Requirement: Platform module needs no dependency (+40 more)

### Community 117 - "Requirements"
Cohesion: 0.06
Nodes (35): Purpose, remote-access Specification, Requirement: Allowed hosts are exact and changes need https Origin, Requirement: Bearer token never accepted remotely, Requirement: Default remote scopes are read and approve, Requirement: No remote settings in files, Requirement: Pairing codes are local, single-use, 5-minute, Requirement: Remote mode off by default, loopback listener (+27 more)

### Community 118 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.06
Nodes (34): ADDED Requirements, Purpose, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: Exit reasons map to task-lifecycle events, Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Requirement: Sandbox-unavailable releases the lease and offers L0, Requirement: Stop and crash kill the whole process tree, Requirement: Worker output goes to the per-attempt log through the redactor (+26 more)

### Community 119 - "ADDED Requirements"
Cohesion: 0.06
Nodes (34): ADDED Requirements, Purpose, Requirement: All processes start only through SandboxBackend, Requirement: Checkout cloning never exposes main, Requirement: doctor reports available levels with reasons, Requirement: L0 is always available with clone, allowlist, group kill and limits, Requirement: L1 confines the whole worker process where available, Requirement: L2 sealed runs are offline and read-only (+26 more)

### Community 120 - "Requirements"
Cohesion: 0.04
Nodes (56): Purpose, Requirement: Agent CLI definitions are small and version-gated, Requirement: Agent definitions declare home sign-in folders, resolved at launch, Requirement: Agent-manager adapter refuses L1 and missing CLI starts, Requirement: Agent-manager exit reasons map session state to lifecycle reasons, Requirement: Agent-manager stop kills and archives only its own session, Requirement: Agent-manager worker environment is reported uncleared, Requirement: Controller owns worker task-tool mutations (+48 more)

### Community 121 - "Requirements"
Cohesion: 0.20
Nodes (9): Purpose, Requirement: L0 runs on macOS with cleared env and group kill, Requirement: L1 runs on Linux confined by bubblewrap, Requirements, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker is confined to listed writable paths, Scenario: macOS L0 environment is cleared to the spec map, Scenario: Stop kills children at macOS L0 (+1 more)

### Community 122 - "Decisions"
Cohesion: 0.18
Nodes (11): D10. Platform differences that change behaviour (ADR-023), D1. Resolution order and layering (ADR-031), D2. Tighten-only is schema-driven and mechanical (ADR-031), D3. Secrets never enter config; validation fails closed (ADR-031, ADR-027), D4. One `Platform.paths()` resolution, per-OS defaults, one-folder override (ADR-032, ADR-023), D5. User-only folders; cache is disposable; the token stays tighter (ADR-032, ADR-018), D6. `doctor` is a registry, not a hard-coded list (ADR-023, ADR-032, ADR-035), D7. Own JSON-lines writer; no logger dependency (ADR-033) (+3 more)

### Community 123 - "Decisions"
Cohesion: 0.12
Nodes (16): Adapter ownership and pinning, Context, Decisions, Design: Worker execution and sandbox, Doctor checks, Environment construction, Exit-reason to lifecycle mapping, Goals / Non-Goals (+8 more)

### Community 124 - "Decisions"
Cohesion: 0.12
Nodes (15): Context, Credential handling, Decisions, Design, Goals / Non-Goals, Migration Plan, One admission function before every route, Open Questions (+7 more)

### Community 125 - "ADDED Requirements"
Cohesion: 0.05
Nodes (39): ADDED Requirements, Purpose, Requirement: BM25 word index always on, trigram opt-in, Requirement: Deletions leave the index, Requirement: Incremental sync by content hash, Requirement: Indexed content classes, Requirement: No embeddings or model calls in the default path, Requirement: One rebuildable index file per project (+31 more)

### Community 126 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 127 - "tui/index.ts"
Cohesion: 0.09
Nodes (51): Tasks: M5-03 terminal interface, 10. TUI connected state (item 6), paneTitleFor(), renderTui(), Harness, renderTui, ADR-0020, ADR-0020 (+43 more)

### Community 128 - "SkillRegistry"
Cohesion: 0.06
Nodes (29): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+21 more)

### Community 129 - "onboarding.ts"
Cohesion: 0.06
Nodes (48): ADR-0017, ADR-0018, ADR-0021, ADR-0025, ADR-0028, ADR-0029, bulletItems(), CHOICES (+40 more)

### Community 130 - "Requirements"
Cohesion: 0.05
Nodes (39): knowledge-index Specification, Purpose, Requirement: BM25 word index always on, trigram opt-in, Requirement: Deletions leave the index, Requirement: Incremental sync by content hash, Requirement: Indexed content classes, Requirement: No embeddings or model calls in the default path, Requirement: One rebuildable index file per project (+31 more)

### Community 131 - "ADDED Requirements"
Cohesion: 0.05
Nodes (38): ADDED Requirements, Purpose, Requirement: Cheapest qualifying engine is selected, Requirement: Engine bound to loopback only, Requirement: Engine capability declaration, Requirement: Engine crash mid-check ends the attempt without passing, Requirement: Fallback after error is DOM-only and logged, Requirement: No engine installed, no silent install (+30 more)

### Community 132 - "Requirements"
Cohesion: 0.05
Nodes (41): browser-manager Specification, Purpose, Requirement: Cheapest qualifying engine is selected, Requirement: Engine bound to loopback only, Requirement: Engine capability declaration, Requirement: Engine crash mid-check ends the attempt without passing, Requirement: Fallback after error is DOM-only and logged, Requirement: No engine installed, no silent install (+33 more)

### Community 133 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: Inspection never executes skill code, Requirement: Licence detection and unknown licence, Scenario: Install script is not run during inspection, Scenario: Known licence is recorded, Scenario: Lifecycle hook is not run during inspection, Scenario: Unknown licence goes to human review (+1 more)

### Community 134 - "Requirement: Inspection never executes skill code"
Cohesion: 0.67
Nodes (3): Requirement: Inspection never executes skill code, Scenario: Install script is not run during inspection, Scenario: Lifecycle hook is not run during inspection

### Community 135 - "registry.ts"
Cohesion: 0.10
Nodes (34): Re-verification before every sync (spec: Re-verification before every sync), requireSkillIntakeKind(), treeDigest(), ActivatedSkill, ActivateInput, ActivationResult, AgentSkillPath, compareTrees() (+26 more)

### Community 136 - "Requirement: High-severity file inventory findings"
Cohesion: 0.25
Nodes (8): Requirement: High-severity file inventory findings, Scenario: Binary file is high, Scenario: Install script file is high, Scenario: npm lifecycle hook is high, Scenario: Oversize single file is high, Scenario: Oversize total is high, Scenario: Symlink escaping the skill folder is high, Scenario: Unparsable package.json is high

### Community 137 - "Requirement: High-severity file inventory findings"
Cohesion: 0.25
Nodes (8): Requirement: High-severity file inventory findings, Scenario: Binary file is high, Scenario: Install script file is high, Scenario: npm lifecycle hook is high, Scenario: Oversize single file is high, Scenario: Oversize total is high, Scenario: Symlink escaping the skill folder is high, Scenario: Unparsable package.json is high

### Community 138 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Traceability and contract fidelity, 2. Acceptance criteria 1–3 (spec scenarios), 3. Requirement format checks, 4. Validation and integration, Tasks, Workflow follow-up

### Community 139 - "Manual test guide (owner)"
Cohesion: 0.11
Nodes (16): 0. Setup (5 minutes), 1. Health and read-only commands (no controller running), 2. Start the controller, 3. Projects and the fake-runner flow (safe, no model calls), 4. Review, merge refusal and restart, 5. Web UI and terminal UI, 6. A real agent task (your acceptance run), Known limits in 0.1 (+8 more)

### Community 140 - "Requirement: Agent Skills validation"
Cohesion: 0.33
Nodes (6): Requirement: Agent Skills validation, Scenario: Invalid name format is high, Scenario: Missing description is high, Scenario: Missing SKILL.md is high, Scenario: Name not matching parent folder is high, Scenario: Oversize description is high

### Community 141 - "Requirement: Tree digest"
Cohesion: 0.33
Nodes (6): Requirement: Tree digest, Scenario: Added file changes digest, Scenario: Content edit changes digest, Scenario: Digest is stable across copies, Scenario: Executable-bit change changes digest, Scenario: Symlink retarget changes digest

### Community 142 - "browser.ts"
Cohesion: 0.05
Nodes (53): D5. Fallback is DOM-only, logged, and never crosses fidelity, D6. Loopback-only binding, AcquiredEngine, bindingHost(), bindingPort(), BrowserManagerError, BrowserManagerOptions, BrowserRegistry (+45 more)

### Community 143 - "ranking/index.ts"
Cohesion: 0.06
Nodes (41): Contract implemented, Deferred (named, not implemented here), Design: Pure deterministic merit ranking (M2-04), Deterministic order and canonical tie-break, Eligibility boundary (defensive filter), explain(), Free-only single-model mode, Inputs and authority (+33 more)

### Community 144 - "Requirement: Agent Skills validation"
Cohesion: 0.33
Nodes (6): Requirement: Agent Skills validation, Scenario: Invalid name format is high, Scenario: Missing description is high, Scenario: Missing SKILL.md is high, Scenario: Name not matching parent folder is high, Scenario: Oversize description is high

### Community 145 - "Requirement: Tree digest"
Cohesion: 0.33
Nodes (6): Requirement: Tree digest, Scenario: Added file changes digest, Scenario: Content edit changes digest, Scenario: Digest is stable across copies, Scenario: Executable-bit change changes digest, Scenario: Symlink retarget changes digest

### Community 146 - "Requirement: High blocked; owner override per digest"
Cohesion: 0.40
Nodes (5): Requirement: High blocked; owner override per digest, Scenario: High without override is blocked, Scenario: Override does not carry to a new digest, Scenario: Override without a reason is refused, Scenario: Owner override unblocks one digest

### Community 147 - "Requirement: Local-only approval and override"
Cohesion: 0.40
Nodes (5): Requirement: Local-only approval and override, Scenario: Agent or architect cannot approve, Scenario: Local owner approval is admitted, Scenario: Remote principal cannot approve, Scenario: Remote principal cannot override

### Community 148 - "Requirement: Medium-severity inventory findings and allowed-tools"
Cohesion: 0.40
Nodes (5): Requirement: Medium-severity inventory findings and allowed-tools, Scenario: allowed-tools is surfaced as medium, Scenario: Executable script is medium, Scenario: Internal symlink is medium, Scenario: No allowed-tools declaration

### Community 149 - "Requirement: High blocked; owner override per digest"
Cohesion: 0.40
Nodes (5): Requirement: High blocked; owner override per digest, Scenario: High without override is blocked, Scenario: Override does not carry to a new digest, Scenario: Override without a reason is refused, Scenario: Owner override unblocks one digest

### Community 150 - "Requirement: Local-only approval and override"
Cohesion: 0.40
Nodes (5): Requirement: Local-only approval and override, Scenario: Agent or architect cannot approve, Scenario: Local owner approval is admitted, Scenario: Remote principal cannot approve, Scenario: Remote principal cannot override

### Community 151 - "Requirement: Medium-severity inventory findings and allowed-tools"
Cohesion: 0.40
Nodes (5): Requirement: Medium-severity inventory findings and allowed-tools, Scenario: allowed-tools is surfaced as medium, Scenario: Executable script is medium, Scenario: Internal symlink is medium, Scenario: No allowed-tools declaration

### Community 152 - "Requirement: External scanners behind the port"
Cohesion: 0.50
Nodes (4): Requirement: External scanners behind the port, Scenario: JSON scanner output is normalised, Scenario: No external scanner installed, Scenario: SARIF scanner output is normalised

### Community 153 - "Requirement: Incomplete scan is never clean"
Cohesion: 0.50
Nodes (4): Requirement: Incomplete scan is never clean, Scenario: Completed scan with zero findings, Scenario: Scanner crashes before output, Scenario: Scanner reports incomplete

### Community 154 - "Requirement: Low one-click approval"
Cohesion: 0.50
Nodes (4): Requirement: Low one-click approval, Scenario: Low skill approved in one click, Scenario: Low skill with incomplete scan is not approved as clean, Scenario: Low skill with unknown licence is not one-click approved

### Community 155 - "Requirement: Medium human review"
Cohesion: 0.50
Nodes (4): Requirement: Medium human review, Scenario: Human approves a medium skill, Scenario: Human rejects a medium skill, Scenario: Medium awaits review with findings shown

### Community 156 - "Requirement: Never labelled safe"
Cohesion: 0.50
Nodes (4): Requirement: Never labelled safe, Scenario: Clean result wording, Scenario: Incomplete scan is not shown as no findings, Scenario: The word safe is not used as a verdict

### Community 157 - "Requirement: Risk classification"
Cohesion: 0.50
Nodes (4): Requirement: Risk classification, Scenario: High finding dominates, Scenario: Medium only, Scenario: No findings is low

### Community 158 - "Requirement: Sealed scanner execution"
Cohesion: 0.50
Nodes (4): Requirement: Sealed scanner execution, Scenario: No model call during sealed scan, Scenario: Scanner network attempt is refused, Scenario: Scanner runs sealed with no network

### Community 159 - "Requirement: External scanners behind the port"
Cohesion: 0.50
Nodes (4): Requirement: External scanners behind the port, Scenario: JSON scanner output is normalised, Scenario: No external scanner installed, Scenario: SARIF scanner output is normalised

### Community 160 - "Requirement: Incomplete scan is never clean"
Cohesion: 0.50
Nodes (4): Requirement: Incomplete scan is never clean, Scenario: Completed scan with zero findings, Scenario: Scanner crashes before output, Scenario: Scanner reports incomplete

### Community 161 - "Requirement: Low one-click approval"
Cohesion: 0.50
Nodes (4): Requirement: Low one-click approval, Scenario: Low skill approved in one click, Scenario: Low skill with incomplete scan is not approved as clean, Scenario: Low skill with unknown licence is not one-click approved

### Community 162 - "Requirement: Medium human review"
Cohesion: 0.50
Nodes (4): Requirement: Medium human review, Scenario: Human approves a medium skill, Scenario: Human rejects a medium skill, Scenario: Medium awaits review with findings shown

### Community 163 - "Requirement: Never labelled safe"
Cohesion: 0.50
Nodes (4): Requirement: Never labelled safe, Scenario: Clean result wording, Scenario: Incomplete scan is not shown as no findings, Scenario: The word safe is not used as a verdict

### Community 164 - "Requirement: Risk classification"
Cohesion: 0.50
Nodes (4): Requirement: Risk classification, Scenario: High finding dominates, Scenario: Medium only, Scenario: No findings is low

### Community 165 - "Requirements"
Cohesion: 0.20
Nodes (9): Purpose, Requirement: Empty skill list is stated, Requirement: Sealed scanner execution, Requirements, Scenario: Empty skill list prints a marker, Scenario: No model call during sealed scan, Scenario: Scanner network attempt is refused, Scenario: Scanner runs sealed with no network (+1 more)

### Community 166 - "Requirement: Quarantine landing"
Cohesion: 0.67
Nodes (3): Requirement: Quarantine landing, Scenario: New skill lands in quarantine, Scenario: Quarantined skill is not synchronised

### Community 167 - "PluginHost"
Cohesion: 0.13
Nodes (31): What Changes, 2. Implementation (tests first, `node:test`, next to the code), Architect review (2026-12-10), Decisions, Design: M7-02b plugin intake API routes, serve handlers, and CLI (part B), Platforms, Scenario → test map (living spec + task acceptance), Shared contracts (verbatim from the living spec / ADRs) (+23 more)

### Community 168 - "ADDED Requirements"
Cohesion: 0.06
Nodes (34): ADDED Requirements, Purpose, Requirement: Approval and digest gate, off by default, Requirement: Capability matching from task needs, Requirement: Deactivation at lease end, Requirement: Declared origins only, Requirement: Deterministic adapter selection, Requirement: File outputs linked as evidence (+26 more)

### Community 169 - "Requirements"
Cohesion: 0.06
Nodes (34): Purpose, Requirement: Approval and digest gate, off by default, Requirement: Capability matching from task needs, Requirement: Deactivation at lease end, Requirement: Declared origins only, Requirement: Deterministic adapter selection, Requirement: File outputs linked as evidence, Requirement: Outputs are redacted data (+26 more)

### Community 170 - "ADDED Requirements"
Cohesion: 0.05
Nodes (36): ADDED Requirements, Purpose, Requirement: Accessibility baseline, Requirement: Approval UX with scope gate, Requirement: Diffs shown in a viewer, Requirement: Failure states are explicit, Requirement: Markdown rendered with HTML disabled, Requirement: Mermaid diagrams sandboxed (+28 more)

### Community 171 - "Requirements"
Cohesion: 0.33
Nodes (5): Purpose, Requirement: Diffs shown in a viewer, Requirements, Scenario: Diff content with markup stays inert, web-ui Specification

### Community 172 - "ADDED Requirements"
Cohesion: 0.06
Nodes (33): ADDED Requirements, plugin-host Specification, Purpose, Requirement: Crash, timeout, and malformed JSON-RPC stop the plugin and fail the port, Requirement: JSON-RPC envelope, MCP for tool surfaces, Requirement: Manifest schema validation before use, Requirement: Only declared paths, origins, and limits are allowed, Requirement: Plugin outputs pass through the redactor (+25 more)

### Community 173 - "ADDED Requirements"
Cohesion: 0.06
Nodes (34): ADDED Requirements, Purpose, Requirement: A new version needs fresh acceptance, Requirement: Acceptance is recorded with the version before install, Requirement: CI refuses a disallowed or undetectable licence, Requirement: Declining the terms changes nothing, Requirement: Licence view on CLI and web UI, Requirement: Lightpanda stays an external binary while its licence is parked (+26 more)

### Community 174 - "Requirements"
Cohesion: 0.06
Nodes (33): plugin-host Specification, Purpose, Requirement: Crash, timeout, and malformed JSON-RPC stop the plugin and fail the port, Requirement: JSON-RPC envelope, MCP for tool surfaces, Requirement: Manifest schema validation before use, Requirement: Only declared paths, origins, and limits are allowed, Requirement: Plugin outputs pass through the redactor, Requirement: Secrets, bearer token, and store never reach a plugin (+25 more)

### Community 175 - "Requirements"
Cohesion: 0.05
Nodes (42): Purpose, Requirement: A new version needs fresh acceptance, Requirement: Acceptance is recorded with the version before install, Requirement: CI refuses a disallowed or undetectable licence, Requirement: Declining the terms changes nothing, Requirement: Licence view on CLI and web UI, Requirement: Lightpanda stays an external binary while its licence is parked, Requirement: NOTICE text is carried where required (+34 more)

### Community 176 - "ADDED Requirements"
Cohesion: 0.06
Nodes (32): ADDED Requirements, Purpose, Requirement: Anti-flap minimum hold time, Requirement: Exactly one fenced leader per project, Requirement: Handover when the leader becomes ineligible, Requirement: Leadership events are recorded, Requirement: Leadership is configured per project, Requirement: Leadership lease expiry and restart (+24 more)

### Community 177 - "ADDED Requirements"
Cohesion: 0.06
Nodes (32): ADDED Requirements, Purpose, Requirement: A missing tool is reported absent and offered only later, Requirement: Concurrency recommendation never exceeds the configured caps, Requirement: Detection is read-only with no network call and no install, Requirement: Device profile detects the documented fields, Requirement: Every install is offered with size, source and licence, and runs only on agreement, Requirement: Every reading carries a source and a confidence (+24 more)

### Community 178 - "ADDED Requirements"
Cohesion: 0.06
Nodes (32): ADDED Requirements, cli Specification, Purpose, Requirement: Approval scope gate, Requirement: CLI exit codes, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history (+24 more)

### Community 179 - "Requirements"
Cohesion: 0.04
Nodes (44): architect-leadership Specification, Purpose, Requirement: Anti-flap minimum hold time, Requirement: Exactly one fenced leader per project, Requirement: Handover when the leader becomes ineligible, Requirement: Leadership configuration is validated and durable, Requirement: Leadership events are recorded, Requirement: Leadership is configured per project (+36 more)

### Community 180 - "Requirements"
Cohesion: 0.05
Nodes (42): cli Specification, Purpose, Requirement: Approval scope gate, Requirement: CLI exit codes, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history, Requirement: Non-TTY degradation (+34 more)

### Community 181 - "Requirements"
Cohesion: 0.05
Nodes (36): device-profile Specification, Purpose, Requirement: A missing tool is reported absent and offered only later, Requirement: Concurrency recommendation never exceeds the configured caps, Requirement: Detection is read-only with no network call and no install, Requirement: Device profile detects the documented fields, Requirement: Every install is offered with size, source and licence, and runs only on agreement, Requirement: Every reading carries a source and a confidence (+28 more)

### Community 182 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush (+23 more)

### Community 183 - "Requirements"
Cohesion: 0.06
Nodes (31): git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush, Requirement: GitHub operations require their scope (+23 more)

### Community 184 - "onboard.test.ts"
Cohesion: 0.15
Nodes (11): CHOICES, CREDENTIAL_FLAGS, OnboardApiClient, OnboardCommandOptions, OnboardView, SOURCES, ADR-0017, ADR-0018 (+3 more)

### Community 185 - "Requirements"
Cohesion: 0.11
Nodes (18): knowledge-search Specification, Purpose, Requirement: Default path makes no network or model call, Requirement: Empty or corrupt index fails safe, Requirement: Optional adapters behind the KnowledgeIndex port, Requirement: Result shape and rank order, Requirement: Results are labelled data, never instructions, Requirements (+10 more)

### Community 186 - "ADDED Requirements"
Cohesion: 0.10
Nodes (20): ADDED Requirements, project-onboarding Specification, Purpose, Requirement: Import creates draft tasks from existing specs, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning, Requirement: Onboarding can be skipped, repeated or deferred (+12 more)

### Community 187 - "Requirements"
Cohesion: 0.09
Nodes (22): project-onboarding Specification, Purpose, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning, Requirement: Onboarding can be skipped, repeated or deferred, Requirement: Onboarding is an explicit user choice (+14 more)

### Community 188 - "ADDED Requirements"
Cohesion: 0.08
Nodes (24): ADDED Requirements, Purpose, Requirement: Check results are passed, failed or unsupported, Requirement: Evidence linked to task and attempt, Requirement: Evidence stored by content hash, Requirement: Evidence survives attempt failure, Requirement: Evidence verification detects tampering, Requirement: Textual evidence passes through the redactor (+16 more)

### Community 189 - "ADDED Requirements"
Cohesion: 0.08
Nodes (24): ADDED Requirements, Purpose, Requirement: Admission and approval scope, Requirement: Bounded live panes, Requirement: Bracketed paste handling, Requirement: Keyboard-only operation, Requirement: Non-TTY and degradation fallback, Requirement: Resize handling (+16 more)

### Community 190 - "Requirements"
Cohesion: 0.08
Nodes (24): Purpose, Requirement: Check results are passed, failed or unsupported, Requirement: Evidence linked to task and attempt, Requirement: Evidence stored by content hash, Requirement: Evidence survives attempt failure, Requirement: Evidence verification detects tampering, Requirement: Textual evidence passes through the redactor, Requirements (+16 more)

### Community 191 - "Requirements"
Cohesion: 0.08
Nodes (25): Purpose, Requirement: Admission and approval scope, Requirement: Bounded live panes, Requirement: Bracketed paste handling, Requirement: Keyboard-only operation, Requirement: Non-TTY and degradation fallback, Requirement: Resize handling, Requirement: Stream resume and connection state (+17 more)

### Community 192 - "ADDED Requirements"
Cohesion: 0.09
Nodes (22): ADDED Requirements, Purpose, Requirement: A does-not-fit model is shown as such and never recommended to run locally, Requirement: A recommendation never bypasses eligibility, Requirement: Downloading a model or runtime needs approval showing size and licence, Requirement: Fit class compares required memory with free VRAM then free RAM, Requirement: Fit estimate uses weights plus KV cache plus stated overhead, Requirement: Runtime compatibility and tool-call support come from catalogue data (+14 more)

### Community 193 - "Requirements"
Cohesion: 0.09
Nodes (22): local-models Specification, Purpose, Requirement: A does-not-fit model is shown as such and never recommended to run locally, Requirement: A recommendation never bypasses eligibility, Requirement: Downloading a model or runtime needs approval showing size and licence, Requirement: Fit class compares required memory with free VRAM then free RAM, Requirement: Fit estimate uses weights plus KV cache plus stated overhead, Requirement: Runtime compatibility and tool-call support come from catalogue data (+14 more)

### Community 194 - "ADDED Requirements"
Cohesion: 0.10
Nodes (20): ADDED Requirements, plugin-intake Specification, Purpose, Requirement: Approval is local-scope only, Requirement: Approval shows declared capabilities, Requirement: No automatic updates; an upgrade is a full re-intake, Requirement: One port per plugin, Requirement: Plugins enter through the shared intake path (+12 more)

### Community 195 - "Requirements"
Cohesion: 0.09
Nodes (22): plugin-intake Specification, Purpose, Requirement: Approval is local-scope only, Requirement: Approval shows declared capabilities, Requirement: Empty plugin list is stated, Requirement: No automatic updates; an upgrade is a full re-intake, Requirement: One port per plugin, Requirement: Plugins enter through the shared intake path (+14 more)

### Community 196 - "ADDED Requirements"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Purpose, Requirement: Free-only single-model mode ranks one model sequentially, Requirement: Ranking inputs are declared and inspectable, Requirement: Ranking is explainable, Requirement: Ranking order is deterministic with stable ties, Scenario: Account headroom contributes, Scenario: Capability fit raises the capability input (+8 more)

### Community 197 - "Requirements"
Cohesion: 0.12
Nodes (16): merit-ranking Specification, Purpose, Requirement: Free-only single-model mode ranks one model sequentially, Requirement: Ranking inputs are declared and inspectable, Requirement: Ranking is explainable, Requirement: Ranking order is deterministic with stable ties, Requirements, Scenario: Account headroom contributes (+8 more)

### Community 198 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Entry without review evidence is refused, Scenario: Gateway route needs M2 route evidence, Scenario: Missing cost stays unknown, Scenario: Owner-only reviewed entry makes an allowed runner eligible, Scenario: World-readable file is refused

### Community 199 - "Design: presentation-surfaces"
Cohesion: 0.12
Nodes (16): Command-to-endpoint table (CLI), Context, D1. CLI is plain Node; TUI is a separate Ink surface selected by TTY (ADR-020), D2. Bounded windows everywhere; store is the history (ADR-020, ADR-019), D3. Web UI served same-origin behind `admit()` with strict CSP (ADR-018, ADR-019), D4. Approvals are scope-gated and item-showing on every surface (ADR-018, ADR-027; EXECUTION 8), D5. Failure states are first-class (DW-022, DW-024), Decisions (+8 more)

### Community 200 - "Decisions"
Cohesion: 0.25
Nodes (8): checkPush is a pure pre-flight gate, Decisions, Import-source mapping, Onboarding flow, Platform differences, Push execution and failure behaviour, Remote record and the `remotes` table, Scope-to-operation mapping

### Community 201 - "ref_node_http"
Cohesion: 0.06
Nodes (19): Fixture, Resp, setup(), teardown(), ADR-0025, writeProject(), Resp, ADR-0018 (+11 more)

### Community 202 - "localmodels/index.ts"
Cohesion: 0.06
Nodes (55): Decisions, Design: M6-02 local model fit, Open questions settled, Scenario coverage (living spec, 13 scenarios), Capabilities, Impact, Modified Capabilities, Out of scope (+47 more)

### Community 203 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.08
Nodes (24): ADDED Requirements, MODIFIED Requirements, REMOVED Requirements, Requirement: L0 runs on macOS with cleared env and group kill, Requirement: L0 runs on Windows labelled reduced isolation, Requirement: L1 runs on macOS confined by Seatbelt, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Unsupported platforms report every level unavailable (+16 more)

### Community 204 - "Decisions"
Cohesion: 0.14
Nodes (13): CI licence gate (ADR-028), Context, Decisions, Design: third-party transparency, Goals / Non-Goals, Install-time terms acceptance, Lightpanda, Notices file and licence view (+5 more)

### Community 205 - "plugins/index.ts"
Cohesion: 0.05
Nodes (66): Specialist manifest block (manifest.ts), createPluginHost(), markFailed(), registerManifest(), resolveLevel(), start(), L0OptIn, PendingCall (+58 more)

### Community 206 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 207 - "Proposal"
Cohesion: 0.10
Nodes (13): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+5 more)

### Community 208 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 209 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 210 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 211 - "config/index.ts"
Cohesion: 0.05
Nodes (70): D1. Published schema identifier (settles archived OQ11), D2. Hand-written validator over a declared key inventory (ADR-031), D3. Trust-setting inventory and wider directions (settles archived OQ2), D4. Resolution and the tighten-only rule (ADR-031), D5. Widening approval binding (settles archived OQ1, config side), D6. Presets do not expand in v1, D7. Validate-before-write writers (ADR-031), D8. Public port shape (+62 more)

### Community 212 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 213 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 214 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 215 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 216 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 218 - "Decisions"
Cohesion: 0.20
Nodes (9): Decisions, Design: Device profile and local model fit, Detection sources per OS (proposal for M1 verification), Fit formula, Goals / Non-Goals, Install consent, Open questions, Risks / Trade-offs (+1 more)

### Community 219 - "transparency.ts"
Cohesion: 0.10
Nodes (31): Optional-install terms module (`packages/devweft/src/transparency/`), Scenario coverage, Tasks: M6-03 third-party transparency completion, ADR-0017, ADR-0018, ADR-0026, ADR-0028, ADR-0029 (+23 more)

### Community 220 - "ExecutionBackend"
Cohesion: 0.05
Nodes (41): Continuity and failure, Proposed architecture, Selection principles, Subsystems, ADR-038 — Integration-first architecture: DevWeft as the governance layer over Agent Manager, OpenCode, OmniRoute, OpenSpec and Graphify, Alternatives, Consequences, Context (+33 more)

### Community 221 - "Product vision"
Cohesion: 0.40
Nodes (5): Audiences, Mission, Product principles, Product vision, Success

### Community 222 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability and contract checks, 2. Acceptance criteria 1-4 coverage, 3. Validation, 4. Integration, Tasks

### Community 223 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1–4), 3. Validation, 4. Integration, Tasks

### Community 224 - "device/index.ts"
Cohesion: 0.10
Nodes (35): Architect review (2026-12-10), Decisions, 1. Device profile, 2. Live concurrency, 3. Review, detectDeviceProfile(), GPU_SOURCES_TRIED, mbReading() (+27 more)

### Community 225 - "Tasks: presentation-surfaces"
Cohesion: 0.33
Nodes (5): 1. Traceability checks, 2. Acceptance criteria 1–6 (proposal), 3. Design completeness checks, 4. Validation and handover, Tasks: presentation-surfaces

### Community 226 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability, 2. Proposal acceptance criteria, 3. Validation and integration, Tasks, Workflow follow-up

### Community 227 - "Skills, capabilities and security"
Cohesion: 0.40
Nodes (5): Capability types and scope, Lifecycle, Security baseline, Security boundaries, Skills, capabilities and security

### Community 228 - "MODIFIED Requirements"
Cohesion: 0.06
Nodes (34): MODIFIED Requirements, remote-access Specification, Requirement: Allowed hosts are exact and changes need https Origin, Requirement: Bearer token never accepted remotely, Requirement: Default remote scopes are read and approve, Requirement: No remote settings in files, Requirement: Pairing codes are local, single-use, 5-minute, Requirement: Remote mode off by default, loopback listener (+26 more)

### Community 229 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability and contract checks, 2. Acceptance checks (proposal criteria 1-6), 3. Integration, Tasks

### Community 230 - "Gateway"
Cohesion: 0.05
Nodes (39): MODIFIED Requirements, Requirement: Gateway is optional and behind its contract, Requirement: Subscription access goes through native sign-in only, Scenario: Gateway disabled by default, Scenario: Gateway enabled with API-key providers, Scenario: Gateway present with subscription provider is ineligible for task routing, Scenario: Subscription account used via runner sign-in, Requirement: Gateway is optional and behind its contract (+31 more)

### Community 231 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability and contract fidelity, 2. Acceptance criteria 1-5 (proposal), 3. Validation and integration, Tasks

### Community 232 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability, 2. Acceptance criteria 1-5 (proposal.md), 3. Validation and handover, Tasks

### Community 233 - "host.test.ts"
Cohesion: 0.11
Nodes (15): 1. Specification, 2. Implementation (tests first, `node:test`, next to the code), 3. Checks, 4. Integration, Tasks: M7-01 plugin host core, FIXTURE, RecordedRun, ADR-0024 (+7 more)

### Community 234 - "Product requirements (initial baseline)"
Cohesion: 0.50
Nodes (4): Explicit constraints, Open decisions, Personas and onboarding, Product requirements (initial baseline)

### Community 235 - "DevWeft"
Cohesion: 0.50
Nodes (4): DevWeft, Documentation, Planned capabilities, Vision

### Community 236 - "release.ts"
Cohesion: 0.10
Nodes (30): ALLOWED_LICENCES, assertInstalled(), buildRelease(), BundledPackageEntry, checksums(), collect(), collectFromLockfile(), defaultNoticeReader() (+22 more)

### Community 237 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+6 more)

### Community 238 - "Requirement: Worker start is adapter-owned and leased-only"
Cohesion: 0.15
Nodes (12): MODIFIED Requirements, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: Worker start is adapter-owned and leased-only, Scenario: Account variables present only for the selected account, Scenario: Agent CLI version outside the tested range, Scenario: agent-manager adapter is labelled and refused where L1 is required, Scenario: agent-manager worker environment is reported, Scenario: Leased task starts with the shared inputs (+4 more)

### Community 239 - "package.json"
Cohesion: 0.09
Nodes (23): devDependencies, oxlint@1.97.0, @types/node@24.19.4, typescript@7.0.2, engines, node, typescript, license (+15 more)

### Community 240 - "Requirement: Modules import each other only through their port file"
Cohesion: 0.07
Nodes (26): Purpose, repository-build Specification, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Requirement: CI runs the gates on every change, Requirement: Lint runs as a CI gate, Requirement: Modules import each other only through their port file, Requirement: Tests run on Node 24 with no installed packages, Requirement: Typecheck runs without breaking install-free tests (+18 more)

### Community 241 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.06
Nodes (30): ADDED Requirements, MODIFIED Requirements, Requirement: L2 runs on Linux sealed by bubblewrap, Requirement: L2 runs on macOS sealed by Seatbelt, Requirement: L2 sealed runs are offline and read-only, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Windows offers L0 only, labelled reduced isolation, Scenario: Blocked user namespaces are reported with their reason (+22 more)

### Community 242 - "src/main.tsx"
Cohesion: 0.11
Nodes (44): Evidence, API client (`src/api.ts`), 1. Tests first (`packages/web/test/`), ApiResult, EMPTY_TASKS, getJson(), getLicences(), getPlugin() (+36 more)

### Community 243 - "Requirement: Modules import each other only through their port file"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Modules import each other only through their port file, Requirement: Tests run on Node 24 with no installed packages, Scenario: Deep import across modules is rejected, Scenario: Fresh clone runs the tests, Scenario: Port import is accepted, Scenario: Undeclared package import is rejected

### Community 244 - "MODIFIED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, MODIFIED Requirements, Requirement: Anti-flap minimum hold time, Requirement: Exactly one fenced leader per project, Requirement: Handover when the leader becomes ineligible, Requirement: Leadership configuration is validated and durable, Requirement: Leadership events are recorded, Requirement: Leadership is configured per project (+29 more)

### Community 245 - ".explain"
Cohesion: 0.06
Nodes (41): Requirement: Config files and locations, Requirement: Precedence and one-invocation flags, Scenario: Absent project file is not an error, Scenario: Built-in default applies when no file sets a key, Scenario: Flag applies to one invocation only, Scenario: Project file loads as the project layer, Scenario: Project file overrides the user file, Scenario: Project settings do not leak across projects (+33 more)

### Community 246 - "leadership.ts"
Cohesion: 0.11
Nodes (29): D3. Single reconcile path: acquire, transfer, vacate, reclaim, Tasks, ADR-0017, ADR-0021, assertLeadershipFenced(), automaticOrder(), configOf(), eligibilityContext() (+21 more)

### Community 247 - "Requirement: MCP task tools"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: MCP task tools, Scenario: checkpoint during work saves a row and keeps running, Scenario: task_complete with valid token

### Community 248 - "Design: M1-03a Platform module"
Cohesion: 0.11
Nodes (17): Context, D1. Resolution is a pure function of injected inputs (ADR-032, ADR-023), D2. Absolute-only and empty override values (settles Q9; ADR-032), D3. Folder creation: 0700 on POSIX; Windows ACL deferred (settles Q6; ADR-032), D4. Support gate in `doctor()` (ADR-023), D5. Doctor registry semantics (ADR-023, ADR-032; settles the report shape), D6. Warnings: WSL2 paths and network filesystems (settles Q5; ADR-032), D7. Outbound-destination registry (settles Q10; ADR-035) (+9 more)

### Community 249 - "ADDED Requirements"
Cohesion: 0.07
Nodes (28): ADDED Requirements, Requirement: Accessibility baseline in initial views, Requirement: Approvals view with scope gate, Requirement: Built assets served only when present, Requirement: Explicit failure and empty states, Requirement: Inert Markdown rendering, Requirement: Live logs virtualised over SSE, Requirement: Static serving behind admission (+20 more)

### Community 250 - "2026-12-09-integration-first-alignment/design.md"
Cohesion: 0.50
Nodes (3): Context, Decisions, Open questions

### Community 251 - "ADDED Requirements"
Cohesion: 0.08
Nodes (25): ADDED Requirements, MODIFIED Requirements, Requirement: Expired leases are readable from the store, Requirement: Forward-only numbered migrations, Requirement: Hashed UI sessions in the store, Requirement: Persisted task attempt counter, Requirement: Reviews rows are written and read by the store, Requirement: Schema tables and project_id (+17 more)

### Community 252 - "2026-12-09-m1-01-repository-scaffold/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 253 - "ADDED Requirements"
Cohesion: 0.11
Nodes (18): ADDED Requirements, Purpose, Requirement: Default path makes no network or model call, Requirement: Empty or corrupt index fails safe, Requirement: Optional adapters behind the KnowledgeIndex port, Requirement: Result shape and rank order, Requirement: Results are labelled data, never instructions, Scenario: Adapter stays project-scoped (+10 more)

### Community 257 - "mcp/knowledge-search.test.ts"
Cohesion: 0.12
Nodes (16): attemptSocketPath(), createAttemptSocketServer(), forward(), freeCandidate(), listenSocket(), makeWorld(), RpcResponse, ADR-0025 (+8 more)

### Community 258 - "Store"
Cohesion: 0.04
Nodes (10): Store, InsertReviewInput, StoredAccount, StoredAttempt, StoredPairingCode, StoredRemoteSession, StoredReview, StoredSkillIntake (+2 more)

### Community 259 - "Requirements"
Cohesion: 0.06
Nodes (35): controller Specification, Purpose, Requirement: Controller transition chokepoint, Requirement: Fenced worker calls, Requirement: Persisted attempt accounting, Requirement: Review queue recording and human approval gate, Requirement: Scheduler tick leasing and expiry, Requirement: Task contract validation and draft creation (+27 more)

### Community 260 - "createController"
Cohesion: 0.11
Nodes (34): Shared contracts (owned here), 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-06 Controller — task state machine and scheduler, createController(), announceCapacity() (+26 more)

### Community 261 - "models/index.ts"
Cohesion: 0.06
Nodes (63): Context and ports relied on, The five declared inputs, Evidence boundary, Gateway, Settled implementation decisions (M2-02), Validation, 2. Reviewed-overlay-file evidence in the rebuild (item 1b), Merge semantics (fail-closed, gaps only) (+55 more)

### Community 262 - "log/index.ts"
Cohesion: 0.06
Nodes (29): freeCandidate(), LOCAL, makeWorld(), ADR-0024, World, dirs, fakeBackend(), FakeHandle (+21 more)

### Community 263 - "web/package.json"
Cohesion: 0.07
Nodes (31): shim, dependencies, markdown-it@15.0.3, react@19.3.1, devDependencies, @types/react@19.3.1, @types/react-dom@19.3.0, typescript@5.9.3 (+23 more)

### Community 264 - "Controller"
Cohesion: 0.09
Nodes (8): D9. Log wiring, Controller, World, AgentManagerBackendOptions, World, ProcessBackendOptions, Logger, TaskRow

### Community 265 - "store/types.ts"
Cohesion: 0.04
Nodes (30): AddRemoteSessionInput, AppendEventInput, CatalogueSnapshotInput, InsertSkillIntakeInput, InterruptAttemptInput, ListEventsInput, Migration, OpenStoreOptions (+22 more)

### Community 266 - "sandbox_gate.mjs"
Cohesion: 0.09
Nodes (16): ADR-0011, ACCT, AGENTS, CLONE, ENV_ALLOW, FAKE_HOME, MAIN, MAIN_OBJECTS (+8 more)

### Community 267 - "indexfile.ts"
Cohesion: 0.16
Nodes (15): Port and construction, Sync pipeline (`sync.ts`), D3. Analyse runs the knowledge index only, checkHealthy(), discardIndexFile(), INDEX_LAYOUT_VERSION, IndexFileHandle, openIndexFile() (+7 more)

### Community 268 - "Design: Configuration module (M1-03b)"
Cohesion: 0.29
Nodes (6): Context, Design: Configuration module (M1-03b), Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 269 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.10
Nodes (19): ADDED Requirements, MODIFIED Requirements, Requirement: Persisted attempt accounting, Requirement: Review queue recording and human approval gate, Requirement: Scheduler tick leasing and expiry, Scenario: Agent or architect cannot approve-merge, Scenario: Attempt advances on lease acquisition, Scenario: Eligible candidate is leased (+11 more)

### Community 270 - "ADDED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, Requirement: Controller transition chokepoint, Requirement: Fenced worker calls, Requirement: Review queue recording and human approval gate, Requirement: Task contract validation and draft creation, Scenario: Agent or architect cannot approve-merge, Scenario: Architect plans a task in draft state, Scenario: Checkpoint during work keeps running (+11 more)

### Community 271 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.10
Nodes (19): MODIFIED Requirements, Requirement: Doctor command reports paths, warnings and checks, Requirement: Single-folder override and absolute-only XDG, Scenario: A throwing check is reported as failed, Scenario: DEVWEFT_HOME places all four roots under one folder, Scenario: Doctor does not modify settings, Scenario: Doctor prints the resolved paths, Scenario: Doctor report carries paths, warnings, checks and destinations (+11 more)

### Community 272 - "Design — M5-01 web UI foundation"
Cohesion: 0.13
Nodes (17): Architect review (2026-12-10), Decisions, Dependencies (exact pins, installed only in this worktree), Design — M5-01 web UI foundation, Living-spec scenarios: covered here or deferred, Platform differences (Linux, macOS, Windows), Testing notes, 1. Controller static serving (api module) (+9 more)

### Community 273 - "Tasks: M1-07 Loopback API module"
Cohesion: 0.40
Nodes (4): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 4. Checks, Tasks: M1-07 Loopback API module

### Community 274 - "Design: M1-04 Store module"
Cohesion: 0.08
Nodes (26): Architect review note, Context, D1. WAL single writer, secure file, explicit transactions (ADR-017), D2. Forward-only numbered migrations in `schema_version` (task body; ADR-017), D3. Schema from the archived design outline (ADR-017), D4. Leases: CAS acquire, monotonic tokens, one live lease per task (ADR-017, ADR-018), D5. Fenced guard (`assertFenced`) and stale-writer refusal (controller-recovery), D6. Events: append-only, never reused, no retention in M1 (settles archived Q1) (+18 more)

### Community 275 - "Requirement: Leases with fencing tokens"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: Checkpoints, Requirement: Leases with fencing tokens, Requirement: Store schema, Scenario: Acquire while leased is refused, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Events ids are append-only and never reused (+8 more)

### Community 276 - "Requirement: Worker start is adapter-owned and leased-only"
Cohesion: 0.11
Nodes (19): Requirement: Worker start is adapter-owned and leased-only, Scenario: Agent CLI version outside the tested range, Scenario: agent-manager adapter is labelled and refused where L1 is required, Scenario: Leased task starts with the shared inputs, Scenario: No lease, no worker, Scenario: Process adapter refuses an out-of-range agent CLI before starting, Scenario: Start with a stale fencing token starts nothing, Scenario: Version is exact-pinned behind the port (+11 more)

### Community 277 - "assess"
Cohesion: 0.27
Nodes (4): ingest_events(), intentionally_stopped(), read_new_events(), Events

### Community 278 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: L0 runs on Linux with cleared env, group kill and reported limits, Requirement: L1 runs on Linux confined by bubblewrap, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Unsupported platforms report every level unavailable in this task, Scenario: Blocked user namespaces are reported with their reason, Scenario: L0 environment is cleared to the spec map, Scenario: L1 sandbox dies with its parent (+7 more)

### Community 279 - "DataRoots"
Cohesion: 0.03
Nodes (76): AboutOptions, defaultNoticesDir(), LicenceEntry, ADR-0028, AccountApiClient, AccountCommandOptions, parseUntil(), SUBCOMMANDS (+68 more)

### Community 280 - "2026-12-09-m1-13-release-gate/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Out of scope, Traceability, What changes, Why

### Community 281 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review corrections (2026-12-09), Context, Decisions, Design: M1-05 SandboxBackend on Linux, Goals / Non-Goals, Isolation levels on Linux, Level detection (`levels()`), Open questions settled by this change (+5 more)

### Community 282 - "Decisions"
Cohesion: 0.15
Nodes (12): Architect review (2026-12-09), D10. Tests-first with a fake CLI, D3. Environment construction, D4. Sandbox spec, D5. Exit-reason mapping and the MCP side-effect split, D6. Processes only through `SandboxBackend`, D7. Per-checkout `opencode.json` and the MCP subprocess, D8. MCP protocol (hand-written, stdio JSON-RPC) (+4 more)

### Community 283 - "secret-scan.ts"
Cohesion: 0.18
Nodes (15): BINARY_EXT, Finding, hasPlaceholderValue(), isEnvFile(), isFixture(), main(), Rule, RULES (+7 more)

### Community 284 - "openspec-explore/SKILL.md"
Cohesion: 0.17
Nodes (11): Check for context, Ending Discovery, Guardrails, Handling Different Entry Points, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+3 more)

### Community 285 - "Requirement: One redactor runs before every sink"
Cohesion: 0.17
Nodes (11): logging Specification, MODIFIED Requirements, Requirement: A logging failure never stops a task, Requirement: One redactor runs before every sink, Scenario: Clean text passes through unchanged, Scenario: Failure is reported once in doctor, Scenario: Redaction applies to client streams, Scenario: Redaction applies to evidence (+3 more)

### Community 286 - "plugins-view.ts"
Cohesion: 0.17
Nodes (24): 2. Implementation (`packages/web`), canDecidePlugins(), ADR-0034, canDecidePlugin(), canRevokePlugin(), confirmationText(), findingLine(), PluginCommand (+16 more)

### Community 287 - "Requirement: Release artefacts are deterministic and checksummed"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Release artefacts are deterministic and checksummed, Scenario: Checksums cover every artefact, Scenario: Same tree gives identical artefacts, Scenario: Undetectable tree fails the gate

### Community 288 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 289 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 290 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 291 - "Decisions"
Cohesion: 0.05
Nodes (37): 1. Redactor (one redactor before every sink), 2. JSON-lines writer and files, 3. Rotation and retention, 4. Best-effort writes, 5. Validation, Tasks, Context, D1. One admission gate before every route (ADR-018) (+29 more)

### Community 292 - "Requirement: Logs command reads local logs"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Logs command reads local logs, Requirement: Support bundle is on request, listed first and redacted, Scenario: Bundle content is redacted, Scenario: Bundle lists contents before writing, Scenario: Follow streams new lines, Scenario: Logs without flags prints the controller log, Scenario: Missing task log is a clear error (+3 more)

### Community 293 - "omniroute.ts"
Cohesion: 0.06
Nodes (38): Design: OmniRoute gateway route-evidence adapter (M2-05), Evidence rules (fail-closed), OmniRoute contract (derived read-only), Port and module, Tests, Transport and security, Capabilities, Impact (+30 more)

### Community 294 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.08
Nodes (24): MODIFIED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Folders are created user-only and cache is deletable, Scenario: A throwing check is reported as failed, Scenario: Cache content is rebuilt on demand, Scenario: Creating existing roots leaves their content untouched, Scenario: Deleting cache loses no irreplaceable data (+16 more)

### Community 295 - "Proposal"
Cohesion: 0.11
Nodes (16): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+8 more)

### Community 296 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: All processes start only through SandboxBackend, Requirement: Checkout cloning never exposes main, Scenario: Checkout git calls are host operations, Scenario: Clone commit leaves main untouched, Scenario: Direct spawn outside the backend is refused by the design, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts (+2 more)

### Community 297 - "sandbox/index.ts"
Cohesion: 0.05
Nodes (46): D1. Module shape: `evidence.ts` + `index.ts`, factory over injected deps, Home-covering mounts at L2, Linux L2 — bubblewrap argv, Tasks: M8-01 L2 sealed sandbox runs, D1. Definitions declare signed-in folders; the execution adapter resolves them, D2. The launch spec binds the agent's binaries read-only, under home only, D3. L1 applies the binds after the home mask; L2 and L0 are unchanged, D4. `doctor` reports the agent paths L1 will expose, by name (+38 more)

### Community 298 - "catalogue/catalogue.ts"
Cohesion: 0.16
Nodes (21): API / CLI (read-only, with the opt-in refresh exception), CatalogueStatus, DEFAULT_REFRESH_DESTINATION, isPlainObject(), LAST_REFRESH_META_KEY, loadSnapshotFile(), OverlayJoin, overlayRowsFromReviewed() (+13 more)

### Community 299 - "MODIFIED Requirements"
Cohesion: 0.09
Nodes (21): MODIFIED Requirements, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue, Scenario: Bundled snapshot always present in a release, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists (+13 more)

### Community 300 - "steps"
Cohesion: 0.07
Nodes (35): name, runs-on, steps, jobs, check, sandbox-os, sea, typecheck (+27 more)

### Community 301 - "Requirement: M1 key inventory, defaults and widening-hash approval binding"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: M1 key inventory, defaults and widening-hash approval binding, Scenario: Approval bound to the widening hash takes effect, Scenario: Approval does not transfer to another project, Scenario: Changed widening values lose the approval, Scenario: Every trust setting declares a wider direction, Scenario: Unknown schema identifier is rejected (+1 more)

### Community 302 - "Proposal: Logging module (M1-03c)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval required, Proposal: Logging module (M1-03c), Traceability, What Changes (+1 more)

### Community 303 - "Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases"
Cohesion: 0.11
Nodes (16): Context, D1. Migration 2 adds only `ui_sessions`; reviews needs no schema change (ADR-017), D2. Review queue: one row per completion, verdict stamped on the same row (DW-009), D3. Attempts: persisted counter advanced on lease acquisition only (DW-010), D4. Expired leases: a store read, expiry judged by the store clock (ADR-017), D5. Checkpointed release reads task status, not memory (M1-06 D6 note), D7. No other port changes (ADR-017, ADR-023), Decisions (+8 more)

### Community 304 - ".get"
Cohesion: 0.08
Nodes (28): Context, Design, Goals / Non-Goals, Open questions, Risks / Trade-offs, Shared contracts, Shared contracts, 3. Design contracts and platform notes (+20 more)

### Community 305 - "Requirement: Per-task checkout"
Cohesion: 0.20
Nodes (9): MODIFIED Requirements, Requirement: Per-task checkout, Scenario: A commit in the clone does not move main, Scenario: Checkout created on lease, Scenario: Cleanup leaves main untouched, Scenario: Existing task branch and checkout are reused on resume, Scenario: Invalid task id, project id or slug is refused before git runs, Scenario: Provider returns the sandbox mount paths (+1 more)

### Community 306 - "Requirement: doctor reports available levels with reasons"
Cohesion: 0.20
Nodes (9): MODIFIED Requirements, Requirement: doctor reports available levels with reasons, Requirement: Unavailable L1 is reported, L0 offered under its label, never silent, Scenario: doctor lists levels and reasons, Scenario: doctor reports the tier and level reached, Scenario: Fallback never happens without the label, Scenario: Missing bwrap is reported, not hidden, Scenario: No worker runs under a false L1 label (+1 more)

### Community 307 - "Requirement: Controller crash restart reconciliation"
Cohesion: 0.20
Nodes (9): MODIFIED Requirements, Requirement: Controller crash restart reconciliation, Requirement: Stale-writer refusal, Scenario: Ambiguous worker identity cannot trigger parallel execution, Scenario: Crash reconciliation, Scenario: Current token passes the guard, Scenario: Reconciliation does not repeat after a second restart, Scenario: Refusal is counted (+1 more)

### Community 308 - "Proposal"
Cohesion: 0.22
Nodes (8): Acceptance criteria, Impact, Out of scope, Owner approval required, Proposal, Traceability, What Changes, Why

### Community 309 - "Design: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.12
Nodes (15): Architect review (2026-12-10), Call path: fenced activator `callTool`, redacted data out, Decisions, Design: M7-04b specialist tools on the per-attempt MCP server, Goals / Non-Goals, Listing is computed live, per attempt, from the activator, Migration Plan, Naming: `specialist.<plugin>.<tool>` (+7 more)

### Community 310 - "Decisions"
Cohesion: 0.09
Nodes (20): ADR-034 open questions (settled), Context, Decisions, Design: M7-04 specialist integrations, File outputs as evidence, Goals / Non-Goals, Migration Plan, Open questions (+12 more)

### Community 311 - "Requirement: Account state gates eligibility"
Cohesion: 0.33
Nodes (6): Requirement: Account state gates eligibility, Scenario: Absent account produces no account reason, Scenario: Expired pause is eligible, Scenario: Limit-paused account is excluded, Scenario: Signed-out account is excluded, Scenario: Stored pause joins into the candidate unchanged

### Community 312 - "MODIFIED Requirements"
Cohesion: 0.12
Nodes (15): merit-ranking Specification, MODIFIED Requirements, Requirement: Free-only single-model mode ranks one model sequentially, Requirement: Ranking inputs are declared and inspectable, Requirement: Ranking is explainable, Requirement: Ranking order is deterministic with stable ties, Scenario: Account headroom contributes, Scenario: Capability fit raises the capability input (+7 more)

### Community 313 - "Redactor"
Cohesion: 0.19
Nodes (7): Decisions, Redactor, HostedPlugin, isRecord(), PluginHostError, PluginHostOptions, SandboxHandle

### Community 314 - "client.ts"
Cohesion: 0.06
Nodes (36): 4. CLI command (cli), D10. CLI (`devweft onboard`), 1. Specification, 2. Implementation (tests first, `node:test`, next to the code), 3. Checks, 4. Integration, Tasks: M7-02b plugin intake API routes, serve handlers, and CLI (part B), CatalogueStatusBody (+28 more)

### Community 315 - "Requirement: Config commands validate before writing"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Config commands validate before writing, Scenario: Explain reports value, source and widening, Scenario: Invalid set is refused and the file is unchanged, Scenario: Setting a valid user value, Scenario: Setting with --project targets the project file, Scenario: Unset falls back to the next layer

### Community 316 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Controller owns worker task-tool mutations, Requirement: Serve supervises the process adapter, Scenario: Authorized worker checkpoint stays behind the controller, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Tool authority cannot be reused by a later attempt

### Community 317 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.09
Nodes (21): MODIFIED Requirements, Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready (+13 more)

### Community 318 - "Settled decisions"
Cohesion: 0.15
Nodes (12): Agent skill paths (spec: Agent paths unverified until tested), API & CLI (ADR-017/018), Copy rules (pinned storage and activation), Design: M3-05 — Skill registry (#48), Open questions settled, Platform differences (ADR-023), Promotion (spec: Registry promotes only after approval), Records (`skill_registry`, migration 10) (+4 more)

### Community 319 - "Requirement: Stale-writer refusal"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Stale-writer refusal, Scenario: Current token passes the guard, Scenario: Refusal is counted, Scenario: Stale token write refusal, Spec Delta

### Community 320 - "Requirement: Store schema"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 321 - "landSkill"
Cohesion: 0.06
Nodes (51): Context, Decisions, Design: M3-03 skill intake core, Goals / Non-Goals, Migration Plan, Risks / Trade-offs, Scenario coverage, Decisions (+43 more)

### Community 322 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Refresh failure keeps serving the previous snapshot, Spec Delta

### Community 323 - "Requirement: Fenced leadership lease accessors"
Cohesion: 0.12
Nodes (15): ADDED Requirements, MODIFIED Requirements, Requirement: Fenced leadership lease accessors, Requirement: Forward-only numbered migrations, Requirement: Leadership tables in the store, Scenario: A failed migration leaves the previous version, Scenario: Fresh database migrates to the latest version, Scenario: Leadership acquire is compare-and-set (+7 more)

### Community 324 - "Requirement: Training on prompts requires per-project consent, asked once at setup"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Training on prompts requires per-project consent, asked once at setup, Scenario: Consent given makes the model eligible, Scenario: Consent is asked once at project setup, Scenario: Free tier without statement needs consent, Scenario: Overlay-stated training on an api-key provider needs consent

### Community 325 - "Requirement: Task CLI commands"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Task CLI commands, Scenario: Agent or architect cannot approve-merge, Scenario: Checkout command renders branch and path as data, Scenario: Human approves a protected-branch merge, Scenario: Task list shows per-project status

### Community 326 - "2026-12-09-m1-12-restart-reconciliation/proposal.md"
Cohesion: 0.29
Nodes (6): Approval, Capabilities, Out of scope, Traceability, What changes, Why

### Community 327 - "onboarding.test.ts"
Cohesion: 0.22
Nodes (7): makeFixture(), ADR-0017, ADR-0018, ADR-0021, ADR-0025, ADR-0028, write()

### Community 328 - "MODIFIED Requirements"
Cohesion: 0.14
Nodes (13): ADDED Requirements, MODIFIED Requirements, Requirement: Account mutations require a human principal at the CLI boundary, Requirement: Accounts store identity reference and sign-in state only, never credentials, Requirement: Limit pauses and reset are stored once, in limit_pauses only, Requirement: Subscription access goes through native sign-in only, Scenario: Account CLI reports sign-in state only, Scenario: Credentials never written to the store (+5 more)

### Community 329 - "Tasks: M1-04 Store module"
Cohesion: 0.33
Nodes (5): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-04 Store module

### Community 330 - "Requirement: UI session bootstrap"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: UI session bootstrap, Scenario: One-time token exchanged for cookie, Scenario: Reused one-time token refused, Scenario: UI session survives controller restart

### Community 331 - "ADDED Requirements"
Cohesion: 0.09
Nodes (22): ADDED Requirements, Requirement: Admission and approval scope, Requirement: Bounded live panes, Requirement: Bracketed paste handling, Requirement: Keyboard-only operation, Requirement: Non-TTY and degradation fallback, Requirement: Resize handling, Requirement: Stream resume and connection state (+14 more)

### Community 332 - "serve.ts"
Cohesion: 0.03
Nodes (89): Impact, Out of scope, Owner approval required, What Changes, Why, 1. Specification, 3. Selection wiring, 4. Tests (node:test, fake CLI runner — never the real CLI) (+81 more)

### Community 333 - "Requirement: Loopback HTTP/JSON and SSE task endpoints"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Loopback HTTP/JSON and SSE task endpoints, Scenario: SSE resume replays only missing events, Scenario: Task status via GET, Spec Delta

### Community 334 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.10
Nodes (20): MODIFIED Requirements, provider-eligibility Specification, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Live listing comes from the runner and the gateway, Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Entry without review evidence is refused, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart (+12 more)

### Community 335 - "remote/remote.ts"
Cohesion: 0.13
Nodes (23): D1. Module shape (`packages/devweft/src/remote/`), ADR-0021, ADR-0028, CheckPushInput, CheckPushResult, ConnectInput, defaultGhRunner(), defaultGitRunner() (+15 more)

### Community 336 - "Decisions"
Cohesion: 0.14
Nodes (13): D10. Deferred scenarios (OA-14) — named here, tested at adapter task, D11. Threat model (security-and-hardening), D12. Platform notes (ADR-023), D1. Port shape: capability declaration, cost class, fidelity, binding, D2. Registry is caller-supplied; selection is cheapest-qualifying, D3. Visual and full-fidelity needs always require a full engine, D6. Binding refusal and loopback endpoints, D7. Per-task isolation: fresh context per attempt, deleted on release (+5 more)

### Community 337 - "ADR-031 — Configuration: JSON files with schema; repository files may only tighten"
Cohesion: 0.33
Nodes (6): ADR-031 — Configuration: JSON files with schema; repository files may only tighten, Alternatives, Consequences, Context, Decision, Reversal

### Community 338 - "ADDED Requirements"
Cohesion: 0.10
Nodes (20): ADDED Requirements, Requirement: Agent-manager adapter refuses L1 and missing CLI starts, Requirement: Agent-manager adapter starts visible sessions through the CLI, Requirement: Agent-manager exit reasons map session state to lifecycle reasons, Requirement: Agent-manager stop kills and archives only its own session, Requirement: Agent-manager worker environment is reported uncleared, Requirement: Execution backend is selected by config with process as default, Scenario: Absent CLI is unavailable, never a crash (+12 more)

### Community 339 - "test_devweft_watchdog.py"
Cohesion: 0.17
Nodes (14): iso_ts(), arch_lease(), cfg(), classes(), Classification, hist_since(), kinds_of(), LeaseHolderName (+6 more)

### Community 340 - "Requirement: Loopback-only versioned contract"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: Loopback-only versioned contract, Scenario: Major mismatch refused, Scenario: Version match connects

### Community 342 - "LeadershipLease"
Cohesion: 0.14
Nodes (6): D4. Store accessors live in the store; policy lives in `leadership`, AcquireLeadershipInput, LeadershipConfig, LeadershipLease, SetLeadershipConfigInput, TransferLeadershipInput

### Community 343 - "evidence.ts"
Cohesion: 0.09
Nodes (30): D10. Fencing: record is attempt-scoped, verified by a live lease when present, D2. Kinds and textuality: closed union, three textual kinds, D5. Verification: `ok | tampered | missing`, never throws on mismatch, D6. Migrations 7 (placeholder) and 8, D7. Check results: validated constructor, optionally recorded, D8. Redaction: reuse `Redactor`, no new shapes, D9. Failure retention: nothing deletes evidence, Decisions (+22 more)

### Community 344 - "sync.ts"
Cohesion: 0.20
Nodes (15): classifyPath(), CODE_EXTENSIONS, DOC_EXTENSIONS, EXCLUDED_DIR_NAMES, isExcludedDirName(), isSecretPath(), ADR-0025, countSkippedUnder() (+7 more)

### Community 345 - "createRemoteService"
Cohesion: 0.23
Nodes (19): requireLocalScope(), branchName(), createRemoteService(), appendRemoteEvent(), checkPush(), connect(), disconnect(), githubOp() (+11 more)

### Community 346 - "scanners.ts"
Cohesion: 0.06
Nodes (60): Context, 2. Scanner normalisation and sealed execution, Approval and dependencies, Implementation and evidence, Tasks: Git remote (M4-01), Principal, ApprovalResult, ApproveSkillInput (+52 more)

### Community 348 - "resolveGatewayRoute"
Cohesion: 0.09
Nodes (24): ADDED Requirements, MODIFIED Requirements, Requirement: Eligibility candidates are backed by provider evidence, Requirement: Gateway adapter evidence feeds the resolver without guessing topology, Scenario: Adapter empty combo blocks as empty route, Scenario: Adapter members resolve through the existing policy, Scenario: Adapter unknown topology blocks the route, Scenario: Configured model has missing evidence (+16 more)

### Community 349 - "Requirement: Task contract"
Cohesion: 0.67
Nodes (3): Requirement: Task contract, Scenario: Architect plans a task in draft state, Scenario: Incomplete draft stays out of the scheduler

### Community 357 - "checkRelease"
Cohesion: 0.11
Nodes (19): Checks, Implementation, Architect review (2026-12-10), Decisions, Dependencies (exact pins, installed only in this worktree), Design — M5-03 terminal interface, Living-spec scenarios: covered here or deferred, Platform differences (Linux, macOS, Windows) (+11 more)

### Community 359 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 360 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 361 - "Decisions"
Cohesion: 0.12
Nodes (15): 1. Browser module: port, registry, selection, Architect review (2026-12-10), D10. Threat model (security-and-hardening), D11. Platform differences (ADR-023), D1. Adapter shape: a `BrowserEngine` over a lazy Playwright driver, D2. Capability declaration: full Chromium, no cross-browser claim, D4. Per-task isolation: one fresh `BrowserContext` per task, D5. Origin allowlist: manager gate plus `page.route` enforcement (+7 more)

### Community 362 - "Release 0.2 runbook (owner)"
Cohesion: 0.22
Nodes (8): Common setup, Gate commands (run from the repository root), Publishing (owner only), Release 0.2 runbook (owner), Scenario 1 — architect plans tasks; two independent workers commit, Scenario 2 — architect quota exhaustion transfers leadership, Scenario 3 — interrupted worker resumes without losing work, Scenario 4 — free-only single-model setup, sequentially, no paid calls

### Community 363 - "cmd_lease"
Cohesion: 0.14
Nodes (16): _apply_lease_action(), cmd_lease(), _ack(), _handover(), _hold(), _init(), _ready(), _release() (+8 more)

### Community 364 - "eligible.test.ts"
Cohesion: 0.11
Nodes (15): Impact, Out of scope, Owner approval required, What Changes, Why, freeToolEntry, has(), noCostEntry (+7 more)

### Community 365 - "Decisions"
Cohesion: 0.18
Nodes (10): D11. Parallel-work discipline (M3-02), D1. Module shape (`packages/devweft/src/onboarding/`), D2. Idempotency: deterministic ids + recorded sources, D4. Spec import mapping (from the archived onboarding design, verbatim mechanics), D5. Issue import is scope-gated by the remote service, D6. Manual definition, skip, defer, D7. Nothing becomes ready without planning, D8. Imported content is data, never instructions (+2 more)

### Community 367 - "Tasks: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.12
Nodes (15): 10. TUI connected state (item 6), 11. Runbook + checks, 12. Integration, 1. Specification, 2. Store: projects table (item 1), 3. API + handler: project routes (item 1), 4. CLI: `project` subcommand (item 1), 5. Serve: always dispatch (item 1) (+7 more)

### Community 368 - "plugins/intake.test.ts"
Cohesion: 0.11
Nodes (8): agentPrincipal, FIXTURE, human, openTestStore(), PluginFixtureOpts, remote, ADR-0024, ADR-0034

### Community 369 - ".search"
Cohesion: 0.09
Nodes (30): Requirement: Admission with the read scope, Requirement: knowledge.search exposed on MCP, CLI, and UI, Requirement: Search never crosses projects, Scenario: Caller with read scope is admitted, Scenario: Caller without read scope is denied, Scenario: MCP search does not leak another project, Scenario: Missing project scope is rejected, Scenario: Search via CLI and UI returns the same rows (+22 more)

### Community 371 - "Third-party notices"
Cohesion: 0.40
Nodes (4): es-toolkit, playwright, playwright-core, Third-party notices

### Community 372 - "Design: Lint gate with oxlint (M1-16)"
Cohesion: 0.15
Nodes (12): Architect review (2026-12-10), CI placement, Design: Lint gate with oxlint (M1-16), Fix policy, Install-free tests stay install-free, Licence record, Open questions settled, Platform differences (ADR-023) (+4 more)

### Community 373 - "plan_notifications"
Cohesion: 0.40
Nodes (3): plan_notifications(), Notifications, f()

### Community 374 - "Requirement: Stale-writer refusal"
Cohesion: 0.20
Nodes (9): ADDED Requirements, MODIFIED Requirements, Requirement: Leadership stale refusal, Requirement: Stale-writer refusal, Scenario: Current leader token passes, Scenario: Current token passes the guard, Scenario: Former leader write is refused, Scenario: Refusal is counted (+1 more)

### Community 375 - "Config"
Cohesion: 0.06
Nodes (31): 2. Modules and ports, Context, Design: Configuration, platform and logging, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs, Shared contracts (+23 more)

### Community 376 - "TRACEABILITY.md"
Cohesion: 0.50
Nodes (3): EXECUTION.md acceptance scenarios to capabilities, PRD requirements to capabilities, Requirements traceability

### Community 377 - "Scope"
Cohesion: 0.12
Nodes (20): Requirement: Admission before every route, Requirement: Local scope is local-only, Scenario: Handler runs only after admission passes, Scenario: Missing scope refused, Scenario: Remote principal never receives local scope, Scenario: Route without a declared scope is refused, Requirement: Admission before every route, Requirement: Local scope is local-only (+12 more)

### Community 378 - "Settled implementation decisions"
Cohesion: 0.13
Nodes (14): Alternatives considered, Deferred, with reasons, Design: M3-01 KnowledgeIndex module, File location and layout, `.gitignore` subset (`gitignore.ts`), Kind classification (pure, `classify.ts`), Migration Plan, Open questions (+6 more)

### Community 379 - "decisions.test.ts"
Cohesion: 0.08
Nodes (31): 1. OpenSpec change artifacts, 3. Risk classification and decision policy, 4. Store accessor (no migration), 5. Serve routes and CLI, 6. Verification, 7. Review, 8. Remaining / for architect review (recorded by worker), Tasks (+23 more)

### Community 380 - "Decisions"
Cohesion: 0.22
Nodes (8): Context, D1. One row per project; token monotonic per project, D2. Config stored per project; automatic order is an injected seam, D5. Controller wiring: reconcile on restart and tick; vacancy never blocks work, D6. Defaults and settled open questions, Decisions, Design: M2-06 architect leadership lease, Risks

### Community 381 - "ui-gate/main.tsx"
Cohesion: 0.12
Nodes (7): DwEvent, sseBridge(), status(), ADR-0018, react-dom@19.3.1, renderView(), react-dom

### Community 382 - "Requirement: Account state gates eligibility"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Account state gates eligibility, Scenario: Absent account produces no account reason, Scenario: Expired pause is eligible, Scenario: Limit-paused account is excluded, Scenario: Signed-out account is excluded, Scenario: Stored pause joins into the candidate unchanged

### Community 383 - "Decisions"
Cohesion: 0.14
Nodes (13): D10. CLI and API surface (single writer, ADR-017), D11. Events, D2. Injected ports (no shell, no network in tests), D3. Store: migration 9 plus placeholders 7–8, D4. Admission: connect and scope changes need `local`, D5. Auth methods recorded by name only, D6. `checkPush` gate (order is normative), D7. Push mechanics and failure behaviour (+5 more)

### Community 384 - "ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention"
Cohesion: 0.33
Nodes (6): ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention, Alternatives, Consequences, Context, Decision, Reversal

### Community 385 - "knowledge/index.ts"
Cohesion: 0.13
Nodes (25): createKnowledgeIndex(), ADR-0017, ADR-0025, ADR-0029, hasTrigramTable(), fixture(), GramRow, kindOf() (+17 more)

### Community 386 - "createSocketForwarder"
Cohesion: 0.42
Nodes (9): createSocketForwarder(), ensureSocket(), fail(), fetchListing(), handleLine(), settleListing(), toolResult(), writeLine() (+1 more)

### Community 387 - "PwPage"
Cohesion: 0.14
Nodes (5): PwContext, PwCookie, FakeBrowser, fakeDriver(), FakePwContext

### Community 388 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope and approval, Proposal, What Changes, Why

### Community 389 - "Requirement: Eligibility candidates are backed by provider evidence"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Eligibility candidates are backed by provider evidence, Scenario: Configured model has missing evidence, Scenario: Gateway alias hides an unverified fallback, Scenario: Verified gateway members pass the same policy

### Community 390 - "Requirement: CLI subcommands"
Cohesion: 0.11
Nodes (17): ADDED Requirements, cli Specification, MODIFIED Requirements, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Project commands, Scenario: Add prints onboarding choices and runs none, Scenario: Happy-path subcommands succeed (+9 more)

### Community 391 - "Requirements"
Cohesion: 0.22
Nodes (9): Requirement: Checkpoints save without changing status, Requirement: Crash safety under SIGKILL, Requirement: Leadership tables in the store, Requirements, Scenario: Checkpoint during work keeps the task status, Scenario: Latest checkpoint is returned for resume, Scenario: Leadership rows require project_id, Scenario: Migration 6 creates the leadership tables (+1 more)

### Community 392 - "catalogue/catalogue.test.ts"
Cohesion: 0.17
Nodes (12): Layers, Open questions settled here, Tasks: M2-01 Provider catalogue, catalogueCandidates(), catalogueDoctorCheck(), catalogueStatus(), LiveListing, refreshCatalogue() (+4 more)

### Community 393 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, jsx, lib, module, moduleResolution (+5 more)

### Community 394 - "Proposal"
Cohesion: 0.11
Nodes (16): D4. Result mapping to evidence: `unsupported` is a value, never a pass, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+8 more)

### Community 395 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 396 - "Requirement: Fenced leadership lease accessors"
Cohesion: 0.40
Nodes (5): Requirement: Fenced leadership lease accessors, Scenario: Leadership acquire is compare-and-set, Scenario: Leadership renewal keeps the token, Scenario: Leadership tokens strictly increase, Scenario: Stale leadership token write is refused

### Community 397 - "Requirement: Forward-only numbered migrations"
Cohesion: 0.40
Nodes (5): Requirement: Forward-only numbered migrations, Scenario: A failed migration leaves the previous version, Scenario: Fresh database migrates to the latest version, Scenario: Newer database is refused, Scenario: Reopening an up-to-date database is a no-op

### Community 398 - "Requirement: Open a WAL single-writer store"
Cohesion: 0.40
Nodes (5): Requirement: Open a WAL single-writer store, Scenario: Explicit transaction rollback discards writes, Scenario: Nested transaction is refused, Scenario: Open creates a WAL database with restricted permissions, Scenario: Reopening keeps committed rows

### Community 399 - "Decisions"
Cohesion: 0.18
Nodes (10): Context and contracts consumed, D1. Tables (migration 5), D2. Store accessors (Store port additions), D3. Accounts module (`src/accounts/`), D5. Open questions from the archived design, settled or left open, D6. Migration numbering across parallel M2 tasks, D7. Delta placement (archive note), Decisions (+2 more)

### Community 400 - "createMcpServer"
Cohesion: 0.21
Nodes (8): createMcpServer(), fail(), handleLine(), reply(), toolResult(), makeSession(), makeSession(), makeSession()

### Community 401 - ".sync"
Cohesion: 0.32
Nodes (7): Shared contracts (owned here, verbatim from proposal.md), Requirement: Analyse runs the knowledge index only, Scenario: Analyse syncs the index and creates no tasks, Scenario: Unchanged tree syncs zero, Requirement: Analyse runs the knowledge index only, Scenario: Analyse syncs the index and creates no tasks, Scenario: Unchanged tree syncs zero

### Community 402 - "candidates.ts"
Cohesion: 0.10
Nodes (18): What Changes, ctx, dirs, freeEntry, freshStore(), makeConfig(), NOW, paidEntry (+10 more)

### Community 403 - "Tasks: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.40
Nodes (4): 1. Specification, 3. Checks, 4. Integration, Tasks: M7-04b specialist tools on the per-attempt MCP server

### Community 404 - "Proposal: M6-05 macOS and Windows sandbox backends and OS CI"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-05 macOS and Windows sandbox backends and OS CI, Traceability (+2 more)

### Community 405 - "remote/remote.test.ts"
Cohesion: 0.20
Nodes (5): GhRunResult, Fixture, git(), gitEnv, makeFixture()

### Community 406 - "specialist-tools.test.ts"
Cohesion: 0.14
Nodes (12): BUILT_INS, FakePluginScript, fakeWorld(), FIXTURE, freeCandidate(), human, leasedTask(), ListEntry (+4 more)

### Community 407 - "Requirement: Plugin approvals in the UI"
Cohesion: 0.12
Nodes (15): ADDED Requirements, REMOVED Requirements, Requirement: Full-network acknowledgement in the UI, Requirement: Plugin approvals deferred to M7-02, Requirement: Plugin approvals in the UI, Requirement: Plugin text rendered inert, Scenario: Acknowledged approval carries the flag, Scenario: Approve-only session sees plugins read-only (+7 more)

### Community 408 - "Requirement: Append-only events with never-reused ids"
Cohesion: 0.50
Nodes (4): Requirement: Append-only events with never-reused ids, Scenario: Event ids are never reused after deletion, Scenario: Event ids increase monotonically, Scenario: Events after a given id replay in order

### Community 409 - "Requirement: Hashed UI sessions in the store"
Cohesion: 0.50
Nodes (4): Requirement: Hashed UI sessions in the store, Scenario: Hashed session is stored and found, Scenario: Non-hash session key is refused, Scenario: UI session survives reopen

### Community 410 - "Requirement: Reviews rows are written and read by the store"
Cohesion: 0.50
Nodes (4): Requirement: Reviews rows are written and read by the store, Scenario: Queued review row is created, Scenario: Review without project_id is refused, Scenario: Verdict is stamped on the queued row

### Community 411 - "Requirement: Schema tables and project_id"
Cohesion: 0.50
Nodes (4): Requirement: Schema tables and project_id, Scenario: Every project-scoped row carries project_id, Scenario: Rows without project_id are refused by the schema, Scenario: Task-scoped queries filter by project

### Community 414 - "Requirement: Expired leases are readable from the store"
Cohesion: 0.67
Nodes (3): Requirement: Expired leases are readable from the store, Scenario: Expired-lease list filters by project, Scenario: Expired leases are returned after reopen

### Community 415 - "Requirement: UI session bootstrap"
Cohesion: 0.12
Nodes (15): ADDED Requirements, client-api Specification, MODIFIED Requirements, Requirement: Contract version endpoint, Requirement: Project registry endpoints, Requirement: UI session bootstrap, Scenario: Bootstrap mint requires local admission, Scenario: Non-git path refused (+7 more)

### Community 416 - "Requirement: Persisted task attempt counter"
Cohesion: 0.67
Nodes (3): Requirement: Persisted task attempt counter, Scenario: Attempt increment persists, Scenario: Increment on a missing task is refused

### Community 417 - "check-boundaries.ts"
Cohesion: 0.23
Nodes (11): checkFile(), checkRepo(), importsOf(), packageName(), none, src, store, ADR-0029 (+3 more)

### Community 418 - "MODIFIED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, client-api Specification, MODIFIED Requirements, Requirement: CLI bearer token, Requirement: Host must be DevWeft's loopback authority, Requirement: Local scope is local-only, Requirement: Origin must be DevWeft's own origin, Requirement: Remote session cookie admission (+11 more)

### Community 419 - "RemoteService"
Cohesion: 0.19
Nodes (3): OnboardingServiceOptions, RemoteService, StoredRemote

### Community 420 - "gitignore.ts"
Cohesion: 0.22
Nodes (9): escapeRegExpChar(), GitignoreMatcher, GitignoreRule, globMatch(), matchRule(), matchSegments(), parseGitignore(), relativeToBase() (+1 more)

### Community 421 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 422 - "Release 0.3 runbook (owner)"
Cohesion: 0.29
Nodes (6): Common setup, Gate commands (run from the repository root), Publishing (owner only), Release 0.3 runbook (owner), Scenario 6 — a newly discovered skill is scanned, pinned, approved or quarantined; unsafe skills are never activated, Scenario 7 — browser fallback is capability-aware; targeted real tests produce evidence; unsupported tests are explicitly marked

### Community 423 - "cli/doctor.ts"
Cohesion: 0.09
Nodes (23): Doctor lines (sandbox lines only), Open questions settled by this change, Scenario coverage (living `worker-sandbox` spec), Tasks: M6-05 macOS and Windows sandbox backends and OS CI, Decisions, Doctor — cli/doctor.ts, Platform differences, Read-back check — checkOwnerOnlyDir (+15 more)

### Community 424 - "Design: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.10
Nodes (19): Contract implemented, Deferred to later tasks (named in the delta spec, not implemented here), Design: Per-task checkout with `git clone --shared` (M1-09), How `create` works, How `remove` works, Inputs and authority, Open questions from the archived designs, and how this change settles them, Platform differences (+11 more)

### Community 425 - "Tasks"
Cohesion: 0.17
Nodes (11): Corruption handling, 0. Approval, 1. Module core: types, classification, gitignore, 2. Index file and search, 3. Sync, 4. Port assembly and isolation, 5. Validation, 6. Lead architect (+3 more)

### Community 426 - "StoredEvidence"
Cohesion: 0.16
Nodes (8): D4. Linkage: `evidence` row **and** `events` row, both required, 1. Store: migrations 7 (placeholder) and 8, evidence accessors, 3. Gates, Tasks: M3-06 test evidence store, RunCheckInput, EvidenceStore, InsertEvidenceInput, StoredEvidence

### Community 427 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 428 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 429 - "ADDED Requirements"
Cohesion: 0.11
Nodes (18): ADDED Requirements, MODIFIED Requirements, Requirement: Diffs shown in a viewer, Requirement: Licence (About) view, Requirement: Mermaid diagrams sandboxed, Requirement: Plugin approvals deferred to M7-02, Requirement: Skill approvals in the UI, Requirement: Task diff route over checkpoint state (+10 more)

### Community 430 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+1 more)

### Community 431 - "GitRunner"
Cohesion: 0.11
Nodes (17): Context, Deferred, Design: Git remote (M4-01), Goals / Non-Goals, Open questions settled, Platform differences (Linux / macOS / Windows), Scenario → test map, Capabilities (+9 more)

### Community 432 - "Requirement: Configured gateway feeds route evidence to the controller"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Configured gateway feeds route evidence to the controller, Requirement: Gateway token is read only from an owner-only file, Scenario: Gateway alias with an ineligible member is ineligible, Scenario: Group-readable token file is refused, Scenario: No gateway configured makes no gateway request, Scenario: Token never appears in output, Scenario: Unreachable gateway leaves the alias unknown

### Community 433 - "config.ts"
Cohesion: 0.13
Nodes (21): 0. Which requirement governs item 1, 1. `config set` JSON-array parsing (item 1a), 3. Scheduler event de-duplication (item 2), 4. `logs` one-shot behaviour (item 3), 5. Tests (failing-first, node:test next to the code), Architect review (2026-12-10), Design: M8-05 runbook path fixes (GitHub #79), Platform differences (+13 more)

### Community 434 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 435 - "createRedactor"
Cohesion: 0.12
Nodes (13): Alternatives considered, Context, Design: M3-06 test evidence store, Goals / Non-Goals, Migration Plan, Open Questions, Platform differences (ADR-023), Risks / Trade-offs (+5 more)

### Community 436 - "Requirement: CI runs the gates on every change"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: CI runs the gates on every change, Requirement: Typecheck runs without breaking install-free tests, Scenario: A pull request runs the required gates, Scenario: A secret in the delta fails the secret scan without printing it, Scenario: Spec validation uses the pinned OpenSpec version, Scenario: Tests still run with no installed packages, Scenario: Typecheck is reported while the baseline is non-zero (+2 more)

### Community 437 - "Tasks"
Cohesion: 0.29
Nodes (6): 0. Approval, 3. MCP tool (mcp), 5. Fail-safe integration (serve + api), 6. Validation, 7. Lead architect, Tasks

### Community 438 - "2026-12-10-m3-08-release-0-3-wiring/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 439 - "Requirement: Sandbox-unavailable releases the lease and offers L0"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Sandbox-unavailable releases the lease and offers L0, Scenario: Sandbox unavailable releases the lease and offers L0, Scenario: Unavailable level handle carries the reason and no process, worker-execution Specification

### Community 440 - "Requirement: Dispatch activates selected skills or refuses the attempt"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Dispatch activates selected skills or refuses the attempt, Scenario: Approved skills are present when the worker starts, Scenario: Task with no selected skills is unaffected, Scenario: Unapproved selected skill blocks launch

### Community 441 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Automatic succession uses merit ranking over eligible architects, Requirement: Leadership is configured through the controller by a human, Requirement: Leadership is opt-in per project, Scenario: Human sets named candidates, Scenario: Leader CLI without a controller, Scenario: Limit pause hands leadership to the ranked deputy, Scenario: No eligible architect records vacancy (+2 more)

### Community 442 - "learn.test.ts"
Cohesion: 0.16
Nodes (10): LearnAidsBody, LearnApiClient, LearnCommandOptions, LearnExplanationBody, LearnExplanationsBody, aidsBody, Capture, explainBody (+2 more)

### Community 443 - "Requirement: `--json` machine output"
Cohesion: 0.13
Nodes (14): cli Specification, MODIFIED Requirements, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history, Scenario: `config set` accepts a JSON array for an array key, Scenario: `--json` emits one object per line, Scenario: `--json` errors stay on stderr, Scenario: `--json` status shape is stable (+6 more)

### Community 444 - "Requirement: M2 key inventory for catalogue refresh and gateway"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: M2 key inventory for catalogue refresh and gateway, Scenario: Defaults keep refresh and gateway off, Scenario: Non-loopback gateway URL is rejected, Scenario: Project file cannot set the gateway, Scenario: Project file cannot widen catalogue refresh

### Community 445 - "Requirement: Catalogue snapshot refresh is opt-in only"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Catalogue snapshot refresh is opt-in only, Scenario: Controller refuses refresh when not opted in, Scenario: No refresh by default, Scenario: Opted-in refresh updates the snapshot, Scenario: Refresh failure preserves the previous snapshot

### Community 446 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.13
Nodes (14): MODIFIED Requirements, Requirement: Exit reasons map to task-lifecycle events, Scenario: Checkpointed stop exits cleanly, Scenario: Clean exit without completion report is worker loss, Scenario: Clean task_complete exit queues review, Scenario: Killed by operator stop is worker loss, Scenario: Killed exits carry the stop reason, Scenario: Killed on controller shutdown reconciles on restart (+6 more)

### Community 447 - "execution.test.ts"
Cohesion: 0.10
Nodes (13): D2. Start sequence, D4. Environment and MCP wiring, D5. Stop: kill then archive, own sessions only, D6. Backend selection and availability, D7. No direct process spawn outside the adapter, D8. OS differences, Decisions, alive() (+5 more)

### Community 448 - "ADR-029 — Source layout: two-package npm workspace"
Cohesion: 0.33
Nodes (6): ADR-029 — Source layout: two-package npm workspace, Alternatives, Consequences, Context, Decision, Reversal

### Community 449 - "Requirement: Tasks run browser checks through the controller with evidence"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Tasks run browser checks through the controller with evidence, Scenario: Check is scoped to the calling task, Scenario: No engine installed records unsupported evidence

### Community 451 - "Requirement: Owner adds a skill through the controller"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Owner adds a skill through the controller, Scenario: Non-human principal cannot add a skill, Scenario: Owner adds a local skill folder

### Community 452 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.18
Nodes (11): Requirement: Exit reasons map to task-lifecycle events, Scenario: Checkpointed stop exits cleanly, Scenario: Clean task_complete exit queues review, Scenario: Killed by operator stop is worker loss, Scenario: Killed exits carry the stop reason, Scenario: Killed on controller shutdown reconciles on restart, Scenario: Killed on lease expiry is worker loss, Scenario: Killed with limit-pause stop reason frees the lease without consuming a retry (+3 more)

### Community 453 - "Requirement: Presets set ordinary, overridable defaults only"
Cohesion: 0.13
Nodes (14): MODIFIED Requirements, Requirement: Learning layer is off by default except under the student preset, Requirement: Presets set ordinary, overridable defaults only, Requirement: Project files cannot widen spend through a preset, Scenario: A preset value stays individually overridable, Scenario: Default is off outside the student preset, Scenario: Layer can be turned on without the student preset, Scenario: No feature is hidden by a preset (+6 more)

### Community 454 - "Design"
Cohesion: 0.22
Nodes (8): Alternatives considered, Architect review (2026-12-10), Context, Decisions, Design, Goals / Non-Goals, Local evidence (this worktree, Linux x64), Open questions

### Community 455 - "Requirement: Quarantine landing"
Cohesion: 0.67
Nodes (3): Requirement: Quarantine landing, Scenario: New skill lands in quarantine, Scenario: Quarantined skill is not synchronised

### Community 457 - "Proposal: M6-06 SEA single-executable packaging"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal: M6-06 SEA single-executable packaging, Traceability, What Changes, Why

### Community 458 - "markdown.ts"
Cohesion: 0.13
Nodes (11): defaultLinkOpen, MarkdownPart, md, splitMermaidBlocks(), ADR-0019, dependencyAvailable(), require, available (+3 more)

### Community 459 - "Design"
Cohesion: 0.14
Nodes (13): Context, Decisions, Design, Goals / Non-Goals, JSON-RPC envelope, Manifest, Migration Plan, Open questions (+5 more)

### Community 460 - "release.test.ts"
Cohesion: 0.15
Nodes (8): LicenceException, loadExceptions(), parseExceptions(), BUNDLED, LOCK, RELEASE_TS, ADR-0028, WEB_BUNDLED_PACKAGES_REL_PATH

### Community 461 - "2026-12-10-m1-02-ci-typecheck/proposal.md"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Traceability, What Changes, Why

### Community 462 - "Settled implementation decisions"
Cohesion: 0.14
Nodes (11): Alternatives considered, API route (api/api.ts), CLI (cli/knowledge.ts + cli/index.ts), Design: M3-02 knowledge.search surfaces (API, CLI, MCP), Migration Plan, Open questions, Ownership: one controller-owned index, Platforms (ADR-023) (+3 more)

### Community 463 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Exhausted tasks are escalated for review, Requirement: Stalled workers are stopped and retried within the budget, Requirement: Supervision view is read-only, Scenario: Active worker is left alone, Scenario: Repeated crashes escalate once, Scenario: Silent worker is stopped, Scenario: View lists a stalled attempt

### Community 464 - "Proposal: M7-01 plugin host core"
Cohesion: 0.22
Nodes (8): Capabilities, Modified Capabilities, Out of scope, Owner approval required, Proposal: M7-01 plugin host core, Traceability, What Changes, Why

### Community 465 - "Proposal"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, Why

### Community 466 - "2026-12-10-m5-01-web-ui-foundation/proposal.md"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why

### Community 467 - "Decisions"
Cohesion: 0.14
Nodes (13): Alternatives considered, Context, Decisions, Design, FTS5 table layout, Goals / Non-Goals, Indexing pipeline, Migration Plan (+5 more)

### Community 468 - "Requirement: CI refuses a disallowed or undetectable licence"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: CI refuses a disallowed or undetectable licence, Scenario: A disallowed licence fails the check, Scenario: An allowed licence passes the check, Scenario: An undetectable licence fails the check, Scenario: CI runs the licence gate on every pull request

### Community 469 - "Decisions"
Cohesion: 0.25
Nodes (8): Alternatives considered, Decisions, Engine-capability matrix, Evidence storage and verification, Loopback binding and install consent, Per-task isolation and origin allowlist, Platform differences (ADR-023), Routing rule (decision table)

### Community 470 - "Requirement: Quota view shows only known quota with its source"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Quota view shows only known quota with its source, Scenario: Limit-paused account shows its reset, Scenario: No reader means unknown, not a guess, Scenario: Quota view is read-only, Scenario: Reader figure is shown with source and time

### Community 471 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review (2026-12-10), Context, D1. TypeScript 7.0.2 exact, plus `@types/node` 24.19.4, D2. `typecheck` is a thin, install-tolerant script — and not part of `check`, D3. Baseline recorded, not fixed, D4. CI shape (`.github/workflows/ci.yml`), D5. Secret scan (`scripts/secret-scan.ts`, zero dependencies), D6. Licence gate wiring and deferral (+5 more)

### Community 472 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.25
Nodes (8): Requirement: Scheduler tick leasing and expiry, Scenario: Eligible candidate is leased, Scenario: Global cap reached in another project, Scenario: Leased expiry before start returns to ready, Scenario: No eligible candidate leaves the task ready with reasons recorded, Scenario: Per-project cap limits only its project, Scenario: Retryable to failed when retries are exhausted, Scenario: Running expiry becomes retryable

### Community 473 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 474 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review (2026-12-10), CI job `sandbox-os`, Context, Decisions, Design: M6-05 macOS and Windows sandbox backends and OS CI, Goals / Non-Goals, macOS L0, macOS L1 — Seatbelt profile (+5 more)

### Community 475 - "2026-12-10-m1-14-reviewed-overlay/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Out of scope, Traceability, What changes, Why

### Community 476 - "api/remote-access.test.ts"
Cohesion: 0.17
Nodes (10): cookieValue(), hashOf(), issuePairing(), OpenStream, pairAndRedeem(), redeem(), request(), Resp (+2 more)

### Community 477 - "plugin.test.ts"
Cohesion: 0.20
Nodes (8): Fixture, landInspected(), makePluginFolder(), PluginFixtureOpts, setup(), stubHost(), ADR-0017, ADR-0018

### Community 478 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review (2026-12-10), Context, Decisions, Design: M8-01 L2 sealed sandbox runs, Goals / Non-Goals, macOS L2 — sealed Seatbelt profile, Open questions settled by this change, Platform matrix (+5 more)

### Community 479 - "2026-12-10-m3-09-worker-supervision/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 480 - "2026-12-10-m6-01-adaptive-concurrency/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 481 - "Requirement: Scheduler adapts live worker concurrency to the device"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Scheduler adapts live worker concurrency to the device, Scenario: Free memory allows more workers, Scenario: High CPU load holds the count, Scenario: Memory pressure stops new leases without killing workers

### Community 482 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.14
Nodes (13): controller Specification, MODIFIED Requirements, Requirement: Scheduler tick leasing and expiry, Scenario: Changed reasons and re-blocking emit fresh events, Scenario: Eligible candidate is leased, Scenario: Global cap reached in another project, Scenario: Leased expiry before start returns to ready, Scenario: No eligible candidate leaves the task ready with reasons recorded (+5 more)

### Community 483 - "canApprove"
Cohesion: 0.10
Nodes (16): Architect review (2026-12-10), Decisions, Dependencies, Design — M5-02 web UI views, Living-spec scenarios: covered here or deferred, M5-01 coverage inventory (verified against source), Platform differences (Linux, macOS, Windows), Architect review (2026-12-10) (+8 more)

### Community 485 - "cli/remote-access.test.ts"
Cohesion: 0.14
Nodes (7): Fixture, RecordedCall, setupE2e(), ADR-0017, ADR-0018, ADR-0027, ADR-0031

### Community 486 - "plugin.ts"
Cohesion: 0.15
Nodes (11): PluginApiClient, PluginApproval, PluginCommandOptions, PluginRevocation, PluginSummary, SUBCOMMANDS, ADR-0017, ADR-0018 (+3 more)

### Community 487 - "Proposal: M1-15 TypeScript typecheck to zero"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M1-15 TypeScript typecheck to zero (+3 more)

### Community 488 - "Proposal: M6-03 third-party transparency completion"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-03 third-party transparency completion (+3 more)

### Community 489 - "Requirement: maxWorkers caps parallel workers"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: maxWorkers caps parallel workers, Scenario: Default cap, Scenario: Repository file cannot raise the cap

### Community 491 - "Proposal: M7-04 specialist integrations"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04 specialist integrations, Traceability, What Changes, Why

### Community 492 - "Proposal: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04b specialist tools on the per-attempt MCP server, Traceability, What Changes, Why

### Community 493 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.29
Nodes (6): ADDED Requirements, repository-build Specification, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Scenario: CI smoke-tests the SEA and uploads nothing, Scenario: SEA builds and its smoke test passes, Scenario: Unsupported platform falls back to npm

### Community 494 - "serve-plugins.test.ts"
Cohesion: 0.18
Nodes (10): Fixture, landInspectedPlugin(), makePluginFolder(), PluginFixtureOpts, Resp, setup(), stubHost(), ADR-0018 (+2 more)

### Community 495 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.40
Nodes (5): Requirement: Checkout cloning never exposes main, Scenario: Clone commit leaves main untouched, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts, Scenario: Main refs and tree are never mounted

### Community 496 - "Design: M6-04 learning support (student preset)"
Cohesion: 0.29
Nodes (6): Architect review (2026-12-10), Context, Deferrals, Design: M6-04 learning support (student preset), Risks, Scenario coverage

### Community 497 - "Typecheck baseline (M1-02)"
Cohesion: 0.50
Nodes (3): Errors by code, Errors per file, Typecheck baseline (M1-02)

### Community 498 - "Tasks: M6-06 SEA single-executable packaging"
Cohesion: 0.29
Nodes (6): 1. Specification, 2. Build script + tests (tests first), 3. CI job, 4. Operations doc, 5. Validation, Tasks: M6-06 SEA single-executable packaging

### Community 499 - "Tasks: CI and typecheck (M1-02)"
Cohesion: 0.50
Nodes (3): Approval and dependencies, Implementation and evidence, Tasks: CI and typecheck (M1-02)

### Community 500 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: stallMinutes sets the worker stall threshold, Scenario: Default stall threshold

### Community 501 - "Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B)"
Cohesion: 0.29
Nodes (6): Capabilities, Modified Capabilities, Out of scope, Owner approval required, Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B), Traceability

### Community 502 - "tui.ts"
Cohesion: 0.13
Nodes (15): formatPlainLine(), runDegraded(), runTuiCommand(), sanitizeValue(), TaskRowBody, ADR-0017, ADR-0018, ADR-0020 (+7 more)

### Community 503 - "CliIo"
Cohesion: 0.06
Nodes (26): 1. Tests first, 2. Implementation, 3. Verification, Out of scope (later tasks), Captured, Capture, DeviceApiClient, DeviceCommandOptions (+18 more)

### Community 504 - "Requirement: Accessibility baseline"
Cohesion: 0.50
Nodes (4): Requirement: Accessibility baseline, Scenario: Keyboard-only task approval path, Scenario: Landmarks and labels present, Scenario: Stream announced without focus theft

### Community 505 - "Requirement: CI refuses a disallowed or undetectable licence"
Cohesion: 0.20
Nodes (9): MODIFIED Requirements, Requirement: CI refuses a disallowed or undetectable licence, Scenario: A conjunction needs every part allowed, Scenario: A disallowed licence fails the check, Scenario: A dual licence with no allowed option fails, Scenario: A dual licence with one allowed option passes, Scenario: An allowed licence passes the check, Scenario: An undetectable licence fails the check (+1 more)

### Community 506 - "Design: M1-15 TypeScript typecheck to zero"
Cohesion: 0.20
Nodes (9): Approach, Architect review (2026-12-10), Behaviour-change candidates (stop-and-list), CI changes, Context, Design: M1-15 TypeScript typecheck to zero, Parallel-worker files, Verification (+1 more)

### Community 507 - "Proposal: M6-04 learning support (student preset)"
Cohesion: 0.20
Nodes (9): Acceptance criteria, Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-04 learning support (student preset), Traceability (+1 more)

### Community 508 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 509 - "Proposal: M7-03 remote access (opt-in, paired, scoped)"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal: M7-03 remote access (opt-in, paired, scoped), Traceability, What Changes, Why

### Community 510 - "Requirement: Widening project values are ignored, reported and approval-bound"
Cohesion: 0.22
Nodes (9): Requirement: Widening project values are ignored, reported and approval-bound, Scenario: A fresh clone grants nothing extra, Scenario: Approval does not transfer to another project, Scenario: Changed widening values ask again, Scenario: Local approval bound to the widening hash takes effect, Scenario: Widening a budget is ignored and reported, Scenario: Widening approvals is ignored and reported, Scenario: Widening egress is ignored and reported (+1 more)

### Community 511 - "sbom.test.ts"
Cohesion: 0.29
Nodes (10): SBOM module (`scripts/sbom.ts`), parseSbom(), purlName(), renderSbom(), SbomComponentInput, SbomRootComponent, COMPONENTS, ROOT (+2 more)

### Community 512 - "fixture-plugin.ts"
Cohesion: 0.67
Nodes (3): handle(), send(), ADR-0034

### Community 513 - "Requirement: Lint runs as a CI gate"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Lint runs as a CI gate, Scenario: A correctness finding fails the gate, Scenario: Clean sources lint clean, Scenario: Tests stay install-free

### Community 517 - "mermaid.test.ts"
Cohesion: 0.13
Nodes (17): 2. Web package (`packages/web`), 3. Root wiring and checks, 4. Deferred follow-ups (not in this change), 5. Review, 2b. Addition (architect): remove the always-on evidence demo panel, 3. Checks, 4. Review, MarkdownWithDiagrams() (+9 more)

### Community 518 - "handleToolCall"
Cohesion: 0.21
Nodes (12): 2. Implementation (tests first, `node:test`, next to the code), AttemptSocketServerOptions, capabilityBuffer(), handleRequest(), defaultNeedsFor(), handleToolCall(), listedToolsFor(), McpIdentity (+4 more)

### Community 519 - "Requirement: Accessibility baseline in initial views"
Cohesion: 0.67
Nodes (3): Requirement: Accessibility baseline in initial views, Scenario: Landmarks and labels present, Scenario: Stream summary announced without focus theft

### Community 520 - "Requirement: Approval UX with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approval UX with scope gate, Scenario: Scoped approval confirms then mutates, Scenario: Unscoped approval refused with envelope

### Community 521 - "Requirement: Approvals view with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approvals view with scope gate, Scenario: No approve control without scope, Scenario: Scoped approval confirms before mutating

### Community 522 - "Requirement: Built assets served only when present"
Cohesion: 0.67
Nodes (3): Requirement: Built assets served only when present, Scenario: Built UI loads at the origin, Scenario: No build, no change

### Community 523 - "Requirement: Explicit failure and empty states"
Cohesion: 0.67
Nodes (3): Requirement: Explicit failure and empty states, Scenario: Controller unreachable is shown with retry, Scenario: Not admitted directs to re-bootstrap

### Community 524 - "Requirement: Failure states are explicit"
Cohesion: 0.67
Nodes (3): Requirement: Failure states are explicit, Scenario: Controller unreachable shown, not blank, Scenario: Session not admitted shown

### Community 525 - "Requirement: Inert Markdown rendering"
Cohesion: 0.67
Nodes (3): Requirement: Inert Markdown rendering, Scenario: Script in Markdown is inert, Scenario: Unsafe link schemes lose their anchor

### Community 526 - "Requirement: Live logs virtualised over SSE"
Cohesion: 0.67
Nodes (3): Requirement: Live logs virtualised over SSE, Scenario: Large history renders a bounded window, Scenario: Live tail does not yank scroll position

### Community 527 - "Requirement: Markdown rendered with HTML disabled"
Cohesion: 0.67
Nodes (3): Requirement: Markdown rendered with HTML disabled, Scenario: Ordinary Markdown still reads well, Scenario: Script in Markdown is inert

### Community 528 - "Requirement: Mermaid diagrams sandboxed"
Cohesion: 0.67
Nodes (3): Requirement: Mermaid diagrams sandboxed, Scenario: Diagram loads only when viewed, Scenario: Malicious diagram cannot run script

### Community 529 - "Requirement: Same-origin serving behind admission"
Cohesion: 0.67
Nodes (3): Requirement: Same-origin serving behind admission, Scenario: Admitted browser loads the SPA, Scenario: Unadmitted browser is refused

### Community 530 - "Requirement: Static serving behind admission"
Cohesion: 0.67
Nodes (3): Requirement: Static serving behind admission, Scenario: UI cookie session reaches the SPA, Scenario: Unadmitted browser is refused static content

### Community 531 - "Requirement: Strict CSP"
Cohesion: 0.67
Nodes (3): Requirement: Strict CSP, Scenario: CSP violation is blocked, Scenario: External resource load is refused

### Community 532 - "Requirement: Strict CSP on static responses"
Cohesion: 0.67
Nodes (3): Requirement: Strict CSP on static responses, Scenario: CSP header blocks inline execution surface, Scenario: Path traversal refused

### Community 533 - "Requirement: Task views over the existing contract"
Cohesion: 0.67
Nodes (3): Requirement: Task views over the existing contract, Scenario: Task detail shows status and events, Scenario: Task list renders endpoint data

### Community 534 - "Requirement: Untrusted content rule"
Cohesion: 0.67
Nodes (3): Requirement: Untrusted content rule, Scenario: Flood of output does not wedge the UI, Scenario: Malicious evidence bundle stays inert

### Community 535 - "Requirement: Views cover control surface"
Cohesion: 0.67
Nodes (3): Requirement: Views cover control surface, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data

### Community 536 - "Requirement: Virtualised logs"
Cohesion: 0.67
Nodes (3): Requirement: Virtualised logs, Scenario: 100k-line log stays responsive, Scenario: Live tail appends without losing position

### Community 537 - "Requirement: Controller candidates are built from stored evidence and ranked"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Live listing comes from the runner and the gateway, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart, Scenario: Limit pause from the accounts store applies, Scenario: Listing source failure lists nothing, Scenario: Missing listing keeps the candidate ineligible (+2 more)

### Community 538 - "2026-12-10-m5-03-tui/proposal.md"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why

### Community 539 - "Design: M6-03 third-party transparency completion"
Cohesion: 0.25
Nodes (7): Architect review (2026-12-10), Context, Design: M6-03 third-party transparency completion, Open questions, Platforms, Risks / Trade-offs, Component

### Community 540 - "Proposal: M7-02 plugin intake core (part A)"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Owner approval required, Proposal: M7-02 plugin intake core (part A), Traceability, Why

### Community 541 - "Tasks: M7-03 remote access"
Cohesion: 0.25
Nodes (7): 1. Store (migration 11), 2. Admission (`admit()` extension), 3. API routes + SSE revocation, 4. Serve + CLI + doctor, 5. Operations doc, 6. Validation, Tasks: M7-03 remote access

### Community 542 - "Proposal: M8-01 L2 sealed sandbox runs"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M8-01 L2 sealed sandbox runs, Traceability (+2 more)

### Community 543 - "diff.test.ts"
Cohesion: 0.32
Nodes (6): DiffLine, DiffLineKind, DiffSummary, ADR-0019, SAMPLE, ADR-0019

### Community 544 - "Remote access (owner)"
Cohesion: 0.29
Nodes (6): 1. SSH same-port forward (no DevWeft configuration), 2. Private mesh VPN + restricted HTTPS proxy (remote mode), Pairing a remote device, Remote access (owner), Status and revocation, What a remote session can and cannot do

### Community 545 - "checkLicences"
Cohesion: 0.14
Nodes (11): Licence exceptions (ADR-028), Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why, 1. Gate (+3 more)

### Community 546 - "2026-12-10-m5-02-web-ui-views/proposal.md"
Cohesion: 0.18
Nodes (11): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why, 1. API read routes (`packages/devweft`) (+3 more)

### Community 547 - "Requirement: CLI subcommands"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: `serve` starts the controller and API, Scenario: Task commands delegate to the task capability, Scenario: `ui` opens the local web UI

### Community 548 - "Requirement: Serve supervises the process adapter"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: Execution backend is selected by config with process as default, Requirement: Serve supervises the process adapter, Scenario: Configured agent-manager backend is opt-in, Scenario: Default backend is process, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Project added after startup dispatches without restart (+2 more)

### Community 549 - "Tasks: M7-02 plugin intake core (part A)"
Cohesion: 0.33
Nodes (5): 1. Specification, 3. Checks, 4. Follow-up (NOT this task), 5. Integration, Tasks: M7-02 plugin intake core (part A)

### Community 551 - "Proposal: M8-02 Windows owner-only ACL for data roots"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M8-02 Windows owner-only ACL for data roots, Traceability (+1 more)

### Community 552 - "logs.ts"
Cohesion: 0.33
Nodes (9): controllerLogPath(), LogRecord, LogsOptions, parseLine(), readHistory(), renderRecord(), runLogs(), taskLogFiles() (+1 more)

### Community 553 - "Proposal: M8-03 plugin approvals in the web UI (#75)"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-03 plugin approvals in the web UI (#75), Traceability, What Changes, Why

### Community 554 - "2026-12-10-m2-priced-candidate-resolution/proposal.md"
Cohesion: 0.40
Nodes (4): Out of scope and approval, Traceability, What changes, Why

### Community 555 - "Requirement: Three-layer catalogue"
Cohesion: 0.22
Nodes (8): MODIFIED Requirements, provider-catalogue Specification, Requirement: Three-layer catalogue, Scenario: Only listed models can be chosen, Scenario: Snapshot bundled with release, Scenario: Snapshot loaded from the owner-supplied file, Scenario: Startup rebuild reads reviewed file evidence when stored layers are empty, Scenario: Until the overlay is verified only local and explicitly approved models are eligible

### Community 556 - "serve-device.test.ts"
Cohesion: 0.28
Nodes (5): Fixture, freeWorker(), setup(), ADR-0029, createLiveProbe()

### Community 557 - "requireHumanPrincipal"
Cohesion: 0.11
Nodes (22): D4. CLI (`devweft account …`, ADR-020), 1. Controller ownership (serve), Tasks: M3-05 — Skill registry (#48), D9. HTTP surface: one local-scope route, human-principal gate in serve, Approval and dependencies, Implementation and evidence, Tasks: Project onboarding (M4-02), requireHumanPrincipal() (+14 more)

### Community 558 - "ADR-030 — Consuming Ordewell: exact-pinned npm dependency"
Cohesion: 0.25
Nodes (8): ADR-030 — Consuming Ordewell: exact-pinned npm dependency, Alternatives, Consequences, Context, Decision, Evidence (npm registry metadata, read 2026-12-08; nothing installed), Not yet verified (needs a local install, which needs owner approval), Reversal

### Community 559 - "Tasks"
Cohesion: 0.25
Nodes (7): 1. OpenSpec change artifacts, 2. Store migration 7 and accessors, 3. Skills inspector (read-only), 4. Quarantine landing and intake persistence, 5. Verification, 6. Review, Tasks

### Community 560 - "Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap)"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap), What Changes, Why

### Community 561 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, provider-catalogue Specification, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Missing catalogue CLI failure explains how to obtain one, Scenario: Refresh failure keeps serving the previous snapshot

### Community 562 - "Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox)"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox), Traceability, What Changes

### Community 563 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.25
Nodes (8): Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Entry without review evidence is refused, Scenario: Gateway route needs M2 route evidence, Scenario: Missing cost stays unknown, Scenario: Owner-only reviewed entry makes an allowed runner eligible, Scenario: Reviewed file evidence fills missing stored evidence without a catalogue snapshot, Scenario: Stored evidence wins over reviewed file evidence, Scenario: World-readable file is refused

### Community 564 - "test/api.test.ts"
Cohesion: 0.67
Nodes (3): stubFetch(), StubResponse, withFetch()

### Community 565 - "Design"
Cohesion: 0.29
Nodes (6): Context, Design, Goals / Non-Goals, Migration Plan, Open questions, Risks / Trade-offs

### Community 566 - "Proposal: M2-01 Provider catalogue (#32)"
Cohesion: 0.29
Nodes (6): Owner approval, Proposal: M2-01 Provider catalogue (#32), Scope, Traceability, What changes, Why

### Community 567 - "Requirement: Project registry rows are stored"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Project registry rows are stored, Scenario: Duplicate project id is refused, Scenario: Project row is added and read back, Scenario: Removed project is gone, store Specification

### Community 568 - "Requirement: Licence (About) view"
Cohesion: 0.67
Nodes (3): Requirement: Licence (About) view, Scenario: Missing notices file is explicit, not fabricated, Scenario: Web UI About view lists the notices entries

### Community 569 - "Requirement: Skill approvals in the UI"
Cohesion: 0.67
Nodes (3): Requirement: Skill approvals in the UI, Scenario: Scoped skill approval confirms before mutating, Scenario: Unscoped skill approval sends nothing

### Community 570 - "Requirement: Task diff route over checkpoint state"
Cohesion: 0.67
Nodes (3): Requirement: Task diff route over checkpoint state, Scenario: No recorded diff is an explicit empty state, Scenario: Recorded diff is returned verbatim

### Community 571 - "Requirement: Stream resume and connection state"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Stream resume and connection state, Scenario: Delivered events mark the stream connected, Scenario: Resume after controller restart, Scenario: Unreachable controller is visible, tui Specification

### Community 572 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.22
Nodes (9): Requirement: Level detection is probed with reasons, never a false L1, Scenario: Blocked user namespaces are reported with their reason, Scenario: L2 follows the L1 trial on Linux, Scenario: L2 follows the L1 trial on macOS, Scenario: Missing bwrap is reported with its reason, Scenario: Missing Seatbelt is reported with its reason, Scenario: Unavailable level starts no process, Scenario: Windows L0 requires taskkill (+1 more)

### Community 574 - "Requirement: SSE streams resume by event id"
Cohesion: 0.29
Nodes (6): client-api Specification, MODIFIED Requirements, Requirement: SSE streams resume by event id, Scenario: replay-complete marker ends the replay, Scenario: Resume after controller restart has no gap or duplicate, Scenario: Resume replays only missing events

### Community 575 - "SEA packaging"
Cohesion: 0.40
Nodes (5): Build steps, Platforms and the npm fallback, SEA packaging, Unsigned builds, What you get

### Community 576 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1-5), 3. Integration, Tasks

### Community 577 - "Design: M8-06 L1 agent paths (GitHub #80)"
Cohesion: 0.29
Nodes (6): Architect review (2026-12-10), Design: M8-06 L1 agent paths (GitHub #80), Open questions: none, Platform notes, Problem, Security invariants (tested)

### Community 578 - "Architect handover record"
Cohesion: 0.33
Nodes (6): 2026-12-10 — core rule, failover live, waves 4–5 integrated, 2026-12-10 — wave 8 and the end-to-end test, Activation procedure (automatic failover, ADR-040), Architect handover record, Current state (update at each checkpoint), Development watchdog

### Community 579 - "Requirement: Unsupported platforms report every level unavailable"
Cohesion: 0.40
Nodes (5): Requirement: Unsupported platforms report every level unavailable, Scenario: Doctor names the tier and level reached, Scenario: Doctor refuses an unsupported platform, Scenario: Unsupported macOS version reports every level unavailable, Scenario: Unsupported Windows version reports every level unavailable

### Community 580 - "Requirement: Project files only tighten trust settings"
Cohesion: 0.33
Nodes (6): Requirement: Project files only tighten trust settings, Scenario: Project lowers a budget, Scenario: Project makes approvals stricter, Scenario: Project narrows allowed runners, Scenario: Project shrinks the egress allowlist, Scenario: Schema declares the wider direction per trust setting

### Community 581 - "Tasks: Lint gate with oxlint (M1-16)"
Cohesion: 0.50
Nodes (3): Approval and dependencies, Implementation and evidence, Tasks: Lint gate with oxlint (M1-16)

### Community 582 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability of accepted decisions, 2. Scenarios required by the proposal, 4. Validation and integration, Tasks, Workflow follow-up

### Community 583 - "2026-12-10-m3-08-release-0-3-wiring/design.md"
Cohesion: 0.50
Nodes (3): Context, Decisions, Risks / Trade-offs

### Community 584 - "Design: M2-01 Provider catalogue"
Cohesion: 0.33
Nodes (5): Design: M2-01 Provider catalogue, Failure states, Platform differences (ADR-023), Refresh (opt-in only, ADR-035), Store migration 4

### Community 585 - "Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)

### Community 586 - "Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only, Scenario: Agent installed under home starts at L1, Scenario: Agent writable set is the declared folders only, Scenario: L2 never exposes agent folders

### Community 587 - "Requirement: UI session bootstrap"
Cohesion: 0.33
Nodes (6): Requirement: UI session bootstrap, Scenario: Bootstrap mint requires local admission, Scenario: One-time token exchanged for cookie, Scenario: Reused one-time token refused, Scenario: Spent bootstrap link shows a guidance page, Scenario: UI session survives controller restart

### Community 588 - "Requirement: M1 key inventory, defaults and widening-hash approval binding"
Cohesion: 0.33
Nodes (6): Requirement: M1 key inventory, defaults and widening-hash approval binding, Scenario: Approval bound to the widening hash takes effect, Scenario: Approval does not transfer to another project, Scenario: Changed widening values lose the approval, Scenario: Every trust setting declares a wider direction, Scenario: Unknown schema identifier is rejected

### Community 589 - "Requirement: Three-layer catalogue"
Cohesion: 0.33
Nodes (6): Requirement: Three-layer catalogue, Scenario: Only listed models can be chosen, Scenario: Snapshot bundled with release, Scenario: Snapshot loaded from the owner-supplied file, Scenario: Startup rebuild reads reviewed file evidence when stored layers are empty, Scenario: Until the overlay is verified only local and explicitly approved models are eligible

### Community 590 - "Requirement: Controller candidates are built from stored evidence and ranked"
Cohesion: 0.33
Nodes (6): Requirement: Controller candidates are built from stored evidence and ranked, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart, Scenario: Limit pause from the accounts store applies, Scenario: Missing listing keeps the candidate ineligible, Scenario: Reviewed file evidence makes the documented owner path eligible

### Community 591 - "Requirement: Spend policy gates price classes; unknown under budget needs approval"
Cohesion: 0.33
Nodes (6): Requirement: Spend policy gates price classes; unknown under budget needs approval, Scenario: Paid model excluded under free-only, Scenario: Paid model under budget gets no spend reason, Scenario: Unknown-price model allowed under budget with approval, Scenario: Unknown-price model excluded under budget without approval, Scenario: Unknown-price model excluded under free-only

### Community 592 - "Requirement: Plugin approvals in the UI"
Cohesion: 0.33
Nodes (6): Requirement: Plugin approvals in the UI, Scenario: Approve-only session sees plugins read-only, Scenario: Plugin detail shows declared capabilities and findings, Scenario: Rapid repeated confirmation sends one request, Scenario: Scoped plugin approval confirms before mutating, Scenario: Unscoped plugin approval sends nothing

### Community 593 - "Requirement: L2 sealed runs are offline and read-only"
Cohesion: 0.33
Nodes (6): Requirement: L2 sealed runs are offline and read-only, Scenario: L2 home contents are not readable, Scenario: L2 ignores network and writable requests, Scenario: L2 is the default for quarantined skills, Scenario: L2 network is blocked, Scenario: L2 workspace cannot be written

### Community 594 - "preset.test.ts"
Cohesion: 0.40
Nodes (4): dirs, fixture(), tmpdirPath(), ADR-0031

### Community 595 - "Design: Project onboarding (M4-02)"
Cohesion: 0.40
Nodes (4): Context, Design: Project onboarding (M4-02), Goals / Non-Goals, Risks / Trade-offs

### Community 596 - "ADDED Requirements"
Cohesion: 0.40
Nodes (4): ADDED Requirements, plugin-intake Specification, Requirement: Empty plugin list is stated, Scenario: Empty plugin list prints a marker

### Community 597 - "ADDED Requirements"
Cohesion: 0.40
Nodes (4): ADDED Requirements, project-onboarding Specification, Requirement: Project registration offers onboarding and runs none, Scenario: Choices offered after add, nothing runs

### Community 598 - "ADDED Requirements"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Empty skill list is stated, Scenario: Empty skill list prints a marker, skill-intake Specification

### Community 599 - "Requirement: Agent definitions declare home sign-in folders, resolved at launch"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Agent definitions declare home sign-in folders, resolved at launch, Scenario: Missing folders are skipped, never created, Scenario: OpenCode definition declares its folders

### Community 600 - "Requirement: Presets set ordinary, overridable defaults only"
Cohesion: 0.40
Nodes (5): Requirement: Presets set ordinary, overridable defaults only, Scenario: A preset value stays individually overridable, Scenario: No feature is hidden by a preset, Scenario: Standard preset sets learning off by default, Scenario: Student preset sets free-only spend and learning on

### Community 601 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.40
Nodes (5): Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Missing catalogue CLI failure explains how to obtain one, Scenario: Refresh failure keeps serving the previous snapshot

### Community 602 - "Requirement: Capability fits the role"
Cohesion: 0.40
Nodes (5): Requirement: Capability fits the role, Scenario: Architect without tool calls is allowed, Scenario: Missing reasoning when required, Scenario: Small context is excluded, Scenario: Worker needs tool calls

### Community 603 - "Requirement: Training on prompts requires per-project consent, asked once at setup"
Cohesion: 0.40
Nodes (5): Requirement: Training on prompts requires per-project consent, asked once at setup, Scenario: Consent given makes the model eligible, Scenario: Consent is asked once at project setup, Scenario: Free tier without statement needs consent, Scenario: Overlay-stated training on an api-key provider needs consent

### Community 604 - "Requirement: L1 confines the whole worker process where available"
Cohesion: 0.40
Nodes (5): Requirement: L1 confines the whole worker process where available, Scenario: L1 Linux worker is confined, Scenario: L1 macOS worker is confined, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker reaches the network

### Community 605 - "Requirement: Windows offers L0 only, labelled reduced isolation"
Cohesion: 0.40
Nodes (5): Requirement: Windows offers L0 only, labelled reduced isolation, Scenario: Native Windows reports reduced isolation, Scenario: Unsupported Windows version is refused, Scenario: Windows L2 is unavailable, Scenario: WSL2 opt-in restores L1

### Community 606 - "Approval and dependencies"
Cohesion: 0.50
Nodes (3): Approval and dependencies, Implementation and evidence, Tasks: Provider accounts (M2-03)

### Community 607 - "Requirement: CLI bearer token"
Cohesion: 0.50
Nodes (4): Requirement: CLI bearer token, Scenario: Correct bearer token admitted as cli principal, Scenario: Missing bearer token refused, Scenario: Wrong bearer token refused

### Community 608 - "Requirement: Live listing comes from the runner and the gateway"
Cohesion: 0.50
Nodes (4): Requirement: Live listing comes from the runner and the gateway, Scenario: Listing source failure lists nothing, Scenario: Reviewed overlay entry still counts as listed, Scenario: Runner model list marks models listed

### Community 609 - "Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry"
Cohesion: 0.50
Nodes (4): Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry, Scenario: Human-reviewed local overlay entry approves a model before upstream verification, Scenario: Provider without overlay entry is unverified, Scenario: Web-session access is never authorised

### Community 610 - "Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free"
Cohesion: 0.50
Nodes (4): Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free, Scenario: Local model with no price data is free, Scenario: Missing price classifies as unknown, not free, Scenario: Partial price classifies as unknown

### Community 611 - "Requirement: Project allow and deny lists filter eligibility, deny wins"
Cohesion: 0.50
Nodes (4): Requirement: Project allow and deny lists filter eligibility, deny wins, Scenario: Allow list restricts, Scenario: Deny list excludes, Scenario: Key in both allow and deny gives denied

### Community 612 - "Requirement: Recovery candidates are eligible models on a different provider"
Cohesion: 0.50
Nodes (4): Requirement: Recovery candidates are eligible models on a different provider, Scenario: No recovery candidates when all are ineligible or same provider, Scenario: Recovery allows another provider, Scenario: Recovery skips same-provider other account

### Community 613 - "Requirement: Project registry rows are stored"
Cohesion: 0.50
Nodes (4): Requirement: Project registry rows are stored, Scenario: Duplicate project id is refused, Scenario: Project row is added and read back, Scenario: Removed project is gone

### Community 614 - "Requirement: All processes start only through SandboxBackend"
Cohesion: 0.50
Nodes (4): Requirement: All processes start only through SandboxBackend, Scenario: Checkout git calls are host operations, Scenario: Direct spawn outside the backend is refused by the design, Scenario: Worker start goes through the backend

### Community 615 - "Requirement: doctor reports available levels with reasons"
Cohesion: 0.50
Nodes (4): Requirement: doctor reports available levels with reasons, Scenario: doctor lists levels and reasons, Scenario: doctor reports the tier and level reached, Scenario: Unsupported platform is refused by doctor

### Community 616 - "Requirement: L0 is always available with clone, allowlist, group kill and limits"
Cohesion: 0.50
Nodes (4): Requirement: L0 is always available with clone, allowlist, group kill and limits, Scenario: L0 components present on Linux and macOS, Scenario: L0 components present on Windows, Scenario: Resource limits bound a runaway worker (Linux)

### Community 617 - "Requirement: L0 runs on Linux with cleared env, group kill and reported limits"
Cohesion: 0.50
Nodes (4): Requirement: L0 runs on Linux with cleared env, group kill and reported limits, Scenario: L0 environment is cleared to the spec map, Scenario: Stop kills children and grandchildren at L0, Scenario: Unenforced limits are reported, never silent

### Community 618 - "Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only"
Cohesion: 0.50
Nodes (4): Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only, Scenario: Agent installed under home starts at L1, Scenario: Agent writable set is the declared folders only, Scenario: L2 never exposes agent folders

### Community 619 - "Requirement: L2 runs on Linux sealed by bubblewrap"
Cohesion: 0.50
Nodes (4): Requirement: L2 runs on Linux sealed by bubblewrap, Scenario: L2 Linux home is hidden, Scenario: L2 Linux loopback is blocked, Scenario: L2 Linux workspace write is refused

### Community 620 - "Requirement: L2 runs on macOS sealed by Seatbelt"
Cohesion: 0.50
Nodes (4): Requirement: L2 runs on macOS sealed by Seatbelt, Scenario: L2 macOS home is not readable, Scenario: L2 macOS network is blocked, Scenario: L2 macOS workspace write is refused

### Community 621 - "Requirement: Unavailable L1 is reported, L0 offered under its label, never silent"
Cohesion: 0.50
Nodes (4): Requirement: Unavailable L1 is reported, L0 offered under its label, never silent, Scenario: Fallback never happens without the label, Scenario: Missing bwrap is reported, not hidden, Scenario: No worker runs under a false L1 label

### Community 622 - "Requirement: Import reads GitHub issues only with read-issues scope"
Cohesion: 0.67
Nodes (3): Requirement: Import reads GitHub issues only with read-issues scope, Scenario: Issue import refused without read scope, Scenario: Issues import as draft tasks with read scope

### Community 623 - "Requirement: Import creates draft tasks from existing specs"
Cohesion: 0.67
Nodes (3): Requirement: Import creates draft tasks from existing specs, Scenario: Markdown specs import as draft tasks, Scenario: OpenSpec specs import as draft tasks

### Community 624 - "Requirement: Reasons form a closed set, are all reported, in canonical order"
Cohesion: 0.67
Nodes (3): Requirement: Reasons form a closed set, are all reported, in canonical order, Scenario: All applicable reasons reported together, Scenario: Multiple failures reported together in canonical order

### Community 625 - "Requirement: Licence detection and unknown licence"
Cohesion: 0.67
Nodes (3): Requirement: Licence detection and unknown licence, Scenario: Known licence is recorded, Scenario: Unknown licence goes to human review

### Community 626 - "Requirement: Owner adds a skill through the controller"
Cohesion: 0.67
Nodes (3): Requirement: Owner adds a skill through the controller, Scenario: Non-human principal cannot add a skill, Scenario: Owner adds a local skill folder

### Community 627 - "Requirement: Work continues without an architect"
Cohesion: 0.67
Nodes (3): Requirement: Work continues without an architect, Scenario: Ready work continues with no eligible architect, Scenario: Review waits with no eligible reviewer

### Community 628 - "Requirement: Full-network acknowledgement in the UI"
Cohesion: 0.67
Nodes (3): Requirement: Full-network acknowledgement in the UI, Scenario: Acknowledged approval carries the flag, Scenario: No acknowledgement, no approve request

### Community 629 - "Requirement: Plugin text rendered inert"
Cohesion: 0.67
Nodes (3): Requirement: Plugin text rendered inert, Scenario: Malicious plugin text stays inert, Scenario: Plugin list failure is explicit, not blank

### Community 630 - "Requirement: L0 runs on Windows labelled reduced isolation"
Cohesion: 0.67
Nodes (3): Requirement: L0 runs on Windows labelled reduced isolation, Scenario: Stop kills the tree at Windows L0, Scenario: Windows L0 environment is cleared to the spec map

### Community 631 - "Requirement: L1 runs on macOS confined by Seatbelt"
Cohesion: 0.67
Nodes (3): Requirement: L1 runs on macOS confined by Seatbelt, Scenario: L1 macOS network follows the spec, Scenario: L1 macOS worker is confined to listed writable paths

## Knowledge Gaps
- **437 isolated node(s):** `ADR-0026`, `ADR-0010`, `ADR-0025`, `ADR-0014`, `ADR-0027` (+432 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 5975 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **29 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `eligible()` connect `eligible` to `ADDED Requirements`, `Requirements`, `createController`, `models/index.ts`, `catalogue/catalogue.test.ts`, `specialist-tools.test.ts`, `Requirement: Scheduler tick leasing and expiry`, `Decisions`, `ranking/index.ts`, `candidates.ts`, `ADDED Requirements`, `Requirements`, `Proposal: task-lifecycle-controller`, `Requirements`, `ADDED Requirements`, `Proposal`, `PluginHost`, `2026-12-10-m2-priced-candidate-resolution/proposal.md`, `ADDED Requirements`, `.get`, `config.ts`, `Requirements`, `Proposal: Provider catalogue, model eligibility and accounts`, `Requirements`, `Decisions`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Decisions`, `ADDED Requirements`, `serve-learning.test.ts`, `Tasks`, `Requirements`, `DevWeft — project status`, `Requirement: Interruption and recovery transitions`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)`, `localmodels/index.ts`, `Proposal`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Proposal`, `learning.ts`, `controller/index.ts`, `config/index.ts`, `Proposal`, `accounts/index.ts`, `Proposal`, `Requirement: Scheduler tick leasing and expiry`, `2026-12-10-m1-14-reviewed-overlay/proposal.md`, `ExecutionBackend`, `resolveGatewayRoute`, `Approval and dependencies`, `execution/index.ts`, `createApiServer`, `Requirement: Scheduler tick leasing and expiry`, `Gateway`, `overlay.test.ts`, `Proposal: M7-04 specialist integrations`, `eligible.test.ts`, `Design: M6-04 learning support (student preset)`, `MODIFIED Requirements`, `leadership.ts`, `Config`, `Decisions`, `Proposal: M6-04 learning support (student preset)`, `Proposal`?**
  _High betweenness centrality (0.183) - this node is a cross-community bridge._
- **Are the 148 inferred relationships involving `eligible()` (e.g. with `2. Modules and ports` and `M1 tasks`) actually correct?**
  _`eligible()` has 148 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADR-0026`, `ADR-0010`, `ADR-0025` to the rest of the system?**
  _437 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `harness.py` be split into smaller, more focused modules?**
  _Cohesion score 0.12561576354679804 - nodes in this community are weakly interconnected._
- **Why does `KnowledgeIndex` connect `KnowledgeIndex` to `knowledge/index.ts`, `mcp/knowledge-search.test.ts`, `onboarding.ts`, `.sync`, `Store`, `DataRoots`, `RemoteService`, `Proposal`, `Tasks`, `requireHumanPrincipal`, `BrowserEngine`, `Requirements`, `ADDED Requirements`, `Requirements`, `store/index.ts`, `onboarding.test.ts`, `ref_node_http`, `Design`, `serve.ts`, `Settled implementation decisions`, `Proposal: M7-01 plugin host core`, `learning.ts`, `Proposal`, `Decisions`, `Proposal`, `Gateway`, `Proposal`, `host.test.ts`, `Decisions`, `.search`, `Config`, `ADDED Requirements`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `devweft/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06025369978858351 - nodes in this community are weakly interconnected._
- **Why does `SandboxBackend` connect `SandboxBackend` to `Controller`, `Technical architecture (Point 2)`, `Requirement: Worker start is adapter-owned and leased-only`, `Decisions`, `Decisions`, `DevWeft — session handover`, `Requirement: Checkout cloning never exposes main`, `sandbox/index.ts`, `.get`, `BrowserEngine`, `Proposal`, `Decisions`, `Requirement: Sandbox-unavailable releases the lease and offers L0`, `Decisions`, `Redactor`, `execution.test.ts`, `landSkill`, `Design: M8-06 L1 agent paths (GitHub #80)`, `serve.ts`, `Requirement: Exit reasons map to task-lifecycle events`, `plugins/index.ts`, `Proposal: M7-01 plugin host core`, `Decisions`, `ADDED Requirements`, `Decisions`, `scanners.ts`, `ExecutionBackend`, `execution/index.ts`, `Requirement: All processes start only through SandboxBackend`, `Proposal`, `host.test.ts`, `Requirement: Worker start is adapter-owned and leased-only`, `Config`, `Requirements`, `Decisions`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._