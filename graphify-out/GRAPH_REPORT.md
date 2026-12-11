# Graph Report - DevWeft  (2026-12-11)

## Corpus Check
- 1154 files · ~1,039,629 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 6, .css 1)

## Summary
- 14130 nodes · 25411 edges · 826 communities (788 shown, 38 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 2038 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2dd29a4a`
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
- openStore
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
- src/api.ts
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
- BrowserManager
- BrowserEngine
- ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions
- ADR-036 — OpenSpec is the mandatory specification-driven workflow
- Proposal: Provider catalogue, model eligibility and accounts
- Requirements
- ADR-013 — Modular open-source component reuse
- ADR-032 — Per-OS data roots with a single-folder override
- Lease
- test_devweft_watchdog.py
- ref_node_http
- client.ts
- ADR-035 — No telemetry; no automatic network calls the user did not configure
- Research and component selection
- playwright.ts
- mcp/index.ts
- Requirements
- TaskCommandRequest
- Requirements
- Requirement: Redactor matches registered secrets and built-in token shapes
- Requirement: Fenced leases and stale-writer refusal
- MODIFIED Requirements
- Requirement: Interruption and recovery transitions
- store/index.ts
- ADDED Requirements
- Requirements
- ADDED Requirements
- Design: M8-04 end-to-end fixes (GitHub #76)
- Requirement: Doctor command reports paths, warnings and checks
- Requirement: Exit reasons map to task-lifecycle events
- Candidate
- platform/index.ts
- learning/learning.test.ts
- Tasks
- store.ts
- accounts/index.ts
- ADDED Requirements
- MODIFIED Requirements
- MODIFIED Requirements
- createServeDispatcher
- Requirement: Global and per-project concurrency limits
- Requirement: Permissions
- Requirement: Review queue and ai/integration integration
- Requirement: Task CLI commands
- Requirements
- ADDED Requirements
- sanitize
- execution/index.ts
- Requirement: Checkpoints
- Requirement: Leases with fencing tokens
- createApiServer
- Design: M8-04 end-to-end fixes (GitHub #76)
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
- HostedPlugin
- Decisions
- ADDED Requirements
- Proposal
- model.test.ts
- Proposal
- onboarding.ts
- Requirements
- ADDED Requirements
- Requirements
- ADDED Requirements
- Requirement: Inspection never executes skill code
- skills/index.ts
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
- plugins/intake.test.ts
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
- inspect.ts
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
- createKnowledgeIndex
- localmodels/index.ts
- Requirement: Level detection is probed with reasons, never a false L1
- Decisions
- plugins/index.ts
- Proposal
- Proposal
- learn.test.ts
- Proposal
- Proposal
- config/resolve.ts
- Proposal
- recipes/index.ts
- Proposal
- Proposal
- Proposal
- ordewell-standalone.test.ts
- dashboard-view.tsx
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
- KnowledgeIndex
- Tasks
- Tasks
- roles/index.ts
- Product requirements (initial baseline)
- DevWeft
- release.ts
- compilerOptions
- Requirement: Worker start is adapter-owned and leased-only
- package.json
- Requirement: Modules import each other only through their port file
- Requirement: Level detection is probed with reasons, never a false L1
- task-templates.test.ts
- Requirement: Modules import each other only through their port file
- MODIFIED Requirements
- .explain
- leadership.ts
- Requirement: MCP task tools
- ensureRoots
- ADDED Requirements
- 2026-12-09-integration-first-alignment/design.md
- ADDED Requirements
- 2026-12-09-m1-01-repository-scaffold/proposal.md
- ADDED Requirements
- 2026-12-09-m1-01-repository-scaffold/design.md
- 2026-12-09-integration-first-alignment/tasks.md
- 2026-12-09-m1-01-repository-scaffold/tasks.md
- shell.tsx
- Store
- Requirements
- Controller
- Settled implementation decisions
- createRedactor
- web/package.json
- BrowserManager
- platform/doctor.ts
- sandbox_gate.mjs
- config/index.ts
- Decisions
- Requirement: Scheduler tick leasing and expiry
- ADDED Requirements
- Requirement: Doctor command reports paths, warnings and checks
- src/roles.ts
- Decisions
- Design: M1-04 Store module
- Requirement: Leases with fencing tokens
- Requirement: Worker start is adapter-owned and leased-only
- assess
- ADDED Requirements
- ClientOutcome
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
- Design: M1-07 Loopback API module
- createMcpServer
- Requirement: Logs command reads local logs
- Gateway
- Requirement: Doctor command reports paths, warnings and checks
- Proposal
- Requirement: Checkout cloning never exposes main
- AgentCliDefinition
- catalogue/catalogue.ts
- MODIFIED Requirements
- steps
- Requirement: M1 key inventory, defaults and widening-hash approval binding
- Proposal: Logging module (M1-03c)
- Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases
- Proposal
- Requirement: Per-task checkout
- Requirement: doctor reports available levels with reasons
- Requirement: Controller crash restart reconciliation
- Proposal
- Design: M7-04b specialist tools on the per-attempt MCP server
- Decisions
- vault-view.ts
- MODIFIED Requirements
- Requirements
- agentplugins/types.ts
- Requirement: Config commands validate before writing
- ADDED Requirements
- Requirement: Interruption and recovery transitions
- Settled decisions
- Requirement: Stale-writer refusal
- Requirement: Store schema
- requireHumanPrincipal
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
- sandbox/index.ts
- Requirement: Loopback HTTP/JSON and SSE task endpoints
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- remote/remote.ts
- tasks-view.ts
- ADR-031 — Configuration: JSON files with schema; repository files may only tighten
- ADDED Requirements
- test_devweft_watchdog.py
- Requirement: Loopback-only versioned contract
- recipes.ts
- Decisions
- evidence.ts
- sync.ts
- serve-egm-review.test.ts
- scanners.ts
- 2026-12-09-m1-12-restart-reconciliation/tasks.md
- Requirement: Gateway adapter evidence feeds the resolver without guessing topology
- Requirement: Automatic local discovery report
- 2026-12-09-m1-03b-configuration/README.md
- 2026-12-09-m1-04-store/README.md
- 2026-12-09-m1-06-task-state-machine/README.md
- checkRelease
- backends.ts
- task-templates/index.ts
- ADDED Requirements
- Decisions
- tui/learning.test.ts
- cmd_lease
- candidates.ts
- Decisions
- 2026-12-10-m1-14-reviewed-overlay/design.md
- Tasks: M8-04 end-to-end fixes (GitHub #76)
- Requirement: Automatic local discovery report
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
- runner.ts
- .get
- ui-gate/main.tsx
- Requirement: Account state gates eligibility
- discovery/index.ts
- ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention
- knowledge/index.ts
- vault/leak-guard.test.ts
- ref_node_url
- Proposal
- Requirement: Eligibility candidates are backed by provider evidence
- Requirement: CLI subcommands
- Requirements
- ADDED Requirements
- compilerOptions
- Proposal
- Proposal
- Requirement: Fenced leadership lease accessors
- Requirement: Forward-only numbered migrations
- Requirement: Open a WAL single-writer store
- ADDED Requirements
- CliIo
- .sync
- serve.ts
- about.ts
- Proposal: M6-05 macOS and Windows sandbox backends and OS CI
- ADDED Requirements
- discovery/types.ts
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
- Requirement: Recipe apply requires a live plan and confirms overlay separately
- tui/index.ts
- Proposal
- Release 0.3 runbook (owner)
- cli/doctor.ts
- Design: Per-task checkout with `git clone --shared` (M1-09)
- Tasks: M9-07 load cap hysteresis; never starve dispatch (#89)
- ADDED Requirements
- Proposal
- install.ts
- ADDED Requirements
- recipe.ts
- Decisions
- Requirement: Configured gateway feeds route evidence to the controller
- Design: M8-05 runbook path fixes (GitHub #79)
- Proposal
- SecretStore
- Requirement: CI runs the gates on every change
- egmreview.test.ts
- 2026-12-10-m3-08-release-0-3-wiring/proposal.md
- cli/setup.test.ts
- Requirement: Dispatch activates selected skills or refuses the attempt
- ADDED Requirements
- vault/index.ts
- Requirement: `--json` machine output
- Requirement: M2 key inventory for catalogue refresh and gateway
- Requirement: Catalogue snapshot refresh is opt-in only
- Requirement: Exit reasons map to task-lifecycle events
- ADDED Requirements
- ADR-029 — Source layout: two-package npm workspace
- Requirement: Tasks run browser checks through the controller with evidence
- OpenCode compatibility probe — OpenSpec + Graphify (2026-12-11)
- Requirement: Owner adds a skill through the controller
- mcp/knowledge-search.test.ts
- Requirement: Presets set ordinary, overridable defaults only
- Design
- Requirement: Quarantine landing
- LiveListing
- Proposal: M6-06 SEA single-executable packaging
- ref_react
- ADDED Requirements
- candidates.test.ts
- 2026-12-10-m1-02-ci-typecheck/proposal.md
- detectDeviceProfile
- ADDED Requirements
- Proposal: M7-01 plugin host core
- Proposal
- 2026-12-10-m5-01-web-ui-foundation/proposal.md
- Decisions
- Requirement: CI refuses a disallowed or undetectable licence
- Decisions
- Requirement: Quota view shows only known quota with its source
- Decisions
- Decisions
- cli/roles.ts
- Decisions
- Design
- OpenStream
- createDiscoveryService
- Decisions
- 2026-12-10-m3-09-worker-supervision/proposal.md
- 2026-12-10-m6-01-adaptive-concurrency/proposal.md
- Requirement: Scheduler adapts live worker concurrency to the device
- Requirement: Scheduler tick leasing and expiry
- Design — M5-02 web UI views
- LeaseHooks
- Proposal
- agentplugins/index.ts
- Proposal: M1-15 TypeScript typecheck to zero
- Proposal: M6-03 third-party transparency completion
- Requirement: maxWorkers caps parallel workers
- Design: M9-07 load cap hysteresis; never starve dispatch
- Proposal: M7-04 specialist integrations
- Proposal: M7-04b specialist tools on the per-attempt MCP server
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- Proposal
- PwPage
- Design: M6-04 learning support (student preset)
- Typecheck baseline (M1-02)
- Tasks: M6-06 SEA single-executable packaging
- Tasks: CI and typecheck (M1-02)
- ADDED Requirements
- sanitize
- tui.ts
- config.ts
- Requirement: Accessibility baseline
- Requirement: CI refuses a disallowed or undetectable licence
- Design: M1-15 TypeScript typecheck to zero
- Proposal: M6-04 learning support (student preset)
- 🟡 Major
- Proposal: M7-03 remote access (opt-in, paired, scoped)
- Requirement: Widening project values are ignored, reported and approval-bound
- sbom.test.ts
- fixture-plugin.ts
- Requirement: Lint runs as a CI gate
- 2026-12-10-m2-09-provider-quota-view/design.md
- 2026-12-10-m3-09-worker-supervision/design.md
- 2026-12-10-m3-09-worker-supervision/tasks.md
- Requirement: Plugin install requires consent and a human principal
- VaultKey
- Requirement: Accessibility baseline in initial views
- Proposal
- Requirement: Approvals view with scope gate
- Requirement: Built assets served only when present
- release.test.ts
- load-cap.ts
- frameRows
- Requirement: Live logs virtualised over SSE
- Requirement: Markdown rendered with HTML disabled
- remote_gate.mjs
- Requirement: Same-origin serving behind admission
- Requirement: Static serving behind admission
- Requirement: Strict CSP
- Requirement: Strict CSP on static responses
- Requirement: Task views over the existing contract
- Requirement: Plugin install requires consent and a human principal
- Requirement: Views cover control surface
- Requirement: Virtualised logs
- Requirements
- load_lease
- Design: M6-03 third-party transparency completion
- Proposal: M7-02 plugin intake core (part A)
- Tasks: M7-03 remote access
- Proposal: M8-01 L2 sealed sandbox runs
- Requirement: Setup discovery and dashboard endpoints
- Remote access (owner)
- checkLicences
- Development skill inventory
- Requirement: CLI subcommands
- Requirement: Serve supervises the process adapter
- onboard.ts
- Requirement: Preview resolves each role through eligibility plus role rules
- plugin.ts
- Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)
- Proposal: M8-03 plugin approvals in the web UI (#75)
- serve-plugins.test.ts
- Requirement: Three-layer catalogue
- test-connection.test.ts
- Decisions
- createSocketForwarder
- landSkill
- Requirement: Exit reasons map to task-lifecycle events
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox)
- ADDED Requirements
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
- Design: M9-04 Roles designer backend (GitHub #86)
- Proposal
- Architect handover record
- Requirement: Exit reasons map to task-lifecycle events
- Majors
- Tasks: Lint gate with oxlint (M1-16)
- Requirement: CLI subcommands
- app.test.ts
- ADDED Requirements
- Requirements
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- Requirement: UI session bootstrap
- Requirement: Preview resolves each role through eligibility plus role rules
- Part A: Zoom Out (egm-zoom-out)
- agentplugins.test.ts
- cli/overlay.ts
- Requirement: Plugin approvals in the UI
- serve-device.test.ts
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- Requirement: Preview resolves each role through eligibility plus role rules
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- Requirement: Agent definitions declare home sign-in folders, resolved at launch
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- Requirement: Plugin install requires consent and a human principal
- Design
- Major
- Decisions
- Proposal
- leader.ts
- Requirement: CLI bearer token
- Decisions
- Requirement: Accessibility baseline
- logs.ts
- createProcessExecutionBackend
- DevWeft — session handover
- Requirement: Project registry rows are stored
- Release 0.2 runbook (owner)
- Tasks
- Requirement: Account state gates eligibility
- Requirement: Controller candidates are built from stored evidence and ranked
- Requirement: Spend policy gates price classes; unknown under budget needs approval
- .knowledgeIndex
- Tasks: M7-02b plugin intake API routes, serve handlers, and CLI (part B)
- Requirement: Capability fits the role
- Requirement: Import reads GitHub issues only with read-issues scope
- detect.test.ts
- Design: M3-06 test evidence store
- Requirement: Licence detection and unknown licence
- Requirement: Owner adds a skill through the controller
- Requirement: Work continues without an architect
- Requirement: Full-network acknowledgement in the UI
- Requirement: Plugin text rendered inert
- EGM + TokenEconomizer compatibility probe (2026-12-11)
- Tasks: M9-06 terminal mission control
- learning/index.ts
- Requirement: Training on prompts requires per-project consent, asked once at setup
- Tasks: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)
- am_deliver
- Requirement: The process adapter owns per-attempt logs and never kills work
- Design
- Requirement: Agent plugin setup subcommands
- Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help
- Requirement: Status shows TokenEconomizer measurements when present
- Tasks: M10-02 EGM review step for the reviewer role (GitHub #93)
- Tasks: M8-05 runbook path fixes (GitHub #79)
- Requirement: New task flow with templates
- acl.test.ts
- RolesSeam
- Proposal: M3-05 — Skill registry (#48)
- Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap)
- Proposal
- eligible.test.ts
- Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)
- UX API contracts (ADR-041)
- Decisions
- Proposal: M9-04 Roles designer backend (GitHub #86)
- ServeHandler
- Requirement: Load cap uses hysteresis and never starves dispatch
- Requirement: CLI subcommands
- Requirement: API keys are accessed only through the settling keychain method
- Proposal: M6-02 — Local model fit (#53)
- Requirement: Roles endpoints expose and validate the roles configuration
- Requirement: The roles key holds RolesConfig and tightens only
- Design
- Requirement: Overlay and recipe subcommands run through the loopback API
- Requirement: Eligibility candidates are backed by provider evidence
- ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product
- createController
- cli/index.ts
- Design
- Requirement: Live listing comes from the runner and the gateway
- Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry
- Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free
- Requirement: API keys are accessed only through the settling keychain method
- Requirement: A secret in the branch diff refuses completion with secret-detected
- Requirement: Per-agent plugin detection in discovery
- Requirement: Roles subcommands manage the designer through the loopback API
- Requirement: The dispatcher chooses the worker model from the coder role chain
- Requirement: Overlay entry and recipe endpoints expose the guided-setup contract
- Requirement: CLI exit codes
- Requirement: `--json` machine output
- Requirement: Line streaming and `logs -f` full history
- Requirement: Setup discovery and dashboard endpoints
- Tasks: M9-02 key vault (GitHub #84)
- 2026-12-10-m5-03-tui/proposal.md
- Requirement: Recovery candidates are eligible models on a different provider
- Requirement: Sandbox-unavailable releases the lease and offers L0
- 2026-12-10-m2-06-leadership/proposal.md
- Tasks: M1-06 Controller — task state machine and scheduler
- Requirement: Overlay and recipe subcommands run through the loopback API
- Design
- 2026-12-09-m1-09-checkout/proposal.md
- Tasks
- Tasks
- Design
- 2026-12-10-m1-14-reviewed-overlay/proposal.md
- Requirement: Approval scope gate
- Requirement: Project commands
- Requirement: Roles subcommands manage the designer through the loopback API
- Requirement: Project registry endpoints
- Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)
- Requirement: Per-agent plugin detection in discovery
- Requirement: Learning panels in task and failure views
- Tasks: agent-manager ExecutionBackend (M2-07)
- Named skill candidates probe — 2026-12-11 (read-only)
- Design
- 2026-12-10-m3-08-release-0-3-wiring/tasks.md
- Proposal: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)
- Requirement: Non-TTY degradation
- Requirement: Version check on connect
- Proposal: M9-06 terminal mission control
- What Changes
- 2026-12-11-m10-03-setup-wizard/tasks.md
- task-lifecycle Specification
- Requirement: Loopback HTTP/JSON and SSE task endpoints
- Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95)
- Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)
- .recipesSeam
- 2. Implementation (tests first, `node:test`, next to the code)
- Requirement: Overlay writes reuse the loader rules atomically
- Tasks
- Requirement: Automatic succession uses merit ranking over eligible architects
- Requirement: Vault mutations never echo a secret
- Requirement: Reasons form a closed set, are all reported, in canonical order
- Requirement: Approval UX with scope gate
- Requirement: L2 sealed runs are offline and read-only
- Requirement: Agent plugin setup subcommands
- cli/catalogue.test.ts
- Requirement: Adaptive multi-pane layout
- Requirement: Guided setup wizard walks a new user to a working setup
- Requirement: Live dashboard refresh and honest absence
- M10-05 live dashboard + vault page — screenshot evidence
- Fixture
- Requirement: All processes start only through SandboxBackend
- 2026-12-10-m3-08-release-0-3-wiring/design.md
- Requirement: L1 confines the whole worker process where available
- Requirement: Learning aids appear on the web UI and the TUI
- Requirement: Status shows TokenEconomizer measurements when present
- Requirement: Stream resume and connection state
- Requirement: Count-only board states link to Tasks
- Requirement: Providers hub combines discovery and overlay with health and tests
- Requirement: Recipe plan diff then confirmed apply
- Requirement: Recipes gallery and detail
- Requirement: Roles designer in the UI
- Requirement: Setup surfaces render explicit states at every width and theme
- Requirement: Vault page over the vault routes
- Requirement: Wizard key step never exposes a secret
- Requirement: Learning labels in existing TUI panes
- TuiTaskCommands
- M10-04 roles designer + recipes gallery — screenshot evidence
- Tasks
- Requirement: Three-layer catalogue
- Requirement: Admission and approval scope
- Requirement: Agents panel fields
- Requirement: Bounded live panes
- Requirement: Command palette
- Requirement: Filter and help overlay
- Requirement: Keyboard-only operation
- Requirement: Mission-control tree and detail semantics
- Requirement: Non-TTY and degradation fallback
- Requirement: Provider strip and events ticker
- Requirement: Terminal setup wizard
- Requirement: Themes and no-colour rendering
- Tasks: M7-04b specialist tools on the per-attempt MCP server
- Requirement: Agent plugin offers disclose changes and install only after consent
- Requirement: Command palette
- 2026-12-11-m10-04-roles-recipes-ui/tasks.md
- Requirement: First-run banner points to the wizard when no usable provider exists
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Requirement: Catalogue snapshot refresh is opt-in only
- Requirement: Environment is cleared to an allowlist plus selected-account variables
- Requirement: Roles and Recipes views are explicit, inert and accessible
- Requirement: Roles live preview
- Requirement: Roles save refusal and unsaved guard
- Requirement: TokenEconomizer panel
- Requirement: MCP task tools are DevWeft-hosted and fencing-checked
- Requirement: Serve supervises the process adapter
- Tasks: M1-07 Loopback API module
- Requirement: Learning panels in task and failure views
- Requirement: Checkout cloning never exposes main
- Requirement: L1 confines the whole worker process where available
- egm-proof/README.md
- ui-m9-01/README.md
- Requirement: Unsupported platforms report every level unavailable
- canApprove
- Requirement: Windows offers L0 only, labelled reduced isolation
- Requirement: Learning labels in existing TUI panes
- Tasks
- 2026-12-09-m1-09-checkout/tasks.md
- Requirement: Dashboard with fixtures and live detection
- Requirement: Inert Markdown rendering
- Requirement: Responsive shell with bottom bar
- Requirement: Untrusted content rule
- m10-06-pre-review/README.md
- 2026-12-11-m11-01-learning-panels/tasks.md
- Requirement: Dashboard feature detection
- Tasks: Git remote (M4-01)
- 2026-12-10-m6-01-adaptive-concurrency/tasks.md
- Requirement: New task flow with templates
- Requirement: Agent-manager exit reasons map session state to lifecycle reasons
- Requirement: Sandbox-unavailable releases the lease and offers L0
- Requirement: Stop and crash kill the whole process tree
- Requirement: The dispatcher chooses the worker model from the coder role chain
- Requirement: The process adapter owns per-attempt logs and never kills work
- Requirement: Worker output goes to the per-attempt log through the redactor
- Requirement: All processes start only through SandboxBackend
- Requirement: doctor reports available levels with reasons
- Requirement: L0 is always available with clone, allowlist, group kill and limits
- Requirement: L0 runs on Linux with cleared env, group kill and reported limits
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- Requirement: L2 runs on Linux sealed by bubblewrap
- Requirement: L2 runs on macOS sealed by Seatbelt
- Requirement: Unavailable L1 is reported, L0 offered under its label, never silent
- FakeHandle
- Requirement: Onboarding is an explicit user choice
- Requirement: Re-running onboarding is idempotent
- web-ui Specification
- Requirement: Failure states are explicit
- Requirement: Motion respects reduced-motion
- Requirement: Premium shell chrome
- Requirement: Agent-manager adapter refuses L1 and missing CLI starts
- Requirement: Agent-manager stop kills and archives only its own session
- Requirement: Controller owns worker task-tool mutations
- Requirement: Execution backend is selected by config with process as default
- Requirement: L0 runs on Windows labelled reduced isolation
- Requirement: L1 runs on macOS confined by Seatbelt
- TuiProjectSource
- TuiTaskLogSource

## God Nodes (most connected - your core abstractions)
1. `eligible()` - 200 edges
2. `ServeHandler` - 186 edges
3. `openStore()` - 179 edges
4. `Store` - 154 edges
5. `DataRoots` - 126 edges
6. `createApiServer()` - 120 edges
7. `Store` - 106 edges
8. `sanitize()` - 98 edges
9. `loadConfig()` - 94 edges
10. `requireBearerToken()` - 76 edges

## Surprising Connections (you probably didn't know these)
- `Architect review (2026-12-11)` --references--> `RolesSeam`  [INFERRED]
  openspec/changes/archive/2026-12-11-m9-04-roles/design.md → packages/devweft/src/api/api.ts
- `FeatureRange paraphrase (lines 1-33)` --references--> `createApiServer()`  [INFERRED]
  docs/research/evidence/egm-proof/comprehension_report.md → packages/devweft/src/api/api.ts
- `Testing notes` --references--> `createApiServer()`  [INFERRED]
  openspec/changes/archive/2026-12-10-m5-01-web-ui-foundation/design.md → packages/devweft/src/api/api.ts
- `4. Serve + CLI + doctor` --references--> `createApiServer()`  [INFERRED]
  openspec/changes/archive/2026-12-10-m7-03-remote-access/tasks.md → packages/devweft/src/api/api.ts
- `Context and constraints` --references--> `createApiServer()`  [INFERRED]
  openspec/changes/archive/2026-12-11-m10-01-agent-plugins/design.md → packages/devweft/src/api/api.ts

## Import Cycles
- 2-file cycle: `packages/devweft/src/models/index.ts -> packages/devweft/src/models/resolve.ts -> packages/devweft/src/models/index.ts`
- 2-file cycle: `packages/devweft/src/learning/learning.ts -> packages/devweft/src/learning/present.ts -> packages/devweft/src/learning/learning.ts`
- 2-file cycle: `packages/devweft/src/execution/agentmanager/index.ts -> packages/devweft/src/execution/index.ts -> packages/devweft/src/execution/agentmanager/index.ts`

## Communities (826 total, 38 thin omitted)

### Community 0 - "ADDED Requirements"
Cohesion: 0.18
Nodes (11): ADDED Requirements, Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: Task contract, Requirement: Work continues without an architect, Scenario: Architect plans a task in draft state, Scenario: Eligible candidate is leased, Scenario: Incomplete draft stays out of the scheduler (+3 more)

### Community 1 - "SESSION-HANDOVER.md"
Cohesion: 0.15
Nodes (4): Code layout and checks, Contributing, Roadmap, Security

### Community 2 - "harness.py"
Cohesion: 0.10
Nodes (7): free_port(), main(), post(), Upstream, free_port(), main(), winsize()

### Community 3 - "devweft/package.json"
Cohesion: 0.06
Nodes (37): m, target, follow(), metricsWriter(), ADR-0018, App(), App(), count0() (+29 more)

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
Cohesion: 0.06
Nodes (35): provider-accounts Specification, Purpose, Requirement: Account mutations require a human principal at the CLI boundary, Requirement: Configured gateway feeds route evidence to the controller, Requirement: Gateway route evidence is read-only and fails closed on unknown topology, Requirement: Gateway token is read only from an owner-only file, Requirement: Limit pauses and reset are stored once, in limit_pauses only, Requirement: No failover to another account of the same provider; no pooling or warm-up (+27 more)

### Community 11 - "Requirements"
Cohesion: 0.11
Nodes (18): provider-catalogue Specification, Purpose, Requirement: Catalogue reads and refresh go through the running controller, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue, Requirements, Scenario: Bundled snapshot always present in a release (+10 more)

### Community 12 - "specialist-tools.test.ts"
Cohesion: 0.04
Nodes (54): BUILT_INS, FakePluginScript, fakeWorld(), FIXTURE, freeCandidate(), human, leasedTask(), listenSocket() (+46 more)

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
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, Requirement: Config commands validate before writing, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings, Requirement: Schema rejects secrets, remote-access and runtime state, Requirement: Schema validation reports file and key path, Requirement: Widening project values are ignored, reported and approval-bound (+27 more)

### Community 18 - "openStore"
Cohesion: 0.02
Nodes (126): Impact, Fixture, ApiInternals, Fixture, Fixture, Fixture, Fixture, isPosix() (+118 more)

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
Cohesion: 0.05
Nodes (55): _ack_pending(), activation_text(), agent_alive_fn(), alive(), am_json(), am_kill(), _am_revive(), am_screen_digest() (+47 more)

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
Cohesion: 0.13
Nodes (15): Requirement: A secret in the branch diff refuses completion with secret-detected, Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: MCP task tools, Requirement: Task contract, Requirements, Scenario: Architect plans a task in draft state, Scenario: checkpoint during work saves a row and keeps running (+7 more)

### Community 29 - "ADR-028 — Release milestones, validation gates and branch policy"
Cohesion: 0.18
Nodes (11): ADR-028 — Release milestones, validation gates and branch policy, Alternatives, Amendment 2026-12-10: licence expressions, Branch policy, Consequences, Context, Decision, Evidence (+3 more)

### Community 30 - "src/api.ts"
Cohesion: 0.04
Nodes (134): M10-03 setup wizard + providers hub — screenshot evidence, Decisions, 2. Pure models (tests first), 3. API client (additive), 2. Pure logic and API client (tests first), addVaultKey(), ApiResult, applyRecipe() (+126 more)

### Community 31 - "ADDED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+29 more)

### Community 32 - "eligible"
Cohesion: 0.02
Nodes (99): Requirement: Ranking runs only on the eligible set, Scenario: Ineligible high-merit candidate is excluded, Scenario: Ranking adds no candidate, 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1-5), 3. Integration, Tasks, Context (+91 more)

### Community 33 - "ADR-015 — Provider gateway: optional, replaceable, API-key/local only"
Cohesion: 0.25
Nodes (8): ADR-015 — Provider gateway: optional, replaceable, API-key/local only, Alternatives, Consequences, Context, Decision, Gate result, Open conditions (before Magpie is enabled by default anywhere), Reversal

### Community 34 - "sea.ts"
Cohesion: 0.09
Nodes (33): Impact, Out of scope, Owner approval required, What Changes, Why, buildSea(), buildSeaConfig(), checksumLine() (+25 more)

### Community 35 - "home"
Cohesion: 0.12
Nodes (18): cmd_hook(), cmd_logs(), cmd_mode(), cmd_pause(), cmd_run(), cmd_status(), cmd_stop(), ensure_home() (+10 more)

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
Cohesion: 0.29
Nodes (7): ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 43 - "ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands"
Cohesion: 0.29
Nodes (7): ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 44 - "ADR-021 — Provider catalogue, model eligibility and account policy"
Cohesion: 0.29
Nodes (7): ADR-021 — Provider catalogue, model eligibility and account policy, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 45 - "SandboxBackend"
Cohesion: 0.05
Nodes (44): ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform, Alternatives, Consequences, Context, Decision, Evidence, Reversal, Adoption rule (+36 more)

### Community 46 - "ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities"
Cohesion: 0.29
Nodes (7): ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 47 - "ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port"
Cohesion: 0.29
Nodes (7): ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 48 - "BrowserManager"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 49 - "BrowserEngine"
Cohesion: 0.08
Nodes (25): ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist, Alternatives, Consequences, Context, Decision, Evidence, Reversal, 1. Browser module: port, registry, selection (+17 more)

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
Nodes (38): learning-support Specification, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+30 more)

### Community 54 - "ADR-013 — Modular open-source component reuse"
Cohesion: 0.33
Nodes (6): ADR-013 — Modular open-source component reuse, Alternatives, Consequences, Context, Decision, Reversal

### Community 55 - "ADR-032 — Per-OS data roots with a single-folder override"
Cohesion: 0.33
Nodes (6): ADR-032 — Per-OS data roots with a single-folder override, Alternatives, Consequences, Context, Decision, Reversal

### Community 56 - "Lease"
Cohesion: 0.25
Nodes (5): D4. Scheduler tick order (deterministic), StartInput, AcquireLeaseInput, ExpiredLeasesFilter, Lease

### Community 57 - "test_devweft_watchdog.py"
Cohesion: 0.16
Nodes (11): classify(), mem_available_gib(), memory_level(), Architect, assess(), kinds(), LeaseClassify, Memory (+3 more)

### Community 58 - "ref_node_http"
Cohesion: 0.05
Nodes (25): OFFERS, Resp, setup(), ADR-0017, ADR-0042, REPORT_1, REPORT_2, Resp (+17 more)

### Community 59 - "client.ts"
Cohesion: 0.06
Nodes (35): 4. CLI command (cli), D10. CLI (`devweft onboard`), CatalogueCliOptions, CatalogueStatusBody, overlayFor(), ADR-0017, ADR-0021, ADR-0035 (+27 more)

### Community 60 - "ADR-035 — No telemetry; no automatic network calls the user did not configure"
Cohesion: 0.33
Nodes (6): ADR-035 — No telemetry; no automatic network calls the user did not configure, Alternatives, Consequences, Context, Decision, Reversal

### Community 61 - "Research and component selection"
Cohesion: 0.33
Nodes (6): Current research checkpoint, Known failure pattern motivating design, Method, Priority questions, Priority research groups, Research and component selection

### Community 62 - "playwright.ts"
Cohesion: 0.05
Nodes (38): defaultPlaywrightImporter(), PwBrowser, PwChromium, PwContext, PwCookie, PwImporter, PwModule, PwRoute (+30 more)

### Community 63 - "mcp/index.ts"
Cohesion: 0.07
Nodes (31): 2. Implementation (tests first, `node:test`, next to the code), AttemptSocketServerOptions, BROWSER_CAPABILITIES, BROWSER_KINDS, identityFromEnv(), JsonRpcRequest, KNOWLEDGE_KINDS, KNOWN_TOOLS (+23 more)

### Community 64 - "Requirements"
Cohesion: 0.20
Nodes (9): provider-eligibility Specification, Purpose, Requirement: Only listed models are eligible, Requirement: Project allow and deny lists filter eligibility, deny wins, Requirements, Scenario: Allow list restricts, Scenario: Deny list excludes, Scenario: Key in both allow and deny gives denied (+1 more)

### Community 65 - "TaskCommandRequest"
Cohesion: 0.14
Nodes (16): D10. CLI and API surface (single writer, ADR-017), D9. HTTP surface: one local-scope route, human-principal gate in serve, Decisions, TaskCommandRequest, TaskCommandResult, envelope(), isGitWorkTree(), requireLocalScope() (+8 more)

### Community 66 - "Requirements"
Cohesion: 0.04
Nodes (48): configuration Specification, Purpose, Requirement: Config commands validate before writing, Requirement: M1 key inventory, defaults and widening-hash approval binding, Requirement: M2 key inventory for catalogue refresh and gateway, Requirement: maxWorkers caps parallel workers, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings (+40 more)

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
Cohesion: 0.03
Nodes (70): freshStore(), HUMAN, freshStore(), ctx, FIXTURE, listing, freshHome(), ADR-0017 (+62 more)

### Community 72 - "ADDED Requirements"
Cohesion: 0.05
Nodes (41): ADDED Requirements, Purpose, Requirement: Activation refuses unapproved or mismatched skills, Requirement: Agent paths unverified until tested, Requirement: Approved-skill record, Requirement: Local-only registry writes, Requirement: Per-task activation copies selected skills only, Requirement: Pinned storage path (+33 more)

### Community 73 - "Requirements"
Cohesion: 0.04
Nodes (45): Purpose, Requirement: Activation refuses unapproved or mismatched skills, Requirement: Agent paths unverified until tested, Requirement: Approved-skill record, Requirement: Dispatch activates selected skills or refuses the attempt, Requirement: Local-only registry writes, Requirement: Per-task activation copies selected skills only, Requirement: Pinned storage path (+37 more)

### Community 74 - "ADDED Requirements"
Cohesion: 0.06
Nodes (30): ADDED Requirements, client-api Specification, Purpose, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin (+22 more)

### Community 75 - "Design: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.12
Nodes (15): Context, D1. Redaction kind labels (settles archived open question 3), D2. One redactor, applied at the sink boundary (ADR-033, DW-023), D4. Rotation and retention from options (ADR-033, ADR-031), D5. Best-effort writes and failure reporting (settles archived open question 8), D6. Registered-secret source (settles archived open question 4), D7. Level filtering, Decisions (+7 more)

### Community 76 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.05
Nodes (38): MODIFIED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Doctor lists configured outbound destinations, Requirement: Folders are created user-only and cache is deletable, Requirement: Per-OS data roots, Requirement: Single-folder override and absolute-only XDG, Scenario: A configured provider destination is listed (+30 more)

### Community 77 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.08
Nodes (23): MODIFIED Requirements, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Requirement: Sandbox-unavailable releases the lease and offers L0, Requirement: Stop and crash kill the whole process tree, Requirement: Worker output goes to the per-attempt log through the redactor, Scenario: Account variables present only for the selected account, Scenario: agent-manager worker environment is reported (+15 more)

### Community 78 - "Candidate"
Cohesion: 0.07
Nodes (46): D3. `serve` wiring, ALLOWED, branchFor(), buildSupervisionView(), createTask(), escapeRegExp(), SATISFIED, slugify() (+38 more)

### Community 79 - "platform/index.ts"
Cohesion: 0.09
Nodes (45): Mechanism — acl.ts in the platform module, Ace, applyOwnerOnlyAcl(), checkOwnerOnlyDir(), checkOwnerOnlyFileAcl(), checkOwnerOnlyPath(), currentWindowsUser(), defaultOwnerOnlyDirCheck() (+37 more)

### Community 80 - "learning/learning.test.ts"
Cohesion: 0.13
Nodes (9): dirs, freeCandidate, freeEntry, localCandidate, noCostEntry, paidCandidate, paidEntry, ADR-0021 (+1 more)

### Community 81 - "Tasks"
Cohesion: 0.50
Nodes (3): 1. Documentation completeness, 2. Validation, Tasks

### Community 82 - "store.ts"
Cohesion: 0.02
Nodes (69): AccountDbRow, AttemptDbRow, CatalogueSnapshotDbRow, CheckpointDbRow, EventDbRow, EvidenceDbRow, KNOWN_REMOTE_SCOPES, LeadershipConfigDbRow (+61 more)

### Community 83 - "accounts/index.ts"
Cohesion: 0.06
Nodes (51): Context and contracts consumed, D1. Tables (migration 5), D2. Store accessors (Store port additions), D3. Accounts module (`src/accounts/`), D5. Open questions from the archived design, settled or left open, D6. Migration numbering across parallel M2 tasks, D7. Delta placement (archive note), Decisions (+43 more)

### Community 84 - "ADDED Requirements"
Cohesion: 0.06
Nodes (33): ADDED Requirements, Purpose, Requirement: Append-only events with never-reused ids, Requirement: Checkpoints save without changing status, Requirement: Crash safety under SIGKILL, Requirement: Fenced leases and stale-writer refusal, Requirement: Forward-only numbered migrations, Requirement: Open a WAL single-writer store (+25 more)

### Community 85 - "MODIFIED Requirements"
Cohesion: 0.07
Nodes (29): MODIFIED Requirements, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin, Requirement: Single error envelope, Requirement: SSE streams resume by event id (+21 more)

### Community 86 - "MODIFIED Requirements"
Cohesion: 0.06
Nodes (32): MODIFIED Requirements, Requirement: Approval scope gate, Requirement: CLI exit codes, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history, Requirement: Non-TTY degradation, Requirement: Untrusted output rendered as data (+24 more)

### Community 87 - "createServeDispatcher"
Cohesion: 0.04
Nodes (60): 2. Implementation, git(), gitEnv, makeFixture(), makeMainRepo(), Checkout, CheckoutFactoryOptions, CheckoutProvider (+52 more)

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
Nodes (35): client-api Specification, Purpose, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin, Requirement: Overlay entry and recipe endpoints expose the guided-setup contract, Requirement: Remote session cookie admission (+27 more)

### Community 93 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, remote-access Specification, Requirement: Allowed hosts are exact and changes need https Origin, Requirement: Bearer token never accepted remotely, Requirement: Default remote scopes are read and approve, Requirement: No remote settings in files, Requirement: Pairing codes are local, single-use, 5-minute (+27 more)

### Community 94 - "sanitize"
Cohesion: 0.13
Nodes (58): fail(), printStatus(), runAccountCommand(), connectCatalogue(), printCatalogueMissingGuidance(), runCatalogueCommand(), runCatalogueRefresh(), printSnapshot() (+50 more)

### Community 95 - "execution/index.ts"
Cohesion: 0.05
Nodes (52): D9. Log wiring, D3. Exit-reason mapping, What Changes, 2. Implementation, What Changes, AgentManagerBackendOptions, AgentManagerCliResult, AgentManagerCliRunner (+44 more)

### Community 96 - "Requirement: Checkpoints"
Cohesion: 0.50
Nodes (4): Requirement: Checkpoints, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Resume from latest checkpoint

### Community 97 - "Requirement: Leases with fencing tokens"
Cohesion: 0.40
Nodes (5): Requirement: Leases with fencing tokens, Scenario: Acquire while leased is refused, Scenario: Lease renewal extends expiry, Scenario: Renew with a stale token is refused, Scenario: Tokens increase across a task's leases

### Community 98 - "createApiServer"
Cohesion: 0.02
Nodes (100): ADR-0033, D6. UI sessions: hash computed by the api, storage owned by the store (ADR-018), D1. One admission gate before every route (ADR-018), D2. Token file: create-if-absent, 0600, constant-time compare (ADR-018), D3. UI sessions hashed in the store (ADR-018), D4. Routes (task-lifecycle + client-api table), D5. SSE: durable id resume, flushed headers, redacted payloads (ADR-017, ADR-018, ADR-033), D6. Error envelope everywhere (ADR-018) (+92 more)

### Community 99 - "Design: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.12
Nodes (18): 3. CLI `project`, 4. Serve: always dispatch in the real path, 5. Real-CLI E2E (item 1), 6. Version unification (item 2), 7. UI bootstrap (item 3), 8. Catalogue guidance (item 4), 9. Empty lists (item 5), Architect review (2026-12-10) (+10 more)

### Community 100 - "Requirement: Per-task checkout"
Cohesion: 0.25
Nodes (8): Requirement: Per-task checkout, Scenario: A commit in the clone does not move main, Scenario: Checkout created on lease, Scenario: Cleanup leaves main untouched, Scenario: Existing task branch and checkout are reused on resume, Scenario: Invalid task id, project id or slug is refused before git runs, Scenario: Provider returns the sandbox mount paths, Scenario: Removal is idempotent and touches only the clone

### Community 101 - "Requirement: Store schema"
Cohesion: 0.40
Nodes (5): Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 103 - "AGENTS.md"
Cohesion: 0.07
Nodes (32): Continuous development (standing owner mandate), Development operating model (ADR-036, ADR-037), DevWeft agent instructions, General rules, graphify, OpenSpec is mandatory ([ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md)), ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development, Alternatives (+24 more)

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
Cohesion: 0.07
Nodes (29): ADDED Requirements, Purpose, Requirement: All processes start only through SandboxBackend, Requirement: Checkout cloning never exposes main, Requirement: doctor reports available levels with reasons, Requirement: L0 is always available with clone, allowlist, group kill and limits, Requirement: L2 sealed runs are offline and read-only, Requirement: Unavailable L1 is reported, L0 offered under its label, never silent (+21 more)

### Community 120 - "Requirements"
Cohesion: 0.14
Nodes (13): Purpose, Requirement: Agent CLI definitions are small and version-gated, Requirement: Agent definitions declare home sign-in folders, resolved at launch, Requirement: Agent-manager worker environment is reported uncleared, Requirement: Exit transitions are fenced and silent exits are worker loss, Requirements, Scenario: Clean exit without completion report is worker loss, Scenario: Missing folders are skipped, never created (+5 more)

### Community 121 - "Requirements"
Cohesion: 0.20
Nodes (9): Purpose, Requirement: L0 runs on macOS with cleared env and group kill, Requirement: L1 runs on Linux confined by bubblewrap, Requirements, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker is confined to listed writable paths, Scenario: macOS L0 environment is cleared to the spec map, Scenario: Stop kills children at macOS L0 (+1 more)

### Community 122 - "Decisions"
Cohesion: 0.18
Nodes (11): D10. Platform differences that change behaviour (ADR-023), D1. Resolution order and layering (ADR-031), D2. Tighten-only is schema-driven and mechanical (ADR-031), D3. Secrets never enter config; validation fails closed (ADR-031, ADR-027), D4. One `Platform.paths()` resolution, per-OS defaults, one-folder override (ADR-032, ADR-023), D5. User-only folders; cache is disposable; the token stays tighter (ADR-032, ADR-018), D6. `doctor` is a registry, not a hard-coded list (ADR-023, ADR-032, ADR-035), D7. Own JSON-lines writer; no logger dependency (ADR-033) (+3 more)

### Community 123 - "HostedPlugin"
Cohesion: 0.25
Nodes (4): HostedPlugin, isRecord(), PluginHostError, SandboxHandle

### Community 124 - "Decisions"
Cohesion: 0.12
Nodes (15): Context, Credential handling, Decisions, Design, Goals / Non-Goals, Migration Plan, One admission function before every route, Open Questions (+7 more)

### Community 125 - "ADDED Requirements"
Cohesion: 0.05
Nodes (39): ADDED Requirements, Purpose, Requirement: BM25 word index always on, trigram opt-in, Requirement: Deletions leave the index, Requirement: Incremental sync by content hash, Requirement: Indexed content classes, Requirement: No embeddings or model calls in the default path, Requirement: One rebuildable index file per project (+31 more)

### Community 126 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 127 - "model.test.ts"
Cohesion: 0.09
Nodes (51): dashboardRowsFromUnknown(), PALETTE, renderTui(), themeProps(), ADR-0020, TuiApp(), TuiDashboardSource, dashboardFromTasks() (+43 more)

### Community 128 - "Proposal"
Cohesion: 0.17
Nodes (11): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Shared contracts (+3 more)

### Community 129 - "onboarding.ts"
Cohesion: 0.06
Nodes (48): D6. Manual definition, skip, defer, ADR-0017, ADR-0018, ADR-0021, ADR-0025, ADR-0028, ADR-0029, bulletItems() (+40 more)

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

### Community 135 - "skills/index.ts"
Cohesion: 0.06
Nodes (58): Acceptance criteria, Approval and dependencies, Implementation and evidence, Tasks: Provider accounts (M2-03), Per-task activation (spec: Per-task activation, Activation refuses…), Context, Principal, ApprovePluginInput (+50 more)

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
Cohesion: 0.07
Nodes (24): 0. Build and scratch space (about 2 minutes), 1. Start the controller and open the web UI (about 1 minute), 2. Glance at the dashboard (about 1 minute), 3. Run the setup wizard (about 3 minutes), 4. Add the scratch project and plan one safe task (about 3 minutes), First 10 minutes, Where to go next, 0. Setup (5 minutes) (+16 more)

### Community 140 - "Requirement: Agent Skills validation"
Cohesion: 0.33
Nodes (6): Requirement: Agent Skills validation, Scenario: Invalid name format is high, Scenario: Missing description is high, Scenario: Missing SKILL.md is high, Scenario: Name not matching parent folder is high, Scenario: Oversize description is high

### Community 141 - "Requirement: Tree digest"
Cohesion: 0.33
Nodes (6): Requirement: Tree digest, Scenario: Added file changes digest, Scenario: Content edit changes digest, Scenario: Digest is stable across copies, Scenario: Executable-bit change changes digest, Scenario: Symlink retarget changes digest

### Community 142 - "browser.ts"
Cohesion: 0.05
Nodes (56): D1. Port shape: capability declaration, cost class, fidelity, binding, D5. Fallback is DOM-only, logged, and never crosses fidelity, D6. Loopback-only binding, AcquiredEngine, bindingHost(), bindingPort(), BrowserCapability, BrowserManagerError (+48 more)

### Community 143 - "ranking/index.ts"
Cohesion: 0.04
Nodes (56): Context, Contract implemented, Deferred (named, not implemented here), Design: Pure deterministic merit ranking (M2-04), Deterministic order and canonical tie-break, Eligibility boundary (defensive filter), explain(), Free-only single-model mode (+48 more)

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

### Community 167 - "plugins/intake.test.ts"
Cohesion: 0.05
Nodes (48): What Changes, 1. Specification, 2. Implementation (tests first, `node:test`, next to the code), 3. Checks, 4. Follow-up (NOT this task), 5. Integration, Tasks: M7-02 plugin intake core (part A), Architect review (2026-12-10) (+40 more)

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
Cohesion: 0.11
Nodes (19): Requirement: Design-token system with checked contrast, Requirement: Diffs shown in a viewer, Requirement: Explicit failure and empty states, Requirement: Mermaid diagrams sandboxed, Requirement: New task dialog accessibility, Requirement: Premium shell accessibility audit evidence, Requirement: Recipe import preview before importing, Requirements (+11 more)

### Community 172 - "ADDED Requirements"
Cohesion: 0.06
Nodes (34): ADDED Requirements, plugin-host Specification, Purpose, Requirement: Crash, timeout, and malformed JSON-RPC stop the plugin and fail the port, Requirement: JSON-RPC envelope, MCP for tool surfaces, Requirement: Manifest schema validation before use, Requirement: Only declared paths, origins, and limits are allowed, Requirement: Plugin outputs pass through the redactor (+26 more)

### Community 173 - "ADDED Requirements"
Cohesion: 0.06
Nodes (34): ADDED Requirements, Purpose, Requirement: A new version needs fresh acceptance, Requirement: Acceptance is recorded with the version before install, Requirement: CI refuses a disallowed or undetectable licence, Requirement: Declining the terms changes nothing, Requirement: Licence view on CLI and web UI, Requirement: Lightpanda stays an external binary while its licence is parked (+26 more)

### Community 174 - "Requirements"
Cohesion: 0.06
Nodes (34): plugin-host Specification, Purpose, Requirement: Crash, timeout, and malformed JSON-RPC stop the plugin and fail the port, Requirement: JSON-RPC envelope, MCP for tool surfaces, Requirement: Manifest schema validation before use, Requirement: Only declared paths, origins, and limits are allowed, Requirement: Plugin outputs pass through the redactor, Requirement: Secrets, bearer token, and store never reach a plugin (+26 more)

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
Cohesion: 0.20
Nodes (9): cli Specification, Purpose, Requirement: Task egm-review subcommand runs through the loopback API, Requirement: Untrusted output rendered as data, Requirements, Scenario: Control sequences in log content are inert, Scenario: EGM review prints the outcome, Scenario: EGM review subcommand with no controller is unreachable (+1 more)

### Community 181 - "Requirements"
Cohesion: 0.05
Nodes (41): device-profile Specification, Purpose, Requirement: A missing tool is reported absent and offered only later, Requirement: Concurrency recommendation never exceeds the configured caps, Requirement: Detection is read-only with no network call and no install, Requirement: Device profile detects the documented fields, Requirement: Every install is offered with size, source and licence, and runs only on agreement, Requirement: Every reading carries a source and a confidence (+33 more)

### Community 182 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush (+23 more)

### Community 183 - "Requirements"
Cohesion: 0.06
Nodes (31): git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush, Requirement: GitHub operations require their scope (+23 more)

### Community 184 - "inspect.ts"
Cohesion: 0.07
Nodes (37): builtinFinding(), collectEntries(), detectLicence(), digestEntries(), EntryKind, findRootEntry(), inspectSkill(), InspectSkillOptions (+29 more)

### Community 185 - "Requirements"
Cohesion: 0.11
Nodes (18): knowledge-search Specification, Purpose, Requirement: Default path makes no network or model call, Requirement: Empty or corrupt index fails safe, Requirement: Optional adapters behind the KnowledgeIndex port, Requirement: Result shape and rank order, Requirement: Results are labelled data, never instructions, Requirements (+10 more)

### Community 186 - "ADDED Requirements"
Cohesion: 0.10
Nodes (20): ADDED Requirements, project-onboarding Specification, Purpose, Requirement: Import creates draft tasks from existing specs, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning, Requirement: Onboarding can be skipped, repeated or deferred (+12 more)

### Community 187 - "Requirements"
Cohesion: 0.10
Nodes (19): project-onboarding Specification, Purpose, Requirement: Import creates draft tasks from existing specs, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning, Requirement: Onboarding can be skipped, repeated or deferred (+11 more)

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
Cohesion: 0.14
Nodes (13): Purpose, Requirement: Bracketed paste handling, Requirement: Machine and runs status panels, Requirement: Resize handling, Requirement: Task detail view, Requirement: Untrusted content rendered as data, Requirements, Scenario: Machine and runs boxes (+5 more)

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
Cohesion: 0.22
Nodes (9): checkPush is a pure pre-flight gate, Decisions, Import-source mapping, Onboarding flow, Platform differences, Push execution and failure behaviour, Remote record and the `remotes` table, Scope-to-operation mapping (+1 more)

### Community 201 - "createKnowledgeIndex"
Cohesion: 0.22
Nodes (6): Fixture, Resp, setup(), teardown(), ADR-0025, writeProject()

### Community 202 - "localmodels/index.ts"
Cohesion: 0.08
Nodes (47): Decisions, Design: M6-02 local model fit, Open questions settled, Scenario coverage (living spec, 13 scenarios), What Changes, buildLocalCandidate(), downloadOffer(), entryOf() (+39 more)

### Community 203 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.08
Nodes (24): ADDED Requirements, MODIFIED Requirements, REMOVED Requirements, Requirement: L0 runs on macOS with cleared env and group kill, Requirement: L0 runs on Windows labelled reduced isolation, Requirement: L1 runs on macOS confined by Seatbelt, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Unsupported platforms report every level unavailable (+16 more)

### Community 204 - "Decisions"
Cohesion: 0.14
Nodes (13): CI licence gate (ADR-028), Context, Decisions, Design: third-party transparency, Goals / Non-Goals, Install-time terms acceptance, Lightpanda, Notices file and licence view (+5 more)

### Community 205 - "plugins/index.ts"
Cohesion: 0.05
Nodes (69): Specialist manifest block (manifest.ts), Context, createPluginHost(), markFailed(), registerManifest(), resolveLevel(), start(), L0OptIn (+61 more)

### Community 206 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 207 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 208 - "learn.test.ts"
Cohesion: 0.14
Nodes (14): LearnAidsBody, LearnApiClient, LearnCommandOptions, LearnExplanationBody, LearnExplanationsBody, printAids(), printExplain(), printExplanations() (+6 more)

### Community 209 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 210 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 211 - "config/resolve.ts"
Cohesion: 0.07
Nodes (50): D8. Public port shape, 3. Writers, D8. `config` commands (M1-03b deferred), Open questions settled, 1. Preset-derived effective defaults in `loadConfig` (ADR-031), 4. Config keys (ADR-031), D1. `roles` is a new object-valued config key, 2. Roles module + config key (TDD) (+42 more)

### Community 212 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 213 - "recipes/index.ts"
Cohesion: 0.07
Nodes (43): 5. Role rule (`roles/index.ts`), RecipeGetResponse, load1OverrideFromEnv(), DiscoveryReport, BUNDLED_RECIPES, ADR-0041, AUDIENCES, buildOverlayEntry() (+35 more)

### Community 214 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 215 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 216 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 218 - "dashboard-view.tsx"
Cohesion: 0.03
Nodes (88): Tests (TDD, node:test, install-free), Out of Scope, Proposal: M10-05 Live dashboard, TokenEconomizer panel and vault page (web) (#96), Traceability, What Changes, Why, 2. Dashboard model (`src/dashboard.ts`, tests first), Decisions (+80 more)

### Community 219 - "transparency.ts"
Cohesion: 0.10
Nodes (31): Optional-install terms module (`packages/devweft/src/transparency/`), Scenario coverage, Tasks: M6-03 third-party transparency completion, ADR-0017, ADR-0018, ADR-0026, ADR-0028, ADR-0029 (+23 more)

### Community 220 - "ExecutionBackend"
Cohesion: 0.04
Nodes (51): Continuity and failure, Proposed architecture, Selection principles, Subsystems, Agent Manager versus Ordewell for execution, Integration-first decision matrix, Requirements, Verified components (2026-12-09, this machine) (+43 more)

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
Cohesion: 0.14
Nodes (25): GPU_SOURCES_TRIED, ADR-0023, ADR-0023, ADR-0035, clampWorkerOverride(), DEFAULT_LOAD_HIGH_PER_CPU, DEFAULT_PER_WORKER_MB, DEFAULT_RESERVE_MB (+17 more)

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

### Community 230 - "KnowledgeIndex"
Cohesion: 0.08
Nodes (25): ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters, Alternatives, Consequences, Context, Decision, Evidence, Reversal, ADR-034 — Plugin interface: declarative manifests and out-of-process plugins; no third-party code in the controller (+17 more)

### Community 231 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability and contract fidelity, 2. Acceptance criteria 1-5 (proposal), 3. Validation and integration, Tasks

### Community 232 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability, 2. Acceptance criteria 1-5 (proposal.md), 3. Validation and handover, Tasks

### Community 233 - "roles/index.ts"
Cohesion: 0.05
Nodes (40): Requirement: Preview resolves each role through eligibility plus role rules, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling, Scenario: Disabled role reports no active model, Scenario: Eligible primary wins, Scenario: Free-only rule excludes paid and unknown prices, Scenario: Ineligible primary falls back in chain order, Scenario: Preview surfaces the reviewer egmReview rule without changing eligibility, Scenario: Tool-calls rule requires catalogue tool support (+32 more)

### Community 234 - "Product requirements (initial baseline)"
Cohesion: 0.50
Nodes (4): Explicit constraints, Open decisions, Personas and onboarding, Product requirements (initial baseline)

### Community 235 - "DevWeft"
Cohesion: 0.29
Nodes (7): Architecture and documentation map, Development, DevWeft, Known limits in 0.1, Quick start, Safety model in brief, What it does today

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

### Community 242 - "task-templates.test.ts"
Cohesion: 0.15
Nodes (23): createTask(), listTaskTemplates(), NewTaskDialogContainer(), NewTaskDialogContainerProps, ADR-0041, NewTaskDialog(), NewTaskDialogProps, ADR-0041 (+15 more)

### Community 243 - "Requirement: Modules import each other only through their port file"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Modules import each other only through their port file, Requirement: Tests run on Node 24 with no installed packages, Scenario: Deep import across modules is rejected, Scenario: Fresh clone runs the tests, Scenario: Port import is accepted, Scenario: Undeclared package import is rejected

### Community 244 - "MODIFIED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, MODIFIED Requirements, Requirement: Anti-flap minimum hold time, Requirement: Exactly one fenced leader per project, Requirement: Handover when the leader becomes ineligible, Requirement: Leadership configuration is validated and durable, Requirement: Leadership events are recorded, Requirement: Leadership is configured per project (+29 more)

### Community 245 - ".explain"
Cohesion: 0.05
Nodes (51): Requirement: Config files and locations, Requirement: Precedence and one-invocation flags, Scenario: Absent project file is not an error, Scenario: Built-in default applies when no file sets a key, Scenario: Flag applies to one invocation only, Scenario: Project file loads as the project layer, Scenario: Project file overrides the user file, Scenario: Project settings do not leak across projects (+43 more)

### Community 246 - "leadership.ts"
Cohesion: 0.11
Nodes (28): D3. Single reconcile path: acquire, transfer, vacate, reclaim, Tasks, ADR-0017, ADR-0021, assertLeadershipFenced(), automaticOrder(), configOf(), eligibilityContext() (+20 more)

### Community 247 - "Requirement: MCP task tools"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: MCP task tools, Scenario: checkpoint during work saves a row and keeps running, Scenario: task_complete with valid token

### Community 248 - "ensureRoots"
Cohesion: 0.06
Nodes (33): Context, D1. Resolution is a pure function of injected inputs (ADR-032, ADR-023), D2. Absolute-only and empty override values (settles Q9; ADR-032), D3. Folder creation: 0700 on POSIX; Windows ACL deferred (settles Q6; ADR-032), D4. Support gate in `doctor()` (ADR-023), D5. Doctor registry semantics (ADR-023, ADR-032; settles the report shape), D6. Warnings: WSL2 paths and network filesystems (settles Q5; ADR-032), D7. Outbound-destination registry (settles Q10; ADR-035) (+25 more)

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

### Community 257 - "shell.tsx"
Cohesion: 0.04
Nodes (88): Automated checks run (task 1.2), Deviation note, Findings and fixes (task 2.1), M11-02 web accessibility audit — WCAG 2.2 AA checklist, Per-surface results, Residuals recorded (non-material per design.md fix bar), Context, Design: M10-03 Guided setup wizard and providers hub (web) (#94) (+80 more)

### Community 258 - "Store"
Cohesion: 0.03
Nodes (19): D4. Store accessors live in the store; policy lives in `leadership`, StoredQueueSnapshot, Store, AcquireLeadershipInput, InsertReviewInput, LeadershipConfig, LeadershipLease, SetLeadershipConfigInput (+11 more)

### Community 259 - "Requirements"
Cohesion: 0.06
Nodes (35): controller Specification, Purpose, Requirement: Controller transition chokepoint, Requirement: Fenced worker calls, Requirement: Persisted attempt accounting, Requirement: Review queue recording and human approval gate, Requirement: Scheduler tick leasing and expiry, Requirement: Task contract validation and draft creation (+27 more)

### Community 261 - "Settled implementation decisions"
Cohesion: 0.09
Nodes (20): Corruption handling, 0. Approval, 1. Module core: types, classification, gitignore, 2. Index file and search, 3. Sync, 4. Port assembly and isolation, 5. Validation, 6. Lead architect (+12 more)

### Community 262 - "createRedactor"
Cohesion: 0.03
Nodes (46): Shared contracts, Context, D8. Redaction: reuse `Redactor`, no new shapes, Resp, SseResult, withServer(), cookieValue(), hashOf() (+38 more)

### Community 263 - "web/package.json"
Cohesion: 0.06
Nodes (33): shim, dependencies, lucide-react@1.89.0, markdown-it@15.0.3, react@19.3.1, react-dom@19.3.1, devDependencies, @types/react@19.3.1 (+25 more)

### Community 264 - "BrowserManager"
Cohesion: 0.10
Nodes (14): Goals / Non-Goals, D10. Deferred scenarios (OA-14) — named here, tested at adapter task, D11. Threat model (security-and-hardening), D12. Platform notes (ADR-023), D2. Registry is caller-supplied; selection is cheapest-qualifying, D3. Visual and full-fidelity needs always require a full engine, D6. Binding refusal and loopback endpoints, D7. Per-task isolation: fresh context per attempt, deleted on release (+6 more)

### Community 265 - "platform/doctor.ts"
Cohesion: 0.11
Nodes (19): Design: OmniRoute gateway route-evidence adapter (M2-05), Evidence rules (fail-closed), OmniRoute contract (derived read-only), Tests, Transport and security, Approval and dependencies, checkRegistry, collectWarnings() (+11 more)

### Community 266 - "sandbox_gate.mjs"
Cohesion: 0.09
Nodes (16): ADR-0011, ACCT, AGENTS, CLONE, ENV_ALLOW, FAKE_HOME, MAIN, MAIN_OBJECTS (+8 more)

### Community 267 - "config/index.ts"
Cohesion: 0.04
Nodes (32): ADR-0031, dirs, freshStore(), makeConfig(), skipPosix, tempDir(), cliPrincipal, Fixture (+24 more)

### Community 268 - "Decisions"
Cohesion: 0.12
Nodes (16): Context, D1. Published schema identifier (settles archived OQ11), D2. Hand-written validator over a declared key inventory (ADR-031), D3. Trust-setting inventory and wider directions (settles archived OQ2), D4. Resolution and the tighten-only rule (ADR-031), D5. Widening approval binding (settles archived OQ1, config side), D6. Presets do not expand in v1, D7. Validate-before-write writers (ADR-031) (+8 more)

### Community 269 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.10
Nodes (19): ADDED Requirements, MODIFIED Requirements, Requirement: Persisted attempt accounting, Requirement: Review queue recording and human approval gate, Requirement: Scheduler tick leasing and expiry, Scenario: Agent or architect cannot approve-merge, Scenario: Attempt advances on lease acquisition, Scenario: Eligible candidate is leased (+11 more)

### Community 270 - "ADDED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, Requirement: Controller transition chokepoint, Requirement: Fenced worker calls, Requirement: Review queue recording and human approval gate, Requirement: Task contract validation and draft creation, Scenario: Agent or architect cannot approve-merge, Scenario: Architect plans a task in draft state, Scenario: Checkpoint during work keeps running (+11 more)

### Community 271 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.10
Nodes (19): MODIFIED Requirements, Requirement: Doctor command reports paths, warnings and checks, Requirement: Single-folder override and absolute-only XDG, Scenario: A throwing check is reported as failed, Scenario: DEVWEFT_HOME places all four roots under one folder, Scenario: Doctor does not modify settings, Scenario: Doctor prints the resolved paths, Scenario: Doctor report carries paths, warnings, checks and destinations (+11 more)

### Community 272 - "src/roles.ts"
Cohesion: 0.04
Nodes (104): 2. Web package (`packages/web`), 3. Root wiring and checks, 4. Deferred follow-ups (not in this change), 5. Review, API client (`src/api.ts`), 2b. Addition (architect): remove the always-on evidence demo panel, Out of Scope, Proposal: M10-03 Guided setup wizard and providers hub (web) (#94) (+96 more)

### Community 273 - "Decisions"
Cohesion: 0.15
Nodes (12): Architect review (2026-12-11), D1. One overlay validator, one overlay writer, D2. Confirmation is the only write authorisation, D3. Recipes are validated JSON data; the schema refuses unknown keys, D4. Plan is pure; apply re-checks the plan identity and the overlay flag, D5. Bundled recipes state only grounded facts, D7. CLI mirrors roles: loopback only, prompt before dial for overlay add, Decisions (+4 more)

### Community 274 - "Design: M1-04 Store module"
Cohesion: 0.06
Nodes (33): Architect review note, Context, D1. WAL single writer, secure file, explicit transactions (ADR-017), D2. Forward-only numbered migrations in `schema_version` (task body; ADR-017), D3. Schema from the archived design outline (ADR-017), D4. Leases: CAS acquire, monotonic tokens, one live lease per task (ADR-017, ADR-018), D5. Fenced guard (`assertFenced`) and stale-writer refusal (controller-recovery), D6. Events: append-only, never reused, no retention in M1 (settles archived Q1) (+25 more)

### Community 275 - "Requirement: Leases with fencing tokens"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: Checkpoints, Requirement: Leases with fencing tokens, Requirement: Store schema, Scenario: Acquire while leased is refused, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Events ids are append-only and never reused (+8 more)

### Community 276 - "Requirement: Worker start is adapter-owned and leased-only"
Cohesion: 0.07
Nodes (28): Requirement: Worker start is adapter-owned and leased-only, Scenario: Agent CLI version outside the tested range, Scenario: agent-manager adapter is labelled and refused where L1 is required, Scenario: Leased task starts with the shared inputs, Scenario: No lease, no worker, Scenario: Process adapter refuses an out-of-range agent CLI before starting, Scenario: Start with a stale fencing token starts nothing, Scenario: Version is exact-pinned behind the port (+20 more)

### Community 277 - "assess"
Cohesion: 0.27
Nodes (4): ingest_events(), intentionally_stopped(), read_new_events(), Events

### Community 278 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: L0 runs on Linux with cleared env, group kill and reported limits, Requirement: L1 runs on Linux confined by bubblewrap, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Unsupported platforms report every level unavailable in this task, Scenario: Blocked user namespaces are reported with their reason, Scenario: L0 environment is cleared to the spec map, Scenario: L1 sandbox dies with its parent (+7 more)

### Community 279 - "ClientOutcome"
Cohesion: 0.03
Nodes (67): 7. CLI (`cli/`), AccountApiClient, AccountCommandOptions, parseUntil(), SUBCOMMANDS, ADR-0017, ADR-0018, ADR-0020 (+59 more)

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
Cohesion: 0.13
Nodes (31): 1. Tests first (`packages/web/test/`), 2. Implementation (`packages/web`), 3. Checks, 4. Review, getPlugin(), listPlugins(), postPluginCommand(), PluginsContainer() (+23 more)

### Community 287 - "Requirement: Release artefacts are deterministic and checksummed"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Release artefacts are deterministic and checksummed, Scenario: Checksums cover every artefact, Scenario: Same tree gives identical artefacts, Scenario: Undetectable tree fails the gate

### Community 288 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 289 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 290 - "Design: M1-07 Loopback API module"
Cohesion: 0.06
Nodes (28): 1. Redactor (one redactor before every sink), 2. JSON-lines writer and files, 3. Rotation and retention, 4. Best-effort writes, 5. Validation, Tasks, Context, Deferred to later tasks (scenarios not covered here) (+20 more)

### Community 291 - "createMcpServer"
Cohesion: 0.12
Nodes (17): MCP tool (mcp/index.ts), 0. Approval, 3. MCP tool (mcp), 5. Fail-safe integration (serve + api), 6. Validation, 7. Lead architect, Tasks, createMcpServer() (+9 more)

### Community 292 - "Requirement: Logs command reads local logs"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Logs command reads local logs, Requirement: Support bundle is on request, listed first and redacted, Scenario: Bundle content is redacted, Scenario: Bundle lists contents before writing, Scenario: Follow streams new lines, Scenario: Logs without flags prints the controller log, Scenario: Missing task log is a clear error (+3 more)

### Community 293 - "Gateway"
Cohesion: 0.04
Nodes (62): 2. Modules and ports, MODIFIED Requirements, Requirement: Gateway is optional and behind its contract, Requirement: Subscription access goes through native sign-in only, Scenario: Gateway disabled by default, Scenario: Gateway enabled with API-key providers, Scenario: Gateway present with subscription provider is ineligible for task routing, Scenario: Subscription account used via runner sign-in (+54 more)

### Community 294 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.08
Nodes (24): MODIFIED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Folders are created user-only and cache is deletable, Scenario: A throwing check is reported as failed, Scenario: Cache content is rebuilt on demand, Scenario: Creating existing roots leaves their content untouched, Scenario: Deleting cache loses no irreplaceable data (+16 more)

### Community 295 - "Proposal"
Cohesion: 0.11
Nodes (16): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+8 more)

### Community 296 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: All processes start only through SandboxBackend, Requirement: Checkout cloning never exposes main, Scenario: Checkout git calls are host operations, Scenario: Clone commit leaves main untouched, Scenario: Direct spawn outside the backend is refused by the design, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts (+2 more)

### Community 297 - "AgentCliDefinition"
Cohesion: 0.12
Nodes (14): D1. Definitions declare signed-in folders; the execution adapter resolves them, D2. The launch spec binds the agent's binaries read-only, under home only, D3. L1 applies the binds after the home mask; L2 and L0 are unchanged, D4. `doctor` reports the agent paths L1 will expose, by name, Decisions, 1. Specification, 2. Execution: agent folders + launch paths (TDD), 3. Sandbox: L1 exposure, L2/L0 unchanged (TDD) (+6 more)

### Community 298 - "catalogue/catalogue.ts"
Cohesion: 0.15
Nodes (23): API / CLI (read-only, with the opt-in refresh exception), CatalogueStatus, DEFAULT_REFRESH_DESTINATION, isPlainObject(), LAST_REFRESH_META_KEY, loadSnapshotFile(), OverlayJoin, overlayRowsFromReviewed() (+15 more)

### Community 299 - "MODIFIED Requirements"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Scenario: Bundled snapshot always present in a release, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: Catalogue missing is reported (+8 more)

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
Cohesion: 0.12
Nodes (15): Context, D1. Migration 2 adds only `ui_sessions`; reviews needs no schema change (ADR-017), D2. Review queue: one row per completion, verdict stamped on the same row (DW-009), D3. Attempts: persisted counter advanced on lease acquisition only (DW-010), D5. Checkpointed release reads task status, not memory (M1-06 D6 note), D7. No other port changes (ADR-017, ADR-023), Decisions, Deferred to later tasks (+7 more)

### Community 304 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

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
Cohesion: 0.07
Nodes (22): Activation scope and deactivation (lease-tied), ADR-034 open questions (settled), Context, Decisions, Design: M7-04 specialist integrations, File outputs as evidence, Goals / Non-Goals, Migration Plan (+14 more)

### Community 311 - "vault-view.ts"
Cohesion: 0.08
Nodes (47): D1 — File plan, and the one additive `main.tsx` hunk, 1. OpenSpec, 3. TokenEconomizer panel (`src/tokeneconomizer-view.ts`), 4. Dashboard view (`src/dashboard-view.tsx`), 5. Vault client and model (`src/api.ts` additive, `src/vault.ts`), 6. Vault page (`src/vault-view.ts`), 7. Registration, 9. Evidence and gates (+39 more)

### Community 312 - "MODIFIED Requirements"
Cohesion: 0.12
Nodes (15): merit-ranking Specification, MODIFIED Requirements, Requirement: Free-only single-model mode ranks one model sequentially, Requirement: Ranking inputs are declared and inspectable, Requirement: Ranking is explainable, Requirement: Ranking order is deterministic with stable ties, Scenario: Account headroom contributes, Scenario: Capability fit raises the capability input (+7 more)

### Community 313 - "Requirements"
Cohesion: 0.07
Nodes (27): key-vault Specification, Purpose, Requirement: Encrypted export and import move keys between machines, Requirement: Secrets are accepted only in POST bodies and never returned, Requirement: Secrets are stored through the operating system's own tools, or an encrypted fallback, Requirement: The CLI manages keys through the loopback API only, Requirement: Vault mutations require local admission and a human principal, Requirement: Vault status reports the detected backend (+19 more)

### Community 314 - "agentplugins/types.ts"
Cohesion: 0.12
Nodes (17): agentRow(), AGENTS, notInstallableReason(), pluginOffers(), PluginStatic, STATIC, ADR-0042, AgentPluginAgent (+9 more)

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
Nodes (12): Agent skill paths (spec: Agent paths unverified until tested), Copy rules (pinned storage and activation), Design: M3-05 — Skill registry (#48), Open questions settled, Platform differences (ADR-023), Promotion (spec: Registry promotes only after approval), Re-verification before every sync (spec: Re-verification before every sync), Records (`skill_registry`, migration 10) (+4 more)

### Community 319 - "Requirement: Stale-writer refusal"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Stale-writer refusal, Scenario: Current token passes the guard, Scenario: Refusal is counted, Scenario: Stale token write refusal, Spec Delta

### Community 320 - "Requirement: Store schema"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 321 - "requireHumanPrincipal"
Cohesion: 0.07
Nodes (42): DetailedRange paraphrase, FeatureRange paraphrase (lines 1-33), Findings, Stage 6: Comprehension Test, Decisions, 3. Risk classification and decision policy, API & CLI (ADR-017/018), Tasks: M3-05 — Skill registry (#48) (+34 more)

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
Cohesion: 0.09
Nodes (13): D3. Store: migration 9 plus placeholders 7–8, OnboardingService, OnboardingServiceOptions, Fixture, makeFixture(), ADR-0017, ADR-0018, ADR-0021 (+5 more)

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

### Community 332 - "sandbox/index.ts"
Cohesion: 0.04
Nodes (56): D1. Module shape: `evidence.ts` + `index.ts`, factory over injected deps, Decisions, Home-covering mounts at L2, Linux L2 — bubblewrap argv, Tasks: M8-01 L2 sealed sandbox runs, MAIN, PKG, REPO_ROOT (+48 more)

### Community 333 - "Requirement: Loopback HTTP/JSON and SSE task endpoints"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Loopback HTTP/JSON and SSE task endpoints, Scenario: SSE resume replays only missing events, Scenario: Task status via GET, Spec Delta

### Community 334 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.10
Nodes (20): MODIFIED Requirements, provider-eligibility Specification, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Live listing comes from the runner and the gateway, Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Entry without review evidence is refused, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart (+12 more)

### Community 335 - "remote/remote.ts"
Cohesion: 0.10
Nodes (43): D1. Module shape (`packages/devweft/src/remote/`), ADR-0021, ADR-0028, branchName(), CheckPushInput, CheckPushResult, ConnectInput, createRemoteService() (+35 more)

### Community 336 - "tasks-view.ts"
Cohesion: 0.07
Nodes (59): 2026-12-11 — M10-05 integrated (epoch 5), 8. Review corrections, getLearningAids(), getLearningExplanations(), getTask(), StoredEventView, stateMeta(), classifyDiff() (+51 more)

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

### Community 341 - "recipes.ts"
Cohesion: 0.08
Nodes (38): FailureState, ApplyFlight, asRecord(), asString(), canApply(), createApplyFlight(), createSelectionToken(), formatPlanValue() (+30 more)

### Community 342 - "Decisions"
Cohesion: 0.11
Nodes (13): Context and contracts, D2 — `loadDashboard()` failure semantics, D3 — Refresh: SSE task events + 10 s poll, D4 — Board columns: count + "view in Tasks" (the architect fix), D5 — Navigation contract for the board link and the plugin link, D6 — Vault page behaviour, D7 — Unknown values, D8 — Accessibility, responsive, motion (+5 more)

### Community 343 - "evidence.ts"
Cohesion: 0.06
Nodes (37): D10. Fencing: record is attempt-scoped, verified by a live lease when present, D2. Kinds and textuality: closed union, three textual kinds, D4. Linkage: `evidence` row **and** `events` row, both required, D5. Verification: `ok | tampered | missing`, never throws on mismatch, D6. Migrations 7 (placeholder) and 8, D7. Check results: validated constructor, optionally recorded, D9. Failure retention: nothing deletes evidence, Decisions (+29 more)

### Community 344 - "sync.ts"
Cohesion: 0.11
Nodes (24): classifyPath(), CODE_EXTENSIONS, DOC_EXTENSIONS, EXCLUDED_DIR_NAMES, isExcludedDirName(), isSecretPath(), ADR-0025, escapeRegExpChar() (+16 more)

### Community 345 - "serve-egm-review.test.ts"
Cohesion: 0.04
Nodes (36): claudeCandidate, egmEvents(), freeEntry, HUMAN, PROOF, REMOTE, rolesWith(), ADR-0042 (+28 more)

### Community 346 - "scanners.ts"
Cohesion: 0.08
Nodes (31): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why (+23 more)

### Community 348 - "Requirement: Gateway adapter evidence feeds the resolver without guessing topology"
Cohesion: 0.18
Nodes (10): ADDED Requirements, MODIFIED Requirements, Requirement: Eligibility candidates are backed by provider evidence, Requirement: Gateway adapter evidence feeds the resolver without guessing topology, Scenario: Adapter empty combo blocks as empty route, Scenario: Adapter members resolve through the existing policy, Scenario: Adapter unknown topology blocks the route, Scenario: Configured model has missing evidence (+2 more)

### Community 349 - "Requirement: Automatic local discovery report"
Cohesion: 0.06
Nodes (33): Purpose, Requirement: Automatic local discovery report, Requirement: Dashboard summary never guesses, Requirement: Discovery caching and explicit refresh, Requirement: Discovery probe ports are user-configurable loopback ports, Requirement: Per-agent plugin detection in discovery, Requirement: Provider connection test makes one minimal call, Requirements (+25 more)

### Community 357 - "checkRelease"
Cohesion: 0.11
Nodes (19): Checks, Implementation, Architect review (2026-12-10), Decisions, Dependencies (exact pins, installed only in this worktree), Design — M5-03 terminal interface, Living-spec scenarios: covered here or deferred, Platform differences (Linux, macOS, Windows) (+11 more)

### Community 358 - "backends.ts"
Cohesion: 0.10
Nodes (37): createDpapiStore(), createEncryptedFileStore(), createKeychainStore(), createSecretServiceStore(), createUnavailableStore(), defaultVaultRunner(), pathExecutable(), quoteSecurityValue() (+29 more)

### Community 359 - "task-templates/index.ts"
Cohesion: 0.17
Nodes (15): ADR-0014, BUNDLED_TEMPLATES, BUNDLED_TEMPLATE_IDS, FilledTemplate, fillTemplate(), getTemplate(), isNonEmptyString(), isPlainObject() (+7 more)

### Community 360 - "ADDED Requirements"
Cohesion: 0.05
Nodes (41): ADDED Requirements, MODIFIED Requirements, Requirement: Adaptive multi-pane layout, Requirement: Agents panel fields, Requirement: Command palette, Requirement: Dashboard feature detection, Requirement: Filter and help overlay, Requirement: Keyboard-only operation (+33 more)

### Community 361 - "Decisions"
Cohesion: 0.12
Nodes (18): Architect review (2026-12-10), D10. Threat model (security-and-hardening), D11. Platform differences (ADR-023), D12. Test strategy, D2. Capability declaration: full Chromium, no cross-browser claim, D3. Optional dependency, dynamic import, honest absence, D4. Per-task isolation: one fresh `BrowserContext` per task, D5. Origin allowlist: manager gate plus `page.route` enforcement (+10 more)

### Community 362 - "tui/learning.test.ts"
Cohesion: 0.14
Nodes (14): aidsOn, detailText(), explanation, NOW, task, ADR-0020, footerLine(), headerLine() (+6 more)

### Community 363 - "cmd_lease"
Cohesion: 0.12
Nodes (18): _apply_lease_action(), _recover(), cmd_lease(), _ack(), _handover(), _hold(), _init(), _ready() (+10 more)

### Community 364 - "candidates.ts"
Cohesion: 0.04
Nodes (79): Context and ports relied on, The five declared inputs, Context, Settled implementation decisions (M2-02), Merge semantics (fail-closed, gaps only), What Changes, 2. Overlay write path (TDD), Requirement: Gateway adapter evidence feeds the resolver without guessing topology (+71 more)

### Community 365 - "Decisions"
Cohesion: 0.14
Nodes (12): D11. Parallel-work discipline (M3-02), D1. Module shape (`packages/devweft/src/onboarding/`), D2. Idempotency: deterministic ids + recorded sources, D4. Spec import mapping (from the archived onboarding design, verbatim mechanics), D5. Issue import is scope-gated by the remote service, D7. Nothing becomes ready without planning, D8. Imported content is data, never instructions, Decisions (+4 more)

### Community 367 - "Tasks: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.12
Nodes (14): 10. TUI connected state (item 6), 11. Runbook + checks, 12. Integration, 1. Specification, 2. Store: projects table (item 1), 3. API + handler: project routes (item 1), 4. CLI: `project` subcommand (item 1), 6. Real-CLI E2E (item 1) (+6 more)

### Community 368 - "Requirement: Automatic local discovery report"
Cohesion: 0.07
Nodes (26): ADDED Requirements, Requirement: Automatic local discovery report, Requirement: Dashboard summary never guesses, Requirement: Discovery caching and explicit refresh, Requirement: Discovery probe ports are user-configurable loopback ports, Requirement: Provider connection test makes one minimal call, Scenario: Absent agent and unreachable server are honest unknowns, Scenario: Answering gateway without a key is reachable (+18 more)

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
Cohesion: 0.05
Nodes (38): Context, Design: Configuration, platform and logging, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs, Shared contracts, Acceptance criteria (+30 more)

### Community 376 - "TRACEABILITY.md"
Cohesion: 0.67
Nodes (3): EXECUTION.md acceptance scenarios to capabilities, PRD requirements to capabilities, Requirements traceability

### Community 377 - "Scope"
Cohesion: 0.12
Nodes (20): Requirement: Admission before every route, Requirement: Local scope is local-only, Scenario: Handler runs only after admission passes, Scenario: Missing scope refused, Scenario: Remote principal never receives local scope, Scenario: Route without a declared scope is refused, Requirement: Admission before every route, Requirement: Local scope is local-only (+12 more)

### Community 378 - "Settled implementation decisions"
Cohesion: 0.13
Nodes (14): Alternatives considered, Deferred, with reasons, Design: M3-01 KnowledgeIndex module, File location and layout, `.gitignore` subset (`gitignore.ts`), Kind classification (pure, `classify.ts`), Migration Plan, Open questions (+6 more)

### Community 379 - "runner.ts"
Cohesion: 0.13
Nodes (30): ADR-0042, ConsolidatedCounts, parseConsolidatedReport(), sectionKind(), sectionLabel(), ADR-0042, CHANGE_DOCS, changeNameForTask() (+22 more)

### Community 380 - ".get"
Cohesion: 0.19
Nodes (15): Context, Design, Open questions, Risks / Trade-offs, Shared contracts, Shared contracts, 3. Design contracts and platform notes, Concurrency recommendation rule (+7 more)

### Community 381 - "ui-gate/main.tsx"
Cohesion: 0.15
Nodes (4): DwEvent, sseBridge(), status(), ADR-0018

### Community 382 - "Requirement: Account state gates eligibility"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Account state gates eligibility, Scenario: Absent account produces no account reason, Scenario: Expired pause is eligible, Scenario: Limit-paused account is excluded, Scenario: Signed-out account is excluded, Scenario: Stored pause joins into the candidate unchanged

### Community 383 - "discovery/index.ts"
Cohesion: 0.13
Nodes (22): isLoopbackProbeUrl(), MAX_MODELS, MAX_VERSION_CHARS, MODELS_TIMEOUT_MS, PluginListParseOptions, ADR-0041, ConnectionTester, ConnectionTesterOptions (+14 more)

### Community 384 - "ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention"
Cohesion: 0.33
Nodes (6): ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention, Alternatives, Consequences, Context, Decision, Reversal

### Community 385 - "knowledge/index.ts"
Cohesion: 0.08
Nodes (41): Port and construction, Sync pipeline (`sync.ts`), D3. Analyse runs the knowledge index only, createKnowledgeIndex(), ADR-0017, ADR-0025, ADR-0029, checkHealthy() (+33 more)

### Community 387 - "ref_node_url"
Cohesion: 0.09
Nodes (16): here, main, ADR-0019, ROOT, WORKFLOW, AWS_KEY, BEARER, FAKE_PASSWORD (+8 more)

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

### Community 392 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Recipe import preview before importing, Requirement: Recipe plan diff then confirmed apply, Requirement: Recipes gallery and detail, Requirement: Roles and Recipes views are explicit, inert and accessible, Requirement: Roles designer in the UI, Requirement: Roles live preview (+23 more)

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

### Community 399 - "ADDED Requirements"
Cohesion: 0.08
Nodes (25): ADDED Requirements, Requirement: Encrypted export and import move keys between machines, Requirement: Secrets are accepted only in POST bodies and never returned, Requirement: Secrets are stored through the operating system's own tools, or an encrypted fallback, Requirement: The CLI manages keys through the loopback API only, Requirement: Vault mutations require local admission and a human principal, Requirement: Vault status reports the detected backend, Requirement: Verify goes through an injected connection-test seam (+17 more)

### Community 400 - "CliIo"
Cohesion: 0.06
Nodes (33): Captured, EXIT_FAILURE, Capture, CliIo, KeyCommandOptions, parseWhen(), readPassphrase(), readSecret() (+25 more)

### Community 401 - ".sync"
Cohesion: 0.20
Nodes (10): Shared contracts, Requirement: Analyse runs the knowledge index only, Scenario: Analyse syncs the index and creates no tasks, Scenario: Unchanged tree syncs zero, Approval and dependencies, Implementation and evidence, Tasks: Project onboarding (M4-02), Requirement: Analyse runs the knowledge index only (+2 more)

### Community 402 - "serve.ts"
Cohesion: 0.01
Nodes (25): ADR-0026, Shared file check on Windows — overlay.ts, RolesPreviewResponse, createServeGateway(), DispatchResult, GatewayTokenRead, LiveAttempt, readGatewayToken() (+17 more)

### Community 403 - "about.ts"
Cohesion: 0.13
Nodes (17): Platform differences (Linux, macOS, Windows), Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why (+9 more)

### Community 404 - "Proposal: M6-05 macOS and Windows sandbox backends and OS CI"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-05 macOS and Windows sandbox backends and OS CI, Traceability (+2 more)

### Community 405 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Count-only board states link to Tasks, Requirement: Dashboard with fixtures and live detection, Requirement: Live dashboard refresh and honest absence, Requirement: TokenEconomizer panel, Requirement: Vault mutations never echo a secret, Requirement: Vault page over the vault routes (+23 more)

### Community 406 - "discovery/types.ts"
Cohesion: 0.10
Nodes (26): 2. Discovery plugin detection (failing-first), 2. Look-alike-safe detection (`discovery/detect.ts`, D-N3), 1. Discovery module (`src/discovery/`), Agents, Environment keys, Gateways and local servers (loopback only), Injected seams, AGENT_PLUGIN_IDS (+18 more)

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
Cohesion: 0.21
Nodes (11): checkFile(), checkRepo(), importsOf(), packageName(), none, src, store, ADR-0029 (+3 more)

### Community 418 - "MODIFIED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, client-api Specification, MODIFIED Requirements, Requirement: CLI bearer token, Requirement: Host must be DevWeft's loopback authority, Requirement: Local scope is local-only, Requirement: Origin must be DevWeft's own origin, Requirement: Remote session cookie admission (+11 more)

### Community 419 - "Requirement: Recipe apply requires a live plan and confirms overlay separately"
Cohesion: 0.08
Nodes (23): Purpose, recipes Specification, Requirement: Free claims in recipes are evidence-bound, Requirement: Recipe apply requires a live plan and confirms overlay separately, Requirement: Recipe plan is a pure dry run against this machine, Requirement: Recipes import and export without secrets, Requirement: Starter recipes ship as validated versioned JSON, Requirements (+15 more)

### Community 420 - "tui/index.ts"
Cohesion: 0.06
Nodes (65): ADR-0027, Tasks: M5-03 terminal interface, ADR-0020, ADR-0029, agentFields(), agentLine(), agentLogLines(), approvalItemFor() (+57 more)

### Community 421 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 422 - "Release 0.3 runbook (owner)"
Cohesion: 0.29
Nodes (6): Common setup, Gate commands (run from the repository root), Publishing (owner only), Release 0.3 runbook (owner), Scenario 6 — a newly discovered skill is scanned, pinned, approved or quarantined; unsafe skills are never activated, Scenario 7 — browser fallback is capability-aware; targeted real tests produce evidence; unsupported tests are explicitly marked

### Community 423 - "cli/doctor.ts"
Cohesion: 0.07
Nodes (41): Architect review (2026-12-10), Context, Decisions, Design: M8-02 Windows owner-only ACL for data roots, Doctor — cli/doctor.ts, Goals / Non-Goals, Platform differences, Read-back check — checkOwnerOnlyDir (+33 more)

### Community 424 - "Design: Per-task checkout with `git clone --shared` (M1-09)"
Cohesion: 0.15
Nodes (12): Contract implemented, Deferred to later tasks (named in the delta spec, not implemented here), Design: Per-task checkout with `git clone --shared` (M1-09), How `create` works, How `remove` works, Inputs and authority, Open questions from the archived designs, and how this change settles them, Platform differences (+4 more)

### Community 425 - "Tasks: M9-07 load cap hysteresis; never starve dispatch (#89)"
Cohesion: 0.29
Nodes (6): 1. Specification, 3. Recommendation floor and engaged flag (device), 4. Serve wiring, 5. End-to-end under simulated load, 6. Gates, Tasks: M9-07 load cap hysteresis; never starve dispatch (#89)

### Community 426 - "ADDED Requirements"
Cohesion: 0.09
Nodes (21): ADDED Requirements, Requirement: Free claims in recipes are evidence-bound, Requirement: Recipe apply requires a live plan and confirms overlay separately, Requirement: Recipe plan is a pure dry run against this machine, Requirement: Recipes import and export without secrets, Requirement: Starter recipes ship as validated versioned JSON, Scenario: Apply writes exactly the planned changes, Scenario: Bundled recipes load and list (+13 more)

### Community 427 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 428 - "install.ts"
Cohesion: 0.23
Nodes (14): 2. Pinned EGM clone and install (failing-first), configPluginsDir(), EGM_REPO_URL, egmCloneDir(), ensureEgmClone(), ensureTokenEconomizerClone(), INSTALL_TIMEOUT_MS, installAgentPlugin() (+6 more)

### Community 429 - "ADDED Requirements"
Cohesion: 0.11
Nodes (18): ADDED Requirements, MODIFIED Requirements, Requirement: Diffs shown in a viewer, Requirement: Licence (About) view, Requirement: Mermaid diagrams sandboxed, Requirement: Plugin approvals deferred to M7-02, Requirement: Skill approvals in the UI, Requirement: Task diff route over checkpoint state (+10 more)

### Community 430 - "recipe.ts"
Cohesion: 0.16
Nodes (17): fail(), OverlayListResponse, OverlayRowView, printPlan(), printRecipe(), printSummaries(), RecipeApiClient, RecipeCommandOptions (+9 more)

### Community 431 - "Decisions"
Cohesion: 0.08
Nodes (25): Context, D11. Events, D2. Injected ports (no shell, no network in tests), D4. Admission: connect and scope changes need `local`, D5. Auth methods recorded by name only, D6. `checkPush` gate (order is normative), D7. Push mechanics and failure behaviour, D8. Repository settings are never changed (+17 more)

### Community 432 - "Requirement: Configured gateway feeds route evidence to the controller"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Configured gateway feeds route evidence to the controller, Requirement: Gateway token is read only from an owner-only file, Scenario: Gateway alias with an ineligible member is ineligible, Scenario: Group-readable token file is refused, Scenario: No gateway configured makes no gateway request, Scenario: Token never appears in output, Scenario: Unreachable gateway leaves the alias unknown

### Community 433 - "Design: M8-05 runbook path fixes (GitHub #79)"
Cohesion: 0.15
Nodes (13): 0. Which requirement governs item 1, 1. `config set` JSON-array parsing (item 1a), 2. Reviewed-overlay-file evidence in the rebuild (item 1b), 3. Scheduler event de-duplication (item 2), 4. `logs` one-shot behaviour (item 3), 5. Tests (failing-first, node:test next to the code), Architect review (2026-12-10), Design: M8-05 runbook path fixes (GitHub #79) (+5 more)

### Community 434 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, Why

### Community 435 - "SecretStore"
Cohesion: 0.08
Nodes (22): ADR-041: Guided setup, key vault, roles designer and premium web and terminal UX, Consequences, Context, Decision, Reversal, Architect review (2026-12-11), D1. A SecretStore port with four backends; metadata stays in the store, D2. Metadata shape and fingerprint (+14 more)

### Community 436 - "Requirement: CI runs the gates on every change"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: CI runs the gates on every change, Requirement: Typecheck runs without breaking install-free tests, Scenario: A pull request runs the required gates, Scenario: A secret in the delta fails the secret scan without printing it, Scenario: Spec validation uses the pinned OpenSpec version, Scenario: Tests still run with no installed packages, Scenario: Typecheck is reported while the baseline is non-zero (+2 more)

### Community 437 - "egmreview.test.ts"
Cohesion: 0.12
Nodes (7): EGM_PINNED_COMMIT, NOW, PROOF, reviewerClaude, task, ADR-0042, EgmReviewFileSystem

### Community 438 - "2026-12-10-m3-08-release-0-3-wiring/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 439 - "cli/setup.test.ts"
Cohesion: 0.09
Nodes (19): AgentPluginInstallBody, AgentPluginOfferBody, AgentPluginsBody, DiscoveryPluginBody, DiscoveryReportBody, SETUP_USAGE, SetupApiClient, SetupCommandOptions (+11 more)

### Community 440 - "Requirement: Dispatch activates selected skills or refuses the attempt"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Dispatch activates selected skills or refuses the attempt, Scenario: Approved skills are present when the worker starts, Scenario: Task with no selected skills is unaffected, Scenario: Unapproved selected skill blocks launch

### Community 441 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Automatic succession uses merit ranking over eligible architects, Requirement: Leadership is configured through the controller by a human, Requirement: Leadership is opt-in per project, Scenario: Human sets named candidates, Scenario: Leader CLI without a controller, Scenario: Limit pause hands leadership to the ranked deputy, Scenario: No eligible architect records vacancy (+2 more)

### Community 442 - "vault/index.ts"
Cohesion: 0.13
Nodes (21): decryptWithPassphrase(), deriveKey(), encryptWithPassphrase(), fingerprintOf(), ADR-0041, AddVaultKeyInput, createVaultService(), requireSecret() (+13 more)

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

### Community 447 - "ADDED Requirements"
Cohesion: 0.06
Nodes (30): ADDED Requirements, MODIFIED Requirements, Requirement: Agent plugin offers disclose changes and install only after consent, Requirement: First-run banner points to the wizard when no usable provider exists, Requirement: Guided setup wizard walks a new user to a working setup, Requirement: Providers hub combines discovery and overlay with health and tests, Requirement: Setup surfaces render explicit states at every width and theme, Requirement: Views cover control surface (+22 more)

### Community 448 - "ADR-029 — Source layout: two-package npm workspace"
Cohesion: 0.33
Nodes (6): ADR-029 — Source layout: two-package npm workspace, Alternatives, Consequences, Context, Decision, Reversal

### Community 449 - "Requirement: Tasks run browser checks through the controller with evidence"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Tasks run browser checks through the controller with evidence, Scenario: Check is scoped to the calling task, Scenario: No engine installed records unsupported evidence

### Community 450 - "OpenCode compatibility probe — OpenSpec + Graphify (2026-12-11)"
Cohesion: 0.15
Nodes (12): 1. OpenSpec, 2. Graphify, 3. AGENTS.md graphify section, 4. Collisions (duplicate skill folder names across roots), Class A — intentional per-platform OpenSpec copies (6 names × 3 project roots), Class B — global symlink mirrors (25 names: `~/.claude/skills` → `~/.agents/skills`), Class C — broken symlinks (10 names, both global roots), No collision (+4 more)

### Community 451 - "Requirement: Owner adds a skill through the controller"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Owner adds a skill through the controller, Scenario: Non-human principal cannot add a skill, Scenario: Owner adds a local skill folder

### Community 452 - "mcp/knowledge-search.test.ts"
Cohesion: 0.15
Nodes (12): capabilityBuffer(), createAttemptSocketServer(), handleRequest(), freeCandidate(), listenSocket(), makeSession(), makeWorld(), RpcResponse (+4 more)

### Community 453 - "Requirement: Presets set ordinary, overridable defaults only"
Cohesion: 0.13
Nodes (14): MODIFIED Requirements, Requirement: Learning layer is off by default except under the student preset, Requirement: Presets set ordinary, overridable defaults only, Requirement: Project files cannot widen spend through a preset, Scenario: A preset value stays individually overridable, Scenario: Default is off outside the student preset, Scenario: Layer can be turned on without the student preset, Scenario: No feature is hidden by a preset (+6 more)

### Community 454 - "Design"
Cohesion: 0.22
Nodes (8): Alternatives considered, Architect review (2026-12-10), Context, Decisions, Design, Goals / Non-Goals, Local evidence (this worktree, Linux x64), Open questions

### Community 455 - "Requirement: Quarantine landing"
Cohesion: 0.67
Nodes (3): Requirement: Quarantine landing, Scenario: New skill lands in quarantine, Scenario: Quarantined skill is not synchronised

### Community 456 - "LiveListing"
Cohesion: 0.17
Nodes (12): Design: M2-01 Provider catalogue, Failure states, Layers, Open questions settled here, Platform differences (ADR-023), Refresh (opt-in only, ADR-035), Store migration 4, Tasks: M2-01 Provider catalogue (+4 more)

### Community 457 - "Proposal: M6-06 SEA single-executable packaging"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal: M6-06 SEA single-executable packaging, Traceability, What Changes, Why

### Community 458 - "ref_react"
Cohesion: 0.05
Nodes (53): ADR-0042, BottomBar(), TokenEconomizerRow, numCell(), textCell(), TokenEconomizerPanel(), ContrastKind, contrastRatio() (+45 more)

### Community 459 - "ADDED Requirements"
Cohesion: 0.07
Nodes (28): ADDED Requirements, MODIFIED Requirements, Requirement: Accessibility baseline, Requirement: Command palette, Requirement: Dashboard with fixtures and live detection, Requirement: Design-token system with checked contrast, Requirement: Motion respects reduced-motion, Requirement: Premium shell chrome (+20 more)

### Community 460 - "candidates.test.ts"
Cohesion: 0.05
Nodes (37): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+29 more)

### Community 461 - "2026-12-10-m1-02-ci-typecheck/proposal.md"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Traceability, What Changes, Why

### Community 462 - "detectDeviceProfile"
Cohesion: 0.36
Nodes (7): sampleMachine(), detectDeviceProfile(), mbReading(), measured(), unknownReading(), createLiveProbe(), detectLiveDeviceProfile()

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
Cohesion: 0.12
Nodes (16): Adapter ownership and pinning, Context, Decisions, Design: Worker execution and sandbox, Doctor checks, Environment construction, Exit-reason to lifecycle mapping, Goals / Non-Goals (+8 more)

### Community 470 - "Requirement: Quota view shows only known quota with its source"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Quota view shows only known quota with its source, Scenario: Limit-paused account shows its reset, Scenario: No reader means unknown, not a guess, Scenario: Quota view is read-only, Scenario: Reader figure is shown with source and time

### Community 471 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review (2026-12-10), Context, D1. TypeScript 7.0.2 exact, plus `@types/node` 24.19.4, D2. `typecheck` is a thin, install-tolerant script — and not part of `check`, D3. Baseline recorded, not fixed, D4. CI shape (`.github/workflows/ci.yml`), D5. Secret scan (`scripts/secret-scan.ts`, zero dependencies), D6. Licence gate wiring and deferral (+5 more)

### Community 472 - "Decisions"
Cohesion: 0.13
Nodes (13): 5. Serve: always dispatch (item 1), 1. Detection seams stay inside discovery, 4. Serve wiring, 5. CLI, 6. Sandbox binds (execution only; sandbox module unchanged), 7. Tests (install-free), Architect review (2026-12-11), Context and constraints (+5 more)

### Community 473 - "cli/roles.ts"
Cohesion: 0.20
Nodes (13): assignmentFor(), fail(), isProviderModel(), isRoleId(), printConfig(), printPreview(), RolesApiClient, RolesCommandOptions (+5 more)

### Community 474 - "Decisions"
Cohesion: 0.11
Nodes (18): Architect review (2026-12-10), CI job `sandbox-os`, Context, Decisions, Design: M6-05 macOS and Windows sandbox backends and OS CI, Doctor lines (sandbox lines only), Goals / Non-Goals, macOS L0 (+10 more)

### Community 475 - "Design"
Cohesion: 0.14
Nodes (13): Context, Decisions, Design, Goals / Non-Goals, JSON-RPC envelope, Manifest, Migration Plan, Open questions (+5 more)

### Community 477 - "createDiscoveryService"
Cohesion: 0.17
Nodes (19): createDiscoveryService(), authArtifactPaths(), probeAgent(), probeGateway(), probeLmStudio(), probeModels(), probeOllama(), probeVersion() (+11 more)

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

### Community 483 - "Design — M5-02 web UI views"
Cohesion: 0.17
Nodes (8): Architect review (2026-12-10), Decisions, Dependencies, Design — M5-02 web UI views, Living-spec scenarios: covered here or deferred, M5-01 coverage inventory (verified against source), SaveCheckpointInput, StoredCheckpoint

### Community 485 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 486 - "agentplugins/index.ts"
Cohesion: 0.13
Nodes (20): 3. Concurrent `te status` report (`agentplugins/report.ts`), ADR-0042, InstallDeps, tokenEconomizerCloneDir(), asRecord(), createTokenEconomizerReporter(), fetchRow(), finiteNumber() (+12 more)

### Community 487 - "Proposal: M1-15 TypeScript typecheck to zero"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M1-15 TypeScript typecheck to zero (+3 more)

### Community 488 - "Proposal: M6-03 third-party transparency completion"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-03 third-party transparency completion (+3 more)

### Community 489 - "Requirement: maxWorkers caps parallel workers"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: maxWorkers caps parallel workers, Scenario: Default cap, Scenario: Repository file cannot raise the cap

### Community 490 - "Design: M9-07 load cap hysteresis; never starve dispatch"
Cohesion: 0.11
Nodes (19): Architect review (2026-12-10), Decisions, 0. Evidence and root cause, 1. The tracker (`device/load-cap.ts`), 2. The recommendation (`device/recommend.ts`), 4. Event rule (M8-05), 5. Tests (failing-first), 6. Platform notes (+11 more)

### Community 491 - "Proposal: M7-04 specialist integrations"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04 specialist integrations, Traceability, What Changes, Why

### Community 492 - "Proposal: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04b specialist tools on the per-attempt MCP server, Traceability, What Changes, Why

### Community 493 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.29
Nodes (6): ADDED Requirements, repository-build Specification, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Scenario: CI smoke-tests the SEA and uploads nothing, Scenario: SEA builds and its smoke test passes, Scenario: Unsupported platform falls back to npm

### Community 494 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 496 - "Design: M6-04 learning support (student preset)"
Cohesion: 0.18
Nodes (10): 2. The `learning/` module (ADR-017, ADR-021, ADR-025, ADR-029), 4. Serve wiring (ADR-017), 5. CLI (ADR-017, ADR-020), Architect review (2026-12-10), Context, Decisions, Deferrals, Design: M6-04 learning support (student preset) (+2 more)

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

### Community 501 - "sanitize"
Cohesion: 0.11
Nodes (28): 10. TUI connected state (item 6), appendEvents(), attemptOwnerFor(), capacityNoteFromPayload(), capacityPair(), detailColumnRows(), detailTaskFor(), flowLine() (+20 more)

### Community 502 - "tui.ts"
Cohesion: 0.10
Nodes (23): eventProjectId(), formatPlainLine(), listProjectIds(), loadAllProjectTasks(), loadProjectTasks(), ProjectRowBody, readTaskLogLines(), runTuiCommand() (+15 more)

### Community 503 - "config.ts"
Cohesion: 0.26
Nodes (13): ConfigCommandOptions, configErrorExit(), formatValue(), isForbiddenKey(), loadForRead(), projectFile(), projectRoot(), runConfigCommand() (+5 more)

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

### Community 508 - "🟡 Major"
Cohesion: 0.09
Nodes (22): A1. Close the sandbox escape through `~/.tokeneconomizer/bin/te`, A2. Add a short "Alternatives Considered" section, A3. Add a short "Risks & Mitigations" section, B10. Add a short Goals list, B1. State the effective mount mode at each sandbox level, B2. Make the install keep propose-only even when a step fails, B3. Put a timeout on every subprocess and justify the cache, B4. Specify the pinned clone's lifecycle and make it the only source of `te` (+14 more)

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

### Community 517 - "Requirement: Plugin install requires consent and a human principal"
Cohesion: 0.09
Nodes (22): agent-plugins Specification, Purpose, Requirement: Agent plugin catalogue lists exact install effects, Requirement: Plugin install requires consent and a human principal, Requirement: Sandbox binds TokenEconomizer paths only when present, Requirement: TokenEconomizer report reads the plugin's own measurements, Requirements, Scenario: A failing install step stops and reports (+14 more)

### Community 518 - "VaultKey"
Cohesion: 0.11
Nodes (17): Capabilities, Modified Capabilities, New Capabilities, Out of Scope, Owner approval, Proposal: M9-02 key vault (GitHub #84), Traceability, What Changes (+9 more)

### Community 519 - "Requirement: Accessibility baseline in initial views"
Cohesion: 0.67
Nodes (3): Requirement: Accessibility baseline in initial views, Scenario: Landmarks and labels present, Scenario: Stream summary announced without focus theft

### Community 520 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 521 - "Requirement: Approvals view with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approvals view with scope gate, Scenario: No approve control without scope, Scenario: Scoped approval confirms before mutating

### Community 522 - "Requirement: Built assets served only when present"
Cohesion: 0.67
Nodes (3): Requirement: Built assets served only when present, Scenario: Built UI loads at the origin, Scenario: No build, no change

### Community 523 - "release.test.ts"
Cohesion: 0.15
Nodes (8): LicenceException, loadExceptions(), parseExceptions(), BUNDLED, LOCK, RELEASE_TS, ADR-0028, WEB_BUNDLED_PACKAGES_REL_PATH

### Community 524 - "load-cap.ts"
Cohesion: 0.18
Nodes (10): What Changes, 2. Hysteresis tracker (device), createLoadCapTracker(), DEFAULT_LOAD_CAP_WINDOW_MS, DEFAULT_LOAD_HIGH_PER_CPU, DEFAULT_LOAD_LOW_PER_CPU, LoadCapOptions, LoadCapReading (+2 more)

### Community 525 - "frameRows"
Cohesion: 0.14
Nodes (21): CORRECTION 2 captures (2026-12-11), CORRECTION 3 captures (2026-12-11, 160x42), M9-06 TUI evidence: real tmux captures (CORRECTION 1 + addendum, CORRECTION 2, CORRECTION 3), Notes, What the captures prove, charWidth(), connectionPillSegs(), detailTimeline() (+13 more)

### Community 526 - "Requirement: Live logs virtualised over SSE"
Cohesion: 0.67
Nodes (3): Requirement: Live logs virtualised over SSE, Scenario: Large history renders a bounded window, Scenario: Live tail does not yank scroll position

### Community 527 - "Requirement: Markdown rendered with HTML disabled"
Cohesion: 0.67
Nodes (3): Requirement: Markdown rendered with HTML disabled, Scenario: Ordinary Markdown still reads well, Scenario: Script in Markdown is inert

### Community 528 - "remote_gate.mjs"
Cohesion: 0.21
Nodes (10): clock, controller(), admit(), ADR-0027, now(), results, sha(), D3. Writer and files; paths passed in (ADR-033, ADR-032) (+2 more)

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

### Community 534 - "Requirement: Plugin install requires consent and a human principal"
Cohesion: 0.10
Nodes (20): ADDED Requirements, agent-plugins Specification, Purpose, Requirement: Agent plugin catalogue lists exact install effects, Requirement: Plugin install requires consent and a human principal, Requirement: Sandbox binds TokenEconomizer paths only when present, Requirement: TokenEconomizer report reads the plugin's own measurements, Scenario: A failing install step stops and reports (+12 more)

### Community 535 - "Requirement: Views cover control surface"
Cohesion: 0.40
Nodes (5): Requirement: Views cover control surface, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data, Scenario: Placeholder section renders contract fixture, Scenario: Setup wizard and providers hub load their data

### Community 536 - "Requirement: Virtualised logs"
Cohesion: 0.67
Nodes (3): Requirement: Virtualised logs, Scenario: 100k-line log stays responsive, Scenario: Live tail appends without losing position

### Community 537 - "Requirements"
Cohesion: 0.15
Nodes (12): Purpose, Requirement: Bundled task template catalogue, Requirement: Read API for task templates, Requirement: Template fill into draft fields, Requirements, Scenario: Admitted read lists templates, Scenario: Catalogue lists the four starter templates, Scenario: CLI override wins over scaffold (+4 more)

### Community 538 - "load_lease"
Cohesion: 0.19
Nodes (8): _lease_lock(), lease_path(), load_lease(), _load_lease_locked(), _mutate_lease(), save_lease(), _save_lease_unlocked(), LeaseFileAndCli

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

### Community 543 - "Requirement: Setup discovery and dashboard endpoints"
Cohesion: 0.22
Nodes (8): ADDED Requirements, client-api Specification, Requirement: Setup discovery and dashboard endpoints, Scenario: Dashboard read returns the summary shape, Scenario: Discovery read returns the cached report, Scenario: Provider test delegates and validates its body, Scenario: Refresh is local-only and rescans, Scenario: Unwired seam answers 501

### Community 544 - "Remote access (owner)"
Cohesion: 0.33
Nodes (6): 1. SSH same-port forward (no DevWeft configuration), 2. Private mesh VPN + restricted HTTPS proxy (remote mode), Pairing a remote device, Remote access (owner), Status and revocation, What a remote session can and cannot do

### Community 545 - "checkLicences"
Cohesion: 0.14
Nodes (11): Licence exceptions (ADR-028), Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why, 1. Gate (+3 more)

### Community 546 - "Development skill inventory"
Cohesion: 0.20
Nodes (10): Approved for use, Codex / Cursor notes, Collision rules, Development skill inventory, Gaps (M1+ candidates from ECC — still intake-gated), Mandatory selection and reporting, Named candidates (not approved for routine task use), Plugins: TokenEconomizer and EGM (why Unified CLI shows disabled) (+2 more)

### Community 547 - "Requirement: CLI subcommands"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: `serve` starts the controller and API, Scenario: Task commands delegate to the task capability, Scenario: `ui` opens the local web UI

### Community 548 - "Requirement: Serve supervises the process adapter"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: Execution backend is selected by config with process as default, Requirement: Serve supervises the process adapter, Scenario: Configured agent-manager backend is opt-in, Scenario: Default backend is process, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Project added after startup dispatches without restart (+2 more)

### Community 549 - "onboard.ts"
Cohesion: 0.15
Nodes (11): CHOICES, CREDENTIAL_FLAGS, OnboardApiClient, OnboardCommandOptions, OnboardView, SOURCES, ADR-0017, ADR-0018 (+3 more)

### Community 550 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.18
Nodes (10): Purpose, Requirement: A blocked role chain emits one no-eligible-candidate event naming the role, Requirement: Roles configuration assigns each role a chain and rules, Requirements, roles Specification, Scenario: Blocked coder chain emits once, Scenario: Changed chain reasons emit a fresh event, Scenario: Default config reproduces today's behaviour (+2 more)

### Community 551 - "plugin.ts"
Cohesion: 0.15
Nodes (11): PluginApiClient, PluginApproval, PluginCommandOptions, PluginRevocation, PluginSummary, SUBCOMMANDS, ADR-0017, ADR-0018 (+3 more)

### Community 552 - "Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)"
Cohesion: 0.13
Nodes (13): 3. API seams (routes only), 1. Specification, 3. Agent plugins module (failing-first), 4. API routes (failing-first), 5. Serve wiring, 6. CLI (failing-first), 7. Sandbox binds and doctor (failing-first), 8. Gates and real-machine evidence (+5 more)

### Community 553 - "Proposal: M8-03 plugin approvals in the web UI (#75)"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-03 plugin approvals in the web UI (#75), Traceability, What Changes, Why

### Community 554 - "serve-plugins.test.ts"
Cohesion: 0.18
Nodes (10): Fixture, landInspectedPlugin(), makePluginFolder(), PluginFixtureOpts, Resp, setup(), stubHost(), ADR-0018 (+2 more)

### Community 555 - "Requirement: Three-layer catalogue"
Cohesion: 0.22
Nodes (8): MODIFIED Requirements, provider-catalogue Specification, Requirement: Three-layer catalogue, Scenario: Only listed models can be chosen, Scenario: Snapshot bundled with release, Scenario: Snapshot loaded from the owner-supplied file, Scenario: Startup rebuild reads reviewed file evidence when stored layers are empty, Scenario: Until the overlay is verified only local and explicitly approved models are eligible

### Community 556 - "test-connection.test.ts"
Cohesion: 0.18
Nodes (7): createLoopbackHttpProbe(), getJson(), createConnectionTester(), BASE_PORTS, FakeHttp, getJson(), ADR-0041

### Community 557 - "Decisions"
Cohesion: 0.25
Nodes (8): Alternatives considered, Decisions, Engine-capability matrix, Evidence storage and verification, Loopback binding and install consent, Per-task isolation and origin allowlist, Platform differences (ADR-023), Routing rule (decision table)

### Community 558 - "createSocketForwarder"
Cohesion: 0.31
Nodes (12): attemptSocketPath(), createSocketForwarder(), ensureSocket(), fail(), fetchListing(), handleLine(), settleListing(), toolResult() (+4 more)

### Community 559 - "landSkill"
Cohesion: 0.06
Nodes (45): Context, Decisions, Design: M3-03 skill intake core, Goals / Non-Goals, Migration Plan, Risks / Trade-offs, Scenario coverage, Out of scope (+37 more)

### Community 560 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.18
Nodes (11): Requirement: Exit reasons map to task-lifecycle events, Scenario: Checkpointed stop exits cleanly, Scenario: Clean task_complete exit queues review, Scenario: Killed by operator stop is worker loss, Scenario: Killed exits carry the stop reason, Scenario: Killed on controller shutdown reconciles on restart, Scenario: Killed on lease expiry is worker loss, Scenario: Killed with limit-pause stop reason frees the lease without consuming a retry (+3 more)

### Community 561 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, provider-catalogue Specification, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Missing catalogue CLI failure explains how to obtain one, Scenario: Refresh failure keeps serving the previous snapshot

### Community 562 - "Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox)"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox), Traceability, What Changes

### Community 563 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Bundled task template catalogue, Requirement: Read API for task templates, Requirement: Template fill into draft fields, Scenario: Admitted read lists templates, Scenario: Catalogue lists the four starter templates, Scenario: CLI override wins over scaffold, Scenario: Fill then create writes one draft (+2 more)

### Community 564 - "test/api.test.ts"
Cohesion: 0.50
Nodes (4): stubFetch(), StubResponse, ADR-0041, withFetch()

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

### Community 576 - "Design: M9-04 Roles designer backend (GitHub #86)"
Cohesion: 0.18
Nodes (10): Architect review (2026-12-11), D2. Pure preview: chain rules compose outside `eligible()`, D4. Wiring: coder selection, architect chain, reviewer recorded, D6. Blocking event (once per change), Decisions, Design: M9-04 Roles designer backend (GitHub #86), Open questions: none, Platform notes (+2 more)

### Community 577 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 578 - "Architect handover record"
Cohesion: 0.12
Nodes (16): 2026-12-10 — core rule, failover live, waves 4–5 integrated, 2026-12-10 — wave 8 and the end-to-end test, 2026-12-11 — Continuous mandate + skill enforcement (epoch 5), 2026-12-11 — epoch 4 review claim, 2026-12-11 — M10-02/03/04 integrated (epoch 5), 2026-12-11 — M11-02 a11y merged (#99), 2026-12-11 — M11-04 task templates proposed (#101), 2026-12-11 — Skill compatibility and usage enforcement (epoch 5) (+8 more)

### Community 579 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.18
Nodes (11): Requirement: Exit reasons map to task-lifecycle events, Scenario: Checkpointed stop exits cleanly, Scenario: Clean task_complete exit queues review, Scenario: Killed by operator stop is worker loss, Scenario: Killed exits carry the stop reason, Scenario: Killed on controller shutdown reconciles on restart, Scenario: Killed on lease expiry is worker loss, Scenario: Killed with limit-pause stop reason frees the lease without consuming a retry (+3 more)

### Community 580 - "Majors"
Cohesion: 0.11
Nodes (17): Blockers, C-B1. The Alternatives Rule is not met (D-B1, S-1), C-B2. There is no Risks & Mitigations section (D-B2, S-2), C-B3. A sandboxed agent can rewrite a binary the host runs (D-B3), C-M10. The claim that TE cuts cost has no evidence (Y-M1), C-M1. The sandbox rules for L2 contradict each other (D-M1, Y-M3, S-2), C-M2. EGM is installed from an unpinned source (D-M2, Y-M4), C-M3. A partial install has no rollback, and propose-only can be lost (D-M3) (+9 more)

### Community 581 - "Tasks: Lint gate with oxlint (M1-16)"
Cohesion: 0.50
Nodes (3): Approval and dependencies, Implementation and evidence, Tasks: Lint gate with oxlint (M1-16)

### Community 582 - "Requirement: CLI subcommands"
Cohesion: 0.12
Nodes (16): cli Specification, MODIFIED Requirements, Requirement: CLI exit codes, Requirement: CLI subcommands, Scenario: Controller unreachable exits 4, Scenario: Generic failure exits 1, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts (+8 more)

### Community 583 - "app.test.ts"
Cohesion: 0.08
Nodes (15): Harness, MC_TASKS, renderTui, ADR-0020, TWO_PROJECT_TASKS, TuiApprover, TuiEventSource, TuiTaskSource (+7 more)

### Community 584 - "ADDED Requirements"
Cohesion: 0.11
Nodes (17): ADDED Requirements, egm-review Specification, Purpose, Requirement: Consolidated report counts are parsed tolerantly, Requirement: EGM review runs headless in a fresh folder through the sandbox, Requirement: Review lifecycle is visible through events and status surfaces, Requirement: Review triggering is human-gated or role-configured, blockers hold for acknowledgement, Scenario: Blockers hold the task until resume (+9 more)

### Community 585 - "Requirements"
Cohesion: 0.11
Nodes (17): egm-review Specification, Purpose, Requirement: Consolidated report counts are parsed tolerantly, Requirement: EGM review runs headless in a fresh folder through the sandbox, Requirement: Review lifecycle is visible through events and status surfaces, Requirement: Review triggering is human-gated or role-configured, blockers hold for acknowledgement, Requirements, Scenario: Blockers hold the task until resume (+9 more)

### Community 586 - "Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only, Scenario: Agent installed under home starts at L1, Scenario: Agent writable set is the declared folders only, Scenario: L2 never exposes agent folders

### Community 587 - "Requirement: UI session bootstrap"
Cohesion: 0.33
Nodes (6): Requirement: UI session bootstrap, Scenario: Bootstrap mint requires local admission, Scenario: One-time token exchanged for cookie, Scenario: Reused one-time token refused, Scenario: Spent bootstrap link shows a guidance page, Scenario: UI session survives controller restart

### Community 588 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: A blocked role chain emits one no-eligible-candidate event naming the role, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, Scenario: Blocked coder chain emits once, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling, Scenario: Changed chain reasons emit a fresh event, Scenario: Default config reproduces today's behaviour (+7 more)

### Community 589 - "Part A: Zoom Out (egm-zoom-out)"
Cohesion: 0.12
Nodes (16): IC-F1. Major: a writable state bind exposes a binary that runs on the host, IC-F2. Major: sealed L2 silently disables TE, IC-F3. Major: a non-atomic install can leave TE running without propose-only, IC-F4. Nit: on failure the report disappears and looks like "not installed", Part A: Zoom Out (egm-zoom-out), Part B: Inventive Catalyst (egm-inventive-catalyst, Mode: REVIEW), Stage 5: Initial Zoom Out Review, ZO-F1. Major: the design cannot be judged on its own text (+8 more)

### Community 590 - "agentplugins.test.ts"
Cohesion: 0.14
Nodes (15): CLONE_DIR, EGM_CLONE_DIR, fakeFs(), human, ok(), run(), scriptedRunner(), service() (+7 more)

### Community 591 - "cli/overlay.ts"
Cohesion: 0.24
Nodes (9): ACCESS_CLASSES, isProviderModel(), OverlayApiClient, OverlayCommandOptions, OverlayEntryResponse, parseCost(), runOverlayCommand(), ADR-0041 (+1 more)

### Community 592 - "Requirement: Plugin approvals in the UI"
Cohesion: 0.33
Nodes (6): Requirement: Plugin approvals in the UI, Scenario: Approve-only session sees plugins read-only, Scenario: Plugin detail shows declared capabilities and findings, Scenario: Rapid repeated confirmation sends one request, Scenario: Scoped plugin approval confirms before mutating, Scenario: Unscoped plugin approval sends nothing

### Community 593 - "serve-device.test.ts"
Cohesion: 0.20
Nodes (4): Fixture, freeWorker(), setup(), ADR-0029

### Community 594 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.20
Nodes (10): Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Confirmed write stores the entry owner-only and the controller reloads it, Scenario: Entry without review evidence is refused, Scenario: Gateway route needs M2 route evidence, Scenario: Missing cost stays unknown, Scenario: Owner-only reviewed entry makes an allowed runner eligible, Scenario: Reviewed file evidence fills missing stored evidence without a catalogue snapshot, Scenario: Stored evidence wins over reviewed file evidence (+2 more)

### Community 595 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.12
Nodes (15): MODIFIED Requirements, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, roles Specification, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling, Scenario: Default config reproduces today's behaviour, Scenario: Disabled role reports no active model, Scenario: Eligible primary wins (+7 more)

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

### Community 600 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.12
Nodes (15): ADDED Requirements, MODIFIED Requirements, Requirement: Overlay writes reuse the loader rules atomically, Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Confirmed write stores the entry owner-only and the controller reloads it, Scenario: Entry without review evidence is refused, Scenario: Gateway route needs M2 route evidence, Scenario: Malformed entry is refused without touching the file (+7 more)

### Community 601 - "Requirement: Plugin install requires consent and a human principal"
Cohesion: 0.13
Nodes (14): agent-plugins Specification, MODIFIED Requirements, Requirement: Plugin install requires consent and a human principal, Requirement: TokenEconomizer report reads the plugin's own measurements, Scenario: A failing install step stops and reports, Scenario: Claude Code install runs the exact argv sequence, Scenario: EGM installs from the pinned local clone, re-checked every install, Scenario: Failure omits the row, never the dashboard (+6 more)

### Community 602 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 603 - "Major"
Cohesion: 0.14
Nodes (13): Blocker, Disposition of earlier findings, Major, Nit, Stage 8: Intermediate Zoom Out Review, ZO8-B1. Sandbox escape through a writable host binary (raised from Stage 5 Major), ZO8-M1. Three competing sandbox fixes: choose the smallest, ZO8-M2. Configure TE before activating the plugin, instead of adding partial-install states (+5 more)

### Community 604 - "Decisions"
Cohesion: 0.20
Nodes (9): Decisions, Design: Device profile and local model fit, Detection sources per OS (proposal for M1 verification), Fit formula, Goals / Non-Goals, Install consent, Open questions, Risks / Trade-offs (+1 more)

### Community 605 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 606 - "leader.ts"
Cohesion: 0.24
Nodes (8): fail(), LeaderApiClient, LeaderCommandOptions, LeadershipView, printView(), runLeaderCommand(), ADR-0017, ADR-0018

### Community 607 - "Requirement: CLI bearer token"
Cohesion: 0.50
Nodes (4): Requirement: CLI bearer token, Scenario: Correct bearer token admitted as cli principal, Scenario: Missing bearer token refused, Scenario: Wrong bearer token refused

### Community 608 - "Decisions"
Cohesion: 0.15
Nodes (12): Anti-flap hold time (Config), Context, Decisions, Design, Goals / Non-Goals, Handover sequence, Leadership lease storage and fencing, Open Questions (+4 more)

### Community 609 - "Requirement: Accessibility baseline"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Accessibility baseline, Scenario: Keyboard-only task approval path, Scenario: Landmarks and labels present, Scenario: Premium shell audit evidence, Scenario: Stream announced without focus theft

### Community 610 - "logs.ts"
Cohesion: 0.33
Nodes (9): controllerLogPath(), LogRecord, LogsOptions, parseLine(), readHistory(), renderRecord(), runLogs(), taskLogFiles() (+1 more)

### Community 611 - "createProcessExecutionBackend"
Cohesion: 0.08
Nodes (27): D1. Port shape (`execution/index.ts`), D2. Start sequence and the lease gate, 1. Tests first, 2. Implementation, 3. Verification, Out of scope (later tasks), Architect review (2026-12-10), Context (+19 more)

### Community 612 - "DevWeft — session handover"
Cohesion: 0.20
Nodes (10): 1. Project identity and authority, 2. Product vision and confirmed scope, 3. Non-negotiable execution behaviour, 4. Why this matters — lessons from prior tooling, 5. Shared capabilities and skills, 6. Approved foundation strategy and source findings, 7. Read these documents in order, 8. Exact next conversation task (+2 more)

### Community 613 - "Requirement: Project registry rows are stored"
Cohesion: 0.50
Nodes (4): Requirement: Project registry rows are stored, Scenario: Duplicate project id is refused, Scenario: Project row is added and read back, Scenario: Removed project is gone

### Community 614 - "Release 0.2 runbook (owner)"
Cohesion: 0.22
Nodes (8): Common setup, Gate commands (run from the repository root), Publishing (owner only), Release 0.2 runbook (owner), Scenario 1 — architect plans tasks; two independent workers commit, Scenario 2 — architect quota exhaustion transfers leadership, Scenario 3 — interrupted worker resumes without losing work, Scenario 4 — free-only single-model setup, sequentially, no paid calls

### Community 615 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Audit, 2. Fixes, 3. Validation, Tasks, Workflow follow-up

### Community 616 - "Requirement: Account state gates eligibility"
Cohesion: 0.33
Nodes (6): Requirement: Account state gates eligibility, Scenario: Absent account produces no account reason, Scenario: Expired pause is eligible, Scenario: Limit-paused account is excluded, Scenario: Signed-out account is excluded, Scenario: Stored pause joins into the candidate unchanged

### Community 617 - "Requirement: Controller candidates are built from stored evidence and ranked"
Cohesion: 0.33
Nodes (6): Requirement: Controller candidates are built from stored evidence and ranked, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart, Scenario: Limit pause from the accounts store applies, Scenario: Missing listing keeps the candidate ineligible, Scenario: Reviewed file evidence makes the documented owner path eligible

### Community 618 - "Requirement: Spend policy gates price classes; unknown under budget needs approval"
Cohesion: 0.33
Nodes (6): Requirement: Spend policy gates price classes; unknown under budget needs approval, Scenario: Paid model excluded under free-only, Scenario: Paid model under budget gets no spend reason, Scenario: Unknown-price model allowed under budget with approval, Scenario: Unknown-price model excluded under budget without approval, Scenario: Unknown-price model excluded under free-only

### Community 619 - ".knowledgeIndex"
Cohesion: 0.31
Nodes (3): Ownership: one controller-owned index, 1. Controller ownership (serve), Tasks: M6-04 learning support (student preset)

### Community 620 - "Tasks: M7-02b plugin intake API routes, serve handlers, and CLI (part B)"
Cohesion: 0.40
Nodes (4): 1. Specification, 3. Checks, 4. Integration, Tasks: M7-02b plugin intake API routes, serve handlers, and CLI (part B)

### Community 621 - "Requirement: Capability fits the role"
Cohesion: 0.40
Nodes (5): Requirement: Capability fits the role, Scenario: Architect without tool calls is allowed, Scenario: Missing reasoning when required, Scenario: Small context is excluded, Scenario: Worker needs tool calls

### Community 622 - "Requirement: Import reads GitHub issues only with read-issues scope"
Cohesion: 0.67
Nodes (3): Requirement: Import reads GitHub issues only with read-issues scope, Scenario: Issue import refused without read scope, Scenario: Issues import as draft tasks with read scope

### Community 623 - "detect.test.ts"
Cohesion: 0.14
Nodes (7): KNOWN_ENV_KEYS, FakeHttp, makeService(), ADR-0041, ADR-0042, CommandResult, CommandRunner

### Community 624 - "Design: M3-06 test evidence store"
Cohesion: 0.22
Nodes (8): Alternatives considered, Design: M3-06 test evidence store, Goals / Non-Goals, Migration Plan, Open Questions, Platform differences (ADR-023), Risks / Trade-offs, Scenario map (spec → test)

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

### Community 630 - "EGM + TokenEconomizer compatibility probe (2026-12-11)"
Cohesion: 0.22
Nodes (8): Compatibility verdict, Disable mechanisms checked, EGM has no hooks (confirmed), EGM + TokenEconomizer compatibility probe (2026-12-11), Enable recommendation summary, Hook overlap analysis (event names only), TokenEconomizer install state (confirmed), Why they appear disabled in Unified CLI (`grok inspect`)

### Community 631 - "Tasks: M9-06 terminal mission control"
Cohesion: 0.12
Nodes (23): Architect review (2026-12-11), Architectural deltas, Architectural seam, Data contracts, Deliberate follow-ons, Design (M9-06 terminal mission control, #87), Tasks: M9-06 terminal mission control, TuiMachineSource (+15 more)

### Community 632 - "learning/index.ts"
Cohesion: 0.10
Nodes (31): ChecklistStep, DebugChecklist, debugChecklistFor(), GENERIC_STEPS, GIT_AIDS, GitAction, GitAid, gitAidsFor() (+23 more)

### Community 633 - "Requirement: Training on prompts requires per-project consent, asked once at setup"
Cohesion: 0.40
Nodes (5): Requirement: Training on prompts requires per-project consent, asked once at setup, Scenario: Consent given makes the model eligible, Scenario: Consent is asked once at project setup, Scenario: Free tier without statement needs consent, Scenario: Overlay-stated training on an api-key provider needs consent

### Community 634 - "Tasks: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)"
Cohesion: 0.13
Nodes (16): 1. Specification, 2. Discovery module (failing-first), 3. Connection test (failing-first), 4. Config discovery ports, 5. API routes and dashboard, 6. CLI: setup detect, providers test, help fix, 7. Gates, 8. Correction 1 (architect review) (+8 more)

### Community 635 - "am_deliver"
Cohesion: 0.24
Nodes (7): 2026-12-11 — epoch 5: Cursor activation delivery fix, am_deliver(), am_send(), am_type(), needs_direct_type(), _send_lease_message(), DirectTypeDelivery

### Community 636 - "Requirement: The process adapter owns per-attempt logs and never kills work"
Cohesion: 0.25
Nodes (8): ADDED Requirements, Requirement: Agent CLI definitions are small and version-gated, Requirement: The process adapter owns per-attempt logs and never kills work, Scenario: Attempt number comes from the lease count, Scenario: OpenCode definition builds the headless run invocation, Scenario: Ordinary account variables are never registered as secrets, Scenario: Secret account variable values are redacted from output, Scenario: Version probe parses the reported version

### Community 637 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 638 - "Requirement: Agent plugin setup subcommands"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli Specification, Requirement: Agent plugin setup subcommands, Requirement: Status shows TokenEconomizer measurements when present, Scenario: Confirmed install prints the commands run, Scenario: Install asks before it dials, Scenario: Plugin subcommands with no controller are unreachable, Scenario: Plugins list renders the catalogue (+2 more)

### Community 639 - "Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help"
Cohesion: 0.11
Nodes (13): 2. Connection test (`test-connection.ts`), 5. Serve wiring (`cli/serve.ts`), 8. Per-command help fix, 9. Tests (failing-first, `node:test` next to code), Architect review (2026-12-11), Context and constraints, Correction 1 addendum (architect review, 2026-12-11), Correction 2 addendum (architect review, 2026-12-11) (+5 more)

### Community 640 - "Requirement: Status shows TokenEconomizer measurements when present"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli Specification, MODIFIED Requirements, Requirement: Status shows TokenEconomizer measurements when present, Requirement: Task egm-review subcommand runs through the loopback API, Scenario: EGM review prints the outcome, Scenario: EGM review subcommand with no controller is unreachable, Scenario: Status and task detail show the latest EGM review (+2 more)

### Community 641 - "Tasks: M10-02 EGM review step for the reviewer role (GitHub #93)"
Cohesion: 0.18
Nodes (10): 10. Correction 1: startup reconciliation of interrupted automatic review holds (wave 10), 1. Specification, 3. Look-alike-safe detection (failing-first), 4. Concurrent TE report (failing-first), 5. Reviewer role rule (failing-first), 6. EGM review runner (failing-first), 7. API + serve wiring: command, trigger, events, surfaces (failing-first), 8. CLI (failing-first) (+2 more)

### Community 642 - "Tasks: M8-05 runbook path fixes (GitHub #79)"
Cohesion: 0.25
Nodes (7): 1. Specification, 3. End-to-end runbook test (item 1c), 5. Scheduler event de-duplication (item 2), 6. `logs` one-shot exit (item 3), 7. Checks, 8. Integration, Tasks: M8-05 runbook path fixes (GitHub #79)

### Community 643 - "Requirement: New task flow with templates"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: New task dialog accessibility, Requirement: New task flow with templates, Scenario: Create refusal keeps the draft edits, Scenario: Escape closes without creating, Scenario: Successful create closes and lists the draft, Scenario: Template pick pre-fills the form

### Community 644 - "acl.test.ts"
Cohesion: 0.25
Nodes (4): ENV, OK, OWNER_ONLY, skipWin

### Community 645 - "RolesSeam"
Cohesion: 0.22
Nodes (8): D5. API and CLI, 1. Specification, 3. Wiring: coder selection, architect chain, blocking event (TDD), 4. API + CLI (TDD), 5. Gates, 6. Review, Tasks: M9-04 Roles designer backend (GitHub #86), RolesSeam

### Community 646 - "Proposal: M3-05 — Skill registry (#48)"
Cohesion: 0.29
Nodes (6): Out of scope, Owner approval, Proposal: M3-05 — Skill registry (#48), Scope, Traceability, What & why

### Community 647 - "Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap)"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap), Why

### Community 648 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 649 - "eligible.test.ts"
Cohesion: 0.11
Nodes (15): Impact, Out of scope, Owner approval required, What Changes, Why, freeToolEntry, has(), noCostEntry (+7 more)

### Community 650 - "Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit), Why

### Community 651 - "UX API contracts (ADR-041)"
Cohesion: 0.20
Nodes (9): Agent plugins (ADR-042), Dashboard, Discovery, Key vault, Provider connection test, Recipes, Reviewed overlay entries, Roles (+1 more)

### Community 652 - "Decisions"
Cohesion: 0.22
Nodes (8): 1. Pinned EGM clone mirrors the TE pin (`agentplugins/install.ts`), 4. Review runner (`egmreview/`), 8. Tests (install-free), Context and constraints, Decisions, Design: M10-02 EGM review step (ADR-042, ADR-036; GitHub #93), Platform notes, Risks

### Community 653 - "Proposal: M9-04 Roles designer backend (GitHub #86)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of Scope, Proposal: M9-04 Roles designer backend (GitHub #86), Traceability, What Changes (+1 more)

### Community 654 - "ServeHandler"
Cohesion: 0.06
Nodes (21): D4. CLI (`devweft account …`, ADR-020), Decisions, Where the evidence flows, 2. Rebuild evidence merge (item 1b), 6. Trigger, command, acknowledgement hold (`cli/serve.ts`), 3. Serve wiring (`cli/serve.ts`), TaskTemplatesSeam, architectCandidates() (+13 more)

### Community 655 - "Requirement: Load cap uses hysteresis and never starves dispatch"
Cohesion: 0.25
Nodes (7): ADDED Requirements, device-profile Specification, Requirement: Load cap uses hysteresis and never starves dispatch, Scenario: Oscillating load inside the window produces no cap change, Scenario: Sustained high load lowers the cap once, Scenario: Sustained low load raises the cap once, Scenario: The cap never falls below one running attempt

### Community 656 - "Requirement: CLI subcommands"
Cohesion: 0.25
Nodes (8): Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: `providers test` runs the connection test, Scenario: `serve` starts the controller and API, Scenario: `setup detect` prints the discovery report, Scenario: Task commands delegate to the task capability, Scenario: `ui` opens the local web UI

### Community 657 - "Requirement: API keys are accessed only through the settling keychain method"
Cohesion: 0.50
Nodes (4): Requirement: API keys are accessed only through the settling keychain method, Scenario: Fallback is warned, never silent, Scenario: Keychain access method is detected and reported, Scenario: No backend means no storage

### Community 658 - "Proposal: M6-02 — Local model fit (#53)"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Out of scope, Proposal: M6-02 — Local model fit (#53), Why

### Community 659 - "Requirement: Roles endpoints expose and validate the roles configuration"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Roles endpoints expose and validate the roles configuration, Scenario: Roles preview returns who would run now, Scenario: Roles read returns the effective configuration, Scenario: Roles write is human-gated and validated, Scenario: Unwired roles seam answers 501

### Community 660 - "Requirement: The roles key holds RolesConfig and tightens only"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: The roles key holds RolesConfig and tightens only, Scenario: Malformed roles values fail validation, Scenario: Project cannot loosen a role rule, Scenario: Project roles tighten a chain, Scenario: Project roles widening a chain is ignored and reported

### Community 661 - "Design"
Cohesion: 0.29
Nodes (6): Context, Decisions, Design, Goals / Non-Goals, Open questions, Risks / Trade-offs

### Community 662 - "Requirement: Overlay and recipe subcommands run through the loopback API"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Overlay and recipe subcommands run through the loopback API, Scenario: Human-readable plan prints one line per change (Correction 1), Scenario: Overlay add asks before it writes, Scenario: Overlay and recipe commands with no controller are unreachable, Scenario: Recipe apply plans then applies with the returned plan id

### Community 663 - "Requirement: Eligibility candidates are backed by provider evidence"
Cohesion: 0.50
Nodes (4): Requirement: Eligibility candidates are backed by provider evidence, Scenario: Configured model has missing evidence, Scenario: Gateway alias hides an unverified fallback, Scenario: Verified gateway members pass the same policy

### Community 664 - "ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product"
Cohesion: 0.33
Nodes (6): ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product, Alternatives considered, Consequences, Context, Decision, Reversal

### Community 665 - "createController"
Cohesion: 0.06
Nodes (43): D4. Expired leases: a store read, expiry judged by the store clock (ADR-017), Context, D10. Work continues without an architect, D1. One transition chokepoint; illegal edges refused with an event, no write, D3. Task contract validation and completion (settles archived Q2 slug detail), D5. Eligibility ctx, actors and caps, D6. Review queue recording — store-port gap, D7. Attempt accounting — store-port gap (+35 more)

### Community 666 - "cli/index.ts"
Cohesion: 0.07
Nodes (25): ADR-0020, 1. Tests first, 2. Implementation, 3. Verification, Out of scope (later tasks), CliResult, COMMAND_USAGE, EgmReviewSummary (+17 more)

### Community 667 - "Design"
Cohesion: 0.17
Nodes (11): Activation and deactivation sequence, Context, Decisions, Design, Goals / Non-Goals, Matching rule, Migration Plan, Open questions (+3 more)

### Community 668 - "Requirement: Live listing comes from the runner and the gateway"
Cohesion: 0.50
Nodes (4): Requirement: Live listing comes from the runner and the gateway, Scenario: Listing source failure lists nothing, Scenario: Reviewed overlay entry still counts as listed, Scenario: Runner model list marks models listed

### Community 669 - "Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry"
Cohesion: 0.50
Nodes (4): Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry, Scenario: Human-reviewed local overlay entry approves a model before upstream verification, Scenario: Provider without overlay entry is unverified, Scenario: Web-session access is never authorised

### Community 670 - "Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free"
Cohesion: 0.50
Nodes (4): Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free, Scenario: Local model with no price data is free, Scenario: Missing price classifies as unknown, not free, Scenario: Partial price classifies as unknown

### Community 671 - "Requirement: API keys are accessed only through the settling keychain method"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: API keys are accessed only through the settling keychain method, Scenario: Fallback is warned, never silent, Scenario: Keychain access method is detected and reported, Scenario: No backend means no storage

### Community 672 - "Requirement: A secret in the branch diff refuses completion with secret-detected"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: A secret in the branch diff refuses completion with secret-detected, Scenario: Clean diff completes normally, Scenario: Known key pattern in the diff blocks review, Scenario: Vault secret in the diff blocks review

### Community 673 - "Requirement: Per-agent plugin detection in discovery"
Cohesion: 0.22
Nodes (8): MODIFIED Requirements, Requirement: Per-agent plugin detection in discovery, Scenario: Claude Code plugins reported with enabled and version, Scenario: Codex without JSON list support reports null, scan intact, Scenario: One bad plugin probe never breaks the scan, Scenario: OpenCode TokenEconomizer detected by its plugin file, Scenario: Plugin from an unknown marketplace is a look-alike, not counted, setup-discovery Specification

### Community 674 - "Requirement: Roles subcommands manage the designer through the loopback API"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Roles subcommands manage the designer through the loopback API, Scenario: Roles set writes a chain through the API, Scenario: Roles show renders the configuration, Scenario: Roles with no controller is unreachable, never a store fallback

### Community 675 - "Requirement: The dispatcher chooses the worker model from the coder role chain"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: The dispatcher chooses the worker model from the coder role chain, Scenario: Blocked coder chain refuses the launch, Scenario: Coder chain primary is launched, Scenario: Empty coder chain keeps today's resolution

### Community 676 - "Requirement: Overlay entry and recipe endpoints expose the guided-setup contract"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Overlay entry and recipe endpoints expose the guided-setup contract, Scenario: Overlay write and recipe mutations are local-scope and human-gated, Scenario: Recipe reads are read-scope and list the bundled set, Scenario: Unknown recipe id is not found

### Community 677 - "Requirement: CLI exit codes"
Cohesion: 0.33
Nodes (6): Requirement: CLI exit codes, Scenario: Controller unreachable exits 4, Scenario: Generic failure exits 1, Scenario: Not admitted exits 3, Scenario: Per-command help prints only that command's usage, Scenario: Usage error exits 2

### Community 678 - "Requirement: `--json` machine output"
Cohesion: 0.33
Nodes (6): Requirement: `--json` machine output, Scenario: `config set` accepts a JSON array for an array key, Scenario: `--json` emits one object per line, Scenario: `--json` errors stay on stderr, Scenario: `--json` status shape is stable, Scenario: `version` reads the package version

### Community 679 - "Requirement: Line streaming and `logs -f` full history"
Cohesion: 0.33
Nodes (6): Requirement: Line streaming and `logs -f` full history, Scenario: `logs --events` without `-f` prints stored events and exits, Scenario: `logs -f` prints full history then follows, Scenario: `logs -f` resumes after controller restart, Scenario: `logs --task` without `-f` prints existing lines and exits, Scenario: Stream interruption is reported, not silent

### Community 680 - "Requirement: Setup discovery and dashboard endpoints"
Cohesion: 0.33
Nodes (6): Requirement: Setup discovery and dashboard endpoints, Scenario: Dashboard read returns the summary shape, Scenario: Discovery read returns the cached report, Scenario: Provider test delegates and validates its body, Scenario: Refresh is local-only and rescans, Scenario: Unwired seam answers 501

### Community 681 - "Tasks: M9-02 key vault (GitHub #84)"
Cohesion: 0.22
Nodes (8): 1. Specification, 2. Vault port and backends (TDD), 3. Metadata migration and vault service (TDD), 4. API routes (TDD), 5. Leak guard (TDD), 6. CLI (TDD), 7. Gates, Tasks: M9-02 key vault (GitHub #84)

### Community 682 - "2026-12-10-m5-03-tui/proposal.md"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why

### Community 683 - "Requirement: Recovery candidates are eligible models on a different provider"
Cohesion: 0.50
Nodes (4): Requirement: Recovery candidates are eligible models on a different provider, Scenario: No recovery candidates when all are ineligible or same provider, Scenario: Recovery allows another provider, Scenario: Recovery skips same-provider other account

### Community 684 - "Requirement: Sandbox-unavailable releases the lease and offers L0"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Sandbox-unavailable releases the lease and offers L0, Scenario: Sandbox unavailable releases the lease and offers L0, Scenario: Unavailable level handle carries the reason and no process, worker-execution Specification

### Community 685 - "2026-12-10-m2-06-leadership/proposal.md"
Cohesion: 0.40
Nodes (4): Out of scope and approval, Traceability, What changes, Why

### Community 686 - "Tasks: M1-06 Controller — task state machine and scheduler"
Cohesion: 0.33
Nodes (5): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-06 Controller — task state machine and scheduler

### Community 687 - "Requirement: Overlay and recipe subcommands run through the loopback API"
Cohesion: 0.40
Nodes (5): Requirement: Overlay and recipe subcommands run through the loopback API, Scenario: Human-readable plan prints one line per change (Correction 1), Scenario: Overlay add asks before it writes, Scenario: Overlay and recipe commands with no controller are unreachable, Scenario: Recipe apply plans then applies with the returned plan id

### Community 688 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 689 - "2026-12-09-m1-09-checkout/proposal.md"
Cohesion: 0.33
Nodes (5): Impact, Out of scope, Owner approval required, What Changes, Why

### Community 690 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability and spec coverage, 2. Contracts in design, 3. Validation, 4. Integration, Tasks

### Community 691 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability checks, 2. Acceptance-criteria checks (proposal criteria 1-6), 3. Validation and handover, Tasks, Workflow follow-up

### Community 692 - "Design"
Cohesion: 0.29
Nodes (6): Context, Decisions, Design, Goals / Non-Goals, Open questions, Risks / Trade-offs

### Community 693 - "2026-12-10-m1-14-reviewed-overlay/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Out of scope, Traceability, What changes, Why

### Community 694 - "Requirement: Approval scope gate"
Cohesion: 0.50
Nodes (4): Requirement: Approval scope gate, Scenario: Approval refused by admission, Scenario: Protected merge approval is unavailable in M1, Scenario: Scoped approval succeeds after confirmation prompt

### Community 695 - "Requirement: Project commands"
Cohesion: 0.50
Nodes (4): Requirement: Project commands, Scenario: Add prints onboarding choices and runs none, Scenario: Invalid project refused, Scenario: Remove refuses non-terminal tasks

### Community 696 - "Requirement: Roles subcommands manage the designer through the loopback API"
Cohesion: 0.50
Nodes (4): Requirement: Roles subcommands manage the designer through the loopback API, Scenario: Roles set writes a chain through the API, Scenario: Roles show renders the configuration, Scenario: Roles with no controller is unreachable, never a store fallback

### Community 697 - "Requirement: Project registry endpoints"
Cohesion: 0.50
Nodes (4): Requirement: Project registry endpoints, Scenario: Non-git path refused, Scenario: Registered project is listed, Scenario: Removal with live tasks refused

### Community 698 - "Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)"
Cohesion: 0.25
Nodes (7): Open questions, Out of scope, Owner approval required, Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91), Traceability, What Changes, Why

### Community 699 - "Requirement: Per-agent plugin detection in discovery"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Per-agent plugin detection in discovery, Scenario: Claude Code plugins reported with enabled and version, Scenario: Codex without JSON list support reports null, scan intact, Scenario: One bad plugin probe never breaks the scan, Scenario: OpenCode TokenEconomizer detected by its plugin file, setup-discovery Specification

### Community 700 - "Requirement: Learning panels in task and failure views"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Learning panels in task and failure views, Scenario: Checklist on failed check, Scenario: Explanation label on a completed task, Scenario: Git aid on a Git action surface, Scenario: Learning off omits panels

### Community 701 - "Tasks: agent-manager ExecutionBackend (M2-07)"
Cohesion: 0.33
Nodes (5): 1. Specification, 3. Selection wiring, 4. Tests (node:test, fake CLI runner — never the real CLI), 5. Checks, Tasks: agent-manager ExecutionBackend (M2-07)

### Community 702 - "Named skill candidates probe — 2026-12-11 (read-only)"
Cohesion: 0.33
Nodes (5): Cross-cutting findings, ECC GateGuard — Claude PreToolUse only: CONFIRMED, Named skill candidates probe — 2026-12-11 (read-only), Recommended SKILLS.md rows (one status each), Summary table

### Community 703 - "Design"
Cohesion: 0.33
Nodes (5): Design, Goals / Non-Goals, Open questions, Platform differences, Risks / Trade-offs

### Community 704 - "2026-12-10-m3-08-release-0-3-wiring/tasks.md"
Cohesion: 0.33
Nodes (5): 1. Skill activation at dispatch, 2. Browser check tool, 2b. Owner skill intake surface, 3. Runbook, 4. Review

### Community 705 - "Proposal: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)"
Cohesion: 0.25
Nodes (7): Open questions, Out of scope, Owner approval required, Proposal: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85), Traceability, What Changes, Why

### Community 706 - "Requirement: Non-TTY degradation"
Cohesion: 0.67
Nodes (3): Requirement: Non-TTY degradation, Scenario: Non-TTY `status` stays one-shot, Scenario: Piping disables the TUI

### Community 707 - "Requirement: Version check on connect"
Cohesion: 0.67
Nodes (3): Requirement: Version check on connect, Scenario: Version match proceeds, Scenario: Version mismatch refused

### Community 708 - "Proposal: M9-06 terminal mission control"
Cohesion: 0.25
Nodes (7): Architect handoff (follow-on, deliberate), Owner approval required, Proposal: M9-06 terminal mission control, Scope, Traceability, What Changes, TuiAppProps

### Community 709 - "What Changes"
Cohesion: 0.52
Nodes (7): What Changes, probePlugins(), inKnownClone(), parseClaudePluginList(), parseCodexPluginList(), unknownPlugin(), unknownPlugins()

### Community 710 - "2026-12-11-m10-03-setup-wizard/tasks.md"
Cohesion: 0.29
Nodes (6): 1. OpenSpec, 4. Views (JSX-free, server-render tested), 5. Containers, 6. Shell registration (additive only), 7. Evidence and gates, 8. Review

### Community 712 - "Requirement: Loopback HTTP/JSON and SSE task endpoints"
Cohesion: 0.67
Nodes (3): Requirement: Loopback HTTP/JSON and SSE task endpoints, Scenario: SSE resume replays only missing events, Scenario: Task status via GET

### Community 713 - "Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95)"
Cohesion: 0.29
Nodes (6): Out of Scope, Owner approval required, Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95), Traceability, What Changes, Why

### Community 714 - "Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)"
Cohesion: 0.29
Nodes (6): Out of Scope, Owner approval required, Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88), Traceability, What Changes, Why

### Community 715 - ".recipesSeam"
Cohesion: 0.12
Nodes (13): D6. Serve owns the writes; seams stay structural, 1. Specification, 3. Recipes module + bundled data (TDD), 4. API routes + serve wiring (TDD), 5. CLI commands (TDD), 6. Gates, Correction 1 (post-merge review, owner's machine run), Tasks: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88) (+5 more)

### Community 716 - "2. Implementation (tests first, `node:test`, next to the code)"
Cohesion: 0.33
Nodes (5): 1. Specification, 2. Implementation (tests first, `node:test`, next to the code), 3. Checks, 4. Integration, Tasks: M7-01 plugin host core

### Community 717 - "Requirement: Overlay writes reuse the loader rules atomically"
Cohesion: 0.67
Nodes (3): Requirement: Overlay writes reuse the loader rules atomically, Scenario: Malformed entry is refused without touching the file, Scenario: Re-adding a provider/model replaces its entry in place

### Community 718 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Catalogue and core, 2. Web New-task UI, 3. Validation, Tasks, Workflow follow-up

### Community 719 - "Requirement: Automatic succession uses merit ranking over eligible architects"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Automatic succession uses merit ranking over eligible architects, Scenario: Architect chain bounds the leadership pool, Scenario: Limit pause hands leadership to the ranked deputy, Scenario: No eligible architect records vacancy

### Community 720 - "Requirement: Vault mutations never echo a secret"
Cohesion: 0.33
Nodes (6): Requirement: Vault mutations never echo a secret, Scenario: Add sends the secret once and shows last-4 only, Scenario: Export requires the passphrase and shows the bundle, Scenario: Remove requires confirmation before DELETE, Scenario: Unscoped session sees the vault read-only, Scenario: Verify sends the key command without a secret

### Community 721 - "Requirement: Reasons form a closed set, are all reported, in canonical order"
Cohesion: 0.67
Nodes (3): Requirement: Reasons form a closed set, are all reported, in canonical order, Scenario: All applicable reasons reported together, Scenario: Multiple failures reported together in canonical order

### Community 722 - "Requirement: Approval UX with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approval UX with scope gate, Scenario: Scoped approval confirms then mutates, Scenario: Unscoped approval refused with envelope

### Community 723 - "Requirement: L2 sealed runs are offline and read-only"
Cohesion: 0.33
Nodes (6): Requirement: L2 sealed runs are offline and read-only, Scenario: L2 home contents are not readable, Scenario: L2 ignores network and writable requests, Scenario: L2 is the default for quarantined skills, Scenario: L2 network is blocked, Scenario: L2 workspace cannot be written

### Community 724 - "Requirement: Agent plugin setup subcommands"
Cohesion: 0.40
Nodes (5): Requirement: Agent plugin setup subcommands, Scenario: Confirmed install prints the commands run, Scenario: Install asks before it dials, Scenario: Plugin subcommands with no controller are unreachable, Scenario: Plugins list renders the catalogue

### Community 725 - "cli/catalogue.test.ts"
Cohesion: 0.40
Nodes (3): okClient(), stubClient(), StubReply

### Community 726 - "Requirement: Adaptive multi-pane layout"
Cohesion: 0.40
Nodes (5): Requirement: Adaptive multi-pane layout, Scenario: Exact terminal fit is preserved, Scenario: Medium terminal shows the focused pane, Scenario: Narrow terminal shows one pane, Scenario: Wide terminal shows all panes

### Community 727 - "Requirement: Guided setup wizard walks a new user to a working setup"
Cohesion: 0.40
Nodes (5): Requirement: Guided setup wizard walks a new user to a working setup, Scenario: Apply is sent only after explicit confirmation with the planned ids, Scenario: Done step shows which model each role will use and why any role is blocked, Scenario: Recipe plan shows changes, missing items and unverified free models before apply, Scenario: Wizard progress resumes without secrets

### Community 728 - "Requirement: Live dashboard refresh and honest absence"
Cohesion: 0.40
Nodes (5): Requirement: Live dashboard refresh and honest absence, Scenario: 501 shows fixtures with the banner, Scenario: Network failure is unreachable, never fixtures, Scenario: Task event refreshes live data, Scenario: Ten-second poll refreshes live data

### Community 729 - "M10-05 live dashboard + vault page — screenshot evidence"
Cohesion: 0.50
Nodes (3): How captured, M10-05 live dashboard + vault page — screenshot evidence, What is real vs fixture

### Community 730 - "Fixture"
Cohesion: 0.27
Nodes (3): Fixture, World, McpBrowserSeam

### Community 731 - "Requirement: All processes start only through SandboxBackend"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: All processes start only through SandboxBackend, Scenario: Direct spawn outside the backend is refused by the design, Scenario: Worker start goes through the backend

### Community 732 - "2026-12-10-m3-08-release-0-3-wiring/design.md"
Cohesion: 0.50
Nodes (3): Context, Decisions, Risks / Trade-offs

### Community 733 - "Requirement: L1 confines the whole worker process where available"
Cohesion: 0.40
Nodes (5): Requirement: L1 confines the whole worker process where available, Scenario: L1 Linux worker is confined, Scenario: L1 macOS worker is confined, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker reaches the network

### Community 734 - "Requirement: Learning aids appear on the web UI and the TUI"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Learning aids appear on the web UI and the TUI, Scenario: Learning off hides aids on both surfaces, Scenario: Non-model aids appear without a model on both surfaces, Scenario: Same labelled explanation on both surfaces

### Community 735 - "Requirement: Status shows TokenEconomizer measurements when present"
Cohesion: 0.50
Nodes (4): Requirement: Status shows TokenEconomizer measurements when present, Scenario: Status and task detail show the latest EGM review, Scenario: Status prints TokenEconomizer lines, Scenario: Status without rows is unchanged

### Community 736 - "Requirement: Stream resume and connection state"
Cohesion: 0.50
Nodes (4): Requirement: Stream resume and connection state, Scenario: Delivered events mark the stream connected, Scenario: Resume after controller restart, Scenario: Unreachable controller is visible

### Community 737 - "Requirement: Count-only board states link to Tasks"
Cohesion: 0.50
Nodes (4): Requirement: Count-only board states link to Tasks, Scenario: Draft count links instead of claiming empty, Scenario: View in Tasks opens the matching state filter, Scenario: Zero count keeps the honest empty text

### Community 738 - "Requirement: Providers hub combines discovery and overlay with health and tests"
Cohesion: 0.50
Nodes (4): Requirement: Providers hub combines discovery and overlay with health and tests, Scenario: Hub empty and error states are contextual, Scenario: Hub rows carry health, needs-key and overlay badges, Scenario: Per-provider Test reports the server outcome

### Community 739 - "Requirement: Recipe plan diff then confirmed apply"
Cohesion: 0.50
Nodes (4): Requirement: Recipe plan diff then confirmed apply, Scenario: Confirmed apply sends plan id once, Scenario: Plan diff is shown before any write, Scenario: Stale plan refusal is surfaced

### Community 740 - "Requirement: Recipes gallery and detail"
Cohesion: 0.50
Nodes (4): Requirement: Recipes gallery and detail, Scenario: Detail shows what the recipe sets up, Scenario: Empty gallery names the CLI path, Scenario: Gallery cards render summaries

### Community 741 - "Requirement: Roles designer in the UI"
Cohesion: 0.50
Nodes (4): Requirement: Roles designer in the UI, Scenario: Chain reorder and edit update the draft, Scenario: Keyboard reorder without drag, Scenario: Roles load with chains and rules

### Community 742 - "Requirement: Setup surfaces render explicit states at every width and theme"
Cohesion: 0.50
Nodes (4): Requirement: Setup surfaces render explicit states at every width and theme, Scenario: Keyboard-only wizard completion path, Scenario: Loading keeps a screen-reader summary, Scenario: Reduced motion leaves the wizard fully operable

### Community 743 - "Requirement: Vault page over the vault routes"
Cohesion: 0.50
Nodes (4): Requirement: Vault page over the vault routes, Scenario: Empty vault is contextual with a CLI hint, Scenario: Status and keys render from the routes, Scenario: Vault failure shows the server message

### Community 744 - "Requirement: Wizard key step never exposes a secret"
Cohesion: 0.50
Nodes (4): Requirement: Wizard key step never exposes a secret, Scenario: Key is sent once and shown as last-4 only, Scenario: Key step is skipped without an auth-required gateway, Scenario: Test outcome distinguishes ok, rejected and unreachable

### Community 745 - "Requirement: Learning labels in existing TUI panes"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Learning labels in existing TUI panes, Scenario: Explanation line in task detail, Scenario: Git and checklist aids in context, Scenario: Learning off omits TUI learning lines

### Community 748 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. First-10-minutes guide, 2. Screenshots and README, 3. Validation, Tasks, Workflow follow-up

### Community 749 - "Requirement: Three-layer catalogue"
Cohesion: 0.40
Nodes (5): Requirement: Three-layer catalogue, Scenario: Only listed models can be chosen, Scenario: Snapshot bundled with release, Scenario: Snapshot loaded from the owner-supplied file, Scenario: Until the overlay is verified only local and explicitly approved models are eligible

### Community 750 - "Requirement: Admission and approval scope"
Cohesion: 0.67
Nodes (3): Requirement: Admission and approval scope, Scenario: Approval refused by admission in-TUI, Scenario: Approval shows the item first

### Community 751 - "Requirement: Agents panel fields"
Cohesion: 0.67
Nodes (3): Requirement: Agents panel fields, Scenario: Agents render their fields, Scenario: Unknown quota stays neutral

### Community 752 - "Requirement: Bounded live panes"
Cohesion: 0.67
Nodes (3): Requirement: Bounded live panes, Scenario: Flood of lines stays bounded, Scenario: Full history remains in the store

### Community 753 - "Requirement: Command palette"
Cohesion: 0.67
Nodes (3): Requirement: Command palette, Scenario: Palette approve calls the approve route, Scenario: Palette refuses without scope

### Community 754 - "Requirement: Filter and help overlay"
Cohesion: 0.67
Nodes (3): Requirement: Filter and help overlay, Scenario: Filter narrows the board, Scenario: Help overlay lists every binding

### Community 755 - "Requirement: Keyboard-only operation"
Cohesion: 0.67
Nodes (3): Requirement: Keyboard-only operation, Scenario: Pane switching by keyboard, Scenario: Quit and navigate by keyboard

### Community 756 - "Requirement: Mission-control tree and detail semantics"
Cohesion: 0.67
Nodes (3): Requirement: Mission-control tree and detail semantics, Scenario: Needs-you lane floats to the top, Scenario: While you were away summary

### Community 757 - "Requirement: Non-TTY and degradation fallback"
Cohesion: 0.67
Nodes (3): Requirement: Non-TTY and degradation fallback, Scenario: Non-interactive stdin degrades, Scenario: Non-TTY stdout degrades to plain lines

### Community 758 - "Requirement: Provider strip and events ticker"
Cohesion: 0.67
Nodes (3): Requirement: Provider strip and events ticker, Scenario: Provider strip shows health and quota, Scenario: Ticker tracks events per minute

### Community 759 - "Requirement: Terminal setup wizard"
Cohesion: 0.67
Nodes (3): Requirement: Terminal setup wizard, Scenario: Missing setup route degrades gracefully, Scenario: Present setup steps walk in order

### Community 760 - "Requirement: Themes and no-colour rendering"
Cohesion: 0.67
Nodes (3): Requirement: Themes and no-colour rendering, Scenario: NO_COLOR renders without colour, Scenario: Theme cycles on t

### Community 761 - "Tasks: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.40
Nodes (4): 1. Specification, 3. Checks, 4. Integration, Tasks: M7-04b specialist tools on the per-attempt MCP server

### Community 762 - "Requirement: Agent plugin offers disclose changes and install only after consent"
Cohesion: 0.67
Nodes (3): Requirement: Agent plugin offers disclose changes and install only after consent, Scenario: Confirmed install shows the commands that ran, Scenario: Install requires the confirm dialog

### Community 763 - "Requirement: Command palette"
Cohesion: 0.67
Nodes (3): Requirement: Command palette, Scenario: Palette opens on shortcut and navigates, Scenario: Palette searches tasks client-side

### Community 764 - "2026-12-11-m10-04-roles-recipes-ui/tasks.md"
Cohesion: 0.40
Nodes (4): 1. OpenSpec, 3. Views (JSX-free, server-render tested), 4. Evidence and gates, 5. Handover

### Community 765 - "Requirement: First-run banner points to the wizard when no usable provider exists"
Cohesion: 0.67
Nodes (3): Requirement: First-run banner points to the wizard when no usable provider exists, Scenario: No usable provider shows the banner, Scenario: Usable provider hides the banner

### Community 766 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.40
Nodes (5): Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Missing catalogue CLI failure explains how to obtain one, Scenario: Refresh failure keeps serving the previous snapshot

### Community 767 - "Requirement: Catalogue snapshot refresh is opt-in only"
Cohesion: 0.40
Nodes (5): Requirement: Catalogue snapshot refresh is opt-in only, Scenario: Controller refuses refresh when not opted in, Scenario: No refresh by default, Scenario: Opted-in refresh updates the snapshot, Scenario: Refresh failure preserves the previous snapshot

### Community 768 - "Requirement: Environment is cleared to an allowlist plus selected-account variables"
Cohesion: 0.40
Nodes (5): Requirement: Environment is cleared to an allowlist plus selected-account variables, Scenario: Account variables present only for the selected account, Scenario: agent-manager worker environment is reported, Scenario: Stale account variables are not carried across tasks, Scenario: Unlisted variable is absent

### Community 769 - "Requirement: Roles and Recipes views are explicit, inert and accessible"
Cohesion: 0.67
Nodes (3): Requirement: Roles and Recipes views are explicit, inert and accessible, Scenario: Failure states are explicit with retry, Scenario: Malicious server text stays inert

### Community 770 - "Requirement: Roles live preview"
Cohesion: 0.67
Nodes (3): Requirement: Roles live preview, Scenario: Blocked role shows its reasons, Scenario: Preview names the resolved model per role

### Community 771 - "Requirement: Roles save refusal and unsaved guard"
Cohesion: 0.67
Nodes (3): Requirement: Roles save refusal and unsaved guard, Scenario: Human-only refusal is shown, draft kept, Scenario: Navigation away with unsaved edits is guarded

### Community 772 - "Requirement: TokenEconomizer panel"
Cohesion: 0.67
Nodes (3): Requirement: TokenEconomizer panel, Scenario: Absent field shows the calm empty state, Scenario: Rows render verbatim with the propose-only text

### Community 773 - "Requirement: MCP task tools are DevWeft-hosted and fencing-checked"
Cohesion: 0.40
Nodes (5): Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Scenario: checkpoint during work keeps the task running, Scenario: Process adapter registers the MCP server in the task checkout, Scenario: Stale fencing token MCP call is refused, Scenario: task_complete passes with the current token

### Community 774 - "Requirement: Serve supervises the process adapter"
Cohesion: 0.40
Nodes (5): Requirement: Serve supervises the process adapter, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Project added after startup dispatches without restart, Scenario: Real serve launches work end to end

### Community 775 - "Tasks: M1-07 Loopback API module"
Cohesion: 0.40
Nodes (4): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 4. Checks, Tasks: M1-07 Loopback API module

### Community 776 - "Requirement: Learning panels in task and failure views"
Cohesion: 0.40
Nodes (5): Requirement: Learning panels in task and failure views, Scenario: Checklist on failed check, Scenario: Explanation label on a completed task, Scenario: Git aid on a Git action surface, Scenario: Learning off omits panels

### Community 777 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.40
Nodes (5): Requirement: Checkout cloning never exposes main, Scenario: Clone commit leaves main untouched, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts, Scenario: Main refs and tree are never mounted

### Community 778 - "Requirement: L1 confines the whole worker process where available"
Cohesion: 0.40
Nodes (5): Requirement: L1 confines the whole worker process where available, Scenario: L1 Linux worker is confined, Scenario: L1 macOS worker is confined, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker reaches the network

### Community 781 - "Requirement: Unsupported platforms report every level unavailable"
Cohesion: 0.40
Nodes (5): Requirement: Unsupported platforms report every level unavailable, Scenario: Doctor names the tier and level reached, Scenario: Doctor refuses an unsupported platform, Scenario: Unsupported macOS version reports every level unavailable, Scenario: Unsupported Windows version reports every level unavailable

### Community 782 - "canApprove"
Cohesion: 0.06
Nodes (31): Architect review (2026-12-10), Decisions, Dependencies (exact pins, installed only in this worktree), Design — M5-01 web UI foundation, Living-spec scenarios: covered here or deferred, Platform differences (Linux, macOS, Windows), Testing notes, 1. Controller static serving (api module) (+23 more)

### Community 783 - "Requirement: Windows offers L0 only, labelled reduced isolation"
Cohesion: 0.40
Nodes (5): Requirement: Windows offers L0 only, labelled reduced isolation, Scenario: Native Windows reports reduced isolation, Scenario: Unsupported Windows version is refused, Scenario: Windows L2 is unavailable, Scenario: WSL2 opt-in restores L1

### Community 784 - "Requirement: Learning labels in existing TUI panes"
Cohesion: 0.50
Nodes (4): Requirement: Learning labels in existing TUI panes, Scenario: Explanation line in task detail, Scenario: Git and checklist aids in context, Scenario: Learning off omits TUI learning lines

### Community 785 - "Tasks"
Cohesion: 0.50
Nodes (3): 2. Acceptance criteria 1–6, 3. Validation, Tasks

### Community 786 - "2026-12-09-m1-09-checkout/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Tests first, 3. Verification, Out of scope (later tasks)

### Community 787 - "Requirement: Dashboard with fixtures and live detection"
Cohesion: 0.67
Nodes (3): Requirement: Dashboard with fixtures and live detection, Scenario: Fixture banner while the route is absent, Scenario: Live data replaces fixtures without the banner

### Community 788 - "Requirement: Inert Markdown rendering"
Cohesion: 0.67
Nodes (3): Requirement: Inert Markdown rendering, Scenario: Script in Markdown is inert, Scenario: Unsafe link schemes lose their anchor

### Community 789 - "Requirement: Responsive shell with bottom bar"
Cohesion: 0.67
Nodes (3): Requirement: Responsive shell with bottom bar, Scenario: Bottom bar replaces sidebar on phones, Scenario: Sidebar collapses on desktop

### Community 790 - "Requirement: Untrusted content rule"
Cohesion: 0.67
Nodes (3): Requirement: Untrusted content rule, Scenario: Flood of output does not wedge the UI, Scenario: Malicious evidence bundle stays inert

### Community 794 - "Tasks: Git remote (M4-01)"
Cohesion: 0.50
Nodes (3): Approval and dependencies, Implementation and evidence, Tasks: Git remote (M4-01)

### Community 795 - "2026-12-10-m6-01-adaptive-concurrency/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Device profile, 2. Live concurrency, 3. Review

### Community 796 - "Requirement: New task flow with templates"
Cohesion: 0.50
Nodes (4): Requirement: New task flow with templates, Scenario: Create refusal keeps the draft edits, Scenario: Successful create closes and lists the draft, Scenario: Template pick pre-fills the form

### Community 797 - "Requirement: Agent-manager exit reasons map session state to lifecycle reasons"
Cohesion: 0.50
Nodes (4): Requirement: Agent-manager exit reasons map session state to lifecycle reasons, Scenario: Dead session crashes, Scenario: Finished session completes, Scenario: Stopped session is killed with its reason

### Community 798 - "Requirement: Sandbox-unavailable releases the lease and offers L0"
Cohesion: 0.50
Nodes (4): Requirement: Sandbox-unavailable releases the lease and offers L0, Scenario: Process adapter surfaces sandbox-unavailable without starting a process, Scenario: Sandbox unavailable releases the lease and offers L0, Scenario: Unavailable level handle carries the reason and no process

### Community 799 - "Requirement: Stop and crash kill the whole process tree"
Cohesion: 0.50
Nodes (4): Requirement: Stop and crash kill the whole process tree, Scenario: Crash keeps checkout and checkpoints, Scenario: Stop is idempotent, Scenario: Stop kills children and grandchildren

### Community 800 - "Requirement: The dispatcher chooses the worker model from the coder role chain"
Cohesion: 0.50
Nodes (4): Requirement: The dispatcher chooses the worker model from the coder role chain, Scenario: Blocked coder chain refuses the launch, Scenario: Coder chain primary is launched, Scenario: Empty coder chain keeps today's resolution

### Community 801 - "Requirement: The process adapter owns per-attempt logs and never kills work"
Cohesion: 0.50
Nodes (4): Requirement: The process adapter owns per-attempt logs and never kills work, Scenario: Attempt number comes from the lease count, Scenario: Ordinary account variables are never registered as secrets, Scenario: Secret account variable values are redacted from output

### Community 802 - "Requirement: Worker output goes to the per-attempt log through the redactor"
Cohesion: 0.50
Nodes (4): Requirement: Worker output goes to the per-attempt log through the redactor, Scenario: Log write failure does not kill the task, Scenario: Output lines are captured per attempt, Scenario: Secret-shaped output is redacted before it leaves

### Community 803 - "Requirement: All processes start only through SandboxBackend"
Cohesion: 0.50
Nodes (4): Requirement: All processes start only through SandboxBackend, Scenario: Checkout git calls are host operations, Scenario: Direct spawn outside the backend is refused by the design, Scenario: Worker start goes through the backend

### Community 804 - "Requirement: doctor reports available levels with reasons"
Cohesion: 0.50
Nodes (4): Requirement: doctor reports available levels with reasons, Scenario: doctor lists levels and reasons, Scenario: doctor reports the tier and level reached, Scenario: Unsupported platform is refused by doctor

### Community 805 - "Requirement: L0 is always available with clone, allowlist, group kill and limits"
Cohesion: 0.50
Nodes (4): Requirement: L0 is always available with clone, allowlist, group kill and limits, Scenario: L0 components present on Linux and macOS, Scenario: L0 components present on Windows, Scenario: Resource limits bound a runaway worker (Linux)

### Community 806 - "Requirement: L0 runs on Linux with cleared env, group kill and reported limits"
Cohesion: 0.50
Nodes (4): Requirement: L0 runs on Linux with cleared env, group kill and reported limits, Scenario: L0 environment is cleared to the spec map, Scenario: Stop kills children and grandchildren at L0, Scenario: Unenforced limits are reported, never silent

### Community 807 - "Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only"
Cohesion: 0.50
Nodes (4): Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only, Scenario: Agent installed under home starts at L1, Scenario: Agent writable set is the declared folders only, Scenario: L2 never exposes agent folders

### Community 808 - "Requirement: L2 runs on Linux sealed by bubblewrap"
Cohesion: 0.50
Nodes (4): Requirement: L2 runs on Linux sealed by bubblewrap, Scenario: L2 Linux home is hidden, Scenario: L2 Linux loopback is blocked, Scenario: L2 Linux workspace write is refused

### Community 809 - "Requirement: L2 runs on macOS sealed by Seatbelt"
Cohesion: 0.50
Nodes (4): Requirement: L2 runs on macOS sealed by Seatbelt, Scenario: L2 macOS home is not readable, Scenario: L2 macOS network is blocked, Scenario: L2 macOS workspace write is refused

### Community 810 - "Requirement: Unavailable L1 is reported, L0 offered under its label, never silent"
Cohesion: 0.50
Nodes (4): Requirement: Unavailable L1 is reported, L0 offered under its label, never silent, Scenario: Fallback never happens without the label, Scenario: Missing bwrap is reported, not hidden, Scenario: No worker runs under a false L1 label

### Community 812 - "Requirement: Onboarding is an explicit user choice"
Cohesion: 0.67
Nodes (3): Requirement: Onboarding is an explicit user choice, Scenario: Choices are offered before any work, Scenario: Skip records no analysis and no import

### Community 813 - "Requirement: Re-running onboarding is idempotent"
Cohesion: 0.67
Nodes (3): Requirement: Re-running onboarding is idempotent, Scenario: Duplicate import creates nothing, Scenario: Duplicate issue import creates nothing

### Community 815 - "Requirement: Failure states are explicit"
Cohesion: 0.67
Nodes (3): Requirement: Failure states are explicit, Scenario: Controller unreachable shown, not blank, Scenario: Session not admitted shown

### Community 816 - "Requirement: Motion respects reduced-motion"
Cohesion: 0.67
Nodes (3): Requirement: Motion respects reduced-motion, Scenario: Navigation animation stays within budget, Scenario: Reduced motion disables animation

### Community 817 - "Requirement: Premium shell chrome"
Cohesion: 0.67
Nodes (3): Requirement: Premium shell chrome, Scenario: Connection pill reflects controller reachability, Scenario: Skeleton keeps the live summary

### Community 818 - "Requirement: Agent-manager adapter refuses L1 and missing CLI starts"
Cohesion: 0.67
Nodes (3): Requirement: Agent-manager adapter refuses L1 and missing CLI starts, Scenario: Absent CLI is unavailable, never a crash, Scenario: L1 start is refused

### Community 819 - "Requirement: Agent-manager stop kills and archives only its own session"
Cohesion: 0.67
Nodes (3): Requirement: Agent-manager stop kills and archives only its own session, Scenario: Stop addresses only the created session, Scenario: Stop after exit is idempotent

### Community 820 - "Requirement: Controller owns worker task-tool mutations"
Cohesion: 0.67
Nodes (3): Requirement: Controller owns worker task-tool mutations, Scenario: Authorized worker checkpoint stays behind the controller, Scenario: Tool authority cannot be reused by a later attempt

### Community 821 - "Requirement: Execution backend is selected by config with process as default"
Cohesion: 0.67
Nodes (3): Requirement: Execution backend is selected by config with process as default, Scenario: Configured agent-manager backend is opt-in, Scenario: Default backend is process

### Community 822 - "Requirement: L0 runs on Windows labelled reduced isolation"
Cohesion: 0.67
Nodes (3): Requirement: L0 runs on Windows labelled reduced isolation, Scenario: Stop kills the tree at Windows L0, Scenario: Windows L0 environment is cleared to the spec map

### Community 823 - "Requirement: L1 runs on macOS confined by Seatbelt"
Cohesion: 0.67
Nodes (3): Requirement: L1 runs on macOS confined by Seatbelt, Scenario: L1 macOS network follows the spec, Scenario: L1 macOS worker is confined to listed writable paths

## Knowledge Gaps
- **606 isolated node(s):** `ADR-0018`, `ADR-0017`, `ADR-0027`, `ADR-0025`, `ADR-0023` (+601 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 7683 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **38 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `eligible()` connect `eligible` to `ADDED Requirements`, `Requirements`, `skills/index.ts`, `eligible.test.ts`, `Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)`, `config/index.ts`, `specialist-tools.test.ts`, `Requirement: Scheduler tick leasing and expiry`, `Proposal: M9-04 Roles designer backend (GitHub #86)`, `ranking/index.ts`, `ADDED Requirements`, `Requirements`, `createController`, `Design`, `Proposal: task-lifecycle-controller`, `Requirements`, `ADDED Requirements`, `Proposal`, `Gateway`, `plugins/intake.test.ts`, `2026-12-10-m2-06-leadership/proposal.md`, `ADDED Requirements`, `Proposal`, `Design: M8-05 runbook path fixes (GitHub #79)`, `Requirements`, `Proposal: Provider catalogue, model eligibility and accounts`, `2026-12-10-m1-14-reviewed-overlay/proposal.md`, `Decisions`, `Requirements`, `Lease`, `ADDED Requirements`, `Design: M9-04 Roles designer backend (GitHub #86)`, `Requirements`, `Requirement: Interruption and recovery transitions`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `store/index.ts`, `localmodels/index.ts`, `candidates.test.ts`, `Requirement: Preview resolves each role through eligibility plus role rules`, `Proposal`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Requirement: Automatic succession uses merit ranking over eligible architects`, `Candidate`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `accounts/index.ts`, `Proposal`, `Requirement: Preview resolves each role through eligibility plus role rules`, `config/resolve.ts`, `Proposal`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `ExecutionBackend`, `execution/index.ts`, `Decisions`, `createApiServer`, `createProcessExecutionBackend`, `Requirement: Scheduler tick leasing and expiry`, `roles/index.ts`, `.knowledgeIndex`, `candidates.ts`, `Proposal: M7-04 specialist integrations`, `Requirement: Capability fits the role`, `Design: M6-04 learning support (student preset)`, `MODIFIED Requirements`, `leadership.ts`, `learning/index.ts`, `Proposal: M6-04 learning support (student preset)`, `.get`?**
  _High betweenness centrality (0.103) - this node is a cross-community bridge._
- **Are the 163 inferred relationships involving `eligible()` (e.g. with `2. Modules and ports` and `M1 tasks`) actually correct?**
  _`eligible()` has 163 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADR-0018`, `ADR-0017`, `ADR-0027` to the rest of the system?**
  _606 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `harness.py` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Why does `SandboxBackend` connect `SandboxBackend` to `ServeHandler`, `ranking/index.ts`, `serve.ts`, `Technical architecture (Point 2)`, `Requirement: Worker start is adapter-owned and leased-only`, `Decisions`, `Decisions`, `Requirement: Sandbox-unavailable releases the lease and offers L0`, `Requirement: All processes start only through SandboxBackend`, `Gateway`, `Requirement: Checkout cloning never exposes main`, `AgentCliDefinition`, `Requirement: Sandbox-unavailable releases the lease and offers L0`, `Decisions`, `landSkill`, `egmreview.test.ts`, `Decisions`, `requireHumanPrincipal`, `2. Implementation (tests first, `node:test`, next to the code)`, `Requirement: Exit reasons map to task-lifecycle events`, `sandbox/index.ts`, `plugins/index.ts`, `Proposal: M7-01 plugin host core`, `Decisions`, `recipes/index.ts`, `createServeDispatcher`, `serve-egm-review.test.ts`, `Decisions`, `Requirement: All processes start only through SandboxBackend`, `ExecutionBackend`, `scanners.ts`, `execution/index.ts`, `createProcessExecutionBackend`, `DevWeft — session handover`, `KnowledgeIndex`, `Requirement: Worker start is adapter-owned and leased-only`, `ADDED Requirements`, `Requirements`, `runner.ts`, `.get`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `devweft/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.056429232192414434 - nodes in this community are weakly interconnected._
- **Why does `KnowledgeIndex` connect `KnowledgeIndex` to `knowledge/index.ts`, `onboarding.ts`, `Settled implementation decisions`, `.sync`, `openStore`, `Design`, `Gateway`, `Proposal`, `ADDED Requirements`, `Requirements`, `BrowserManager`, `Tasks`, `Requirements`, `ADDED Requirements`, `Requirements`, `mcp/knowledge-search.test.ts`, `store/index.ts`, `onboarding.test.ts`, `createKnowledgeIndex`, `2. Implementation (tests first, `node:test`, next to the code)`, `Proposal: M7-01 plugin host core`, `Decisions`, `Design`, `.knowledgeIndex`, `Decisions`, `Proposal`, `.search`, `learning/index.ts`, `ADDED Requirements`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._