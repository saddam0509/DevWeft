# Graph Report - DevWeft  (2026-12-14)

## Corpus Check
- 1706 files · ~1,501,833 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 66 file(s) not represented in the graph (top: .log 37, (none) 6, .toml 6)

## Summary
- 19242 nodes · 33369 edges · 1235 communities (1152 shown, 83 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 2675 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8f47f5fe`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ADDED Requirements
- SESSION-HANDOVER.md
- harness.py
- tui.tsx
- eligibility_gate.mjs
- ipc_gate.mjs
- skill_intake_gate.mjs
- browser_gate.mjs
- ADDED Requirements
- ADDED Requirements
- Requirements
- Requirements
- specialist-tools.test.ts
- cli.test.ts
- store/index.ts
- Requirement: Interruption and recovery transitions
- Requirement: Interruption and recovery transitions
- ADDED Requirements
- client.ts
- ADDED Requirements
- config/index.ts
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
- detailColumnRows
- ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands
- ADR-021 — Provider catalogue, model eligibility and account policy
- plan_lease
- ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities
- ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port
- BrowserManager
- BrowserEngine
- ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions
- ADR-036 — OpenSpec is the mandatory specification-driven workflow
- Reason
- Requirements
- ADR-013 — Modular open-source component reuse
- ADR-032 — Per-OS data roots with a single-folder override
- web/src/main.tsx
- sess
- ref_node_path
- agentmanager/index.ts
- ADR-035 — No telemetry; no automatic network calls the user did not configure
- Research and component selection
- playwright.ts
- mcp/index.ts
- Requirements
- ServeHandler
- Requirements
- Requirement: Redactor matches registered secrets and built-in token shapes
- Requirement: Fenced leases and stale-writer refusal
- MODIFIED Requirements
- Requirement: Interruption and recovery transitions
- ref_node_assert
- ADDED Requirements
- Requirements
- ADDED Requirements
- Design: M8-04 end-to-end fixes (GitHub #76)
- Requirement: Doctor command reports paths, warnings and checks
- Requirement: Exit reasons map to task-lifecycle events
- controller/index.ts
- skills/index.ts
- learning/learning.ts
- Tasks
- store.ts
- accounts/index.ts
- ADDED Requirements
- MODIFIED Requirements
- MODIFIED Requirements
- 2. Modules and ports
- Requirement: Global and per-project concurrency limits
- Requirement: Permissions
- Requirement: Review queue and ai/integration integration
- Requirement: Task CLI commands
- Requirements
- ADDED Requirements
- run-browser-evidence.ts
- execution/index.ts
- Requirement: Checkpoints
- Requirement: Leases with fencing tokens
- api/api.ts
- Decisions
- Requirement: Per-task checkout
- Requirement: Store schema
- CLAUDE.md
- ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development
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
- SandboxLevel
- CliIo
- Decisions
- ADDED Requirements
- Proposal
- model.test.ts
- FailureState
- onboarding.ts
- Requirements
- ADDED Requirements
- Requirement: Fallback after error is DOM-only and logged
- ADDED Requirements
- Requirement: Inspection never executes skill code
- openStore
- Requirement: High-severity file inventory findings
- Requirement: High-severity file inventory findings
- Tasks
- Manual test guide (owner)
- Requirement: Agent Skills validation
- Requirement: Tree digest
- browser.ts
- rank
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
- Requirement: Eligibility candidates are backed by provider evidence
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
- sync.ts
- vault/index.ts
- localmodels/index.ts
- Requirement: Level detection is probed with reasons, never a false L1
- Decisions
- plugins/index.ts
- Proposal
- Proposal
- cli/index.ts
- Proposal
- Proposal
- parse_quota_reset
- Proposal
- roles/index.ts
- Proposal
- Proposal
- Proposal
- ordewell-standalone.test.ts
- src/dashboard.ts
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
- Design: M1-07 Loopback API module
- Product requirements (initial baseline)
- DevWeft
- release.ts
- compilerOptions
- sandbox_gate.mjs
- package.json
- Requirement: Modules import each other only through their port file
- Requirement: Level detection is probed with reasons, never a false L1
- task-templates.test.ts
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
- shell.tsx
- Store
- Requirement: Empty-runnable-queue reconciliation classification
- Decisions
- MODIFIED Requirements
- log/index.ts
- web/package.json
- Decisions
- ensureRoots
- website/package.json
- serve-gateway.test.ts
- Decisions
- Requirement: Scheduler tick leasing and expiry
- ADDED Requirements
- Requirement: Doctor command reports paths, warnings and checks
- MODIFIED Requirements
- Requirements
- Design: M1-04 Store module
- Requirement: Leases with fencing tokens
- Requirement: Worker start is adapter-owned and leased-only
- ingest_events
- ADDED Requirements
- ADDED Requirements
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
- harness.ts
- Requirement: Logs command reads local logs
- omniroute.ts
- Requirement: Doctor command reports paths, warnings and checks
- Proposal
- .run
- Design: M8-04 end-to-end fixes (GitHub #76)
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
- Requirement: Preview resolves each role through eligibility plus role rules
- vault-view.ts
- MODIFIED Requirements
- Requirements
- agentplugins/types.ts
- Requirement: Config commands validate before writing
- ADDED Requirements
- Requirement: Interruption and recovery transitions
- Proposal: M3-05 — Skill registry (#48)
- Requirement: Stale-writer refusal
- Requirement: Store schema
- Settled decisions
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Requirement: Fenced leadership lease accessors
- Requirement: Training on prompts requires per-project consent, asked once at setup
- Requirement: Task CLI commands
- 2026-12-09-m1-12-restart-reconciliation/proposal.md
- tokens-contrast.ts
- MODIFIED Requirements
- Tasks: M1-04 Store module
- Requirement: UI session bootstrap
- ADDED Requirements
- playwright.test.ts
- Requirement: Loopback HTTP/JSON and SSE task endpoints
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- remote/remote.ts
- tasks-view.ts
- Remote access (owner)
- ADDED Requirements
- plan
- Requirement: Loopback-only versioned contract
- recipes.ts
- Decisions
- tui/index.ts
- Requirement: Landing claims stay accurate and scoped
- cli/index.ts
- detect.test.ts
- 2026-12-09-m1-12-restart-reconciliation/tasks.md
- QuotaResetEpisode
- Requirement: Automatic local discovery report
- 2026-12-09-m1-03b-configuration/README.md
- 2026-12-09-m1-04-store/README.md
- 2026-12-09-m1-06-task-state-machine/README.md
- checkRelease
- tui/conversation.test.ts
- task-templates/index.ts
- ADDED Requirements
- loadPlaywrightEngine
- ADDED Requirements
- agent_alive_fn
- Requirements
- Decisions
- 2026-12-10-m1-14-reviewed-overlay/design.md
- Tasks: M8-04 end-to-end fixes (GitHub #76)
- Requirement: Automatic local discovery report
- .search
- 2026-12-09-m1-13-release-gate/design.md
- Third-party notices
- Design: Lint gate with oxlint (M1-16)
- acl.ts
- Requirement: Stale-writer refusal
- Config
- TRACEABILITY.md
- Scope
- Decisions
- runner.ts
- .get
- about.test.ts
- Requirement: Account state gates eligibility
- discovery/index.ts
- ADR-029 — Source layout: two-package npm workspace
- knowledge/index.ts
- Requirement: Cooperative handover writes a real holder ID
- render.ts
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
- M10-06 reconcile findings — idle worker, REVIEW claim, PR #97
- .sync
- serve.ts
- sqlite_gate.mjs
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
- settings-view.tsx
- MODIFIED Requirements
- Requirement: Recipe apply requires a live plan and confirms overlay separately
- model.ts
- Proposal
- Release 0.3 runbook (owner)
- ExecutionHandle
- listing/index.ts
- Tasks: M9-07 load cap hysteresis; never starve dispatch (#89)
- ADDED Requirements
- Proposal
- install.ts
- ADDED Requirements
- recipe.ts
- Proposal
- Requirement: Configured gateway feeds route evidence to the controller
- ADDED Requirements
- landSkill
- knowledge_gate.mjs
- Requirement: CI runs the gates on every change
- web/vite.config.ts
- 2026-12-10-m3-08-release-0-3-wiring/proposal.md
- cli/setup.test.ts
- Requirement: Dispatch activates selected skills or refuses the attempt
- ADDED Requirements
- Proposal
- Requirement: `--json` machine output
- Requirement: M2 key inventory for catalogue refresh and gateway
- Requirement: Catalogue snapshot refresh is opt-in only
- Requirement: Exit reasons map to task-lifecycle events
- ADDED Requirements
- Decisions
- Requirement: Tasks run browser checks through the controller with evidence
- OpenCode compatibility probe — OpenSpec + Graphify (2026-12-11)
- Requirement: Owner adds a skill through the controller
- Proposal
- Requirement: Presets set ordinary, overridable defaults only
- Design
- Requirement: Quarantine landing
- Requirement: Cooperative handover writes a real holder ID
- Proposal: M6-06 SEA single-executable packaging
- ref_react
- ADDED Requirements
- compilerOptions
- 2026-12-10-m1-02-ci-typecheck/proposal.md
- device/detect.ts
- ADDED Requirements
- Proposal: M7-01 plugin host core
- Proposal
- 2026-12-10-m5-01-web-ui-foundation/proposal.md
- check-boundaries.ts
- Requirement: CI refuses a disallowed or undetectable licence
- ADDED Requirements
- Requirement: Quota view shows only known quota with its source
- Decisions
- loadConfig
- wizardStepsToTuiState
- Decisions
- Gateway
- Decisions
- createDiscoveryService
- sandbox/index.ts
- 2026-12-10-m3-09-worker-supervision/proposal.md
- 2026-12-10-m6-01-adaptive-concurrency/proposal.md
- Requirement: Scheduler adapts live worker concurrency to the device
- Requirement: Scheduler tick leasing and expiry
- Design — M5-02 web UI views
- ADDED Requirements
- Proposal
- agentplugins/index.ts
- Proposal: M1-15 TypeScript typecheck to zero
- Proposal: M6-03 third-party transparency completion
- Requirement: maxWorkers caps parallel workers
- Design: M9-07 load cap hysteresis; never starve dispatch
- eligible.test.ts
- Proposal: M7-04b specialist tools on the per-attempt MCP server
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- Proposal
- DevWeft — Brand & Experience Design System
- Design: M6-04 learning support (student preset)
- Typecheck baseline (M1-02)
- Tasks: M6-06 SEA single-executable packaging
- Tasks: CI and typecheck (M1-02)
- ADDED Requirements
- mission-control.test.ts
- tui.ts
- catalogue/catalogue.test.ts
- Requirement: Accessibility baseline
- Requirement: CI refuses a disallowed or undetectable licence
- Design: M1-15 TypeScript typecheck to zero
- Proposal: M6-04 learning support (student preset)
- 🟡 Major
- Proposal: M7-03 remote access (opt-in, paired, scoped)
- HeldDeliverySurface
- Requirement: Views cover control surface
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
- Proposal
- release.test.ts
- load-cap.ts
- tui/palette.test.ts
- Requirement: Preview resolves each role through eligibility plus role rules
- Requirement: Markdown rendered with HTML disabled
- Design: leak scan fails closed (R-M04, #115)
- Proposal
- Requirement: Static serving behind admission
- Proposal
- Requirement: Strict CSP on static responses
- Requirement: Task views over the existing contract
- Requirement: Plugin install requires consent and a human principal
- createController
- Requirement: Virtualised logs
- Requirements
- _quota_evidence_for_name
- Design: M6-03 third-party transparency completion
- Proposal: M7-02 plugin intake core (part A)
- Tasks: M7-03 remote access
- Proposal: M8-01 L2 sealed sandbox runs
- Requirement: Setup discovery and dashboard endpoints
- ADDED Requirements
- 2026-12-10-licence-or-expressions/proposal.md
- Development skill inventory
- Requirement: CLI subcommands
- Requirement: Serve supervises the process adapter
- Requirement: Ordered architect recovery and safe automatic handback
- onboard.test.ts
- Requirement: Landing claims stay accurate and scoped
- run-remote-push.mjs
- Proposal: M8-03 plugin approvals in the web UI (#75)
- Proposal
- Requirement: Three-layer catalogue
- Requirement: CI gates marketing package test and production build
- Requirement: Exit reasons map to task-lifecycle events
- SandboxBackend
- Tasks
- Requirement: Preview resolves each role through eligibility plus role rules
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox)
- ADDED Requirements
- test/api.test.ts
- accounts/accounts.ts
- 2026-12-12-m12-web-project-registration/proposal.md
- Requirement: Project registry rows are stored
- Requirement: Licence (About) view
- Requirement: Skill approvals in the UI
- Requirement: Task diff route over checkpoint state
- Requirement: Stream resume and connection state
- Requirement: Level detection is probed with reasons, never a false L1
- 2026-12-10-m1-15-typecheck-zero/tasks.md
- Requirement: SSE streams resume by event id
- SEA packaging
- 2026-12-12-ops-codex-native-model-allocation/proposal.md
- Proposal
- Architect handover record
- 2026-12-12-ops-priority-architect-recovery/proposal.md
- Majors
- Tasks: Lint gate with oxlint (M1-16)
- Requirement: CLI subcommands
- app.test.ts
- ADDED Requirements
- Requirements
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- Requirement: UI session bootstrap
- Requirement: Ordered architect recovery and safe automatic handback
- Part A: Zoom Out (egm-zoom-out)
- agentplugins.test.ts
- cli/roles.ts
- Requirement: Plugin approvals in the UI
- ApprovalResult
- parseGlobal
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- Requirement: Agent definitions declare home sign-in folders, resolved at launch
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- Requirement: Plugin install requires consent and a human principal
- Design
- Major
- playwright-rl02.mjs
- Proposal
- Requirement: Ordered architect recovery and safe automatic handback
- Requirement: CLI bearer token
- MODIFIED Requirements
- Requirement: Accessibility baseline
- DevWeft agent instructions
- ADDED Requirements
- DevWeft — session handover
- Requirement: Project registry rows are stored
- Release 0.2 runbook (owner)
- Tasks
- createRemoteService
- Decisions
- controller/classify.ts
- Branch / worktree inventory — 2026-12-13 (R-D06, MM-09)
- ADDED Requirements
- ADDED Requirements
- magpie_gate.py
- HostedPlugin
- ADDED Requirements
- Requirement: Licence detection and unknown licence
- Requirement: Owner adds a skill through the controller
- App.tsx
- Proposal
- devweft_lease_git.py
- EGM + TokenEconomizer compatibility probe (2026-12-11)
- frameRows
- Design
- MATRIX.md
- Tasks: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)
- cmd_status
- run-provider-badcred.mjs
- ADDED Requirements
- Requirement: Agent plugin setup subcommands
- Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help
- Requirement: Status shows TokenEconomizer measurements when present
- Tasks: M10-02 EGM review step for the reviewer role (GitHub #93)
- LeadershipLease
- Requirement: New task flow with templates
- learn.test.ts
- 3. Per-capability classification
- Requirement: CLI subcommands
- Requirement: Empty-runnable-queue reconciliation classification
- Proposal
- candidates.ts
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- UX API contracts (ADR-041)
- Decisions
- Proposal: M9-04 Roles designer backend (GitHub #86)
- parseArgs
- Requirement: Load cap uses hysteresis and never starves dispatch
- Requirement: CLI subcommands
- Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)
- Requirement: Web project registration uses the controller
- Requirement: Roles endpoints expose and validate the roles configuration
- Requirement: The roles key holds RolesConfig and tightens only
- Design
- Requirement: Overlay and recipe subcommands run through the loopback API
- Requirement: Native Codex allocation stays within the subscription
- Requirement: Built assets served only when present
- Decisions
- noticesPathFor
- Requirement: CLI exit codes
- Design
- Requirement: Design-token system with checked contrast
- Requirement: Explicit failure and empty states
- Requirement: API keys are accessed only through the settling keychain method
- Requirement: A secret in the branch diff refuses completion with secret-detected
- Requirement: Per-agent plugin detection in discovery
- Requirement: Roles subcommands manage the designer through the loopback API
- Requirement: The dispatcher chooses the worker model from the coder role chain
- Requirement: Overlay entry and recipe endpoints expose the guided-setup contract
- Requirement: CLI exit codes
- Requirement: `--json` machine output
- Requirement: Line streaming and `logs -f` full history
- Design
- SecretStore
- 2026-12-10-m5-03-tui/proposal.md
- Command table
- devweft/package.json
- Decisions
- Publishing the DevWeft website (free static hosts)
- Requirement: Overlay and recipe subcommands run through the loopback API
- Design
- 2026-12-12-ops-priority-architect-recovery/design.md
- Design — M5-03 terminal interface
- 2026-12-11-m12-01-setup-deeplink-skiplink/tasks.md
- Requirement: Grouped navigation keeps every route reachable
- 2026-12-10-m1-14-reviewed-overlay/proposal.md
- Requirement: Approval scope gate
- Requirement: Project commands
- Context
- scanners.ts
- Requirement: Setup flag and palette walk live routes
- Requirement: Per-agent plugin detection in discovery
- Requirement: Learning panels in task and failure views
- 2026-12-11-ops-lease-handover-holder-id/tasks.md
- Named skill candidates probe — 2026-12-11 (read-only)
- ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention
- ADDED Requirements
- Proposal: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)
- Website preview QA — 2026-12-12
- Requirement: Confirmed quota overrides a `working` report
- Proposal: M9-06 terminal mission control
- discovery/detect.ts
- ADDED Requirements
- task-lifecycle Specification
- Decisions
- Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95)
- Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)
- 2026-12-12-m12-review-workflow/proposal.md
- evidence.ts
- Requirement: Doctor report read endpoint
- Tasks
- Requirement: Live logs virtualised over SSE
- Requirement: Vault mutations never echo a secret
- Install record: user-local DevWeft review prefix
- Requirement: Approval UX with scope gate
- Requirement: Responsive shell with bottom bar
- run-matrix.mjs
- MODIFIED Requirements
- Requirement: Adaptive multi-pane layout
- Requirement: Guided setup wizard walks a new user to a working setup
- Requirement: Live dashboard refresh and honest absence
- M10-05 live dashboard + vault page — screenshot evidence
- 2026-12-12-ops-nonblocking-development/proposal.md
- Settled implementation decisions
- Plan
- Decisions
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
- Requirements
- Evidence inventory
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
- 2026-12-12-m12-web-project-registration/design.md
- ui-gate/main.tsx
- Requirement: Command palette
- 2026-12-12-m12-web-project-registration/tasks.md
- IMPL-SEA-MOBILE-REBUILD — SEA rebuilt from foundation + reinstalled with phone bottom-bar clearance
- R-F01 — UX research: personas and journeys (MM-13)
- cli/doctor.ts
- 2026-12-12-ops-codex-native-model-allocation/design.md
- Requirement: Roles and Recipes views are explicit, inert and accessible
- website-publish-checklist-2026-12-13/CHECKLIST.md
- Requirement: Roles save refusal and unsaved guard
- Requirement: TokenEconomizer panel
- Requirement: Landing claims stay accurate and scoped
- 2026-12-12-ops-codex-native-model-allocation/tasks.md
- 2026-12-12-ops-priority-architect-recovery/tasks.md
- Requirement: Learning panels in task and failure views
- Tasks
- Website publish checklist — DevWeft marketing site (owner-operated)
- egm-proof/README.md
- ui-m9-01/README.md
- Decisions
- Requirement: CLI subcommands
- ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation
- Requirement: Learning labels in existing TUI panes
- 2026-12-14-webui-guide-pages-a/specs/web-ui/spec.md
- DevWeft — project status
- Requirement: Dashboard with fixtures and live detection
- Requirement: Review controls reflect supported actions
- Requirement: Roles endpoints expose and validate the roles configuration
- Requirement: Untrusted content rule
- m10-06-pre-review/README.md
- 2026-12-11-m11-01-learning-panels/tasks.md
- Requirement: Controller transition chokepoint
- Requirement: Setup flag and palette walk live routes
- Requirement: Doctor report read endpoint
- Requirement: New task flow with templates
- Requirement: Overlay entry and recipe endpoints expose the guided-setup contract
- Requirement: Settings section is live with doctor
- 2026-12-12-ops-nonblocking-development/design.md
- tui Specification
- Requirement: Built assets served only when present
- Requirement: Failure states are explicit
- Requirement: Recipe import preview before importing
- Requirement: Review controls reflect supported actions
- 2026-12-12-m12-review-workflow/design.md
- 2026-12-12-m12-review-workflow/tasks.md
- Tasks: M1-06 Controller — task state machine and scheduler
- ADDED Requirements
- Decisions
- Tasks: M7-02 plugin intake core (part A)
- 2. Implementation (tests first, `node:test`, next to the code)
- skill.ts
- Decisions
- web-ui Specification
- IMPL-BROWSER-FF-WK — Firefox/WebKit adapter evidence (headless)
- R-J01 Website redesign — worker progress
- Requirement: Premium shell chrome
- Roadmap
- Requirement: about licences without Ink
- Requirement: Ink loads only for full-screen TUI
- Tasks
- Design: M9-02 key vault (GitHub #84)
- AgentCliDefinition
- TickResult
- Stage 6: Comprehension Test
- Decisions
- MODIFIED Requirements
- Owner acceptance checklist — packaged evidence pack (prep only)
- Evidence: SEA reinstall + embedded UI proof on Ubuntu (isolated install)
- Proposal
- ADDED Requirements
- Requirement: A secret in the branch diff refuses completion with secret-detected
- Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox
- Requirement: Worker start is adapter-owned and leased-only
- Requirement: Design system contract for the marketing site
- Requirement: Checkout cloning never exposes main
- Requirement: L1 confines the whole worker process where available
- Requirement: Windows offers L0 only, labelled reduced isolation
- DevWeft marketing site — design contract
- HowItWorks.tsx
- Shell.tsx
- tuiActionForKey
- playwright-pass2.mjs
- Expected results — pass/fail criteria + #29 attachments (prep template)
- Requirement: doctor reports available levels with reasons
- platform/types.ts
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- Requirement: L2 runs on Linux sealed by bubblewrap
- SEA upgrade + rollback — evidence (isolated install)
- Settled implementation decisions
- Proposal
- Proposal
- agent-log.ts
- Requirement: Views cover control surface
- Proposal: Correct the repository-build install-free test claim
- Proposal
- Requirement: Ink loads only for full-screen TUI
- Requirement: Full-network acknowledgement in the UI
- Requirement: Strict CSP
- Requirement: Recovery leasing uses different-provider candidates
- Requirement: Blocked and draft tasks never delay independent work
- Proposal
- Requirement: Sandboxed agent never receives the host agent data folder writable
- Proposal
- Proposal
- Proposal
- plugin.ts
- Requirement: Ordered architect recovery and safe automatic handback
- playwright-pass1.mjs
- App E2E — installed SEA as a new user (2026-12-13)
- Release readiness reconciliation (docs task `dedd8d81`)
- Release-gate refresh — evidence (2026-12-13)
- platform/doctor.ts
- Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- Proposal
- Proposal
- Proposal
- Proposal: ops-watchdog-held-message-surface
- Proposal: ops-watchdog-quota-hardening
- Proposal: SEA embeds web UI assets so packaged `GET /` serves the SPA
- Proposal
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- Decisions
- Proposal
- Proposal
- Home.tsx
- Design: M8-06 L1 agent paths (GitHub #80)
- IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app
- run-browser-interact.mjs
- ADDED Requirements
- run-clearance.mjs
- R-J01 website-brand-redesign — evidence note
- Lease
- Design
- Requirement: Landing claims stay accurate and scoped
- Proposal: Tasks view shows guidance (not a raw 400) when no project is selected
- Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump
- MODIFIED Requirements
- Proposal
- Design
- Tasks
- Proposal
- Tasks
- router.tsx
- ArchitectureDiagram.tsx
- 3. Findings (severity-ranked)
- IMPL-PROVIDER-BADCRED — fake-provider bad-credential refusal evidence
- Proposal: M7-04 specialist integrations
- Proposal: packaged SEA carries THIRD-PARTY-NOTICES so About/licences work installed
- Requirement: Licence view on CLI and web UI
- Design: Correct the repository-build install-free test claim
- Proposal: M10-06 protected executable paths inside writable agent folders (GitHub #92)
- candidates.test.ts
- roots.ts
- Design
- Tasks — website-depth-pass (M16 / #110)
- Requirement: Themes and no-colour rendering
- Requirement: Design-token system with checked contrast
- Requirement: Deterministic watchdog suite is a named CI gate
- Requirement: Landing claims stay accurate and scoped
- ADR-040: Architect lease file with deterministic failover and handback
- Baseline security review — installed review prefix + source trust boundaries
- IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter)
- IMPL-GIT-REMOTE-PUSH — disposable real `checkPush` evidence
- SEA Notices Retest — evidence
- Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B)
- Decisions
- Requirement: Scheduler tick leasing and expiry
- Design
- Tasks
- Tasks
- 2026-12-12-ops-am-grok-status-delivery/proposal.md
- Requirement: SEA build embeds the built web UI assets
- motion.ts
- Design: mobile content clearance under the fixed phone bottom bar
- Proposal: mobile content clearance under the fixed phone bottom bar
- Requirement: Leadership events never stall the scheduler tick
- Requirement: Deterministic watchdog suite is a named CI gate
- Requirement: Correlated acknowledgement verifies recovery after the banner scrolls away
- Tasks
- Requirement: An unscannable branch diff refuses completion (fail closed)
- Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox
- Requirement: Sandboxed agent never receives the host agent data folder writable
- StoredVaultKey
- ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product
- ServeDispatcher
- M11-02 web accessibility audit — WCAG 2.2 AA checklist
- Proposal: M9-07 load cap hysteresis; never starve dispatch
- Requirement: Native Grok tertiary architect
- Design: non-TTY tui one-shot
- Requirement: Phone bottom-bar content clearance
- Design
- Requirement: Correlated probe acknowledgement
- Requirement: L2 sealed runs are offline and read-only
- EgmReviewFileSystem
- Providers.tsx
- LeaseHooks
- yoga-shim.mjs
- R-K16 rerun after R-H14 (2026-12-14)
- Tasks: M7-04b specialist tools on the per-attempt MCP server
- Tasks
- Tasks
- 2026-12-13-ops-architect-activation-protocol/tasks.md
- Requirement: Watchdog regressions are gated in CI
- Tasks
- Proposal: ops-watchdog-probe-ack-scrolled-banner
- Requirement: Adaptive multi-pane layout
- Requirement: Setup flag and palette walk live routes
- Tasks: website-brand-redesign (R-J01)
- Requirement: Confirmed quota overrides a `working` report
- Requirement: Durable quota-reset deadline
- Requirement: Held deliveries are surfaced to the lease holder
- Requirement: Held findings are not-spammy and always clear on release
- Requirement: Embedded assets carry the static-serving guarantees
- Requirement: Overview metrics come only from real counts
- Requirement: Real product and terminal visuals
- Requirement: Unsupported platforms report every level unavailable
- IMPL-VAULT-FAIL — locked-vault & bad-credential failure matrix evidence
- Brand asset integrity (R-G01, OpenSpec `brand-design-system`)
- 2026-12-10-m6-01-adaptive-concurrency/tasks.md
- 2026-12-13-log-files-owner-only/proposal.md
- ADDED Requirements
- Requirement: Board selection keys move the task cursor
- Requirement: Learning labels in existing TUI panes
- Requirement: Move keys preserve modal behaviour
- Requirement: No engine installed, no silent install
- Requirements
- Requirement: Origin allowlist aborts undeclared origins
- Requirement: Per-task isolation with no shared cookies
- Requirement: Visual and full-fidelity checks always use a full engine
- Requirement: Bounded mismatch notice, never failover
- Requirement: Correlated acknowledgement verifies recovery after the banner scrolls away
- Requirement: Durable notification and blocker recovery
- Requirement: Historical banner is not recovery and not a new episode
- Requirement: Independent development remains eligible
- Requirement: Lease check and status report instruction match
- Requirement: Native Grok tertiary architect
- Requirement: No probe before reset
- Requirement: No resend or dialog action while held
- Requirement: Sustained working verifies recovery without a new banner
- Requirement: A secret in the branch diff refuses completion with secret-detected
- Requirement: Blocked and draft tasks never delay independent work
- Requirement: Classifiable blocker reasons
- Requirement: Board selection keys move the task cursor
- Requirement: Move keys preserve modal behaviour
- Requirement: Accessible document structure
- Requirement: CI gates marketing package test and production build
- Proposal
- Requirement: Dealt moments on explainer pages
- Requirements
- Requirement: Interactive provider and platform explainers
- Requirement: Live HTML app-frame fragments
- Requirement: Original brand assets ship with the site
- Requirement: Progressive terminal work-in-progress education
- Requirement: Social preview metadata matches accurate landing claims
- Requirement: Token-timed restrained motion
- Requirement: TUI mission-control stage
- Requirement: Verified product screenshot gallery
- Requirement: L0 runs on Linux with cleared env, group kill and reported limits
- Requirement: L2 runs on macOS sealed by Seatbelt
- Requirement: Unavailable L1 is reported, L0 offered under its label, never silent
- 2026-12-12-ops-am-grok-status-delivery/design.md
- Requirement: Agents panel fields
- Requirement: Command palette
- Requirement: Filter and help overlay
- Requirement: Ink loads only for full-screen TUI
- Requirement: Mission-control tree and detail semantics
- Requirement: Scrollable-pane keys keep scrolling
- Requirement: Terminal setup wizard
- browser-manager Specification
- Requirement: Cheapest qualifying engine is selected
- Requirement: Engine bound to loopback only
- Requirement: Engine capability declaration
- Requirement: Engine crash mid-check ends the attempt without passing
- Requirement: Non-absence load failures fail closed
- Requirement: Packaged-mode absence reports not installed
- Requirement: Startup names browser availability honestly
- Requirement: Tasks run browser checks through the controller with evidence
- development-architect-lease Specification
- Requirement: Held surfacing is honest under unknown delivery
- Requirement: Instruction revision digest
- logs.ts
- Installed-SEA acceptance rerun (R-L02) — human-style E2E on the reinstalled review build
- Requirement: No notification to exhausted architects
- Screen
- Requirement: Short continuation messages
- Requirement: Watchdog regressions are gated in CI
- Requirement: Working candidate is probed via queued delivery
- Requirement: MCP task tools
- Requirement: Focus mode
- Requirement: Help lists the actual bindings
- Requirement: Scrollable-pane keys keep scrolling
- Requirement: Status glyph, word, colour with ASCII fallback
- Requirement: First-run banner points to the wizard when no usable provider exists
- Requirement: Inert Markdown rendering
- Requirement: One persistent needs-attention entry
- Requirement: Phone bottom-bar content clearance
- Requirement: Providers and Setup share the control-center components
- Requirement: Same-origin serving behind admission
- Requirement: Source mode is unchanged by embedding
- Requirement: Web project registration uses the controller
- Screen
- Screen
- Requirement: A tampered .git pointer fails closed before host git runs
- Requirement: doctor reports protected executable paths
- Requirement: Host git on agent checkouts neutralizes agent programs
- Requirement: L0 runs on macOS with cleared env and group kill
- Requirement: L1 runs on macOS confined by Seatbelt
- branch-cleanup-2026-12-13/README.md
- 2026-12-12-ops-am-grok-status-delivery/tasks.md
- 2026-12-13-log-files-owner-only/tasks.md
- 2026-12-13-mobile-settings-bottom-clearance/tasks.md
- 2026-12-13-ops-continuous-scheduler-reliability/README.md
- Design: M7-01 plugin host core
- Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)
- ADDED Requirements
- LogFileSystem
- ADR-030 — Consuming Ordewell: exact-pinned npm dependency
- R-J02 product screens refresh — evidence
- Design
- runAbout
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- Requirement: Views cover control surface
- R-K12 acceptance run on the installed build (2026-12-14)
- R-K15: real OpenCode steering end-to-end (2026-12-14)
- Proposal: M2-01 Provider catalogue (#32)
- Context
- Requirement: Views cover control surface
- Requirement: Verified product screenshot gallery
- Tasks: R-M02 private per-attempt agent data dir (GitHub #113)
- Proposal
- ADDED Requirements
- Proposal
- ADDED Requirements
- ADDED Requirements
- Proposal
- 2026-12-14-webui-acceptance-polish/proposal.md
- 2026-12-14-webui-guide-overview/proposal.md
- Proposal
- Proposal
- Proposal
- createLogger
- depth-pass.test.ts
- OA-24 brand derivatives: owner review draft (2026-12-13)
- ADR-031 — Configuration: JSON files with schema; repository files may only tighten
- Worker procedure
- M9-06 TUI evidence: real tmux captures (CORRECTION 1 + addendum, CORRECTION 2, CORRECTION 3)
- Design: M2-01 Provider catalogue
- 2026-12-10-m2-09-provider-quota-view/proposal.md
- 2026-12-10-m3-08-release-0-3-wiring/tasks.md
- Tasks: M9-04 Roles designer backend (GitHub #86)
- Proposal: product-screens-refresh (R-J02)
- Tasks
- 2026-12-13-webui-projects-agents-pages/proposal.md
- 2026-12-14-review-workspace-contract-diff/proposal.md
- Requirement: Three-layer catalogue
- Architect failover evidence
- Scratch home — safe isolated paths for owner acceptance
- Tasks: M1-07 Loopback API module
- Design: product-screens-refresh (R-J02)
- Requirement: Overview shows the current architect lease
- Proposal
- Requirement: Overview follows the brand guide layout
- Requirement: Tasks table follows the brand guide
- Requirement: Owner can steer a task with a note
- Design
- ADDED Requirements
- Proposal
- ADDED Requirements
- Requirement: Agent plugin setup subcommands
- Requirement: Controller transition chokepoint
- Requirement: Fenced worker calls
- Requirement: Review queue recording and human approval gate
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Requirement: Environment is cleared to an allowlist plus selected-account variables
- Requirement: MCP task tools are DevWeft-hosted and fencing-checked
- Requirement: Serve supervises the process adapter
- 2026-12-10-m3-08-release-0-3-wiring/design.md
- ADDED Requirements
- 2026-12-13-opencode-sandbox-standalone/proposal.md
- ADDED Requirements
- 2026-12-13-ops-lease-holder-git/proposal.md
- ADDED Requirements
- _holder_epoch_ack_t
- ADDED Requirements
- 2026-12-13-sandbox-toolchain-paths/proposal.md
- ADDED Requirements
- 2026-12-13-tui-mission-control-guide/proposal.md
- 2026-12-13-webui-architect-panel/proposal.md
- 2026-12-13-webui-tasks-table/proposal.md
- 2026-12-13-webui-tasks-table/tasks.md
- ADDED Requirements
- 2026-12-13-worker-task-prompt/proposal.md
- ADDED Requirements
- 2026-12-14-steerable-states/proposal.md
- 2026-12-14-steering-delivery-guarantee/proposal.md
- 2026-12-14-website-hero-guide/proposal.md
- 2026-12-14-website-hero-guide/tasks.md
- Tasks
- 2026-12-14-worker-state-history/proposal.md
- 2026-12-14-worker-state-history/tasks.md
- Requirement: Roles subcommands manage the designer through the loopback API
- Requirement: Task contract validation and draft creation
- Requirement: Every section page carries an area eyebrow
- Requirement: Interactive architecture and provider education
- Requirement: Multi-route product explainer
- Requirement: Agent-manager exit reasons map session state to lifecycle reasons
- Requirement: Stop and crash kill the whole process tree
- Requirement: The dispatcher chooses the worker model from the coder role chain
- Requirement: The process adapter owns per-attempt logs and never kills work
- Requirement: Worker output goes to the per-attempt log through the redactor
- OpenStream
- Owner-action register
- 1. Quota view
- Tasks
- Tasks
- cli Specification
- Requirement: Non-TTY degradation
- Requirement: Version check on connect
- controller Specification
- Requirement: Completion waits for undelivered owner notes
- Requirement: Persisted attempt accounting
- Requirement: Renderers never fabricate unknown states
- Requirement: Failover preserves a dirty integration worktree
- Requirement: Stale REVIEW does not block unrelated work
- Requirement: Worker cleanup requires completion evidence
- Requirement: Admission and approval scope
- Requirement: Detail shows the task conversation
- Requirement: Live log lines are readable
- Requirement: Owner can steer a task from the terminal
- Requirement: Task list rows are one line
- Requirement: TUI reads the live dashboard
- Requirement: Agent, knowledge and settings pages use the guide's language
- Requirement: Agents page shows architect, workers and recent incidents
- Requirement: Agents page shows worker state history
- Requirement: Command palette reaches every section
- Requirement: History route lists task transitions
- Requirement: Motion respects reduced-motion
- Requirement: Overview follows the brand guide layout
- Requirement: Overview shows the current architect lease
- Requirement: Overview shows the project workstream
- Requirement: Owner can steer a task with a note
- Requirement: Plugin text rendered inert
- Requirement: Task diff comes from the task branch
- Requirement: Tasks state column and review-versus-verified honesty
- Requirement: Tasks table follows the brand guide
- Requirement: Work, provider and activity pages use the guide's table language
- Requirement: Architecture hub remains keyboard-complete
- worker-execution Specification
- Requirement: Agent CLI definitions are small and version-gated
- Requirement: Agent definitions declare home sign-in folders, resolved at launch
- Requirement: Agent-manager adapter refuses L1 and missing CLI starts
- Requirement: Agent-manager stop kills and archives only its own session
- Requirement: Execution backend is selected by config with process as default
- Requirement: Host git on agent checkouts ignores host git configuration
- Requirement: L1 runs on Linux confined by bubblewrap
- QuotaViewRow
- Contributing
- product-screens-refresh-2026-12-14/EVIDENCE.md
- 2026-12-13-live-attempt-lease-renewal/tasks.md
- 2026-12-13-opencode-sandbox-standalone/tasks.md
- 2026-12-13-ops-lease-holder-git/tasks.md
- 2026-12-13-product-screens-refresh/tasks.md
- 2026-12-13-sandbox-toolchain-paths/tasks.md
- 2026-12-13-webui-projects-agents-pages/tasks.md
- 2026-12-14-review-workspace-contract-diff/design.md
- 2026-12-14-review-workspace-contract-diff/tasks.md
- 2026-12-14-steerable-states/tasks.md
- 2026-12-14-webui-acceptance-polish/design.md
- 2026-12-14-webui-acceptance-polish/tasks.md

## God Nodes (most connected - your core abstractions)
1. `eligible()` - 204 edges
2. `ServeHandler` - 192 edges
3. `openStore()` - 192 edges
4. `Store` - 161 edges
5. `createApiServer()` - 134 edges
6. `DataRoots` - 116 edges
7. `Store` - 107 edges
8. `sanitize()` - 101 edges
9. `check()` - 96 edges
10. `Requirements` - 89 edges

## Surprising Connections (you probably didn't know these)
- `Architect review (2026-12-11)` --references--> `RolesSeam`  [INFERRED]
  openspec/changes/archive/2026-12-11-m9-04-roles/design.md → packages/devweft/src/api/api.ts
- `5. Gates` --references--> `RolesSeam`  [INFERRED]
  openspec/changes/archive/2026-12-11-m9-04-roles/tasks.md → packages/devweft/src/api/api.ts
- `What Changes` --references--> `errorMessageFor()`  [INFERRED]
  openspec/changes/archive/2026-12-13-app-e2e-sea-licences-notices-embed/proposal.md → packages/devweft/src/api/api.ts
- `D5: Rejected — extract embedded assets to a temporary dist at startup` --references--> `serveUiFile()`  [INFERRED]
  openspec/changes/archive/2026-12-13-sea-embed-web-ui-assets/design.md → packages/devweft/src/api/api.ts
- `FeatureRange paraphrase (lines 1-33)` --references--> `createApiServer()`  [INFERRED]
  docs/research/evidence/egm-proof/comprehension_report.md → packages/devweft/src/api/api.ts

## Import Cycles
- 2-file cycle: `packages/devweft/src/checkout/diff.ts -> packages/devweft/src/checkout/index.ts -> packages/devweft/src/checkout/diff.ts`
- 2-file cycle: `packages/devweft/src/models/index.ts -> packages/devweft/src/models/resolve.ts -> packages/devweft/src/models/index.ts`
- 2-file cycle: `packages/devweft/src/execution/agentmanager/index.ts -> packages/devweft/src/execution/index.ts -> packages/devweft/src/execution/agentmanager/index.ts`
- 2-file cycle: `packages/devweft/src/learning/learning.ts -> packages/devweft/src/learning/present.ts -> packages/devweft/src/learning/learning.ts`

## Communities (1235 total, 83 thin omitted)

### Community 0 - "ADDED Requirements"
Cohesion: 0.18
Nodes (11): ADDED Requirements, Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: Task contract, Requirement: Work continues without an architect, Scenario: Architect plans a task in draft state, Scenario: Eligible candidate is leased, Scenario: Incomplete draft stays out of the scheduler (+3 more)

### Community 2 - "harness.py"
Cohesion: 0.14
Nodes (12): main(), pump(), winsize(), free_port(), main(), winsize(), main(), pump() (+4 more)

### Community 3 - "tui.tsx"
Cohesion: 0.13
Nodes (16): m, target, follow(), metricsWriter(), ADR-0018, App(), App(), count0() (+8 more)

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
Nodes (42): Activation scope and deactivation (lease-tied), Context, McpToolDescriptor, McpToolOutcome, ActiveSpecialist, CandidateRow, createSpecialistActivator(), activateSpecialists() (+34 more)

### Community 13 - "cli.test.ts"
Cohesion: 0.13
Nodes (10): MAIN, REPO_ROOT, RunResult, ServeFixture, StatusStubMime, statusStubServer(), tempHome(), ADR-0018 (+2 more)

### Community 14 - "store/index.ts"
Cohesion: 0.04
Nodes (30): AddRemoteSessionInput, AppendEventInput, CatalogueSnapshotInput, InsertSkillIntakeInput, InterruptAttemptInput, ListEventsInput, Migration, OpenStoreOptions (+22 more)

### Community 15 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (18): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running, Scenario: ready to blocked when a decision is needed (+10 more)

### Community 16 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (19): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running (+11 more)

### Community 17 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, Requirement: Config commands validate before writing, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings, Requirement: Schema rejects secrets, remote-access and runtime state, Requirement: Schema validation reports file and key path, Requirement: Widening project values are ignored, reported and approval-bound (+27 more)

### Community 18 - "client.ts"
Cohesion: 0.03
Nodes (101): 4. CLI command (cli), D10. CLI (`devweft onboard`), AboutOptions, LicenceEntry, ADR-0028, AccountApiClient, AccountCommandOptions, parseUntil() (+93 more)

### Community 19 - "ADDED Requirements"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Purpose, REMOVED Requirements, Requirement: Controller crash restart reconciliation, Requirement: Limit-pause recovery, Requirement: No eligible model, Requirement: Stale-writer refusal, Scenario: Account limit pause recovery (+5 more)

### Community 20 - "config/index.ts"
Cohesion: 0.06
Nodes (54): D5. Widening approval binding (settles archived OQ1, config side), D8. Public port shape, 3. Writers, D8. `config` commands (M1-03b deferred), Open questions settled, 1. Preset-derived effective defaults in `loadConfig` (ADR-031), 4. Serve wiring (ADR-017), 5. CLI (ADR-017, ADR-020) (+46 more)

### Community 21 - "config.yaml"
Cohesion: 0.15
Nodes (12): guidance, guidance, context, operations, apply, archive, rules, design (+4 more)

### Community 22 - "Requirements"
Cohesion: 0.06
Nodes (34): controller-recovery Specification, Purpose, Requirement: Controller crash restart reconciliation, Requirement: Exhausted tasks are escalated for review, Requirement: Leadership stale refusal, Requirement: Limit-pause recovery, Requirement: No eligible model, Requirement: Recovery leasing uses different-provider candidates (+26 more)

### Community 23 - "ADDED Requirements"
Cohesion: 0.04
Nodes (45): ADDED Requirements, Purpose, Requirement: A logging failure never stops a task, Requirement: JSON-lines log format, Requirement: Log files for controller and workers, Requirement: Logs command reads local logs, Requirement: One redactor runs before every sink, Requirement: Redactor matches registered secrets and built-in token shapes (+37 more)

### Community 24 - "devweft_watchdog.py"
Cohesion: 0.02
Nodes (101): 2026-12-11 — epoch 5: Cursor activation delivery fix, Approach, Context, Design: ops-lease-handover-holder-id, Goals / Non-Goals, Open questions, Platform, Risks (+93 more)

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
Cohesion: 0.14
Nodes (14): Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: Loopback HTTP/JSON and SSE task endpoints, Requirement: Task contract, Requirement: Work continues without an architect, Requirements, Scenario: Architect plans a task in draft state, Scenario: Eligible candidate is leased (+6 more)

### Community 29 - "ADR-028 — Release milestones, validation gates and branch policy"
Cohesion: 0.18
Nodes (11): ADR-028 — Release milestones, validation gates and branch policy, Alternatives, Amendment 2026-12-10: licence expressions, Branch policy, Consequences, Context, Decision, Evidence (+3 more)

### Community 30 - "src/api.ts"
Cohesion: 0.04
Nodes (129): M10-03 setup wizard + providers hub — screenshot evidence, 1. Sources cited, Decisions, Design: M10-03 Guided setup wizard and providers hub (web) (#94), Open questions settled, 1. OpenSpec, 2. Pure models (tests first), 3. API client (additive) (+121 more)

### Community 31 - "ADDED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+29 more)

### Community 32 - "eligible"
Cohesion: 0.02
Nodes (114): Requirement: Ranking runs only on the eligible set, Scenario: Ineligible high-merit candidate is excluded, Scenario: Ranking adds no candidate, 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1-5), 3. Integration, Tasks, Context (+106 more)

### Community 33 - "ADR-015 — Provider gateway: optional, replaceable, API-key/local only"
Cohesion: 0.25
Nodes (8): ADR-015 — Provider gateway: optional, replaceable, API-key/local only, Alternatives, Consequences, Context, Decision, Gate result, Open conditions (before Magpie is enabled by default anywhere), Reversal

### Community 34 - "sea.ts"
Cohesion: 0.09
Nodes (32): D7: CI and smoke assert the embedded leg as required, Impact, buildSea(), buildSeaConfig(), checksumLine(), isSeaSupported(), majorVersion(), runBin() (+24 more)

### Community 35 - "home"
Cohesion: 0.05
Nodes (30): Task 1.4 evidence (2026-12-12, same claim), _architect_roster_view(), check(), cmd_hook(), cmd_logs(), cmd_mode(), cmd_pause(), cmd_run() (+22 more)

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

### Community 42 - "detailColumnRows"
Cohesion: 0.07
Nodes (32): States (before), 1. Implementation, Tasks, TUI_PALETTE, aidsOn, detailText(), explanation, NOW (+24 more)

### Community 43 - "ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands"
Cohesion: 0.29
Nodes (7): ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 44 - "ADR-021 — Provider catalogue, model eligibility and account policy"
Cohesion: 0.29
Nodes (7): ADR-021 — Provider catalogue, model eligibility and account policy, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 45 - "plan_lease"
Cohesion: 0.02
Nodes (100): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs, State and Verification Notes (+92 more)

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

### Community 52 - "Reason"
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

### Community 56 - "web/src/main.tsx"
Cohesion: 0.03
Nodes (133): Findings and fixes (task 2.1), Architect review (2026-12-10), Decisions, Dependencies (exact pins, installed only in this worktree), Design — M5-01 web UI foundation, Living-spec scenarios: covered here or deferred, Platform differences (Linux, macOS, Windows), Testing notes (+125 more)

### Community 57 - "sess"
Cohesion: 0.07
Nodes (25): 1. Existing watchdog, 2. Review and records, Evidence (2026-12-12, baseline 568e91c), Review correction 2 (2026-12-12, last pre-drill blocker): gated roadmap evidence, Review corrections (2026-12-12, independent review of the first pass), Context, classify(), _condition_fingerprint() (+17 more)

### Community 58 - "ref_node_path"
Cohesion: 0.03
Nodes (74): Context, D2. Injected ports (no shell, no network in tests), What Changes, Scenario → test map, 1. Shared helper + pointer validation (checkout/), 2. Leak-guard diff hardening (vault/), 3. Security tests (node:test, deterministic, no network), 4. Validation (run 2026-12-13, this worktree) (+66 more)

### Community 59 - "agentmanager/index.ts"
Cohesion: 0.06
Nodes (38): D9. Log wiring, What Changes, 1. Specification, 2. Implementation, 4. Tests (node:test, fake CLI runner — never the real CLI), 5. Checks, Tasks: agent-manager ExecutionBackend (M2-07), FakeAmState (+30 more)

### Community 60 - "ADR-035 — No telemetry; no automatic network calls the user did not configure"
Cohesion: 0.33
Nodes (6): ADR-035 — No telemetry; no automatic network calls the user did not configure, Alternatives, Consequences, Context, Decision, Reversal

### Community 61 - "Research and component selection"
Cohesion: 0.33
Nodes (6): Current research checkpoint, Known failure pattern motivating design, Method, Priority questions, Priority research groups, Research and component selection

### Community 62 - "playwright.ts"
Cohesion: 0.05
Nodes (38): What ran, defaultPlaywrightImporter(), PwBrowser, PwChromium, PwContext, PwCookie, PwImporter, PwModule (+30 more)

### Community 63 - "mcp/index.ts"
Cohesion: 0.02
Nodes (122): 0. Approval, 3. MCP tool (mcp), 5. Fail-safe integration (serve + api), 6. Validation, 7. Lead architect, Tasks, 2. Implementation (tests first, `node:test`, next to the code), 6a. Correction 2: worker-exit lifecycle transition (relaunch loop) (+114 more)

### Community 64 - "Requirements"
Cohesion: 0.03
Nodes (73): provider-eligibility Specification, Purpose, Requirement: Account state gates eligibility, Requirement: API keys are accessed only through the settling keychain method, Requirement: Capability fits the role, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Eligibility candidates are backed by provider evidence, Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry (+65 more)

### Community 65 - "ServeHandler"
Cohesion: 0.04
Nodes (57): D4. CLI (`devweft account …`, ADR-020), 3. Selection wiring, Decisions, MCP tool (mcp/index.ts), Ownership: one controller-owned index, 1. Controller ownership (serve), D9. HTTP surface: one local-scope route, human-principal gate in serve, Tasks: M6-04 learning support (student preset) (+49 more)

### Community 66 - "Requirements"
Cohesion: 0.03
Nodes (57): configuration Specification, Purpose, Requirement: Config commands validate before writing, Requirement: M1 key inventory, defaults and widening-hash approval binding, Requirement: M2 key inventory for catalogue refresh and gateway, Requirement: maxWorkers caps parallel workers, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings (+49 more)

### Community 67 - "Requirement: Redactor matches registered secrets and built-in token shapes"
Cohesion: 0.04
Nodes (47): logging Specification, Purpose, Requirement: A logging failure never stops a task, Requirement: JSON-lines log format, Requirement: Log files are owner-only, Requirement: Log files for controller and workers, Requirement: Logs command reads local logs, Requirement: One redactor runs before every sink (+39 more)

### Community 68 - "Requirement: Fenced leases and stale-writer refusal"
Cohesion: 0.29
Nodes (7): Requirement: Fenced leases and stale-writer refusal, Scenario: Acquire is compare-and-set, Scenario: Foreign-key violations are refused, Scenario: Released or expired lease cannot write, Scenario: Renewal extends expiry and keeps the token, Scenario: Stale token write is refused and recorded, Scenario: Tokens strictly increase across leases

### Community 69 - "MODIFIED Requirements"
Cohesion: 0.05
Nodes (43): MODIFIED Requirements, Requirement: Account state gates eligibility, Requirement: Capability fits the role, Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry, Requirement: Only listed models are eligible, Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free, Requirement: Project allow and deny lists filter eligibility, deny wins, Requirement: Reasons form a closed set, are all reported, in canonical order (+35 more)

### Community 70 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.05
Nodes (41): MODIFIED Requirements, Requirement: Allowed state transitions, Requirement: Checkpoints, Requirement: Eligibility-gated leasing, Requirement: Global and per-project concurrency limits, Requirement: Interruption and recovery transitions, Requirement: Review queue and ai/integration integration, Requirement: Task contract (+33 more)

### Community 71 - "ref_node_assert"
Cohesion: 0.02
Nodes (90): freshStore(), HUMAN, freshStore(), okClient(), stubClient(), StubReply, ADR-0023, freeCandidate() (+82 more)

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
Cohesion: 0.05
Nodes (38): ADDED Requirements, MODIFIED Requirements, Requirement: Agent CLI definitions are small and version-gated, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: Exit reasons map to task-lifecycle events, Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Requirement: Stop and crash kill the whole process tree, Requirement: The process adapter owns per-attempt logs and never kills work (+30 more)

### Community 78 - "controller/index.ts"
Cohesion: 0.07
Nodes (47): D3. `serve` wiring, D5. Controller wiring: reconcile on restart and tick; vacancy never blocks work, ensureReconciled(), ALLOWED, branchFor(), escapeRegExp(), SATISFIED, slugify() (+39 more)

### Community 79 - "skills/index.ts"
Cohesion: 0.06
Nodes (71): Acceptance criteria, Per-task activation (spec: Per-task activation, Activation refuses…), ApproveSkillInput, ClassifiableFinding, DecideIntakeOptions, IntakeDecision, OverrideSkillInput, RejectSkillInput (+63 more)

### Community 80 - "learning/learning.ts"
Cohesion: 0.05
Nodes (47): Impact, 2. The `learning/` module (ADR-017, ADR-021, ADR-025, ADR-029), Context, Decisions, Design, Goals / Non-Goals, Open questions, Risks / Trade-offs (+39 more)

### Community 81 - "Tasks"
Cohesion: 0.50
Nodes (3): 1. Documentation completeness, 2. Validation, Tasks

### Community 82 - "store.ts"
Cohesion: 0.03
Nodes (37): AccountDbRow, AttemptDbRow, CatalogueSnapshotDbRow, CheckpointDbRow, EventDbRow, EvidenceDbRow, KNOWN_REMOTE_SCOPES, LeadershipConfigDbRow (+29 more)

### Community 83 - "accounts/index.ts"
Cohesion: 0.18
Nodes (16): clearLimitPause(), ADR-0021, attemptCountsLast24h(), attemptProvider(), buildQuotaView(), BuildQuotaViewOptions, QuotaAvailability, QuotaReader (+8 more)

### Community 84 - "ADDED Requirements"
Cohesion: 0.06
Nodes (33): ADDED Requirements, Purpose, Requirement: Append-only events with never-reused ids, Requirement: Checkpoints save without changing status, Requirement: Crash safety under SIGKILL, Requirement: Fenced leases and stale-writer refusal, Requirement: Forward-only numbered migrations, Requirement: Open a WAL single-writer store (+25 more)

### Community 85 - "MODIFIED Requirements"
Cohesion: 0.07
Nodes (29): MODIFIED Requirements, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin, Requirement: Single error envelope, Requirement: SSE streams resume by event id (+21 more)

### Community 86 - "MODIFIED Requirements"
Cohesion: 0.06
Nodes (32): MODIFIED Requirements, Requirement: Approval scope gate, Requirement: CLI exit codes, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history, Requirement: Non-TTY degradation, Requirement: Untrusted output rendered as data (+24 more)

### Community 87 - "2. Modules and ports"
Cohesion: 0.07
Nodes (24): 1. Runtime topology, 2. Modules and ports, 3. Data, 4. Main flows, 5. Trust zones, 6. Packaging and platforms, 7. Architecture questions closed for Point 2, Data folder layout (roots: [ADR-032](../decisions/ADR-032-DATA-ROOTS.md)) (+16 more)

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
Cohesion: 0.05
Nodes (36): client-api Specification, Purpose, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin, Requirement: Project registry endpoints, Requirement: Remote session cookie admission (+28 more)

### Community 93 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, remote-access Specification, Requirement: Allowed hosts are exact and changes need https Origin, Requirement: Bearer token never accepted remotely, Requirement: Default remote scopes are read and approve, Requirement: No remote settings in files, Requirement: Pairing codes are local, single-use, 5-minute (+27 more)

### Community 94 - "run-browser-evidence.ts"
Cohesion: 0.05
Nodes (34): check(), here, makeSink(), pw, results, runEngine(), Shot, shots (+26 more)

### Community 95 - "execution/index.ts"
Cohesion: 0.06
Nodes (45): 3.2 Sandbox (incl. OA-20 Linux-only note for M10-06), F1 — M10-06 (`worker-sandbox`) is the one real defect in the integrated build, D2. Start sequence and the lease gate, 7. Sandbox binds and doctor (failing-first), tokenEconomizerBindsInfo(), AgentHomeBase, AgentHomeFolder, AgentLaunchPaths (+37 more)

### Community 96 - "Requirement: Checkpoints"
Cohesion: 0.50
Nodes (4): Requirement: Checkpoints, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Resume from latest checkpoint

### Community 97 - "Requirement: Leases with fencing tokens"
Cohesion: 0.40
Nodes (5): Requirement: Leases with fencing tokens, Scenario: Acquire while leased is refused, Scenario: Lease renewal extends expiry, Scenario: Renew with a stale token is refused, Scenario: Tokens increase across a task's leases

### Community 98 - "api/api.ts"
Cohesion: 0.03
Nodes (87): ADR-0033, F-06 — **FYI / no defect:** loopback admission design is sound, F-07 — **FYI / no defect:** redaction covers logs, API bodies, SSE and plugin output, F-10 — **FYI / no defect:** path traversal on project roots and UI serving, Shared contracts (owned here), 3. Implement (GREEN), 2. API route (api), Approval and dependencies (+79 more)

### Community 99 - "Decisions"
Cohesion: 0.09
Nodes (20): ADR-034 open questions (settled), Context, Decisions, Design: M7-04 specialist integrations, File outputs as evidence, Goals / Non-Goals, Migration Plan, Open questions (+12 more)

### Community 100 - "Requirement: Per-task checkout"
Cohesion: 0.25
Nodes (8): Requirement: Per-task checkout, Scenario: A commit in the clone does not move main, Scenario: Checkout created on lease, Scenario: Cleanup leaves main untouched, Scenario: Existing task branch and checkout are reused on resume, Scenario: Invalid task id, project id or slug is refused before git runs, Scenario: Provider returns the sandbox mount paths, Scenario: Removal is idempotent and touches only the clone

### Community 101 - "Requirement: Store schema"
Cohesion: 0.40
Nodes (5): Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 103 - "ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development"
Cohesion: 0.33
Nodes (6): ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development, Alternatives, Consequences, Context, Decision, Reversal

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
Cohesion: 0.12
Nodes (16): Requirement: Agent-manager worker environment is reported uncleared, Requirement: Controller owns worker task-tool mutations, Requirement: Each attempt's prompt is its task contract, Requirement: Exit transitions are fenced and silent exits are worker loss, Requirement: Live attempts keep their task lease, Requirement: OpenCode runs inside the sandbox it is given, Requirement: Task attempts commit under a fixed worker identity, Requirements (+8 more)

### Community 121 - "Requirements"
Cohesion: 0.11
Nodes (18): Requirement: .git validation never follows symlinks, Requirement: Host git on agent checkouts ignores external diff drivers, Requirement: L0 is always available with clone, allowlist, group kill and limits, Requirement: L0 runs on Windows labelled reduced isolation, Requirement: M10-06 protected executable subpaths are unaffected, Requirement: Owner-chosen toolchain folders are visible read-only, Requirement: The trusted project repository keeps its own configuration, Requirements (+10 more)

### Community 122 - "SandboxLevel"
Cohesion: 0.09
Nodes (23): 9. Skills applied, Contract implemented, Deferred to later tasks (named in the delta spec, not implemented here), Design: Per-task checkout with `git clone --shared` (M1-09), How `create` works, How `remove` works, Inputs and authority, Open questions from the archived designs, and how this change settles them (+15 more)

### Community 123 - "CliIo"
Cohesion: 0.06
Nodes (33): Captured, Capture, Capture, CliIo, fail(), KeyApiClient, KeyCommandOptions, parseWhen() (+25 more)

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
Cohesion: 0.07
Nodes (54): Tasks: M9-06 terminal mission control, Context, dashboardRowsFromUnknown(), renderTui(), ADR-0020, ADR-0041, TUI_THEME_PROPS(), TuiApp() (+46 more)

### Community 128 - "FailureState"
Cohesion: 0.03
Nodes (102): 2. Web, 10. Correction: honest unknown tile, 11. Correction: phone tiles + bottom-bar clearance, 12. Correction: recheck + report, 1. OpenSpec, 2. Navigation grouping, 3. Overview control center, 4. Tasks / review restyle (+94 more)

### Community 129 - "onboarding.ts"
Cohesion: 0.07
Nodes (47): SyncCounts, ADR-0017, ADR-0018, ADR-0021, ADR-0025, ADR-0028, ADR-0029, bulletItems() (+39 more)

### Community 130 - "Requirements"
Cohesion: 0.05
Nodes (39): knowledge-index Specification, Purpose, Requirement: BM25 word index always on, trigram opt-in, Requirement: Deletions leave the index, Requirement: Incremental sync by content hash, Requirement: Indexed content classes, Requirement: No embeddings or model calls in the default path, Requirement: One rebuildable index file per project (+31 more)

### Community 131 - "ADDED Requirements"
Cohesion: 0.05
Nodes (38): ADDED Requirements, Purpose, Requirement: Cheapest qualifying engine is selected, Requirement: Engine bound to loopback only, Requirement: Engine capability declaration, Requirement: Engine crash mid-check ends the attempt without passing, Requirement: Fallback after error is DOM-only and logged, Requirement: No engine installed, no silent install (+30 more)

### Community 132 - "Requirement: Fallback after error is DOM-only and logged"
Cohesion: 0.50
Nodes (4): Requirement: Fallback after error is DOM-only and logged, Scenario: DOM fallback exhausted, Scenario: DOM task falls back after light-engine failure, Scenario: Visual check never falls back to the light engine

### Community 133 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: Inspection never executes skill code, Requirement: Licence detection and unknown licence, Scenario: Install script is not run during inspection, Scenario: Known licence is recorded, Scenario: Lifecycle hook is not run during inspection, Scenario: Unknown licence goes to human review (+1 more)

### Community 134 - "Requirement: Inspection never executes skill code"
Cohesion: 0.67
Nodes (3): Requirement: Inspection never executes skill code, Scenario: Install script is not run during inspection, Scenario: Lifecycle hook is not run during inspection

### Community 135 - "openStore"
Cohesion: 0.01
Nodes (191): D6. UI sessions: hash computed by the api, storage owned by the store (ADR-018), Shared contracts, API route (api/api.ts), Context, 5. Serve wiring (`cli/serve.ts`), OFFERS, Resp, setup() (+183 more)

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
Nodes (24): 0. Build and scratch space (about 2 minutes), 1. Start the controller and open the web UI (about 1 minute), 2. Glance at Overview (about 1 minute), 3. Run the setup wizard (about 3 minutes), 4. Add the scratch project and plan one safe task (about 3 minutes), First 10 minutes, Where to go next, 0. Setup (5 minutes) (+16 more)

### Community 140 - "Requirement: Agent Skills validation"
Cohesion: 0.33
Nodes (6): Requirement: Agent Skills validation, Scenario: Invalid name format is high, Scenario: Missing description is high, Scenario: Missing SKILL.md is high, Scenario: Name not matching parent folder is high, Scenario: Oversize description is high

### Community 141 - "Requirement: Tree digest"
Cohesion: 0.33
Nodes (6): Requirement: Tree digest, Scenario: Added file changes digest, Scenario: Content edit changes digest, Scenario: Digest is stable across copies, Scenario: Executable-bit change changes digest, Scenario: Symlink retarget changes digest

### Community 142 - "browser.ts"
Cohesion: 0.06
Nodes (56): What ran, D5. Fallback is DOM-only, logged, and never crosses fidelity, D6. Loopback-only binding, AcquiredEngine, bindingHost(), bindingPort(), BrowserCapability, BrowserManagerError (+48 more)

### Community 143 - "rank"
Cohesion: 0.04
Nodes (57): 3.3 Providers / gateway, Contract implemented, Deferred (named, not implemented here), Design: Pure deterministic merit ranking (M2-04), Deterministic order and canonical tie-break, Eligibility boundary (defensive filter), explain(), Free-only single-model mode (+49 more)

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
Cohesion: 0.06
Nodes (56): Decisions, 3. Risk classification and decision policy, Tasks: M3-05 — Skill registry (#48), Architect review (2026-12-10), Decisions, Design: M7-02 plugin intake core (part A), Scenario → test map (living spec, `openspec/specs/plugin-intake/spec.md`), Shared contracts (verbatim from the living spec / ADR-034) (+48 more)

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
Cohesion: 0.05
Nodes (38): Requirement: Agent plugin offers disclose changes and install only after consent, Requirement: Diffs shown in a viewer, Requirement: Doctor surface reachable from Settings, Requirement: Mermaid diagrams sandboxed, Requirement: New task dialog accessibility, Requirement: Overview matches the brand-guide mock, Requirement: Phone content keeps a readable gutter, Requirement: Premium shell accessibility audit evidence (+30 more)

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
Cohesion: 0.04
Nodes (44): Purpose, Requirement: A new version needs fresh acceptance, Requirement: Acceptance is recorded with the version before install, Requirement: CI refuses a disallowed or undetectable licence, Requirement: Declining the terms changes nothing, Requirement: Licence view on CLI and web UI, Requirement: Lightpanda stays an external binary while its licence is parked, Requirement: NOTICE text is carried where required (+36 more)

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
Nodes (48): architect-leadership Specification, Purpose, Requirement: Anti-flap minimum hold time, Requirement: Exactly one fenced leader per project, Requirement: Handover when the leader becomes ineligible, Requirement: Leadership configuration is validated and durable, Requirement: Leadership events are recorded, Requirement: Leadership events never stall the scheduler tick (+40 more)

### Community 180 - "Requirements"
Cohesion: 0.17
Nodes (12): Requirement: about licences without Ink, Requirement: Honest draft label in human task output, Requirement: Task egm-review subcommand runs through the loopback API, Requirement: Untrusted output rendered as data, Requirements, Scenario: Control sequences in log content are inert, Scenario: EGM review prints the outcome, Scenario: EGM review subcommand with no controller is unreachable (+4 more)

### Community 181 - "Requirements"
Cohesion: 0.05
Nodes (41): device-profile Specification, Purpose, Requirement: A missing tool is reported absent and offered only later, Requirement: Concurrency recommendation never exceeds the configured caps, Requirement: Detection is read-only with no network call and no install, Requirement: Device profile detects the documented fields, Requirement: Every install is offered with size, source and licence, and runs only on agreement, Requirement: Every reading carries a source and a confidence (+33 more)

### Community 182 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush (+23 more)

### Community 183 - "Requirements"
Cohesion: 0.06
Nodes (31): git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush, Requirement: GitHub operations require their scope (+23 more)

### Community 184 - "Requirement: Eligibility candidates are backed by provider evidence"
Cohesion: 0.29
Nodes (6): ADDED Requirements, MODIFIED Requirements, Requirement: Eligibility candidates are backed by provider evidence, Scenario: Configured model has missing evidence, Scenario: Gateway alias hides an unverified fallback, Scenario: Verified gateway members pass the same policy

### Community 185 - "Requirements"
Cohesion: 0.11
Nodes (18): knowledge-search Specification, Purpose, Requirement: Default path makes no network or model call, Requirement: Empty or corrupt index fails safe, Requirement: Optional adapters behind the KnowledgeIndex port, Requirement: Result shape and rank order, Requirement: Results are labelled data, never instructions, Requirements (+10 more)

### Community 186 - "ADDED Requirements"
Cohesion: 0.08
Nodes (23): ADDED Requirements, project-onboarding Specification, Purpose, Requirement: Import creates draft tasks from existing specs, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning (+15 more)

### Community 187 - "Requirements"
Cohesion: 0.08
Nodes (25): project-onboarding Specification, Purpose, Requirement: Import creates draft tasks from existing specs, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning, Requirement: Onboarding can be skipped, repeated or deferred (+17 more)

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
Cohesion: 0.09
Nodes (23): Requirement: Archived work kept out of the active list, Requirement: Bracketed paste handling, Requirement: Dashboard feature detection, Requirement: Failed count stays visible in the header, Requirement: Machine and runs status panels, Requirement: Mission Control layouts per §08, Requirement: Per-task next action in the detail column, Requirement: Resize handling (+15 more)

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

### Community 200 - "sync.ts"
Cohesion: 0.11
Nodes (25): classifyPath(), CODE_EXTENSIONS, DOC_EXTENSIONS, EXCLUDED_DIR_NAMES, isExcludedDirName(), isSecretPath(), ADR-0025, escapeRegExpChar() (+17 more)

### Community 201 - "vault/index.ts"
Cohesion: 0.04
Nodes (97): Skills applied, Alternatives considered, Context and evidence, Decision: one shared hardened helper in `checkout/`, Design: host-git-hardening (R-M03, #114), Not covered (explicit), Open questions, Platform differences (ADR-023) (+89 more)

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
Cohesion: 0.06
Nodes (61): Specialist manifest block (manifest.ts), L0OptIn, PendingCall, PLUGIN_RPC_ERROR_CODES, PluginHostErrorCode, PluginState, PortStatus, RegisteredManifest (+53 more)

### Community 206 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 207 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Shared contracts (+3 more)

### Community 208 - "cli/index.ts"
Cohesion: 0.08
Nodes (24): 1. Tests first, 2. Implementation, 3. Verification, Out of scope (later tasks), CliResult, COMMAND_USAGE, EgmReviewSummary, EXIT_TABLE (+16 more)

### Community 209 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 210 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 211 - "parse_quota_reset"
Cohesion: 0.07
Nodes (25): D2. Reset parsing: extend the existing parser, don't replace it, Requirement: Codex and Claude reset-time parsing, Scenario: Claude calendar reset with explicit timezone, Scenario: Codex absolute reset with ordinal date, Scenario: Invalid reset never overwrites a valid anchor, Scenario: Unparsable reset yields no deadline, 1. Reset parsing (Codex absolute + Claude calendar), 4. Exhausted-target suppression and short continuations (+17 more)

### Community 212 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Shared contracts (+3 more)

### Community 213 - "roles/index.ts"
Cohesion: 0.03
Nodes (80): 5. Role rule (`roles/index.ts`), 1. Specification, 2. Overlay write path (TDD), 3. Recipes module + bundled data (TDD), 5. CLI commands (TDD), 6. Gates, Correction 1 (post-merge review, owner's machine run), Tasks: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88) (+72 more)

### Community 214 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 215 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 216 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 218 - "src/dashboard.ts"
Cohesion: 0.03
Nodes (84): Link check, ?1 note - task-id shape (first attempt, worker error, recorded honestly), Artifacts, Defect re-checks (D1/D2/D4) in the current tree and binary, Installed-SEA acceptance (R-L01) - human-style E2E on the review prefix, Other observations (not defects), Reproduce (summary), Stop state (+76 more)

### Community 219 - "transparency.ts"
Cohesion: 0.10
Nodes (31): Optional-install terms module (`packages/devweft/src/transparency/`), Scenario coverage, Tasks: M6-03 third-party transparency completion, ADR-0017, ADR-0018, ADR-0026, ADR-0028, ADR-0029 (+23 more)

### Community 220 - "ExecutionBackend"
Cohesion: 0.04
Nodes (54): Continuity and failure, Proposed architecture, Selection principles, Subsystems, Agent Manager versus Ordewell for execution, Integration-first decision matrix, Requirements, Verified components (2026-12-09, this machine) (+46 more)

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
Cohesion: 0.17
Nodes (19): ADR-0023, ADR-0035, clampWorkerOverride(), DEFAULT_LOAD_HIGH_PER_CPU, DEFAULT_PER_WORKER_MB, DEFAULT_RESERVE_MB, recommendSandboxLevel(), ADR-0023 (+11 more)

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
Nodes (26): ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters, Alternatives, Consequences, Context, Decision, Evidence, Reversal, ADR-034 — Plugin interface: declarative manifests and out-of-process plugins; no third-party code in the controller (+18 more)

### Community 231 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability and contract fidelity, 2. Acceptance criteria 1-5 (proposal), 3. Validation and integration, Tasks

### Community 232 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability, 2. Acceptance criteria 1-5 (proposal.md), 3. Validation and handover, Tasks

### Community 233 - "Design: M1-07 Loopback API module"
Cohesion: 0.07
Nodes (25): Context, D1. One admission gate before every route (ADR-018), D2. Token file: create-if-absent, 0600, constant-time compare (ADR-018), D3. UI sessions hashed in the store (ADR-018), D4. Routes (task-lifecycle + client-api table), D5. SSE: durable id resume, flushed headers, redacted payloads (ADR-017, ADR-018, ADR-033), D6. Error envelope everywhere (ADR-018), D7. Loopback-only bind (ADR-018, ADR-027 local mode) (+17 more)

### Community 234 - "Product requirements (initial baseline)"
Cohesion: 0.50
Nodes (4): Explicit constraints, Open decisions, Personas and onboarding, Product requirements (initial baseline)

### Community 235 - "DevWeft"
Cohesion: 0.29
Nodes (7): Architecture and documentation map, Development, DevWeft, Known limits in 0.1, Quick start, Safety model in brief, What it does today

### Community 236 - "release.ts"
Cohesion: 0.07
Nodes (37): Licence exceptions (ADR-028), 1. Gate, ALLOWED_LICENCES, assertInstalled(), buildRelease(), BundledPackageEntry, checkLicences(), checksums() (+29 more)

### Community 237 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+6 more)

### Community 238 - "sandbox_gate.mjs"
Cohesion: 0.09
Nodes (16): ADR-0011, ACCT, AGENTS, CLONE, ENV_ALLOW, FAKE_HOME, MAIN, MAIN_OBJECTS (+8 more)

### Community 239 - "package.json"
Cohesion: 0.09
Nodes (25): devDependencies, oxlint@1.97.0, @types/node@24.19.4, typescript@7.0.2, engines, node, typescript, license (+17 more)

### Community 240 - "Requirement: Modules import each other only through their port file"
Cohesion: 0.05
Nodes (38): Purpose, repository-build Specification, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Requirement: CI runs the gates on every change, Requirement: Core tests run on Node 24 with no installed packages, Requirement: Lint runs as a CI gate, Requirement: Modules import each other only through their port file, Requirement: SEA build embeds the built web UI assets (+30 more)

### Community 241 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.06
Nodes (30): ADDED Requirements, MODIFIED Requirements, Requirement: L2 runs on Linux sealed by bubblewrap, Requirement: L2 runs on macOS sealed by Seatbelt, Requirement: L2 sealed runs are offline and read-only, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Windows offers L0 only, labelled reduced isolation, Scenario: Blocked user namespaces are reported with their reason (+22 more)

### Community 242 - "task-templates.test.ts"
Cohesion: 0.14
Nodes (24): createTask(), listTaskTemplates(), NewTaskDialogContainer(), NewTaskDialogContainerProps, ADR-0041, NewTaskDialog(), NewTaskDialogProps, ADR-0041 (+16 more)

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
Cohesion: 0.08
Nodes (36): Context, D1. One row per project; token monotonic per project, D2. Config stored per project; automatic order is an injected seam, D3. Single reconcile path: acquire, transfer, vacate, reclaim, D6. Defaults and settled open questions, Decisions, Design: M2-06 architect leadership lease, Risks (+28 more)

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

### Community 257 - "shell.tsx"
Cohesion: 0.04
Nodes (86): Context, Decisions, Design, Migration, Risks / Trade-offs, 1. Remove dead placeholder surface, 2. Tests and validation, Workflow follow-up (+78 more)

### Community 258 - "Store"
Cohesion: 0.04
Nodes (12): Store, InsertReviewInput, SetSkillAgentPathInput, StoredAccount, StoredAttempt, StoredPairingCode, StoredRemoteSession, StoredReview (+4 more)

### Community 259 - "Requirement: Empty-runnable-queue reconciliation classification"
Cohesion: 0.18
Nodes (11): Requirement: Empty-runnable-queue reconciliation classification, Scenario: Classification dedupes unchanged conditions, Scenario: Classification is per project, Scenario: Empty queue with outstanding work is not completion, Scenario: Genuine completion requires all-terminal state, Scenario: Owner-only waits classify distinctly, Scenario: Quota wait is distinguished from missing work, Scenario: Recoverable failure is distinguished from terminal failure (+3 more)

### Community 260 - "Decisions"
Cohesion: 0.15
Nodes (12): Architect review (2026-12-11), D1. One overlay validator, one overlay writer, D2. Confirmation is the only write authorisation, D3. Recipes are validated JSON data; the schema refuses unknown keys, D4. Plan is pure; apply re-checks the plan identity and the overlay flag, D5. Bundled recipes state only grounded facts, D7. CLI mirrors roles: loopback only, prompt before dial for overlay add, Decisions (+4 more)

### Community 261 - "MODIFIED Requirements"
Cohesion: 0.07
Nodes (27): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard with fixtures and live detection, Requirement: One persistent needs-attention entry, Requirement: Overview follows the brand guide layout, Requirement: Overview matches the brand-guide mock, Requirement: Overview metrics come only from real counts, Requirement: Overview shows the current architect lease (+19 more)

### Community 262 - "log/index.ts"
Cohesion: 0.06
Nodes (22): cookieValue(), Fixture, hashOf(), issuePairing(), pairAndRedeem(), redeem(), request(), Resp (+14 more)

### Community 263 - "web/package.json"
Cohesion: 0.08
Nodes (32): dependencies, lucide-react@1.89.0, markdown-it@15.0.3, motion@15.0.2, react@19.3.1, react-dom@19.3.1, devDependencies, @types/react@19.3.1 (+24 more)

### Community 264 - "Decisions"
Cohesion: 0.09
Nodes (15): Impact, D10. Deferred scenarios (OA-14) — named here, tested at adapter task, D11. Threat model (security-and-hardening), D12. Platform notes (ADR-023), D1. Port shape: capability declaration, cost class, fidelity, binding, D2. Registry is caller-supplied; selection is cheapest-qualifying, D3. Visual and full-fidelity needs always require a full engine, D6. Binding refusal and loopback endpoints (+7 more)

### Community 265 - "ensureRoots"
Cohesion: 0.11
Nodes (21): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-03a Platform module, Capabilities, Impact, Modified Capabilities (+13 more)

### Community 266 - "website/package.json"
Cohesion: 0.09
Nodes (27): dependencies, react@19.3.1, react-dom@19.3.1, devDependencies, @types/react@19.3.1, @types/react-dom@19.3.0, typescript@5.9.3, vite@8.4.2 (+19 more)

### Community 267 - "serve-gateway.test.ts"
Cohesion: 0.09
Nodes (17): Context, Shared file check on Windows — overlay.ts, GatewayTokenDoctorInfo, OverlayDoctorInfo, badAcl, okAcl, skipWin, createServeGateway() (+9 more)

### Community 268 - "Decisions"
Cohesion: 0.14
Nodes (13): Context, D1. Published schema identifier (settles archived OQ11), D2. Hand-written validator over a declared key inventory (ADR-031), D3. Trust-setting inventory and wider directions (settles archived OQ2), D4. Resolution and the tighten-only rule (ADR-031), D6. Presets do not expand in v1, D7. Validate-before-write writers (ADR-031), Decisions (+5 more)

### Community 269 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.10
Nodes (19): ADDED Requirements, MODIFIED Requirements, Requirement: Persisted attempt accounting, Requirement: Review queue recording and human approval gate, Requirement: Scheduler tick leasing and expiry, Scenario: Agent or architect cannot approve-merge, Scenario: Attempt advances on lease acquisition, Scenario: Eligible candidate is leased (+11 more)

### Community 270 - "ADDED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, Requirement: Controller transition chokepoint, Requirement: Fenced worker calls, Requirement: Review queue recording and human approval gate, Requirement: Task contract validation and draft creation, Scenario: Agent or architect cannot approve-merge, Scenario: Architect plans a task in draft state, Scenario: Checkpoint during work keeps running (+11 more)

### Community 271 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.10
Nodes (19): MODIFIED Requirements, Requirement: Doctor command reports paths, warnings and checks, Requirement: Single-folder override and absolute-only XDG, Scenario: A throwing check is reported as failed, Scenario: DEVWEFT_HOME places all four roots under one folder, Scenario: Doctor does not modify settings, Scenario: Doctor prints the resolved paths, Scenario: Doctor report carries paths, warnings, checks and destinations (+11 more)

### Community 272 - "MODIFIED Requirements"
Cohesion: 0.08
Nodes (24): ADDED Requirements, MODIFIED Requirements, Requirement: Agent, knowledge and settings pages use the guide's language, Requirement: Agents page shows architect, workers and recent incidents, Requirement: Every section page carries an area eyebrow, Requirement: Guided setup wizard walks a new user to a working setup, Requirement: Roles designer in the UI, Requirement: Roles live preview (+16 more)

### Community 273 - "Requirements"
Cohesion: 0.08
Nodes (24): Requirement: Dark-surface text wordmark and light logo inset, Requirement: Design system contract for the marketing site, Requirement: Free-host instructions without publication, Requirement: Home hero follows the brand guide, Requirement: Open-source and get-started CTAs stay on GitHub docs, Requirement: Private marketing package builds a static site, Requirement: Production marketing surface has no placeholder routes, Requirements (+16 more)

### Community 274 - "Design: M1-04 Store module"
Cohesion: 0.06
Nodes (33): Architect review note, Context, D1. WAL single writer, secure file, explicit transactions (ADR-017), D2. Forward-only numbered migrations in `schema_version` (task body; ADR-017), D3. Schema from the archived design outline (ADR-017), D4. Leases: CAS acquire, monotonic tokens, one live lease per task (ADR-017, ADR-018), D5. Fenced guard (`assertFenced`) and stale-writer refusal (controller-recovery), D6. Events: append-only, never reused, no retention in M1 (settles archived Q1) (+25 more)

### Community 275 - "Requirement: Leases with fencing tokens"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: Checkpoints, Requirement: Leases with fencing tokens, Requirement: Store schema, Scenario: Acquire while leased is refused, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Events ids are append-only and never reused (+8 more)

### Community 276 - "Requirement: Worker start is adapter-owned and leased-only"
Cohesion: 0.07
Nodes (28): Requirement: Worker start is adapter-owned and leased-only, Scenario: Agent CLI version outside the tested range, Scenario: agent-manager adapter is labelled and refused where L1 is required, Scenario: Leased task starts with the shared inputs, Scenario: No lease, no worker, Scenario: Process adapter refuses an out-of-range agent CLI before starting, Scenario: Start with a stale fencing token starts nothing, Scenario: Version is exact-pinned behind the port (+20 more)

### Community 277 - "ingest_events"
Cohesion: 0.27
Nodes (4): ingest_events(), intentionally_stopped(), read_new_events(), Events

### Community 278 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: L0 runs on Linux with cleared env, group kill and reported limits, Requirement: L1 runs on Linux confined by bubblewrap, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Unsupported platforms report every level unavailable in this task, Scenario: Blocked user namespaces are reported with their reason, Scenario: L0 environment is cleared to the spec map, Scenario: L1 sandbox dies with its parent (+7 more)

### Community 279 - "ADDED Requirements"
Cohesion: 0.05
Nodes (42): ADDED Requirements, development-architect-lease — delta: ops-watchdog-quota-hardening, MODIFIED Requirements, Requirement: Confirmed quota overrides a `working` report, Requirement: Correlated probe acknowledgement, Requirement: Durable quota-reset deadline, Requirement: Failover preserves a dirty integration worktree, Requirement: Historical banner is not recovery and not a new episode (+34 more)

### Community 280 - "2026-12-09-m1-13-release-gate/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Out of scope, Traceability, What changes, Why

### Community 281 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review corrections (2026-12-09), Context, Decisions, Design: M1-05 SandboxBackend on Linux, Goals / Non-Goals, Isolation levels on Linux, Level detection (`levels()`), Open questions settled by this change (+5 more)

### Community 282 - "Decisions"
Cohesion: 0.18
Nodes (10): Context and contracts consumed, D1. Tables (migration 5), D2. Store accessors (Store port additions), D3. Accounts module (`src/accounts/`), D5. Open questions from the archived design, settled or left open, D6. Migration numbering across parallel M2 tasks, D7. Delta placement (archive note), Decisions (+2 more)

### Community 283 - "secret-scan.ts"
Cohesion: 0.11
Nodes (22): BINARY_EXT, Finding, hasPlaceholderValue(), isEnvFile(), isFixture(), main(), Rule, RULES (+14 more)

### Community 284 - "openspec-explore/SKILL.md"
Cohesion: 0.17
Nodes (11): Check for context, Ending Discovery, Guardrails, Handling Different Entry Points, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+3 more)

### Community 285 - "Requirement: One redactor runs before every sink"
Cohesion: 0.17
Nodes (11): logging Specification, MODIFIED Requirements, Requirement: A logging failure never stops a task, Requirement: One redactor runs before every sink, Scenario: Clean text passes through unchanged, Scenario: Failure is reported once in doctor, Scenario: Redaction applies to client streams, Scenario: Redaction applies to evidence (+3 more)

### Community 286 - "plugins-view.ts"
Cohesion: 0.06
Nodes (50): Architect review (2026-12-10), Decisions, Design: M8-03 plugin approvals in the web UI (#75), Open questions settled, Platform notes, Risks and mitigations, 2. Implementation (`packages/web`), 2b. Addition (architect): remove the always-on evidence demo panel (+42 more)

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
Cohesion: 0.10
Nodes (18): 1. Redactor (one redactor before every sink), 2. JSON-lines writer and files, 3. Rotation and retention, 4. Best-effort writes, 5. Validation, Tasks, Context and consumers, D1. Entry and command surface (+10 more)

### Community 291 - "harness.ts"
Cohesion: 0.14
Nodes (12): setup(), leasedTask(), completeTaskInput(), freeToolEntry(), freeWorkerCandidate(), Harness, harness(), candidates() (+4 more)

### Community 292 - "Requirement: Logs command reads local logs"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Logs command reads local logs, Requirement: Support bundle is on request, listed first and redacted, Scenario: Bundle content is redacted, Scenario: Bundle lists contents before writing, Scenario: Follow streams new lines, Scenario: Logs without flags prints the controller log, Scenario: Missing task log is a clear error (+3 more)

### Community 293 - "omniroute.ts"
Cohesion: 0.06
Nodes (40): Design: OmniRoute gateway route-evidence adapter (M2-05), Evidence rules (fail-closed), OmniRoute contract (derived read-only), Tests, Transport and security, Capabilities, Impact, Modified Capabilities (+32 more)

### Community 294 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.08
Nodes (24): MODIFIED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Folders are created user-only and cache is deletable, Scenario: A throwing check is reported as failed, Scenario: Cache content is rebuilt on demand, Scenario: Creating existing roots leaves their content untouched, Scenario: Deleting cache loses no irreplaceable data (+16 more)

### Community 295 - "Proposal"
Cohesion: 0.11
Nodes (16): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+8 more)

### Community 296 - ".run"
Cohesion: 0.04
Nodes (45): Alternatives considered, Context, Decisions, Design, Engine-capability matrix, Evidence storage and verification, Goals / Non-Goals, Loopback binding and install consent (+37 more)

### Community 297 - "Design: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.10
Nodes (19): clock, controller(), admit(), ADR-0027, now(), results, sha(), D3. Writer and files; paths passed in (ADR-033, ADR-032) (+11 more)

### Community 298 - "catalogue/catalogue.ts"
Cohesion: 0.16
Nodes (21): API / CLI (read-only, with the opt-in refresh exception), CatalogueStatus, DEFAULT_REFRESH_DESTINATION, isPlainObject(), LAST_REFRESH_META_KEY, loadSnapshotFile(), OverlayJoin, overlayRowsFromReviewed() (+13 more)

### Community 299 - "MODIFIED Requirements"
Cohesion: 0.09
Nodes (21): MODIFIED Requirements, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue, Scenario: Bundled snapshot always present in a release, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists (+13 more)

### Community 300 - "steps"
Cohesion: 0.07
Nodes (39): name, runs-on, steps, jobs, check, sandbox-os, sea, typecheck (+31 more)

### Community 301 - "Requirement: M1 key inventory, defaults and widening-hash approval binding"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: M1 key inventory, defaults and widening-hash approval binding, Scenario: Approval bound to the widening hash takes effect, Scenario: Approval does not transfer to another project, Scenario: Changed widening values lose the approval, Scenario: Every trust setting declares a wider direction, Scenario: Unknown schema identifier is rejected (+1 more)

### Community 302 - "Proposal: Logging module (M1-03c)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval required, Proposal: Logging module (M1-03c), Traceability, What Changes (+1 more)

### Community 303 - "Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases"
Cohesion: 0.11
Nodes (16): Context, D1. Migration 2 adds only `ui_sessions`; reviews needs no schema change (ADR-017), D2. Review queue: one row per completion, verdict stamped on the same row (DW-009), D3. Attempts: persisted counter advanced on lease acquisition only (DW-010), D4. Expired leases: a store read, expiry judged by the store clock (ADR-017), D5. Checkpointed release reads task status, not memory (M1-06 D6 note), D7. No other port changes (ADR-017, ADR-023), Decisions (+8 more)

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
Cohesion: 0.25
Nodes (7): Architect review (2026-12-10), Design: M7-04b specialist tools on the per-attempt MCP server, Goals / Non-Goals, Migration Plan, Open questions, Risks / Trade-offs, Scenario → test mapping

### Community 310 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.12
Nodes (15): MODIFIED Requirements, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, roles Specification, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling, Scenario: Default config reproduces today's behaviour, Scenario: Disabled role reports no active model, Scenario: Eligible primary wins (+7 more)

### Community 311 - "vault-view.ts"
Cohesion: 0.04
Nodes (97): Out of Scope, Proposal: M10-03 Guided setup wizard and providers hub (web) (#94), Traceability, What Changes, Why, 1. OpenSpec, 2. Pure logic and API client (tests first), 3. Views (JSX-free, server-render tested) (+89 more)

### Community 312 - "MODIFIED Requirements"
Cohesion: 0.11
Nodes (18): merit-ranking Specification, MODIFIED Requirements, Requirement: Free-only single-model mode ranks one model sequentially, Requirement: Ranking inputs are declared and inspectable, Requirement: Ranking is explainable, Requirement: Ranking order is deterministic with stable ties, Requirement: Ranking runs only on the eligible set, Scenario: Account headroom contributes (+10 more)

### Community 313 - "Requirements"
Cohesion: 0.06
Nodes (30): key-vault Specification, Purpose, Requirement: Encrypted export and import move keys between machines, Requirement: Secrets are accepted only in POST bodies and never returned, Requirement: Secrets are stored through the operating system's own tools, or an encrypted fallback, Requirement: The CLI manages keys through the loopback API only, Requirement: Vault metadata is stored without the secret, Requirement: Vault mutations require local admission and a human principal (+22 more)

### Community 314 - "agentplugins/types.ts"
Cohesion: 0.12
Nodes (17): agentRow(), AGENTS, notInstallableReason(), PluginStatic, STATIC, ADR-0042, AgentPluginAgent, AgentPluginCatalogueInput (+9 more)

### Community 315 - "Requirement: Config commands validate before writing"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Config commands validate before writing, Scenario: Explain reports value, source and widening, Scenario: Invalid set is refused and the file is unchanged, Scenario: Setting a valid user value, Scenario: Setting with --project targets the project file, Scenario: Unset falls back to the next layer

### Community 316 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Controller owns worker task-tool mutations, Requirement: Serve supervises the process adapter, Scenario: Authorized worker checkpoint stays behind the controller, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Tool authority cannot be reused by a later attempt

### Community 317 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.09
Nodes (21): MODIFIED Requirements, Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready (+13 more)

### Community 318 - "Proposal: M3-05 — Skill registry (#48)"
Cohesion: 0.29
Nodes (6): Out of scope, Owner approval, Proposal: M3-05 — Skill registry (#48), Scope, Traceability, What & why

### Community 319 - "Requirement: Stale-writer refusal"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Stale-writer refusal, Scenario: Current token passes the guard, Scenario: Refusal is counted, Scenario: Stale token write refusal, Spec Delta

### Community 320 - "Requirement: Store schema"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 321 - "Settled decisions"
Cohesion: 0.14
Nodes (13): Agent skill paths (spec: Agent paths unverified until tested), API & CLI (ADR-017/018), Copy rules (pinned storage and activation), Design: M3-05 — Skill registry (#48), Open questions settled, Platform differences (ADR-023), Promotion (spec: Registry promotes only after approval), Re-verification before every sync (spec: Re-verification before every sync) (+5 more)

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

### Community 327 - "tokens-contrast.ts"
Cohesion: 0.10
Nodes (20): ContrastKind, contrastRatio(), DARK, DARK_STATUS, DARK_TINTS, LIGHT, LIGHT_STATUS, LIGHT_TINTS (+12 more)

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

### Community 332 - "playwright.test.ts"
Cohesion: 0.05
Nodes (5): FakeBrowser, fakeDriver(), FakePage, FakePwContext, FakeRouteRecord

### Community 333 - "Requirement: Loopback HTTP/JSON and SSE task endpoints"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Loopback HTTP/JSON and SSE task endpoints, Scenario: SSE resume replays only missing events, Scenario: Task status via GET, Spec Delta

### Community 334 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.10
Nodes (20): MODIFIED Requirements, provider-eligibility Specification, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Live listing comes from the runner and the gateway, Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Entry without review evidence is refused, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart (+12 more)

### Community 335 - "remote/remote.ts"
Cohesion: 0.08
Nodes (27): D1. Module shape (`packages/devweft/src/remote/`), OnboardingServiceOptions, ADR-0021, ADR-0028, CheckPushInput, CheckPushResult, ConnectInput, defaultGhRunner() (+19 more)

### Community 336 - "tasks-view.ts"
Cohesion: 0.06
Nodes (63): ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components, Alternatives, Consequences, Context, Decision, Evidence, Reversal, 2026-12-11 — M10-05 integrated (epoch 5) (+55 more)

### Community 337 - "Remote access (owner)"
Cohesion: 0.29
Nodes (6): 1. SSH same-port forward (no DevWeft configuration), 2. Private mesh VPN + restricted HTTPS proxy (remote mode), Pairing a remote device, Remote access (owner), Status and revocation, What a remote session can and cannot do

### Community 338 - "ADDED Requirements"
Cohesion: 0.10
Nodes (20): ADDED Requirements, Requirement: Agent-manager adapter refuses L1 and missing CLI starts, Requirement: Agent-manager adapter starts visible sessions through the CLI, Requirement: Agent-manager exit reasons map session state to lifecycle reasons, Requirement: Agent-manager stop kills and archives only its own session, Requirement: Agent-manager worker environment is reported uncleared, Requirement: Execution backend is selected by config with process as default, Scenario: Absent CLI is unavailable, never a crash (+12 more)

### Community 339 - "plan"
Cohesion: 0.07
Nodes (22): iso_ts(), ActivationDeliveryStates, arch_lease(), classes(), Correction4PlannerLiveness, DirtyTreeHardeningFixtures, HandbackCheckpointFence, HandbackProgression (+14 more)

### Community 340 - "Requirement: Loopback-only versioned contract"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: Loopback-only versioned contract, Scenario: Major mismatch refused, Scenario: Version match connects

### Community 341 - "recipes.ts"
Cohesion: 0.08
Nodes (38): RecipesContainer(), ApplyFlight, asRecord(), asString(), canApply(), createApplyFlight(), createSelectionToken(), formatPlanValue() (+30 more)

### Community 342 - "Decisions"
Cohesion: 0.10
Nodes (14): Context and contracts, D2 — `loadDashboard()` failure semantics, D3 — Refresh: SSE task events + 10 s poll, D4 — Board columns: count + "view in Tasks" (the architect fix), D5 — Navigation contract for the board link and the plugin link, D6 — Vault page behaviour, D7 — Unknown values, D8 — Accessibility, responsive, motion (+6 more)

### Community 343 - "tui/index.ts"
Cohesion: 0.07
Nodes (61): Design, Design, TuiTaskSource, dashboardSourceFrom(), isFixtureDashboard(), RUNNING_STATES, ADR-0020, ADR-0029 (+53 more)

### Community 344 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.06
Nodes (33): ADDED Requirements, MODIFIED Requirements, Requirement: Accessible document structure, Requirement: Design system contract for the marketing site, Requirement: Interactive architecture and provider education, Requirement: Landing claims stay accurate and scoped, Requirement: Multi-route product explainer, Requirement: Open-source and get-started CTAs stay on GitHub docs (+25 more)

### Community 345 - "cli/index.ts"
Cohesion: 0.10
Nodes (76): Approach (client-side only), 3. Implementation (client-side rendering only), fail(), printStatus(), runAccountCommand(), connectCatalogue(), printCatalogueMissingGuidance(), runCatalogueCommand() (+68 more)

### Community 346 - "detect.test.ts"
Cohesion: 0.09
Nodes (14): Injected seams, createLoopbackHttpProbe(), createProcessCommandRunner(), FakeHttp, getJson(), makeService(), ADR-0041, ADR-0042 (+6 more)

### Community 349 - "Requirement: Automatic local discovery report"
Cohesion: 0.06
Nodes (33): Purpose, Requirement: Automatic local discovery report, Requirement: Dashboard summary never guesses, Requirement: Discovery caching and explicit refresh, Requirement: Discovery probe ports are user-configurable loopback ports, Requirement: Per-agent plugin detection in discovery, Requirement: Provider connection test makes one minimal call, Requirements (+25 more)

### Community 357 - "checkRelease"
Cohesion: 0.14
Nodes (20): Checks, Implementation, Allowlist and undetectable licences (ADR-028), Decisions, Licence view, NOTICE carrying (ADR-030; ADR-019), Owner exceptions (`docs/licensing/EXCEPTIONS.json`), Release artefacts (+12 more)

### Community 358 - "tui/conversation.test.ts"
Cohesion: 0.14
Nodes (16): actorPrefix(), conversationLine(), isTerminalStatus(), oneLine(), parseConversation(), STEER_NOTE_MAX, STEER_QUEUED, STEERABLE (+8 more)

### Community 359 - "task-templates/index.ts"
Cohesion: 0.17
Nodes (15): BUNDLED_TEMPLATES, BUNDLED_TEMPLATE_IDS, FilledTemplate, fillTemplate(), getTemplate(), isNonEmptyString(), isPlainObject(), listTemplates() (+7 more)

### Community 360 - "ADDED Requirements"
Cohesion: 0.05
Nodes (41): ADDED Requirements, MODIFIED Requirements, Requirement: Adaptive multi-pane layout, Requirement: Agents panel fields, Requirement: Command palette, Requirement: Dashboard feature detection, Requirement: Filter and help overlay, Requirement: Keyboard-only operation (+33 more)

### Community 361 - "loadPlaywrightEngine"
Cohesion: 0.07
Nodes (35): 3. Dependency and registration, Context, D1: Extend the absence classifier with the exact SEA shape (chosen), D2: Rejected — swallow all importer errors as `not-installed`, D3: Rejected — packaging-mode flag adapter that skips the import, D4: Rejected — lazy browser load (defer import past listener bind), D5: Startup diagnostic names availability (chosen, minimal), D6: CI `sea` smoke starts the real executable (chosen) (+27 more)

### Community 362 - "ADDED Requirements"
Cohesion: 0.06
Nodes (32): ADDED Requirements, Continuous Scheduling Specification, Purpose, Requirement: Automatic continuation without an architect, Requirement: Bounded worker recovery with different-provider fallback, Requirement: Dependency-aware blocker isolation, Requirement: Durable progress and restart-safe scheduling, Requirement: Per-task dispatch isolation (+24 more)

### Community 363 - "agent_alive_fn"
Cohesion: 0.20
Nodes (7): agent_alive_fn(), alive(), descendants(), tree_cpu_fn(), cpu(), Classification, proc()

### Community 364 - "Requirements"
Cohesion: 0.06
Nodes (32): continuous-scheduling Specification, Purpose, Requirement: Automatic continuation without an architect, Requirement: Bounded worker recovery with different-provider fallback, Requirement: Dependency-aware blocker isolation, Requirement: Durable progress and restart-safe scheduling, Requirement: Per-task dispatch isolation, Requirement: Reliable ownership and single live attempt (+24 more)

### Community 365 - "Decisions"
Cohesion: 0.12
Nodes (15): Context, D11. Parallel-work discipline (M3-02), D1. Module shape (`packages/devweft/src/onboarding/`), D2. Idempotency: deterministic ids + recorded sources, D4. Spec import mapping (from the archived onboarding design, verbatim mechanics), D5. Issue import is scope-gated by the remote service, D6. Manual definition, skip, defer, D7. Nothing becomes ready without planning (+7 more)

### Community 367 - "Tasks: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.10
Nodes (17): 10. TUI connected state (item 6), 11. Runbook + checks, 12. Integration, 1. Specification, 2. Store: projects table (item 1), 3. API + handler: project routes (item 1), 4. CLI: `project` subcommand (item 1), 5. Serve: always dispatch (item 1) (+9 more)

### Community 368 - "Requirement: Automatic local discovery report"
Cohesion: 0.07
Nodes (26): ADDED Requirements, Requirement: Automatic local discovery report, Requirement: Dashboard summary never guesses, Requirement: Discovery caching and explicit refresh, Requirement: Discovery probe ports are user-configurable loopback ports, Requirement: Provider connection test makes one minimal call, Scenario: Absent agent and unreachable server are honest unknowns, Scenario: Answering gateway without a key is reachable (+18 more)

### Community 369 - ".search"
Cohesion: 0.07
Nodes (38): Requirement: Admission with the read scope, Requirement: knowledge.search exposed on MCP, CLI, and UI, Requirement: Search never crosses projects, Scenario: Caller with read scope is admitted, Scenario: Caller without read scope is denied, Scenario: MCP search does not leak another project, Scenario: Missing project scope is rejected, Scenario: Search via CLI and UI returns the same rows (+30 more)

### Community 371 - "Third-party notices"
Cohesion: 0.40
Nodes (4): es-toolkit, playwright, playwright-core, Third-party notices

### Community 372 - "Design: Lint gate with oxlint (M1-16)"
Cohesion: 0.15
Nodes (12): Architect review (2026-12-10), CI placement, Design: Lint gate with oxlint (M1-16), Fix policy, Install-free tests stay install-free, Licence record, Open questions settled, Platform differences (ADR-023) (+4 more)

### Community 373 - "acl.ts"
Cohesion: 0.24
Nodes (16): Ace, applyOwnerOnlyAcl(), checkOwnerOnlyFileAcl(), checkOwnerOnlyPath(), currentWindowsUser(), defaultOwnerOnlyDirCheck(), defaultOwnerOnlyFileCheck(), defaultOwnerOnlyPathCheck() (+8 more)

### Community 374 - "Requirement: Stale-writer refusal"
Cohesion: 0.20
Nodes (9): ADDED Requirements, MODIFIED Requirements, Requirement: Leadership stale refusal, Requirement: Stale-writer refusal, Scenario: Current leader token passes, Scenario: Current token passes the guard, Scenario: Former leader write is refused, Scenario: Refusal is counted (+1 more)

### Community 375 - "Config"
Cohesion: 0.05
Nodes (38): Context, Design: Configuration, platform and logging, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs, Shared contracts, Acceptance criteria (+30 more)

### Community 376 - "TRACEABILITY.md"
Cohesion: 0.50
Nodes (3): EXECUTION.md acceptance scenarios to capabilities, PRD requirements to capabilities, Requirements traceability

### Community 377 - "Scope"
Cohesion: 0.12
Nodes (20): Requirement: Admission before every route, Requirement: Local scope is local-only, Scenario: Handler runs only after admission passes, Scenario: Missing scope refused, Scenario: Remote principal never receives local scope, Scenario: Route without a declared scope is refused, Requirement: Admission before every route, Requirement: Local scope is local-only (+12 more)

### Community 378 - "Decisions"
Cohesion: 0.13
Nodes (14): Architect review (2026-12-10), Context, Decisions, Design: M8-01 L2 sealed sandbox runs, Goals / Non-Goals, Home-covering mounts at L2, macOS L2 — sealed Seatbelt profile, Open questions settled by this change (+6 more)

### Community 379 - "runner.ts"
Cohesion: 0.09
Nodes (37): NOW, PROOF, reviewerClaude, task, ADR-0042, ADR-0042, ConsolidatedCounts, parseConsolidatedReport() (+29 more)

### Community 380 - ".get"
Cohesion: 0.05
Nodes (41): 3. Design contracts and platform notes, Concurrency recommendation rule, Context, Decisions, Design: Device profile and local model fit, Detection sources per OS (proposal for M1 verification), Fit formula, Goals / Non-Goals (+33 more)

### Community 381 - "about.test.ts"
Cohesion: 0.14
Nodes (12): 6. SEA notices embed — still present, unchanged, readNoticesText(), MAIN, PKG, REPO_ROOT, RunResult, TWO_ENTRIES, embeddedNoticesText() (+4 more)

### Community 382 - "Requirement: Account state gates eligibility"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Account state gates eligibility, Scenario: Absent account produces no account reason, Scenario: Expired pause is eligible, Scenario: Limit-paused account is excluded, Scenario: Signed-out account is excluded, Scenario: Stored pause joins into the candidate unchanged

### Community 383 - "discovery/index.ts"
Cohesion: 0.15
Nodes (21): Skills applied, isLoopbackProbeUrl(), KNOWN_ENV_KEYS, parseOllamaModels(), ADR-0041, ConnectionTester, ConnectionTesterOptions, ConnectionTestInput (+13 more)

### Community 384 - "ADR-029 — Source layout: two-package npm workspace"
Cohesion: 0.33
Nodes (6): ADR-029 — Source layout: two-package npm workspace, Alternatives, Consequences, Context, Decision, Reversal

### Community 385 - "knowledge/index.ts"
Cohesion: 0.09
Nodes (34): Port and construction, Sync pipeline (`sync.ts`), D3. Analyse runs the knowledge index only, ADR-0017, ADR-0025, ADR-0029, checkHealthy(), discardIndexFile() (+26 more)

### Community 386 - "Requirement: Cooperative handover writes a real holder ID"
Cohesion: 0.29
Nodes (7): Requirement: Cooperative handover writes a real holder ID, Scenario: Invalid roster target is refused without write, Scenario: Missing or ambiguous target session is refused without write, Scenario: Non-holder cannot handover, Scenario: Successful handover to a live backup, Scenario: Unacked handover remains pending acknowledgement, Scenario: Unsafe checkpoint blocks handover

### Community 387 - "render.ts"
Cohesion: 0.08
Nodes (32): 0. Which requirement governs item 1, 1. `config set` JSON-array parsing (item 1a), 3. Scheduler event de-duplication (item 2), 3a. Correction 2: worker exits apply their lifecycle transition, 4. `logs` one-shot behaviour (item 3), 5. Tests (failing-first, node:test next to the code), Architect review (2026-12-10), Design: M8-05 runbook path fixes (GitHub #79) (+24 more)

### Community 388 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope and approval, Proposal, What Changes, Why (+1 more)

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
Cohesion: 0.07
Nodes (28): ADDED Requirements, Requirement: Encrypted export and import move keys between machines, Requirement: Secrets are accepted only in POST bodies and never returned, Requirement: Secrets are stored through the operating system's own tools, or an encrypted fallback, Requirement: The CLI manages keys through the loopback API only, Requirement: Vault metadata is stored without the secret, Requirement: Vault mutations require local admission and a human principal, Requirement: Vault status reports the detected backend (+20 more)

### Community 400 - "M10-06 reconcile findings — idle worker, REVIEW claim, PR #97"
Cohesion: 0.06
Nodes (29): 10. Preservation statement (what was NOT done), 1. Executive summary, 2. Sessions and claims (Agent Manager, observed 2026-12-12), 3.1 Worker worktree (`m10-06-protected-exec-paths`), 3.2 Integration branch (`docs/foundation`), 3.3 Reconcile worktree (this investigation), 3. Git state — exact, 4. PR #97 (+21 more)

### Community 401 - ".sync"
Cohesion: 0.08
Nodes (25): checkPush is a pure pre-flight gate, Context, Decisions, Design, Goals / Non-Goals, Import-source mapping, Migration Plan, Onboarding flow (+17 more)

### Community 402 - "serve.ts"
Cohesion: 0.01
Nodes (60): Live evidence — `run-provider-badcred.mjs`, What Changes, freshHome(), ADR-0017, ADR-0041, architectEligibility(), createServeListingSource(), DispatchResult (+52 more)

### Community 403 - "sqlite_gate.mjs"
Cohesion: 0.12
Nodes (14): a, a2, acquire, b, blocked, child, db, db2 (+6 more)

### Community 404 - "Proposal: M6-05 macOS and Windows sandbox backends and OS CI"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-05 macOS and Windows sandbox backends and OS CI, Traceability (+2 more)

### Community 405 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Count-only board states link to Tasks, Requirement: Dashboard with fixtures and live detection, Requirement: Live dashboard refresh and honest absence, Requirement: TokenEconomizer panel, Requirement: Vault mutations never echo a secret, Requirement: Vault page over the vault routes (+23 more)

### Community 406 - "discovery/types.ts"
Cohesion: 0.09
Nodes (20): 1. Detection seams stay inside discovery, 1. Discovery module (`src/discovery/`), Agents, Device, Environment keys, Gateways and local servers (loopback only), AgentSpec, presentEnvKeys() (+12 more)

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

### Community 417 - "settings-view.tsx"
Cohesion: 0.13
Nodes (25): getDoctor(), deviceSummaryLine(), doctorChecks(), DoctorCheckView, doctorOutbound(), DoctorPathRow, doctorPathRows(), DoctorReportView (+17 more)

### Community 418 - "MODIFIED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, client-api Specification, MODIFIED Requirements, Requirement: CLI bearer token, Requirement: Host must be DevWeft's loopback authority, Requirement: Local scope is local-only, Requirement: Origin must be DevWeft's own origin, Requirement: Remote session cookie admission (+11 more)

### Community 419 - "Requirement: Recipe apply requires a live plan and confirms overlay separately"
Cohesion: 0.08
Nodes (23): Purpose, recipes Specification, Requirement: Free claims in recipes are evidence-bound, Requirement: Recipe apply requires a live plan and confirms overlay separately, Requirement: Recipe plan is a pure dry run against this machine, Requirement: Recipes import and export without secrets, Requirement: Starter recipes ship as validated versioned JSON, Requirements (+15 more)

### Community 420 - "model.ts"
Cohesion: 0.10
Nodes (42): 10. TUI connected state (item 6), Design, Tasks, appendEvents(), approvalItemFor(), architectHeaderText(), armConfirmation(), capacityNoteFromPayload() (+34 more)

### Community 421 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 422 - "Release 0.3 runbook (owner)"
Cohesion: 0.29
Nodes (6): Common setup, Gate commands (run from the repository root), Publishing (owner only), Release 0.3 runbook (owner), Scenario 6 — a newly discovered skill is scanned, pinned, approved or quarantined; unsafe skills are never activated, Scenario 7 — browser fallback is capability-aware; targeted real tests produce evidence; unsupported tests are explicitly marked

### Community 423 - "ExecutionHandle"
Cohesion: 0.07
Nodes (23): 3.9 Watchdog / lease (dev infrastructure + product leadership — do not conflate), 1. Method and sources, 2. Findings, 3. Suggested next tasks (for the architect to schedule; none started here), 4. Limits of this audit, 4a. Refresh outcomes (2026-12-13, IMPL-AUDIT-MATRIX), Capability audit — findings (2026-12-12), F2 — Nothing is release-verified; three owner gates hold code that is done (+15 more)

### Community 424 - "listing/index.ts"
Cohesion: 0.06
Nodes (34): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+26 more)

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
Cohesion: 0.15
Nodes (16): OverlayListResponse, OverlayRowView, RecipeApiClient, RecipeApplyResponse, RecipeCommandOptions, RecipeGetResponse, RecipeImportResponse, RecipeListResponse (+8 more)

### Community 431 - "Proposal"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, Why

### Community 432 - "Requirement: Configured gateway feeds route evidence to the controller"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Configured gateway feeds route evidence to the controller, Requirement: Gateway token is read only from an owner-only file, Scenario: Gateway alias with an ineligible member is ineligible, Scenario: Group-readable token file is refused, Scenario: No gateway configured makes no gateway request, Scenario: Token never appears in output, Scenario: Unreachable gateway leaves the alias unknown

### Community 433 - "ADDED Requirements"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Requirement: Accessible document structure, Requirement: Free-host instructions without publication, Requirement: Landing claims stay accurate and scoped, Requirement: Original brand assets ship with the site, Requirement: Private marketing package builds a static site, Scenario: Brand image alternative text, Scenario: Brand is visible without relying on navigation alone (+8 more)

### Community 434 - "landSkill"
Cohesion: 0.04
Nodes (67): Context, Decisions, Design: M3-03 skill intake core, Goals / Non-Goals, Migration Plan, Risks / Trade-offs, Scenario coverage, Capabilities (+59 more)

### Community 435 - "knowledge_gate.mjs"
Cohesion: 0.12
Nodes (10): A, B, dbA, dbB, lat, ADR-0025, n0, nNoop (+2 more)

### Community 436 - "Requirement: CI runs the gates on every change"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: CI runs the gates on every change, Requirement: Typecheck runs without breaking install-free tests, Scenario: A pull request runs the required gates, Scenario: A secret in the delta fails the secret scan without printing it, Scenario: Spec validation uses the pinned OpenSpec version, Scenario: Tests still run with no installed packages, Scenario: Typecheck is reported while the baseline is non-zero (+2 more)

### Community 437 - "web/vite.config.ts"
Cohesion: 0.17
Nodes (6): shim, bundledPackages(), ADR-0019, ADR-0030, ADR-0019, ADR-0029

### Community 438 - "2026-12-10-m3-08-release-0-3-wiring/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 439 - "cli/setup.test.ts"
Cohesion: 0.08
Nodes (20): Context, AgentPluginInstallBody, AgentPluginOfferBody, AgentPluginsBody, DiscoveryPluginBody, DiscoveryReportBody, SETUP_USAGE, SetupApiClient (+12 more)

### Community 440 - "Requirement: Dispatch activates selected skills or refuses the attempt"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Dispatch activates selected skills or refuses the attempt, Scenario: Approved skills are present when the worker starts, Scenario: Task with no selected skills is unaffected, Scenario: Unapproved selected skill blocks launch

### Community 441 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Automatic succession uses merit ranking over eligible architects, Requirement: Leadership is configured through the controller by a human, Requirement: Leadership is opt-in per project, Scenario: Human sets named candidates, Scenario: Leader CLI without a controller, Scenario: Limit pause hands leadership to the ranked deputy, Scenario: No eligible architect records vacancy (+2 more)

### Community 442 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability, What Changes (+1 more)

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

### Community 448 - "Decisions"
Cohesion: 0.14
Nodes (13): Alternatives considered, Context, Decisions, Design, FTS5 table layout, Goals / Non-Goals, Indexing pipeline, Migration Plan (+5 more)

### Community 449 - "Requirement: Tasks run browser checks through the controller with evidence"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Tasks run browser checks through the controller with evidence, Scenario: Check is scoped to the calling task, Scenario: No engine installed records unsupported evidence

### Community 450 - "OpenCode compatibility probe — OpenSpec + Graphify (2026-12-11)"
Cohesion: 0.15
Nodes (12): 1. OpenSpec, 2. Graphify, 3. AGENTS.md graphify section, 4. Collisions (duplicate skill folder names across roots), Class A — intentional per-platform OpenSpec copies (6 names × 3 project roots), Class B — global symlink mirrors (25 names: `~/.claude/skills` → `~/.agents/skills`), Class C — broken symlinks (10 names, both global roots), No collision (+4 more)

### Community 451 - "Requirement: Owner adds a skill through the controller"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Owner adds a skill through the controller, Scenario: Non-human principal cannot add a skill, Scenario: Owner adds a local skill folder

### Community 452 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 453 - "Requirement: Presets set ordinary, overridable defaults only"
Cohesion: 0.13
Nodes (14): MODIFIED Requirements, Requirement: Learning layer is off by default except under the student preset, Requirement: Presets set ordinary, overridable defaults only, Requirement: Project files cannot widen spend through a preset, Scenario: A preset value stays individually overridable, Scenario: Default is off outside the student preset, Scenario: Layer can be turned on without the student preset, Scenario: No feature is hidden by a preset (+6 more)

### Community 454 - "Design"
Cohesion: 0.22
Nodes (8): Alternatives considered, Architect review (2026-12-10), Context, Decisions, Design, Goals / Non-Goals, Local evidence (this worktree, Linux x64), Open questions

### Community 455 - "Requirement: Quarantine landing"
Cohesion: 0.67
Nodes (3): Requirement: Quarantine landing, Scenario: New skill lands in quarantine, Scenario: Quarantined skill is not synchronised

### Community 456 - "Requirement: Cooperative handover writes a real holder ID"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: Cooperative handover writes a real holder ID, Scenario: Invalid roster target is refused without write, Scenario: Missing or ambiguous target session is refused without write, Scenario: Non-holder cannot handover, Scenario: Successful handover to a live backup, Scenario: Unacked handover remains pending acknowledgement (+1 more)

### Community 457 - "Proposal: M6-06 SEA single-executable packaging"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal: M6-06 SEA single-executable packaging, Traceability, What Changes, Why

### Community 458 - "ref_react"
Cohesion: 0.03
Nodes (89): BottomBar(), TokenEconomizerRow, gitAidsForAction(), isLearningVisible(), LearningAidsView, LearningChecklistView, learningExplanationLinkText(), LearningExplanationView (+81 more)

### Community 459 - "ADDED Requirements"
Cohesion: 0.07
Nodes (28): ADDED Requirements, MODIFIED Requirements, Requirement: Accessibility baseline, Requirement: Command palette, Requirement: Dashboard with fixtures and live detection, Requirement: Design-token system with checked contrast, Requirement: Motion respects reduced-motion, Requirement: Premium shell chrome (+20 more)

### Community 460 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, jsx, lib, module (+6 more)

### Community 461 - "2026-12-10-m1-02-ci-typecheck/proposal.md"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Traceability, What Changes, Why

### Community 462 - "device/detect.ts"
Cohesion: 0.22
Nodes (11): detectDeviceProfile(), GPU_SOURCES_TRIED, mbReading(), measured(), ADR-0023, unknownReading(), detectLiveDeviceProfile(), NEARLY_FULL_DISK_MB (+3 more)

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

### Community 467 - "check-boundaries.ts"
Cohesion: 0.21
Nodes (11): checkFile(), checkRepo(), importsOf(), packageName(), none, src, store, ADR-0029 (+3 more)

### Community 468 - "Requirement: CI refuses a disallowed or undetectable licence"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: CI refuses a disallowed or undetectable licence, Scenario: A disallowed licence fails the check, Scenario: An allowed licence passes the check, Scenario: An undetectable licence fails the check, Scenario: CI runs the licence gate on every pull request

### Community 469 - "ADDED Requirements"
Cohesion: 0.07
Nodes (29): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard with fixtures and live detection, Requirement: Design-token system with checked contrast, Requirement: Grouped navigation keeps every route reachable, Requirement: One persistent needs-attention entry, Requirement: Overview metrics come only from real counts, Requirement: Providers and Setup share the control-center components (+21 more)

### Community 470 - "Requirement: Quota view shows only known quota with its source"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Quota view shows only known quota with its source, Scenario: Limit-paused account shows its reset, Scenario: No reader means unknown, not a guess, Scenario: Quota view is read-only, Scenario: Reader figure is shown with source and time

### Community 471 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review (2026-12-10), Context, D1. TypeScript 7.0.2 exact, plus `@types/node` 24.19.4, D2. `typecheck` is a thin, install-tolerant script — and not part of `check`, D3. Baseline recorded, not fixed, D4. CI shape (`.github/workflows/ci.yml`), D5. Secret scan (`scripts/secret-scan.ts`, zero dependencies), D6. Licence gate wiring and deferral (+5 more)

### Community 472 - "loadConfig"
Cohesion: 0.02
Nodes (78): Context and ports relied on, Impact, ADR-0031, Fixture, freeWorker(), setup(), ADR-0029, claudeCandidate (+70 more)

### Community 473 - "wizardStepsToTuiState"
Cohesion: 0.08
Nodes (31): Alternatives considered, Context, Decisions, Design, Risks, 1. Restore lazy Ink imports, 2. Regression and validation, Context (+23 more)

### Community 474 - "Decisions"
Cohesion: 0.11
Nodes (18): Architect review (2026-12-10), CI job `sandbox-os`, Context, Decisions, Design: M6-05 macOS and Windows sandbox backends and OS CI, Doctor lines (sandbox lines only), Goals / Non-Goals, macOS L0 (+10 more)

### Community 475 - "Gateway"
Cohesion: 0.05
Nodes (44): MODIFIED Requirements, Requirement: Gateway is optional and behind its contract, Requirement: Subscription access goes through native sign-in only, Scenario: Gateway disabled by default, Scenario: Gateway enabled with API-key providers, Scenario: Gateway present with subscription provider is ineligible for task routing, Scenario: Subscription account used via runner sign-in, Context (+36 more)

### Community 476 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review (2026-12-09), Context, D10. Tests-first with a fake CLI, D3. Environment construction, D4. Sandbox spec, D5. Exit-reason mapping and the MCP side-effect split, D6. Processes only through `SandboxBackend`, D7. Per-checkout `opencode.json` and the MCP subprocess (+5 more)

### Community 477 - "createDiscoveryService"
Cohesion: 0.23
Nodes (16): createDiscoveryService(), authArtifactPaths(), configCandidates(), probeAgent(), probeGateway(), probeLmStudio(), probeModels(), probeOllama() (+8 more)

### Community 478 - "sandbox/index.ts"
Cohesion: 0.03
Nodes (56): Linux L2 — bubblewrap argv, Tasks: M8-01 L2 sealed sandbox runs, Auth readability, alive(), freeCandidate(), leasedStart(), makeWorld(), waitGone() (+48 more)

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
Cohesion: 0.12
Nodes (13): Architect review (2026-12-10), Decisions, Dependencies, Design — M5-02 web UI views, Living-spec scenarios: covered here or deferred, M5-01 coverage inventory (verified against source), 1. API read routes (`packages/devweft`), 2. Web package (`packages/web`) (+5 more)

### Community 484 - "ADDED Requirements"
Cohesion: 0.07
Nodes (27): ADDED Requirements, Purpose, Requirement: Honest derivative logo assets, Requirement: No font CDN and no new dependency by adoption, Requirement: One canonical shared token source, Requirement: Original logo PNG stays untouched, Requirement: Semantic status colours are one shared mapping, Requirement: Supplied brand palette is adopted verbatim (+19 more)

### Community 485 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 486 - "agentplugins/index.ts"
Cohesion: 0.12
Nodes (22): pluginOffers(), createAgentPluginsService(), ADR-0042, InstallDeps, tokenEconomizerCloneDir(), asRecord(), createTokenEconomizerReporter(), fetchRow() (+14 more)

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
Cohesion: 0.15
Nodes (15): Architect review (2026-12-10), Decisions, 0. Evidence and root cause, 1. The tracker (`device/load-cap.ts`), 2. The recommendation (`device/recommend.ts`), 3. Serve wiring (`cli/serve.ts`), 4. Event rule (M8-05), 5. Tests (failing-first) (+7 more)

### Community 491 - "eligible.test.ts"
Cohesion: 0.12
Nodes (14): Impact, Out of scope, Owner approval required, What Changes, Why, freeToolEntry, has(), noCostEntry (+6 more)

### Community 492 - "Proposal: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04b specialist tools on the per-attempt MCP server, Traceability, What Changes, Why

### Community 493 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.29
Nodes (6): ADDED Requirements, repository-build Specification, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Scenario: CI smoke-tests the SEA and uploads nothing, Scenario: SEA builds and its smoke test passes, Scenario: Unsupported platform falls back to npm

### Community 494 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 495 - "DevWeft — Brand & Experience Design System"
Cohesion: 0.08
Nodes (25): 01. Brand strategy, 02. Logo and brand assets, 03. Color architecture, 04. Typography, layout and component system, 05. Website — narrative and motion, 06. Web UI — the control center, 07. Graphs, charts and AI conversations, 08. Terminal UI — DevWeft Mission Control (+17 more)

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

### Community 501 - "mission-control.test.ts"
Cohesion: 0.18
Nodes (18): base(), mcState(), NOW, ADR-0020, ADR-0041, awaySummaryText(), createTuiModel(), helpLine() (+10 more)

### Community 502 - "tui.ts"
Cohesion: 0.07
Nodes (35): eventProjectId(), formatPlainLine(), listProjectIds(), loadAllProjectTasks(), loadProjectTasks(), ProjectRowBody, readTaskLogLines(), runDegraded() (+27 more)

### Community 503 - "catalogue/catalogue.test.ts"
Cohesion: 0.17
Nodes (12): Layers, Open questions settled here, Tasks: M2-01 Provider catalogue, catalogueCandidates(), catalogueDoctorCheck(), catalogueStatus(), LiveListing, refreshCatalogue() (+4 more)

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

### Community 511 - "Requirement: Views cover control surface"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Doctor surface reachable from Settings, Requirement: Settings section is live with doctor, Requirement: Views cover control surface, Scenario: Doctor route missing degrades Settings, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data (+6 more)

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
Cohesion: 0.20
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of Scope, Owner approval, Proposal: M9-02 key vault (GitHub #84), Traceability, What Changes (+1 more)

### Community 519 - "Requirement: Accessibility baseline in initial views"
Cohesion: 0.67
Nodes (3): Requirement: Accessibility baseline in initial views, Scenario: Landmarks and labels present, Scenario: Stream summary announced without focus theft

### Community 520 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 521 - "Requirement: Approvals view with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approvals view with scope gate, Scenario: No approve control without scope, Scenario: Scoped approval confirms before mutating

### Community 522 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 523 - "release.test.ts"
Cohesion: 0.15
Nodes (8): LicenceException, loadExceptions(), parseExceptions(), BUNDLED, LOCK, RELEASE_TS, ADR-0028, WEB_BUNDLED_PACKAGES_REL_PATH

### Community 524 - "load-cap.ts"
Cohesion: 0.18
Nodes (10): What Changes, 2. Hysteresis tracker (device), createLoadCapTracker(), DEFAULT_LOAD_CAP_WINDOW_MS, DEFAULT_LOAD_HIGH_PER_CPU, DEFAULT_LOAD_LOW_PER_CPU, LoadCapOptions, LoadCapReading (+2 more)

### Community 525 - "tui/palette.test.ts"
Cohesion: 0.09
Nodes (28): TUI (MANUAL §5), §08 target vs gaps, Decisions, Design — TUI Mission Control (R-I01, MM-15), Inventory (before), Keys (before, actual), Layouts (before), Open questions (+20 more)

### Community 526 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.10
Nodes (19): Purpose, Requirement: A blocked role chain emits one no-eligible-candidate event naming the role, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, Requirements, roles Specification, Scenario: Blocked coder chain emits once, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling (+11 more)

### Community 527 - "Requirement: Markdown rendered with HTML disabled"
Cohesion: 0.67
Nodes (3): Requirement: Markdown rendered with HTML disabled, Scenario: Ordinary Markdown still reads well, Scenario: Script in Markdown is inert

### Community 528 - "Design: leak scan fails closed (R-M04, #115)"
Cohesion: 0.29
Nodes (6): Context, Design: leak scan fails closed (R-M04, #115), Goals / Non-Goals, Migration Plan, Open Questions (non-blocking), Risks / Trade-offs

### Community 529 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 530 - "Requirement: Static serving behind admission"
Cohesion: 0.67
Nodes (3): Requirement: Static serving behind admission, Scenario: UI cookie session reaches the SPA, Scenario: Unadmitted browser is refused static content

### Community 531 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 532 - "Requirement: Strict CSP on static responses"
Cohesion: 0.67
Nodes (3): Requirement: Strict CSP on static responses, Scenario: CSP header blocks inline execution surface, Scenario: Path traversal refused

### Community 533 - "Requirement: Task views over the existing contract"
Cohesion: 0.67
Nodes (3): Requirement: Task views over the existing contract, Scenario: Task detail shows status and events, Scenario: Task list renders endpoint data

### Community 534 - "Requirement: Plugin install requires consent and a human principal"
Cohesion: 0.10
Nodes (20): ADDED Requirements, agent-plugins Specification, Purpose, Requirement: Agent plugin catalogue lists exact install effects, Requirement: Plugin install requires consent and a human principal, Requirement: Sandbox binds TokenEconomizer paths only when present, Requirement: TokenEconomizer report reads the plugin's own measurements, Scenario: A failing install step stops and reports (+12 more)

### Community 535 - "createController"
Cohesion: 0.13
Nodes (32): Shared contracts (owned here), D6. Leak guard before awaiting-review, createController(), applyAttemptExit(), applyTransition(), approveMerge(), blockedReasonsFor(), blockReady() (+24 more)

### Community 536 - "Requirement: Virtualised logs"
Cohesion: 0.67
Nodes (3): Requirement: Virtualised logs, Scenario: 100k-line log stays responsive, Scenario: Live tail appends without losing position

### Community 537 - "Requirements"
Cohesion: 0.15
Nodes (12): Purpose, Requirement: Bundled task template catalogue, Requirement: Read API for task templates, Requirement: Template fill into draft fields, Requirements, Scenario: Admitted read lists templates, Scenario: Catalogue lists the four starter templates, Scenario: CLI override wins over scaffold (+4 more)

### Community 538 - "_quota_evidence_for_name"
Cohesion: 0.11
Nodes (12): 2. Unknown reset → bounded periodic verification, 3. Cross-architect evidence identity, 4. Handback plan + suite gate, Acceptance, Files allowed, Tasks — ops-watchdog-handback-recovery (#111), Worker skills, _quota_evidence_by_name() (+4 more)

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

### Community 544 - "ADDED Requirements"
Cohesion: 0.15
Nodes (12): ADDED Requirements, Requirement: Durable notification and blocker recovery, Requirement: Independent development remains eligible, Requirement: Worker cleanup requires completion evidence, Scenario: Architect is idle or waiting, Scenario: Duplicate or undelivered notification, Scenario: Empty and fully blocked queues, Scenario: Finished worker still has pending work (+4 more)

### Community 545 - "2026-12-10-licence-or-expressions/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 546 - "Development skill inventory"
Cohesion: 0.18
Nodes (11): Approved for use, Codex / Cursor notes, Codex native specialists, Collision rules, Development skill inventory, Gaps (M1+ candidates from ECC — still intake-gated), Mandatory selection and reporting, Named candidates (not approved for routine task use) (+3 more)

### Community 547 - "Requirement: CLI subcommands"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: `serve` starts the controller and API, Scenario: Task commands delegate to the task capability, Scenario: `ui` opens the local web UI

### Community 548 - "Requirement: Serve supervises the process adapter"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: Execution backend is selected by config with process as default, Requirement: Serve supervises the process adapter, Scenario: Configured agent-manager backend is opt-in, Scenario: Default backend is process, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Project added after startup dispatches without restart (+2 more)

### Community 549 - "Requirement: Ordered architect recovery and safe automatic handback"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Ordered architect recovery and safe automatic handback, Scenario: Activation is undelivered, Scenario: All architects were unavailable, Scenario: Claude recovers while a backup holds leadership, Scenario: Codex recovers while Cursor holds leadership, Scenario: Historical quota and ambiguous status, Scenario: Target becomes unavailable after checkpoint

### Community 550 - "onboard.test.ts"
Cohesion: 0.15
Nodes (11): CHOICES, CREDENTIAL_FLAGS, OnboardApiClient, OnboardCommandOptions, OnboardView, SOURCES, ADR-0017, ADR-0018 (+3 more)

### Community 551 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.08
Nodes (23): ADDED Requirements, MODIFIED Requirements, Requirement: Dark-surface text wordmark and light logo inset, Requirement: Landing claims stay accurate and scoped, Requirement: Original brand assets ship with the site, Requirement: Token-timed restrained motion, Scenario: Brand is visible without relying on navigation alone, Scenario: CTA points at in-repo guidance (+15 more)

### Community 552 - "run-remote-push.mjs"
Cohesion: 0.15
Nodes (22): assertGit(), BARE, check(), checks, cleanEnv(), eventsText(), git(), here (+14 more)

### Community 553 - "Proposal: M8-03 plugin approvals in the web UI (#75)"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-03 plugin approvals in the web UI (#75), Traceability, What Changes, Why

### Community 554 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 555 - "Requirement: Three-layer catalogue"
Cohesion: 0.22
Nodes (8): MODIFIED Requirements, provider-catalogue Specification, Requirement: Three-layer catalogue, Scenario: Only listed models can be chosen, Scenario: Snapshot bundled with release, Scenario: Snapshot loaded from the owner-supplied file, Scenario: Startup rebuild reads reviewed file evidence when stored layers are empty, Scenario: Until the overlay is verified only local and explicitly approved models are eligible

### Community 556 - "Requirement: CI gates marketing package test and production build"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: CI gates marketing package test and production build, Requirement: Social preview metadata matches accurate landing claims, Scenario: CI does not publish the marketing site, Scenario: Open Graph title and description are present, Scenario: Social tags stay aligned with the page description, Scenario: Twitter Card tags are present without external scripts, Scenario: Website production build runs in CI (+2 more)

### Community 557 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.18
Nodes (11): Requirement: Exit reasons map to task-lifecycle events, Scenario: Checkpointed stop exits cleanly, Scenario: Clean task_complete exit queues review, Scenario: Killed by operator stop is worker loss, Scenario: Killed exits carry the stop reason, Scenario: Killed on controller shutdown reconciles on restart, Scenario: Killed on lease expiry is worker loss, Scenario: Killed with limit-pause stop reason frees the lease without consuming a retry (+3 more)

### Community 558 - "SandboxBackend"
Cohesion: 0.04
Nodes (48): ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform, Alternatives, Consequences, Context, Decision, Evidence, Reversal, Adoption rule (+40 more)

### Community 559 - "Tasks"
Cohesion: 0.17
Nodes (11): D7. Leadership stays first in the tick and is failure-isolated, 1. Types and pure classification, 2. Tick wiring: work-conserving leasing + reconciliation events, 3. Recovery leasing (different-provider), 4. Durable scheduler context (migration), 5. Dispatcher isolation and leadership failure isolation (serve), 6. Regression scenarios (blocker isolation across the matrix), 7. Verification and handover (+3 more)

### Community 560 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: A blocked role chain emits one no-eligible-candidate event naming the role, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, Scenario: Blocked coder chain emits once, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling, Scenario: Changed chain reasons emit a fresh event, Scenario: Default config reproduces today's behaviour (+7 more)

### Community 561 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, provider-catalogue Specification, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Missing catalogue CLI failure explains how to obtain one, Scenario: Refresh failure keeps serving the previous snapshot

### Community 562 - "Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox)"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox), Traceability, What Changes, Why

### Community 563 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Bundled task template catalogue, Requirement: Read API for task templates, Requirement: Template fill into draft fields, Scenario: Admitted read lists templates, Scenario: Catalogue lists the four starter templates, Scenario: CLI override wins over scaffold, Scenario: Fill then create writes one draft (+2 more)

### Community 564 - "test/api.test.ts"
Cohesion: 0.40
Nodes (5): stubFetch(), StubResponse, ADR-0019, ADR-0041, withFetch()

### Community 565 - "accounts/accounts.ts"
Cohesion: 0.24
Nodes (15): AccountsError, AccountState, AccountStatus, accountStatus(), addAccount(), recordLimitPause(), recordSignIn(), recordSignOut() (+7 more)

### Community 566 - "2026-12-12-m12-web-project-registration/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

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

### Community 576 - "2026-12-12-ops-codex-native-model-allocation/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

### Community 577 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 578 - "Architect handover record"
Cohesion: 0.06
Nodes (31): 2026-12-10 — core rule, failover live, waves 4–5 integrated, 2026-12-10 — wave 8 and the end-to-end test, 2026-12-11 — Codex takes epoch 6, 2026-12-11 — Continuous mandate + skill enforcement (epoch 5), 2026-12-11 — epoch 4 review claim, 2026-12-11 — M10-02/03/04 integrated (epoch 5), 2026-12-11 — M11-02 a11y merged (#99), 2026-12-11 — M11-04 merged; Wave 11 complete; ESCALATE re-ack (#101) (+23 more)

### Community 579 - "2026-12-12-ops-priority-architect-recovery/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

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
Cohesion: 0.12
Nodes (11): Harness, MC_TASKS, renderTui, tick(), ADR-0020, TWO_PROJECT_TASKS, waitForOutput(), TuiApprover (+3 more)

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

### Community 588 - "Requirement: Ordered architect recovery and safe automatic handback"
Cohesion: 0.09
Nodes (21): ADDED Requirements, MODIFIED Requirements, Requirement: No probe before reset, Requirement: Ordered architect recovery and safe automatic handback, Requirement: Strict quota-evidence architect identity, Scenario: Activation is undelivered, Scenario: All architects were unavailable, Scenario: Claude recovers while a backup holds leadership (+13 more)

### Community 589 - "Part A: Zoom Out (egm-zoom-out)"
Cohesion: 0.12
Nodes (16): IC-F1. Major: a writable state bind exposes a binary that runs on the host, IC-F2. Major: sealed L2 silently disables TE, IC-F3. Major: a non-atomic install can leave TE running without propose-only, IC-F4. Nit: on failure the report disappears and looks like "not installed", Part A: Zoom Out (egm-zoom-out), Part B: Inventive Catalyst (egm-inventive-catalyst, Mode: REVIEW), Stage 5: Initial Zoom Out Review, ZO-F1. Major: the design cannot be judged on its own text (+8 more)

### Community 590 - "agentplugins.test.ts"
Cohesion: 0.17
Nodes (13): CLONE_DIR, EGM_CLONE_DIR, fakeFs(), human, ok(), run(), scriptedRunner(), service() (+5 more)

### Community 591 - "cli/roles.ts"
Cohesion: 0.18
Nodes (15): assignmentFor(), fail(), isProviderModel(), isRoleId(), printConfig(), printPreview(), RolesApiClient, RolesCommandOptions (+7 more)

### Community 592 - "Requirement: Plugin approvals in the UI"
Cohesion: 0.33
Nodes (6): Requirement: Plugin approvals in the UI, Scenario: Approve-only session sees plugins read-only, Scenario: Plugin detail shows declared capabilities and findings, Scenario: Rapid repeated confirmation sends one request, Scenario: Scoped plugin approval confirms before mutating, Scenario: Unscoped plugin approval sends nothing

### Community 593 - "ApprovalResult"
Cohesion: 0.05
Nodes (46): Design: typed, command-specific rendering for `devweft skill` decisions, Open questions, Platforms, Tests (implementation phase; proving scenarios deterministically), Verified current shapes (baseline `fcd5f4b`), Why not the alternatives, Capabilities, Modified Capabilities (+38 more)

### Community 594 - "parseGlobal"
Cohesion: 0.09
Nodes (21): 2.1 Bug found and fixed in this worktree, 2. Installed CLI: version / help / doctor (no controller), Alternatives considered, Context, Decisions, Design: packaged-install CLI bare `help` / `--version` forms, Platforms, Risks (+13 more)

### Community 595 - "ADDED Requirements"
Cohesion: 0.09
Nodes (21): ADDED Requirements, MODIFIED Requirements, Requirement: Architecture hub remains keyboard-complete, Requirement: Interactive provider and platform explainers, Requirement: Production marketing surface has no placeholder routes, Requirement: Progressive terminal work-in-progress education, Requirement: Real product and terminal visuals, Scenario: App frames may show developer chrome without fake metrics (+13 more)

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

### Community 604 - "playwright-rl02.mjs"
Cohesion: 0.05
Nodes (32): env, failedReqs, results, serve, consoleMsgs, failedReqs, pageErrors, results (+24 more)

### Community 605 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 606 - "Requirement: Ordered architect recovery and safe automatic handback"
Cohesion: 0.10
Nodes (20): ADDED Requirements, MODIFIED Requirements, Requirement: Correlated probe acknowledgement, Requirement: Durable quota-reset deadline, Requirement: Ordered architect recovery and safe automatic handback, Scenario: Activation is undelivered, Scenario: All architects were unavailable, Scenario: Claude recovers while a backup holds leadership (+12 more)

### Community 607 - "Requirement: CLI bearer token"
Cohesion: 0.50
Nodes (4): Requirement: CLI bearer token, Scenario: Correct bearer token admitted as cli principal, Scenario: Missing bearer token refused, Scenario: Wrong bearer token refused

### Community 608 - "MODIFIED Requirements"
Cohesion: 0.10
Nodes (20): MODIFIED Requirements, RENAMED Requirements, repository-build Specification Delta, Requirement: CI runs the gates on every change, Requirement: Core tests run on Node 24 with no installed packages, Requirement: Lint runs as a CI gate, Requirement: Typecheck runs without breaking install-free core tests, Scenario: A correctness finding fails the gate (+12 more)

### Community 609 - "Requirement: Accessibility baseline"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Accessibility baseline, Scenario: Keyboard-only task approval path, Scenario: Landmarks and labels present, Scenario: Premium shell audit evidence, Scenario: Stream announced without focus theft

### Community 610 - "DevWeft agent instructions"
Cohesion: 0.25
Nodes (8): Continuous development (standing owner mandate), Development operating model (ADR-036, ADR-037), DevWeft agent instructions, General rules, graphify, Non-blocking scheduling, OpenSpec is mandatory ([ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md)), Product completion mandate

### Community 611 - "ADDED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, development-architect-lease delta (ops-watchdog-held-message-surface), Requirement: Held deliveries are surfaced to the lease holder, Requirement: Held findings are not-spammy and always clear on release, Requirement: Held surfacing is honest under unknown delivery, Requirement: No resend or dialog action while held, Scenario: Dropped held delivery clears without a stuck alert, Scenario: Held activation is never resent (+11 more)

### Community 612 - "DevWeft — session handover"
Cohesion: 0.12
Nodes (16): 1. Project identity and authority, 2026-12-12 non-blocking scheduling and recovery checkpoint, 2. Product vision and confirmed scope, 3. Non-negotiable execution behaviour, 4. Why this matters — lessons from prior tooling, 5. Shared capabilities and skills, 6. Approved foundation strategy and source findings, 7. Read these documents in order (+8 more)

### Community 613 - "Requirement: Project registry rows are stored"
Cohesion: 0.50
Nodes (4): Requirement: Project registry rows are stored, Scenario: Duplicate project id is refused, Scenario: Project row is added and read back, Scenario: Removed project is gone

### Community 614 - "Release 0.2 runbook (owner)"
Cohesion: 0.22
Nodes (8): Common setup, Gate commands (run from the repository root), Publishing (owner only), Release 0.2 runbook (owner), Scenario 1 — architect plans tasks; two independent workers commit, Scenario 2 — architect quota exhaustion transfers leadership, Scenario 3 — interrupted worker resumes without losing work, Scenario 4 — free-only single-model setup, sequentially, no paid calls

### Community 615 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Audit, 2. Fixes, 3. Validation, Tasks, Workflow follow-up

### Community 616 - "createRemoteService"
Cohesion: 0.25
Nodes (18): branchName(), createRemoteService(), appendRemoteEvent(), checkPush(), connect(), disconnect(), githubOp(), push() (+10 more)

### Community 617 - "Decisions"
Cohesion: 0.11
Nodes (16): 2. New `agentplugins` module owns catalogue, install, report, 3. API seams (routes only), 5. CLI, 6. Sandbox binds (execution only; sandbox module unchanged), 7. Tests (install-free), Architect review (2026-12-11), Context and constraints, Decisions (+8 more)

### Community 618 - "controller/classify.ts"
Cohesion: 0.29
Nodes (9): classifyEmptyQueue(), ClassifyInput, dependencyIdsOf(), isQuotaReasons(), missingFieldsOf(), OWNER_ACTIONS, ownerActionFor(), TERMINAL (+1 more)

### Community 619 - "Branch / worktree inventory — 2026-12-13 (R-D06, MM-09)"
Cohesion: 0.11
Nodes (18): 0. Headline result, 10. Reproduction, 11. Skills applied, 1. Safety classes used in this report, 2. Permanent keepers (3-permanent-branch policy), 3. 🚫 PRESERVE — unmerged tips (must not be deleted), 4. ⚠️ PRESERVE-DIRTY — ancestor tips with uncommitted work (69 worktrees), 4a. Trivially dirty — `node_modules` only (4) → effectively SAFE-AFTER-CONFIRM (+10 more)

### Community 620 - "ADDED Requirements"
Cohesion: 0.11
Nodes (18): ADDED Requirements, development-architect-lease delta (ops-architect-activation-protocol), Requirement: Bounded mismatch notice, never failover, Requirement: Instruction revision digest, Requirement: Instructions digest command is read-only, Requirement: Lease ack records acknowledged instructions, Requirement: Lease check and status report instruction match, Scenario: Ack with instructions records the digest (+10 more)

### Community 621 - "ADDED Requirements"
Cohesion: 0.11
Nodes (18): ADDED Requirements, Requirement: Dealt moments on explainer pages, Requirement: Live HTML app-frame fragments, Requirement: TUI mission-control stage, Requirement: Verified product screenshot gallery, Scenario: Assets module paths resolve in the production build, Scenario: Every explainer page declares a moment, Scenario: Fragment stays readable under reduced motion (+10 more)

### Community 622 - "magpie_gate.py"
Cohesion: 0.17
Nodes (4): free_port(), main(), post(), Upstream

### Community 623 - "HostedPlugin"
Cohesion: 0.13
Nodes (14): EvidenceStoreOptions, LiveHandle, Redactor, createPluginHost(), markFailed(), registerManifest(), resolveLevel(), start() (+6 more)

### Community 624 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Skip link to main content, Requirement: TokenEconomizer empty state opens Setup Agent plugins, Scenario: Empty-state control opens the plugins step, Scenario: Skip link targets main

### Community 625 - "Requirement: Licence detection and unknown licence"
Cohesion: 0.67
Nodes (3): Requirement: Licence detection and unknown licence, Scenario: Known licence is recorded, Scenario: Unknown licence goes to human review

### Community 626 - "Requirement: Owner adds a skill through the controller"
Cohesion: 0.67
Nodes (3): Requirement: Owner adds a skill through the controller, Scenario: Non-human principal cannot add a skill, Scenario: Owner adds a local skill folder

### Community 627 - "App.tsx"
Cohesion: 0.13
Nodes (14): ROUTES, ADR-0019, ADR-0035, Audience, AudienceId, AUDIENCES, Audiences(), GetStarted() (+6 more)

### Community 628 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 629 - "devweft_lease_git.py"
Cohesion: 0.28
Nodes (10): check_branch(), check_dir(), check_message(), clean_env(), current_branch(), git(), lease_ok(), main() (+2 more)

### Community 630 - "EGM + TokenEconomizer compatibility probe (2026-12-11)"
Cohesion: 0.22
Nodes (8): Compatibility verdict, Disable mechanisms checked, EGM has no hooks (confirmed), EGM + TokenEconomizer compatibility probe (2026-12-11), Enable recommendation summary, Hook overlap analysis (event names only), TokenEconomizer install state (confirmed), Why they appear disabled in Unified CLI (`grok inspect`)

### Community 631 - "frameRows"
Cohesion: 0.12
Nodes (14): Checks (R-I01 worker run), R-I01 TUI Mission Control — PTY evidence (2026-12-13), Results, Setup, Architect review (2026-12-11), Architectural deltas, Architectural seam, Data contracts (+6 more)

### Community 632 - "Design"
Cohesion: 0.29
Nodes (6): Context, Decisions, Design, Goals / Non-Goals, Open questions, Risks / Trade-offs

### Community 633 - "MATRIX.md"
Cohesion: 0.13
Nodes (8): 1. Environment and build, 3.1 `setup` (non-interactive, controller running), 3. Controller from the installed binary + client commands, 4.1 Packaged UI assets — honest limitation (documented, not faked), 4. Local app URL opened with curl, 5. Stop, restart, persistence; real data untouched, 6. Result, Evidence: packaged DevWeft install on Ubuntu (isolated paths)

### Community 634 - "Tasks: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)"
Cohesion: 0.20
Nodes (9): 1. Specification, 2. Discovery module (failing-first), 3. Connection test (failing-first), 4. Config discovery ports, 5. API routes and dashboard, 6. CLI: setup detect, providers test, help fix, 7. Gates, 9. Correction 2 (architect review) (+1 more)

### Community 635 - "cmd_status"
Cohesion: 0.06
Nodes (29): Alternatives rejected, D1 — Refresh the tracked set every pass, before assessment, D2 — Findings are synthesised in `assess()` from durable state, D3 — Never post to the blocked pane, D4 — Honest unknowns, reasons, and id-less records, D5 — Scope of "tracked", Decisions, Design: ops-watchdog-held-message-surface (+21 more)

### Community 636 - "run-provider-badcred.mjs"
Cohesion: 0.19
Nodes (17): api(), check(), cleanEnv(), cli(), containsSecret(), failures, here, main() (+9 more)

### Community 637 - "ADDED Requirements"
Cohesion: 0.11
Nodes (17): ADDED Requirements, Requirement: A tampered .git pointer fails closed before host git runs, Requirement: .git validation never follows symlinks, Requirement: Host git on agent checkouts ignores external diff drivers, Requirement: Host git on agent checkouts ignores host git configuration, Requirement: Host git on agent checkouts neutralizes agent programs, Requirement: The trusted project repository keeps its own configuration, Scenario: External diff script is bypassed, diff still produced (+9 more)

### Community 638 - "Requirement: Agent plugin setup subcommands"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli Specification, Requirement: Agent plugin setup subcommands, Requirement: Status shows TokenEconomizer measurements when present, Scenario: Confirmed install prints the commands run, Scenario: Install asks before it dials, Scenario: Plugin subcommands with no controller are unreachable, Scenario: Plugins list renders the catalogue (+2 more)

### Community 639 - "Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help"
Cohesion: 0.09
Nodes (19): 2. Connection test (`test-connection.ts`), 4. Config keys (ADR-031), 7. CLI (`cli/`), 8. Per-command help fix, 9. Tests (failing-first, `node:test` next to code), Architect review (2026-12-11), Context and constraints, Correction 1 addendum (architect review, 2026-12-11) (+11 more)

### Community 640 - "Requirement: Status shows TokenEconomizer measurements when present"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli Specification, MODIFIED Requirements, Requirement: Status shows TokenEconomizer measurements when present, Requirement: Task egm-review subcommand runs through the loopback API, Scenario: EGM review prints the outcome, Scenario: EGM review subcommand with no controller is unreachable, Scenario: Status and task detail show the latest EGM review (+2 more)

### Community 641 - "Tasks: M10-02 EGM review step for the reviewer role (GitHub #93)"
Cohesion: 0.18
Nodes (10): 10. Correction 1: startup reconciliation of interrupted automatic review holds (wave 10), 1. Specification, 3. Look-alike-safe detection (failing-first), 4. Concurrent TE report (failing-first), 5. Reviewer role rule (failing-first), 6. EGM review runner (failing-first), 7. API + serve wiring: command, trigger, events, surfaces (failing-first), 8. CLI (failing-first) (+2 more)

### Community 642 - "LeadershipLease"
Cohesion: 0.12
Nodes (7): D4. Store accessors live in the store; policy lives in `leadership`, 1. Backend, AcquireLeadershipInput, LeadershipConfig, LeadershipLease, SetLeadershipConfigInput, TransferLeadershipInput

### Community 643 - "Requirement: New task flow with templates"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: New task dialog accessibility, Requirement: New task flow with templates, Scenario: Create refusal keeps the draft edits, Scenario: Escape closes without creating, Scenario: Successful create closes and lists the draft, Scenario: Template pick pre-fills the form

### Community 644 - "learn.test.ts"
Cohesion: 0.16
Nodes (10): LearnAidsBody, LearnApiClient, LearnCommandOptions, LearnExplanationBody, LearnExplanationsBody, aidsBody, Capture, explainBody (+2 more)

### Community 645 - "3. Per-capability classification"
Cohesion: 0.12
Nodes (16): 1. Classification key, 2. Summary counts, 3.10 Continuous scheduling, 3.11 Remaining living specs (grouped; all integrated, none release-verified), 3.1 Core serve / store / scheduler, 3.4 Knowledge / skills, 3.5 Web UI, 3.6 TUI (+8 more)

### Community 646 - "Requirement: CLI subcommands"
Cohesion: 0.12
Nodes (16): cli Specification Delta, MODIFIED Requirements, Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: Interrupted replay degrades to counts without annotations, Scenario: No completion marker degrades to counts without annotations, Scenario: Non-TTY tui is a one-shot (+8 more)

### Community 647 - "Requirement: Empty-runnable-queue reconciliation classification"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Requirement: Empty-runnable-queue reconciliation classification, Requirement: Tick result surfaces the reconciliation outcome, Scenario: Classification dedupes unchanged conditions, Scenario: Classification is per project, Scenario: Empty queue with outstanding work is not completion, Scenario: Existing consumers are unaffected, Scenario: Genuine completion requires all-terminal state (+8 more)

### Community 648 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 649 - "candidates.ts"
Cohesion: 0.04
Nodes (82): Inputs and authority, The five declared inputs, Port and module, Requirement: Gateway adapter evidence feeds the resolver without guessing topology, Scenario: Adapter empty combo blocks as empty route, Scenario: Adapter members resolve through the existing policy, Scenario: Adapter unknown topology blocks the route, Evidence boundary (+74 more)

### Community 650 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.12
Nodes (16): ADDED Requirements, MODIFIED Requirements, repository-build Specification Delta, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Requirement: SEA build embeds the built web UI assets, Requirement: Unembedded packaged builds keep the honest absence, Scenario: Asset-less binary answers the envelope, not a fake shell, Scenario: CI smoke-tests the SEA and uploads nothing (+8 more)

### Community 651 - "UX API contracts (ADR-041)"
Cohesion: 0.20
Nodes (10): Agent plugins (ADR-042), Dashboard, Discovery, Doctor, Key vault, Provider connection test, Recipes, Reviewed overlay entries (+2 more)

### Community 652 - "Decisions"
Cohesion: 0.20
Nodes (9): 1. Pinned EGM clone mirrors the TE pin (`agentplugins/install.ts`), 2. Look-alike-safe detection (`discovery/detect.ts`, D-N3), 3. Concurrent `te status` report (`agentplugins/report.ts`), 8. Tests (install-free), Context and constraints, Decisions, Design: M10-02 EGM review step (ADR-042, ADR-036; GitHub #93), Platform notes (+1 more)

### Community 653 - "Proposal: M9-04 Roles designer backend (GitHub #86)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of Scope, Proposal: M9-04 Roles designer backend (GitHub #86), Traceability, What Changes (+1 more)

### Community 654 - "parseArgs"
Cohesion: 0.29
Nodes (7): Impact, Out of scope, Owner approval required, What Changes, Why, main(), parseArgs()

### Community 655 - "Requirement: Load cap uses hysteresis and never starves dispatch"
Cohesion: 0.25
Nodes (7): ADDED Requirements, device-profile Specification, Requirement: Load cap uses hysteresis and never starves dispatch, Scenario: Oscillating load inside the window produces no cap change, Scenario: Sustained high load lowers the cap once, Scenario: Sustained low load raises the cap once, Scenario: The cap never falls below one running attempt

### Community 656 - "Requirement: CLI subcommands"
Cohesion: 0.14
Nodes (14): Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: Interrupted replay degrades to counts without annotations, Scenario: No completion marker degrades to counts without annotations, Scenario: Non-TTY tui is a one-shot, Scenario: `providers test` runs the connection test, Scenario: `serve` starts the controller and API (+6 more)

### Community 657 - "Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)"
Cohesion: 0.25
Nodes (7): Open questions, Out of scope, Owner approval required, Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91), Traceability, What Changes, Why

### Community 658 - "Requirement: Web project registration uses the controller"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Web project registration uses the controller, Scenario: First web project is registered, Scenario: Registration is refused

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

### Community 663 - "Requirement: Native Codex allocation stays within the subscription"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Native Codex allocation stays within the subscription, Scenario: Native model unavailable, Scenario: Verified model and scope

### Community 664 - "Requirement: Built assets served only when present"
Cohesion: 0.12
Nodes (16): ADDED Requirements, MODIFIED Requirements, Requirement: Built assets served only when present, Requirement: Embedded assets carry the static-serving guarantees, Requirement: Source mode is unchanged by embedding, Scenario: Built UI loads at the origin, Scenario: Configured dist wins over embedded assets, Scenario: Embedded responses carry the strict CSP (+8 more)

### Community 665 - "Decisions"
Cohesion: 0.10
Nodes (19): Context, D10. Work continues without an architect, D1. One transition chokepoint; illegal edges refused with an event, no write, D3. Task contract validation and completion (settles archived Q2 slug detail), D5. Eligibility ctx, actors and caps, D6. Review queue recording — store-port gap, D7. Attempt accounting — store-port gap, D8. Dependency satisfaction and `task_deps` reads — store-port gap (+11 more)

### Community 666 - "noticesPathFor"
Cohesion: 0.12
Nodes (17): Platform differences (Linux, macOS, Windows), Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why (+9 more)

### Community 667 - "Requirement: CLI exit codes"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: CLI exit codes, Requirement: `--json` machine output, Scenario: Bare `help` prints the global listing, Scenario: Bare `--version` flag prints the version, Scenario: `config set` accepts a JSON array for an array key, Scenario: Controller unreachable exits 4, Scenario: Generic failure exits 1 (+8 more)

### Community 668 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 669 - "Requirement: Design-token system with checked contrast"
Cohesion: 0.67
Nodes (3): Requirement: Design-token system with checked contrast, Scenario: Dark theme is the default, light theme selectable, Scenario: Token pairs meet AA contrast

### Community 670 - "Requirement: Explicit failure and empty states"
Cohesion: 0.67
Nodes (3): Requirement: Explicit failure and empty states, Scenario: Controller unreachable is shown with retry, Scenario: Not admitted directs to re-bootstrap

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
Cohesion: 0.25
Nodes (8): Requirement: CLI exit codes, Scenario: Bare `help` prints the global listing, Scenario: Controller unreachable exits 4, Scenario: Generic failure exits 1, Scenario: No arguments is a usage error, Scenario: Not admitted exits 3, Scenario: Per-command help prints only that command's usage, Scenario: Usage error exits 2

### Community 678 - "Requirement: `--json` machine output"
Cohesion: 0.29
Nodes (7): Requirement: `--json` machine output, Scenario: Bare `--version` flag prints the version, Scenario: `config set` accepts a JSON array for an array key, Scenario: `--json` emits one object per line, Scenario: `--json` errors stay on stderr, Scenario: `--json` status shape is stable, Scenario: `version` reads the package version

### Community 679 - "Requirement: Line streaming and `logs -f` full history"
Cohesion: 0.33
Nodes (6): Requirement: Line streaming and `logs -f` full history, Scenario: `logs --events` without `-f` prints stored events and exits, Scenario: `logs -f` prints full history then follows, Scenario: `logs -f` resumes after controller restart, Scenario: `logs --task` without `-f` prints existing lines and exits, Scenario: Stream interruption is reported, not silent

### Community 680 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 681 - "SecretStore"
Cohesion: 0.10
Nodes (15): ADR-041: Guided setup, key vault, roles designer and premium web and terminal UX, Consequences, Context, Decision, Reversal, D1. A SecretStore port with four backends; metadata stays in the store, 1. Specification, 2. Vault port and backends (TDD) (+7 more)

### Community 682 - "2026-12-10-m5-03-tui/proposal.md"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why

### Community 683 - "Command table"
Cohesion: 0.13
Nodes (14): Before any controller (MANUAL §1), Changed statements (old → new), Command table, Controller running (MANUAL §2, README quick start, FIRST-10 §1), Fake-runner flow (FIRST-10 §4 steps 1–3, MANUAL §3), Method, Not run (quota) — model execution and catalogue refresh, Projects, tasks, logs (README, FIRST-10 §4, MANUAL §3) (+6 more)

### Community 684 - "devweft/package.json"
Cohesion: 0.13
Nodes (16): bin, devweft, dependencies, ink@8.0.0, react@19.3.1, engines, node, exports (+8 more)

### Community 685 - "Decisions"
Cohesion: 0.13
Nodes (14): Architect review (2026-12-10), D10. Threat model (security-and-hardening), D11. Platform differences (ADR-023), D12. Test strategy, D2. Capability declaration: full Chromium, no cross-browser claim, D3. Optional dependency, dynamic import, honest absence, D4. Per-task isolation: one fresh `BrowserContext` per task, D5. Origin allowlist: manager gate plus `page.route` enforcement (+6 more)

### Community 686 - "Publishing the DevWeft website (free static hosts)"
Cohesion: 0.20
Nodes (8): Build locally (Linux, macOS, Windows), Cloudflare Pages (owner-operated), GitHub Pages (owner-operated), Hash routes (no rewrite rules needed), Notes, Publishing the DevWeft website (free static hosts), DevWeft website, Routes (hash)

### Community 687 - "Requirement: Overlay and recipe subcommands run through the loopback API"
Cohesion: 0.40
Nodes (5): Requirement: Overlay and recipe subcommands run through the loopback API, Scenario: Human-readable plan prints one line per change (Correction 1), Scenario: Overlay add asks before it writes, Scenario: Overlay and recipe commands with no controller are unreachable, Scenario: Recipe apply plans then applies with the returned plan id

### Community 688 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 690 - "Design — M5-03 terminal interface"
Cohesion: 0.25
Nodes (7): Architect review (2026-12-10), Decisions, Dependencies (exact pins, installed only in this worktree), Design — M5-03 terminal interface, Living-spec scenarios: covered here or deferred, Platform differences (Linux, macOS, Windows), Testing notes

### Community 692 - "Requirement: Grouped navigation keeps every route reachable"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Agents page shows architect, workers and recent incidents, Requirement: Grouped navigation keeps every route reachable, Requirement: Projects page lists registered projects, Requirement: Responsive shell with bottom bar, Scenario: Bottom bar replaces sidebar on phones, Scenario: Collapsed rail still labels sections (+6 more)

### Community 693 - "2026-12-10-m1-14-reviewed-overlay/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Out of scope, Traceability, What changes, Why

### Community 694 - "Requirement: Approval scope gate"
Cohesion: 0.50
Nodes (4): Requirement: Approval scope gate, Scenario: Approval refused by admission, Scenario: Protected merge approval is unavailable in M1, Scenario: Scoped approval succeeds after confirmation prompt

### Community 695 - "Requirement: Project commands"
Cohesion: 0.50
Nodes (4): Requirement: Project commands, Scenario: Add prints onboarding choices and runs none, Scenario: Invalid project refused, Scenario: Remove refuses non-terminal tasks

### Community 696 - "Context"
Cohesion: 0.07
Nodes (23): Claim 1 — Blocker isolation (independent work proceeds), Claim 2 — Empty queue ⇒ reconciliation verdict, never false completion, Continuous-scheduling runtime evidence (2026-12-13), How the live run was produced, Reproduction, Unit tests covering the same behaviours, Verdict (narrow), What this does not show (+15 more)

### Community 697 - "scanners.ts"
Cohesion: 0.06
Nodes (39): What Changes, Context, Design: M3-04 skill intake decisions, Goals / Non-Goals, Migration Plan, Risks / Trade-offs, Scenario coverage, 1. OpenSpec change artifacts (+31 more)

### Community 698 - "Requirement: Setup flag and palette walk live routes"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Setup flag and palette walk live routes, Scenario: CLI --setup degrades missing routes, Scenario: CLI --setup walks present routes, Scenario: Palette Setup uses the same walk, Scenario: Setup walk never shows secrets, Spec Delta

### Community 699 - "Requirement: Per-agent plugin detection in discovery"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Per-agent plugin detection in discovery, Scenario: Claude Code plugins reported with enabled and version, Scenario: Codex without JSON list support reports null, scan intact, Scenario: One bad plugin probe never breaks the scan, Scenario: OpenCode TokenEconomizer detected by its plugin file, setup-discovery Specification

### Community 700 - "Requirement: Learning panels in task and failure views"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Learning panels in task and failure views, Scenario: Checklist on failed check, Scenario: Explanation label on a completed task, Scenario: Git aid on a Git action surface, Scenario: Learning off omits panels

### Community 702 - "Named skill candidates probe — 2026-12-11 (read-only)"
Cohesion: 0.33
Nodes (5): Cross-cutting findings, ECC GateGuard — Claude PreToolUse only: CONFIRMED, Named skill candidates probe — 2026-12-11 (read-only), Recommended SKILLS.md rows (one status each), Summary table

### Community 703 - "ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention"
Cohesion: 0.33
Nodes (6): ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention, Alternatives, Consequences, Context, Decision, Reversal

### Community 704 - "ADDED Requirements"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Diffs shown in a viewer, Requirement: Review sheet shows the contract and diff, Requirement: Task detail carries the task contract, Requirement: Task diff comes from the task branch, Requirement: Task diff route over checkpoint state, Scenario: Branch diff (+6 more)

### Community 705 - "Proposal: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)"
Cohesion: 0.25
Nodes (7): Open questions, Out of scope, Owner approval required, Proposal: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85), Traceability, What Changes, Why

### Community 706 - "Website preview QA — 2026-12-12"
Cohesion: 0.12
Nodes (16): Accessibility basics — PASS except D1/D2, Checks performed (rendered, not source-only), CTAs / links — PASS (with note D3), D1 — Weave-panel SVG text illegible on phones · Medium, D2 — Secondary CTA has no styled `:focus-visible` · Low–Medium, D3 — No nav/header landmark; CTAs leave the site · Low (product call, not a bug per se), D4 — Social preview image is site-relative · Low (publish-time), Defects (actionable; no fixes applied in this task) (+8 more)

### Community 707 - "Requirement: Confirmed quota overrides a `working` report"
Cohesion: 0.12
Nodes (15): ADDED Requirements, MODIFIED Requirements, Requirement: Confirmed quota overrides a `working` report, Requirement: Sustained working verifies recovery without a new banner, Requirement: Working candidate is probed via queued delivery, Scenario: Brief working does not verify, Scenario: Codex quota while Agent Manager reports working, Scenario: Confirmed quota clears only on correlated recovery (+7 more)

### Community 708 - "Proposal: M9-06 terminal mission control"
Cohesion: 0.25
Nodes (7): Architect handoff (follow-on, deliberate), Owner approval required, Proposal: M9-06 terminal mission control, Scope, Traceability, What Changes, TuiAppProps

### Community 709 - "discovery/detect.ts"
Cohesion: 0.11
Nodes (26): What Changes, 8. Correction 1 (architect review), AGENT_PLUGIN_IDS, AGENTS, probePlugins(), discoveredEndpoints(), inKnownClone(), KNOWN_MARKETPLACES (+18 more)

### Community 710 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: Archived work kept out of the active list, Requirement: Focus mode, Requirement: Help lists the actual bindings, Requirement: Mission Control layouts per §08, Requirement: Status glyph, word, colour with ASCII fallback, Scenario: 120-wide shows tree plus inspector, 70-wide shows one tabbed pane, Scenario: Archived group renders last, separately (+7 more)

### Community 712 - "Decisions"
Cohesion: 0.13
Nodes (15): Context, D1. Canonical token source is one JSON file; CSS and TUI tables are projections, D2. Token values are the supplied §03 tables, verbatim, D3. Status semantics: one mapping, three distinct state axes, D4. Logo: PNG untouched; derivatives are new simplified artwork, honestly labelled, D5. Existing contracts reconciled by delta, behaviour preserved, D6. Platform behaviour (ADR-023), D7. Fonts: stacks named in tokens, no font adoption here (+7 more)

### Community 713 - "Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95)"
Cohesion: 0.29
Nodes (6): Out of Scope, Owner approval required, Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95), Traceability, What Changes, Why

### Community 714 - "Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)"
Cohesion: 0.29
Nodes (6): Out of Scope, Owner approval required, Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88), Traceability, What Changes, Why

### Community 715 - "2026-12-12-m12-review-workflow/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

### Community 716 - "evidence.ts"
Cohesion: 0.05
Nodes (46): Alternatives considered, D10. Fencing: record is attempt-scoped, verified by a live lease when present, D1. Module shape: `evidence.ts` + `index.ts`, factory over injected deps, D2. Kinds and textuality: closed union, three textual kinds, D4. Linkage: `evidence` row **and** `events` row, both required, D5. Verification: `ok | tampered | missing`, never throws on mismatch, D6. Migrations 7 (placeholder) and 8, D7. Check results: validated constructor, optionally recorded (+38 more)

### Community 717 - "Requirement: Doctor report read endpoint"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Doctor report read endpoint, Scenario: Admitted read returns doctor report, Scenario: Doctor endpoint is read-only, Scenario: Unadmitted caller is refused, Spec Delta

### Community 718 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Catalogue and core, 2. Web New-task UI, 3. Validation, Tasks, Workflow follow-up

### Community 719 - "Requirement: Live logs virtualised over SSE"
Cohesion: 0.67
Nodes (3): Requirement: Live logs virtualised over SSE, Scenario: Large history renders a bounded window, Scenario: Live tail does not yank scroll position

### Community 720 - "Requirement: Vault mutations never echo a secret"
Cohesion: 0.33
Nodes (6): Requirement: Vault mutations never echo a secret, Scenario: Add sends the secret once and shows last-4 only, Scenario: Export requires the passphrase and shows the bundle, Scenario: Remove requires confirmation before DELETE, Scenario: Unscoped session sees the vault read-only, Scenario: Verify sends the key command without a secret

### Community 721 - "Install record: user-local DevWeft review prefix"
Cohesion: 0.07
Nodes (28): 10. R-K04 reinstall (R-C01 + R-M06 fixes), 10. Stop state, 11. R-K05 reinstall (R-L03 toolchain folders, R-L04 worker git identity), 12. R-K06 reinstall (R-C02 task contract in the prompt), 13. R-K07 reinstall (R-H03 Overview on the brand guide, dark by default), 14. R-K08 reinstall (R-H04 architect panel, R-H05 Tasks table), 15. R-K09 reinstall (R-H06 Projects/Agents, R-I02 readable TUI, R-H07 review fixes), 16. R-K10 reinstall (R-I03 TUI live dashboard, R-H08 Overview workstream, R-H09 log paths) (+20 more)

### Community 722 - "Requirement: Approval UX with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approval UX with scope gate, Scenario: Scoped approval confirms then mutates, Scenario: Unscoped approval refused with envelope

### Community 723 - "Requirement: Responsive shell with bottom bar"
Cohesion: 0.67
Nodes (3): Requirement: Responsive shell with bottom bar, Scenario: Bottom bar replaces sidebar on phones, Scenario: Sidebar collapses on desktop

### Community 724 - "run-matrix.mjs"
Cohesion: 0.22
Nodes (14): api(), check(), cleanEnv(), cli(), failures, here, main(), mainTs (+6 more)

### Community 725 - "MODIFIED Requirements"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Every section page carries an area eyebrow, Requirement: Grouped navigation keeps every route reachable, Requirement: Responsive shell with bottom bar, Requirement: Shell matches the brand-guide Web UI mock, Scenario: Bottom bar replaces sidebar on phones, Scenario: Collapsed rail still labels sections (+6 more)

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

### Community 730 - "2026-12-12-ops-nonblocking-development/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

### Community 731 - "Settled implementation decisions"
Cohesion: 0.13
Nodes (14): Alternatives considered, Deferred, with reasons, Design: M3-01 KnowledgeIndex module, File location and layout, `.gitignore` subset (`gitignore.ts`), Kind classification (pure, `classify.ts`), Migration Plan, Open questions (+6 more)

### Community 733 - "Decisions"
Cohesion: 0.13
Nodes (14): Context, D1 — Routing without new dependencies, D2 — Design deal (taste software / developer-tool), D3 — Page map (parallelisable), D4 — Asset pipeline for real UI, D5 — Messaging spine (copy source of truth), D6 — Testing, D7 — Branching (+6 more)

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

### Community 749 - "Requirements"
Cohesion: 0.12
Nodes (17): Requirement: Instructions digest command is read-only, Requirement: Lease ack records acknowledged instructions, Requirement: Lease holder integrates through a checked git helper, Requirement: Native Codex allocation stays within the subscription, Requirement: Observable classifications, deadlines, and refusals, Requirement: Strict quota-evidence architect identity, Requirements, Scenario: Ack with instructions records the digest (+9 more)

### Community 750 - "Evidence inventory"
Cohesion: 0.15
Nodes (13): Anti-RE vs reproducibility / debug / Playwright, BLA (qybaihe/bla) assessment for optional DevWeft SEA hardening, Dependencies / engines, Evidence inventory, Formats (26 claimed), Licence, Maintenance, Open-source transparency tradeoffs (+5 more)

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

### Community 762 - "ui-gate/main.tsx"
Cohesion: 0.15
Nodes (4): DwEvent, sseBridge(), status(), ADR-0018

### Community 763 - "Requirement: Command palette"
Cohesion: 0.67
Nodes (3): Requirement: Command palette, Scenario: Palette opens on shortcut and navigates, Scenario: Palette searches tasks client-side

### Community 765 - "IMPL-SEA-MOBILE-REBUILD — SEA rebuilt from foundation + reinstalled with phone bottom-bar clearance"
Cohesion: 0.14
Nodes (13): 1. Build (Node 26, no installs), 2. Reinstall — binary only, home preserved, 3. Restart serve on 127.0.0.1:44851, 4. Proofs, 4a. Unauthenticated 401, 4b. `devweft ui` bootstrap, 4c. 390px Settings clearance (Playwright headless, real clicks), Baseline (verified) (+5 more)

### Community 766 - "R-F01 — UX research: personas and journeys (MM-13)"
Cohesion: 0.14
Nodes (13): 2. Personas, 3. Primary journeys, 4. Pain → opportunity map (feeds R-G01 / MM-14 / MM-15), 5. What this means for the next specs (short version), 6. Non-claims — read before citing this pack, 7. Traceability, J1 — First 10 minutes (all personas; P1-critical), J2 — Review a worker result (P3-critical, P2-daily) (+5 more)

### Community 767 - "cli/doctor.ts"
Cohesion: 0.08
Nodes (22): ADR-0032, ADR-0035, Architect review (2026-12-10), Decisions, Design: M8-02 Windows owner-only ACL for data roots, Doctor — cli/doctor.ts, Goals / Non-Goals, Platform differences (+14 more)

### Community 769 - "Requirement: Roles and Recipes views are explicit, inert and accessible"
Cohesion: 0.67
Nodes (3): Requirement: Roles and Recipes views are explicit, inert and accessible, Scenario: Failure states are explicit with retry, Scenario: Malicious server text stays inert

### Community 770 - "website-publish-checklist-2026-12-13/CHECKLIST.md"
Cohesion: 0.14
Nodes (9): Website preview (owner review), 1. Build + tests (exit codes observed), 2. Dist-only serving + meta audit, 3. "No live URL exists" check, 4. What was NOT done, IMPL-AUDIT-08 — prechecks (agent-run, 2026-12-13), Skills applied, Purpose (+1 more)

### Community 771 - "Requirement: Roles save refusal and unsaved guard"
Cohesion: 0.67
Nodes (3): Requirement: Roles save refusal and unsaved guard, Scenario: Human-only refusal is shown, draft kept, Scenario: Navigation away with unsaved edits is guarded

### Community 772 - "Requirement: TokenEconomizer panel"
Cohesion: 0.67
Nodes (3): Requirement: TokenEconomizer panel, Scenario: Absent field shows the calm empty state, Scenario: Rows render verbatim with the propose-only text

### Community 773 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.14
Nodes (13): ADDED Requirements, MODIFIED Requirements, Requirement: Home hero follows the brand guide, Requirement: Landing claims stay accurate and scoped, Scenario: Brand wordmark in the nav, Scenario: CTA points at in-repo guidance, Scenario: CTAs resolve from a dist-only hosted build, Scenario: Explainer routes stay vision-scoped (+5 more)

### Community 776 - "Requirement: Learning panels in task and failure views"
Cohesion: 0.40
Nodes (5): Requirement: Learning panels in task and failure views, Scenario: Checklist on failed check, Scenario: Explanation label on a completed task, Scenario: Git aid on a Git action surface, Scenario: Learning off omits panels

### Community 777 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Social preview metadata, 2. CI gates, 3. ROADMAP evidence, 4. Validation, Tasks, Workflow follow-up

### Community 778 - "Website publish checklist — DevWeft marketing site (owner-operated)"
Cohesion: 0.14
Nodes (14): 0. Current state (verified 2026-12-13, this pack), 1. Decide the host + public origin FIRST (owner choice), 2.1 Known limitation: `og:image` is an SVG mark, 2.2 Optional head additions (owner's call, low value on a one-page site), 2. Publish-time absolute URLs — exact edits (do at publish, not before), 3. The `base` trap — root-absolute assets (proof, row A only), 4.0 Pre-publish (any machine), 4.1 Publish (host dashboard — owner only) (+6 more)

### Community 781 - "Decisions"
Cohesion: 0.11
Nodes (16): D10. CLI and API surface (single writer, ADR-017), D11. Events, D3. Store: migration 9 plus placeholders 7–8, D4. Admission: connect and scope changes need `local`, D5. Auth methods recorded by name only, D6. `checkPush` gate (order is normative), D7. Push mechanics and failure behaviour, D8. Repository settings are never changed (+8 more)

### Community 782 - "Requirement: CLI subcommands"
Cohesion: 0.14
Nodes (13): MODIFIED Requirements, Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: Interrupted replay degrades to counts without annotations, Scenario: No completion marker degrades to counts without annotations, Scenario: `providers test` runs the connection test, Scenario: `serve` starts the controller and API (+5 more)

### Community 783 - "ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation"
Cohesion: 0.33
Nodes (6): ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation, Codex native allocation, Consequences, Decision, Reversal, Verified facts (2026-12-09)

### Community 784 - "Requirement: Learning labels in existing TUI panes"
Cohesion: 0.50
Nodes (4): Requirement: Learning labels in existing TUI panes, Scenario: Explanation line in task detail, Scenario: Git and checklist aids in context, Scenario: Learning off omits TUI learning lines

### Community 785 - "2026-12-14-webui-guide-pages-a/specs/web-ui/spec.md"
Cohesion: 0.14
Nodes (13): ADDED Requirements, MODIFIED Requirements, REMOVED Requirements, Requirement: Providers and Setup share the control-center components, Requirement: Tasks legend and review-versus-verified honesty, Requirement: Tasks state column and review-versus-verified honesty, Requirement: Work, provider and activity pages use the guide's table language, Scenario: Approvals table (+5 more)

### Community 786 - "DevWeft — project status"
Cohesion: 0.29
Nodes (7): TestExecutionHandle, DevWeft — project status, Known limitations, Parked for the owner (needs a decision, download, account or settings change), Planning sequence, Point 3 detailed functional specifications (complete), Repository rules

### Community 787 - "Requirement: Dashboard with fixtures and live detection"
Cohesion: 0.67
Nodes (3): Requirement: Dashboard with fixtures and live detection, Scenario: Fixture banner while the route is absent, Scenario: Live data replaces fixtures without the banner

### Community 788 - "Requirement: Review controls reflect supported actions"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Review controls reflect supported actions, Scenario: Human submits a local review, Scenario: Protected merge is unavailable

### Community 789 - "Requirement: Roles endpoints expose and validate the roles configuration"
Cohesion: 0.40
Nodes (5): Requirement: Roles endpoints expose and validate the roles configuration, Scenario: Roles preview returns who would run now, Scenario: Roles read returns the effective configuration, Scenario: Roles write is human-gated and validated, Scenario: Unwired roles seam answers 501

### Community 790 - "Requirement: Untrusted content rule"
Cohesion: 0.67
Nodes (3): Requirement: Untrusted content rule, Scenario: Flood of output does not wedge the UI, Scenario: Malicious evidence bundle stays inert

### Community 793 - "Requirement: Controller transition chokepoint"
Cohesion: 0.14
Nodes (13): ADDED Requirements, MODIFIED Requirements, Requirement: Controller transition chokepoint, Requirement: Protected-approval refusal records from/to, Requirement: Renderers never fabricate unknown states, Scenario: Legal transition writes status and event, Scenario: Protected approval refused with endpoints recorded, Scenario: Refusal event names the attempted endpoints (+5 more)

### Community 794 - "Requirement: Setup flag and palette walk live routes"
Cohesion: 0.40
Nodes (5): Requirement: Setup flag and palette walk live routes, Scenario: CLI --setup degrades missing routes, Scenario: CLI --setup walks present routes, Scenario: Palette Setup uses the same walk, Scenario: Setup walk never shows secrets

### Community 795 - "Requirement: Doctor report read endpoint"
Cohesion: 0.50
Nodes (4): Requirement: Doctor report read endpoint, Scenario: Admitted read returns doctor report, Scenario: Doctor endpoint is read-only, Scenario: Unadmitted caller is refused

### Community 796 - "Requirement: New task flow with templates"
Cohesion: 0.50
Nodes (4): Requirement: New task flow with templates, Scenario: Create refusal keeps the draft edits, Scenario: Successful create closes and lists the draft, Scenario: Template pick pre-fills the form

### Community 797 - "Requirement: Overlay entry and recipe endpoints expose the guided-setup contract"
Cohesion: 0.50
Nodes (4): Requirement: Overlay entry and recipe endpoints expose the guided-setup contract, Scenario: Overlay write and recipe mutations are local-scope and human-gated, Scenario: Recipe reads are read-scope and list the bundled set, Scenario: Unknown recipe id is not found

### Community 798 - "Requirement: Settings section is live with doctor"
Cohesion: 0.50
Nodes (4): Requirement: Settings section is live with doctor, Scenario: Doctor route missing degrades Settings, Scenario: Settings loads doctor checks, Scenario: Settings refuses repository settings mutation

### Community 801 - "Requirement: Built assets served only when present"
Cohesion: 0.40
Nodes (5): Requirement: Built assets served only when present, Scenario: Built UI loads at the origin, Scenario: Configured dist wins over embedded assets, Scenario: No build, no change, Scenario: Packaged UI loads at the origin from embedded assets

### Community 802 - "Requirement: Failure states are explicit"
Cohesion: 0.67
Nodes (3): Requirement: Failure states are explicit, Scenario: Controller unreachable shown, not blank, Scenario: Session not admitted shown

### Community 803 - "Requirement: Recipe import preview before importing"
Cohesion: 0.67
Nodes (3): Requirement: Recipe import preview before importing, Scenario: File is previewed before import sends, Scenario: Unparseable file sends nothing

### Community 804 - "Requirement: Review controls reflect supported actions"
Cohesion: 0.67
Nodes (3): Requirement: Review controls reflect supported actions, Scenario: Human submits a local review, Scenario: Protected merge is unavailable

### Community 807 - "Tasks: M1-06 Controller — task state machine and scheduler"
Cohesion: 0.33
Nodes (5): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-06 Controller — task state machine and scheduler

### Community 808 - "ADDED Requirements"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Requirement: Board selection keys move the task cursor, Requirement: Move keys preserve modal behaviour, Requirement: Scrollable-pane keys keep scrolling, Scenario: Board arrows move selection, Scenario: Board vim keys move selection up, Scenario: Events arrows scroll, Scenario: Help and detail keep their keys (+5 more)

### Community 809 - "Decisions"
Cohesion: 0.09
Nodes (19): Architect review (2026-12-10), Context, D2. Start sequence, D3. Exit-reason mapping, D4. Environment and MCP wiring, D5. Stop: kill then archive, own sessions only, D6. Backend selection and availability, D7. No direct process spawn outside the adapter (+11 more)

### Community 810 - "Tasks: M7-02 plugin intake core (part A)"
Cohesion: 0.33
Nodes (5): 1. Specification, 3. Checks, 4. Follow-up (NOT this task), 5. Integration, Tasks: M7-02 plugin intake core (part A)

### Community 811 - "2. Implementation (tests first, `node:test`, next to the code)"
Cohesion: 0.40
Nodes (4): 1. Specification, 3. Checks, 4. Integration, Tasks: M7-02b plugin intake API routes, serve handlers, and CLI (part B)

### Community 812 - "skill.ts"
Cohesion: 0.14
Nodes (10): REGISTRY_SUBCOMMANDS, RegistrySummary, SkillApiClient, SkillCommandOptions, SkillRejection, SUBCOMMANDS, ADR-0017, ADR-0018 (+2 more)

### Community 813 - "Decisions"
Cohesion: 0.15
Nodes (12): Anti-flap hold time (Config), Context, Decisions, Design, Goals / Non-Goals, Handover sequence, Leadership lease storage and fencing, Open Questions (+4 more)

### Community 815 - "IMPL-BROWSER-FF-WK — Firefox/WebKit adapter evidence (headless)"
Cohesion: 0.22
Nodes (8): Commands (exact, reproducible in this worktree), Environment, Evidence artifacts, Files (all under this directory; no product code touched), Honest limitations, IMPL-BROWSER-FF-WK — Firefox/WebKit adapter evidence (headless), Install (no sudo; user-local cache only), Verdict

### Community 816 - "R-J01 Website redesign — worker progress"
Cohesion: 0.15
Nodes (12): Architect correction pass (2026-12-13), Files allowed, Implementation plan, NOT to edit, Notes, R-J01 Website redesign — worker progress, Scope (from task), Slice 2 (2026-12-13) (+4 more)

### Community 817 - "Requirement: Premium shell chrome"
Cohesion: 0.67
Nodes (3): Requirement: Premium shell chrome, Scenario: Connection pill reflects controller reachability, Scenario: Skeleton keeps the live summary

### Community 819 - "Requirement: about licences without Ink"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: about licences without Ink, Scenario: Real package about licences still works, Scenario: Scratch package about licences exits 0, Spec Delta

### Community 820 - "Requirement: Ink loads only for full-screen TUI"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Ink loads only for full-screen TUI, Scenario: Full-screen TUI still loads Ink when available, Scenario: Non-TUI CLI entry does not need react, Spec Delta

### Community 821 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Package scaffold, 2. Brand assets and landing, 3. SEA fence, ADR, docs, 4. Validate, Tasks

### Community 822 - "Design: M9-02 key vault (GitHub #84)"
Cohesion: 0.17
Nodes (11): Architect review (2026-12-11), D2. Metadata shape and fingerprint, D3. Routes, admission and the human-principal gate, D4. Connection-test seam (M9-03), D5. Export/import bundle, Decisions, Design: M9-02 key vault (GitHub #84), No new dependency (+3 more)

### Community 823 - "AgentCliDefinition"
Cohesion: 0.05
Nodes (46): 7. What the committed implementation does (for the reviewer), 3. Architect REVIEW of the actual diff (gate — do not skip), 1. Specification, 2. Execution: agent folders + launch paths (TDD), 3. Sandbox: L1 exposure, L2/L0 unchanged (TDD), 4. Doctor: report agent paths L1 will expose, 5. Gates, 6. Review (+38 more)

### Community 824 - "TickResult"
Cohesion: 0.15
Nodes (12): D2. Classification is a store event + additive `TickResult` field, deduplicated like `no-eligible-candidate`, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: Product continuous scheduling and empty-queue reconciliation (+4 more)

### Community 825 - "Stage 6: Comprehension Test"
Cohesion: 0.40
Nodes (4): DetailedRange paraphrase, FeatureRange paraphrase (lines 1-33), Findings, Stage 6: Comprehension Test

### Community 826 - "Decisions"
Cohesion: 0.17
Nodes (11): D1: One asset key per file, enumerated at build time, D3: Per-request `getAsset`, no eager load, no caching layer, D4: Rejected — `useVfs` virtual filesystem, D5: Rejected — extract embedded assets to a temporary dist at startup, D6: The SEA build produces the web assets itself (transparent build-time step), Decisions, Design: SEA embeds web UI assets so packaged `GET /` serves the SPA, Goals / Non-Goals (+3 more)

### Community 827 - "MODIFIED Requirements"
Cohesion: 0.15
Nodes (13): MODIFIED Requirements, Requirement: Dashboard feature detection, Requirement: Machine and runs status panels, Requirement: Provider strip and events ticker, Requirement: Task detail view, Requirement: Themes and no-colour rendering, Scenario: Dashboard 404 falls back to fixtures, Scenario: Machine and runs boxes (+5 more)

### Community 828 - "Owner acceptance checklist — packaged evidence pack (prep only)"
Cohesion: 0.17
Nodes (12): 0. Which steps need the owner vs agents (already done), A. Gate commands + licence view (attach to #29), B. Prerequisite: eligible runner (scenarios 8 & 10) — owner-written overlay, C. Scenario 8 — main/target branch unchanged until human approval (OA-11), D. Scenario 9 — restart reconciliation (OA-11), E. Scenario 10 — real development task with bounded validation (OA-11), F. First real `checkPush` push — git-remote (DW-014), G. Packaged TUI + web interaction pass (installed SEA, hands-on) (+4 more)

### Community 829 - "Evidence: SEA reinstall + embedded UI proof on Ubuntu (isolated install)"
Cohesion: 0.18
Nodes (11): 1. Environment and build (Node 26), 2. Isolated install (binary alone), 3. Installed CLI without a controller, 4.1 `setup` (non-interactive, controller running), 4. Controller from the installed binary + client commands, 5. Packaged UI from the binary alone (acceptance core), 6. Stop, restart, persistence; real data untouched; stopped state, 7. Result (+3 more)

### Community 830 - "Proposal"
Cohesion: 0.17
Nodes (11): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Shared contracts (+3 more)

### Community 831 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, browser-manager Specification Delta, Requirement: Non-absence load failures fail closed, Requirement: Packaged-mode absence reports not installed, Requirement: Startup names browser availability honestly, Scenario: Absence classification stays narrow, Scenario: Absent engine is named at startup, Scenario: Import-time error propagates (+3 more)

### Community 832 - "Requirement: A secret in the branch diff refuses completion with secret-detected"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: A secret in the branch diff refuses completion with secret-detected, Scenario: Absent base ref refuses completion as scan unavailable, Scenario: Clean diff completes normally, Scenario: Git failure refuses completion as scan unavailable, Scenario: Known key pattern in the diff blocks review, Scenario: Legacy task uses the merge-base fallback, Scenario: Missing checkout refuses completion as scan unavailable (+3 more)

### Community 833 - "Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: doctor reports protected executable paths, Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox, Scenario: Absent protected path is created by the host before launch, Scenario: doctor lists protected paths, Scenario: doctor names nothing when no protected folder exists, Scenario: Every executable folder in a writable agent folder is protected, Scenario: Protected executable folder refuses writes inside a writable parent (Linux L1) (+3 more)

### Community 834 - "Requirement: Worker start is adapter-owned and leased-only"
Cohesion: 0.15
Nodes (12): MODIFIED Requirements, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: Worker start is adapter-owned and leased-only, Scenario: Account variables present only for the selected account, Scenario: Agent CLI version outside the tested range, Scenario: agent-manager adapter is labelled and refused where L1 is required, Scenario: agent-manager worker environment is reported, Scenario: Leased task starts with the shared inputs (+4 more)

### Community 835 - "Requirement: Design system contract for the marketing site"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Design system contract for the marketing site, Requirement: Original brand assets ship with the site, Scenario: Brand is visible without relying on navigation alone, Scenario: Built CSS carries the design tokens, Scenario: Contrast holds on the marketing surface, Scenario: DESIGN.md documents the locked tokens, Scenario: Expressive PNG is untouched and light-surface only (+3 more)

### Community 836 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.40
Nodes (5): Requirement: Checkout cloning never exposes main, Scenario: Clone commit leaves main untouched, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts, Scenario: Main refs and tree are never mounted

### Community 837 - "Requirement: L1 confines the whole worker process where available"
Cohesion: 0.40
Nodes (5): Requirement: L1 confines the whole worker process where available, Scenario: L1 Linux worker is confined, Scenario: L1 macOS worker is confined, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker reaches the network

### Community 838 - "Requirement: Windows offers L0 only, labelled reduced isolation"
Cohesion: 0.40
Nodes (5): Requirement: Windows offers L0 only, labelled reduced isolation, Scenario: Native Windows reports reduced isolation, Scenario: Unsupported Windows version is refused, Scenario: Windows L2 is unavailable, Scenario: WSL2 opt-in restores L1

### Community 839 - "DevWeft marketing site — design contract"
Cohesion: 0.17
Nodes (11): Anti-slop checklist (gate before finish), Brand and colour, DevWeft marketing site — design contract, Layout deal, Messaging spine (only these claims), Motion, Routes (hash), Shape and controls (+3 more)

### Community 840 - "HowItWorks.tsx"
Cohesion: 0.24
Nodes (9): PRODUCT_ASSETS, ProductAssetKey, TUI_COLUMNS, TUI_ROWS, TuiStage(), HowItWorks(), jumpToStep(), Step (+1 more)

### Community 841 - "Shell.tsx"
Cohesion: 0.33
Nodes (8): Footer(), FooterProps, Nav(), NavProps, Shell(), ShellProps, SkipLink(), RouteDef

### Community 842 - "tuiActionForKey"
Cohesion: 0.06
Nodes (28): Boundaries, Finding: board cursor cannot move (j/k/arrows unreachable), IMPL-TUI-PTY — real-PTY evidence for the installed `devweft tui`, Method, Results (run 4), Tasks: M5-03 terminal interface, Decisions, Design (+20 more)

### Community 843 - "playwright-pass2.mjs"
Cohesion: 0.18
Nodes (7): fails, projBtns, res, uiUrl, optionalDependencies, playwright@1.65.2, playwright

### Community 844 - "Expected results — pass/fail criteria + #29 attachments (prep template)"
Cohesion: 0.20
Nodes (10): A. Gates (attach all four + licence outputs to #29), Attachment bundle checklist for #29 (copy into the issue comment), B. Scenario 8 — branch fence (OA-11 → #29), C. Scenario 9 — restart reconciliation (OA-11 → #29), D. Scenario 10 — real task, bounded validation (OA-11 → #29), E. First real `checkPush` push (→ #29), Expected results — pass/fail criteria + #29 attachments (prep template), F. Packaged TUI (→ #29) (+2 more)

### Community 845 - "Requirement: doctor reports available levels with reasons"
Cohesion: 0.50
Nodes (4): Requirement: doctor reports available levels with reasons, Scenario: doctor lists levels and reasons, Scenario: doctor reports the tier and level reached, Scenario: Unsupported platform is refused by doctor

### Community 846 - "platform/types.ts"
Cohesion: 0.18
Nodes (12): Mechanism — acl.ts in the platform module, AclApplyResult, AclCheckResult, DoctorCheckResult, DoctorCheckStatus, DoctorInput, DoctorReport, PathInput (+4 more)

### Community 847 - "Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only"
Cohesion: 0.50
Nodes (4): Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only, Scenario: Agent installed under home starts at L1, Scenario: Agent writable set is the declared folders only, Scenario: L2 never exposes agent folders

### Community 848 - "Requirement: L2 runs on Linux sealed by bubblewrap"
Cohesion: 0.50
Nodes (4): Requirement: L2 runs on Linux sealed by bubblewrap, Scenario: L2 Linux home is hidden, Scenario: L2 Linux loopback is blocked, Scenario: L2 Linux workspace write is refused

### Community 849 - "SEA upgrade + rollback — evidence (isolated install)"
Cohesion: 0.18
Nodes (10): 1. Build A (foundation, pristine) — Node 26, 2. Fresh isolated install of A (bin + home), 3. Phase A serve (port 44861) — seed data, 4. Build B (detectable marker) — then sources restored pristine, 5. Upgrade in place A → B (home preserved) — serve proved, 6. Rollback B → A (home preserved) — version + serve proved again, 7. Artefact inventory (left in place, stopped), 8. Result matrix (+2 more)

### Community 850 - "Settled implementation decisions"
Cohesion: 0.18
Nodes (10): Alternatives considered, CLI (cli/knowledge.ts + cli/index.ts), Deferred, with reasons, Design: M3-02 knowledge.search surfaces (API, CLI, MCP), Migration Plan, Open questions, Platforms (ADR-023), Risks / Trade-offs (+2 more)

### Community 851 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 852 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 853 - "agent-log.ts"
Cohesion: 0.19
Nodes (8): 1. Live log, 2. Task rows, 3. Guide layout, AgentLogLine, clean(), formatAgentLogLine(), obj(), TARGET_KEYS

### Community 854 - "Requirement: Views cover control surface"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: Views cover control surface, Scenario: Dashboard route fixture is not a section placeholder, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data, Scenario: Placeholder section renders contract fixture, Scenario: Setup wizard and providers hub load their data, Scenario: Tasks for a selected project still loads (+2 more)

### Community 855 - "Proposal: Correct the repository-build install-free test claim"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: Correct the repository-build install-free test claim, Traceability (+2 more)

### Community 856 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 857 - "Requirement: Ink loads only for full-screen TUI"
Cohesion: 0.67
Nodes (3): Requirement: Ink loads only for full-screen TUI, Scenario: Full-screen TUI still loads Ink when available, Scenario: Non-TUI CLI entry does not need react

### Community 858 - "Requirement: Full-network acknowledgement in the UI"
Cohesion: 0.67
Nodes (3): Requirement: Full-network acknowledgement in the UI, Scenario: Acknowledged approval carries the flag, Scenario: No acknowledgement, no approve request

### Community 859 - "Requirement: Strict CSP"
Cohesion: 0.67
Nodes (3): Requirement: Strict CSP, Scenario: CSP violation is blocked, Scenario: External resource load is refused

### Community 861 - "Requirement: Recovery leasing uses different-provider candidates"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Recovery leasing uses different-provider candidates, Requirement: Restart reconciliation re-derives scheduler state, Scenario: Ambiguous identity never launches in parallel, Scenario: Limit pause recovers on another provider, Scenario: No recovery candidate waits honestly, Scenario: Pause expiry resumes leasing automatically, Scenario: Post-restart tick matches pre-restart behaviour (+2 more)

### Community 862 - "Requirement: Blocked and draft tasks never delay independent work"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Blocked and draft tasks never delay independent work, Requirement: Classifiable blocker reasons, Scenario: Blocked task beside runnable task, Scenario: Blocker clearing resumes automatically, Scenario: Dependency-blocked task names its blockers, Scenario: Incomplete draft beside runnable task, Scenario: Incomplete draft names what is missing (+2 more)

### Community 863 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 864 - "Requirement: Sandboxed agent never receives the host agent data folder writable"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: M10-06 protected executable subpaths are unaffected, Requirement: Sandboxed agent never receives the host agent data folder writable, Scenario: Definitions without a writable data folder are unchanged, Scenario: Host auth stays readable but never writable inside the sandbox, Scenario: Host snapshot path is outside every writable bind (Linux L1), Scenario: Private-dir creation failure refuses the launch fail-closed, Scenario: Private dir is created per attempt owner-only and removed on exit (+2 more)

### Community 865 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 866 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 867 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 868 - "plugin.ts"
Cohesion: 0.15
Nodes (11): PluginApiClient, PluginApproval, PluginCommandOptions, PluginRevocation, PluginSummary, SUBCOMMANDS, ADR-0017, ADR-0018 (+3 more)

### Community 869 - "Requirement: Ordered architect recovery and safe automatic handback"
Cohesion: 0.18
Nodes (11): Requirement: Ordered architect recovery and safe automatic handback, Scenario: Activation is undelivered, Scenario: All architects were unavailable, Scenario: Claude recovers while a backup holds leadership, Scenario: Codex recovers while the tertiary holds leadership, Scenario: Epoch-9 style tried list does not block Codex recovery probes, Scenario: Failed backup transfers to verified higher-priority member, Scenario: Historical quota and ambiguous status (+3 more)

### Community 870 - "playwright-pass1.mjs"
Cohesion: 0.20
Nodes (5): consoleMsgs, failedReqs, pageErrors, results, uiUrl

### Community 871 - "App E2E — installed SEA as a new user (2026-12-13)"
Cohesion: 0.18
Nodes (10): App E2E — installed SEA as a new user (2026-12-13), Artifacts, Confirmed product defects (OpenSpec drafts opened, not archived), D1 — Tasks view crashes with a raw 400 when no project is selected, D2 — About/licences unusable in the packaged SEA (501 + CLI exit 1), D3 — `task status --project <id>` is a usage error (minor CLI papercut), D4 — Non-TTY `tui` never exits (minor), Notes / non-defects observed (+2 more)

### Community 872 - "Release readiness reconciliation (docs task `dedd8d81`)"
Cohesion: 0.20
Nodes (9): Cross-check verdicts, claim by claim, Follow-ups for the architect (not this task), Local gate findings (recorded, not fixed by this docs task), Not true yet / in flight (honest notes), Owner-only remaining (unchanged by this task; not marked passed), Packaged `GET /` serves no UI (known, tracked), Release readiness reconciliation (docs task `dedd8d81`), Verified locally (this worktree, 2026-12-14) (+1 more)

### Community 873 - "Release-gate refresh — evidence (2026-12-13)"
Cohesion: 0.20
Nodes (10): 1. Environment and prerequisites, 2. Release gate — `node scripts/release.ts check`, 3. Release build — `node scripts/release.ts build <out>`, 4. Counts: notices, SBOM, licences, 5. Full gate suite from `RELEASE-0.1-RUNBOOK.md`, 7. What still requires the owner (#29), Baseline (verified), Hygiene (+2 more)

### Community 874 - "platform/doctor.ts"
Cohesion: 0.22
Nodes (12): checkRegistry, collectWarnings(), defaultNetworkProbe(), destinationCounts, isWsl2MountPath(), mountsTextHasNetworkFs(), NETWORK_FSTYPES, runDoctor() (+4 more)

### Community 875 - "Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit), Why

### Community 876 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.20
Nodes (9): MODIFIED Requirements, repository-build Specification Delta, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Scenario: CI smoke-tests the SEA and uploads nothing, Scenario: CI starts the packaged executable and stops only its child, Scenario: Packaged executable starts serve in a disposable home, Scenario: Packaged startup failure fails the smoke, Scenario: SEA builds and its smoke test passes (+1 more)

### Community 877 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of Scope, Owner Approval Required, Proposal, Traceability, What Changes (+1 more)

### Community 878 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval required, Proposal, Traceability, What Changes (+1 more)

### Community 879 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+1 more)

### Community 880 - "Proposal: ops-watchdog-held-message-surface"
Cohesion: 0.20
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: ops-watchdog-held-message-surface, Traceability, What Changes (+1 more)

### Community 881 - "Proposal: ops-watchdog-quota-hardening"
Cohesion: 0.20
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: ops-watchdog-quota-hardening, Traceability, What Changes (+1 more)

### Community 882 - "Proposal: SEA embeds web UI assets so packaged `GET /` serves the SPA"
Cohesion: 0.20
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: SEA embeds web UI assets so packaged `GET /` serves the SPA, Traceability, What Changes (+1 more)

### Community 883 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 884 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.20
Nodes (9): MODIFIED Requirements, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Scenario: CI smoke-tests the SEA and uploads nothing, Scenario: CI starts the packaged executable and stops only its child, Scenario: Packaged executable starts serve in a disposable home, Scenario: Packaged startup failure fails the smoke, Scenario: Packaged `--version` prints the version string, Scenario: SEA builds and its smoke test passes (+1 more)

### Community 885 - "Decisions"
Cohesion: 0.20
Nodes (9): Context and authority, D1 — Text wordmark on dark; PNG only in a light inset (§02), D2 — §05 narrative, claims unchanged, D3 — Motion is token-timed CSS only (§09), D4 — Accessibility (§10) is preserved, not re-litigated, Decisions, Design: website-brand-redesign (R-J01), Open questions settled (+1 more)

### Community 886 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 887 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 888 - "Home.tsx"
Cohesion: 0.29
Nodes (7): TERMINAL_LINES, TerminalStage(), FRAGMENT_COLUMNS, FRAGMENT_FILTERS, FRAGMENT_ROWS, UiFragment(), Home()

### Community 889 - "Design: M8-06 L1 agent paths (GitHub #80)"
Cohesion: 0.17
Nodes (11): Architect review (2026-12-10), D1. Definitions declare signed-in folders; the execution adapter resolves them, D2. The launch spec binds the agent's binaries read-only, under home only, D3. L1 applies the binds after the home mask; L2 and L0 are unchanged, D4. `doctor` reports the agent paths L1 will expose, by name, Decisions, Design: M8-06 L1 agent paths (GitHub #80), Open questions: none (+3 more)

### Community 890 - "IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app"
Cohesion: 0.22
Nodes (9): Commands (exact, reproducible in this worktree), Environment, Evidence artifacts, Files (all under this directory; no product code touched), Honest limitations, IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app, Target (packaged app, pre-existing instance — untouched lifecycle), Verdict (+1 more)

### Community 891 - "run-browser-interact.mjs"
Cohesion: 0.22
Nodes (4): checks, consoleErrs, failed, uiUrl

### Community 892 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, MODIFIED Requirements, Requirement: Live log lines are readable, Requirement: Mission-control tree and detail semantics, Requirement: Task list rows are one line, Scenario: Error event is toned, Scenario: Long title truncates, Scenario: Needs-you lane floats to the top (+3 more)

### Community 893 - "run-clearance.mjs"
Cohesion: 0.22
Nodes (5): checks, consoleErrs, failed, measurements, uiUrl

### Community 894 - "R-J01 website-brand-redesign — evidence note"
Cohesion: 0.22
Nodes (8): Architect review corrections (2026-12-13, second pass), Assets needing owner replacement, Checks (exact results, this run), Decisions flagged for architect review, Motion evidence, R-J01 website-brand-redesign — evidence note, Screenshots, What changed (pages + narrative)

### Community 895 - "Lease"
Cohesion: 0.10
Nodes (16): Cleanup, Defects found by the real run (fixed before the final run), Follow-up run: toolchain inside the sandbox (R-L03), R-C01: task leases were never renewed (P0), R-M06: OpenCode ran outside the sandbox (P0 security), Real OpenCode end-to-end run (2026-12-13), Result: PASS (after two P0 fixes), Setup (+8 more)

### Community 896 - "Design"
Cohesion: 0.22
Nodes (8): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Platform differences, Risks / Trade-offs

### Community 897 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.22
Nodes (8): MODIFIED Requirements, Requirement: Landing claims stay accurate and scoped, Scenario: CTA points at in-repo guidance, Scenario: CTAs resolve from a dist-only hosted build, Scenario: Relative or non-repo CTA hrefs are rejected, Scenario: Secondary CTA points at in-repo guidance, Scenario: Vision-aligned supporting copy, Spec Delta

### Community 898 - "Proposal: Tasks view shows guidance (not a raw 400) when no project is selected"
Cohesion: 0.22
Nodes (8): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Proposal: Tasks view shows guidance (not a raw 400) when no project is selected, Traceability, What Changes, Why

### Community 899 - "Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump"
Cohesion: 0.22
Nodes (8): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump, Traceability, What Changes, Why

### Community 900 - "MODIFIED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard with fixtures and live detection, Requirement: Motion respects reduced-motion, Requirement: Overview shows the project workstream, Scenario: Fixture banner while the route is absent, Scenario: Live data replaces fixtures without the banner, Scenario: Navigation animation stays within budget (+3 more)

### Community 901 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 902 - "Design"
Cohesion: 0.22
Nodes (8): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Platform notes, Risks / Trade-offs

### Community 903 - "Tasks"
Cohesion: 0.22
Nodes (8): 1. Design contract and foundation shell, 2. Home and what-it-is, 3. How it works and audiences (parallel-safe after §1), 4. Architecture, providers, platforms (parallel-safe after §1), 5. Open source and get-started (parallel-safe after §1), 6. Integration tests, build, docs status, Tasks, Workflow follow-up

### Community 904 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Owner approval, Proposal, Traceability, What Changes, Why

### Community 905 - "Tasks"
Cohesion: 0.22
Nodes (8): 1. Canonical token source and parity checks, 2. Web UI token re-pointing (packages/web), 3. Website contract reconciliation (packages/website), 4. TUI palette adapter (packages/devweft), 5. Derivative logo assets, 6. Validation and handover, Tasks, Workflow follow-up

### Community 906 - "router.tsx"
Cohesion: 0.28
Nodes (6): App(), rootEl, parseHash(), routeForPath(), ADR-0028, useHashRoute()

### Community 907 - "ArchitectureDiagram.tsx"
Cohesion: 0.31
Nodes (7): ArchitectureDiagram(), ArchStep, nodeClass(), StepId, STEPS, Architecture(), ADR-0017

### Community 908 - "3. Findings (severity-ranked)"
Cohesion: 0.20
Nodes (10): 3. Findings (severity-ranked), F-01 — **Critical:** sandbox host-exec path hole (OA-20 / M10-06, #92) is still open on foundation, F-02 — **Required:** installed prefix directory modes are group/world-readable outside `devweft-home`, F-03 — **Required (defence-in-depth):** `controller.jsonl` is `664` inside a `700` directory, F-04 — **Required:** SEA binary in the prefix cannot be verified against `release/SHA256SUMS`, F-05 — **Optional:** SEA ships unstripped with debug info, F-08 — **FYI / no defect:** vault locked/bad-cred behaviour verified (18/18), F-09 — **FYI / no defect:** skill/plugin intake trust model is quarantine-first (+2 more)

### Community 909 - "IMPL-PROVIDER-BADCRED — fake-provider bad-credential refusal evidence"
Cohesion: 0.25
Nodes (8): Automated evidence, Failure-matrix summary (provider half of MATRIX row 6), Files in this pack, IMPL-PROVIDER-BADCRED — fake-provider bad-credential refusal evidence, Remaining unknowns (honest limits), Safety boundary (honoured throughout), Verdict, What already existed (baseline, `6e4038d`)

### Community 910 - "Proposal: M7-04 specialist integrations"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04 specialist integrations, Traceability, What Changes, Why

### Community 911 - "Proposal: packaged SEA carries THIRD-PARTY-NOTICES so About/licences work installed"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Proposal: packaged SEA carries THIRD-PARTY-NOTICES so About/licences work installed, Traceability, What Changes

### Community 912 - "Requirement: Licence view on CLI and web UI"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Licence view on CLI and web UI, Scenario: CLI licence view lists the notices entries, Scenario: Packaged executable About view loads, Scenario: Packaged executable serves licence entries, Scenario: Web UI About view lists the same entries, third-party-transparency Specification Delta

### Community 913 - "Design: Correct the repository-build install-free test claim"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design: Correct the repository-build install-free test claim, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 914 - "Proposal: M10-06 protected executable paths inside writable agent folders (GitHub #92)"
Cohesion: 0.25
Nodes (7): Open questions, Out of scope, Owner approval required, Proposal: M10-06 protected executable paths inside writable agent folders (GitHub #92), Traceability, What Changes, Why

### Community 915 - "candidates.test.ts"
Cohesion: 0.17
Nodes (7): ctx, dirs, freeEntry, freshStore(), makeConfig(), NOW, paidEntry

### Community 916 - "roots.ts"
Cohesion: 0.27
Nodes (10): Baseline (verified before any work), AclOptions, EnsureRootsOptions, envValue(), nonEmpty(), resolvePaths(), SUBDIRS, ADR-0032 (+2 more)

### Community 917 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Open questions, Platform notes, Risks / Trade-offs

### Community 918 - "Tasks — website-depth-pass (M16 / #110)"
Cohesion: 0.25
Nodes (7): 1. Assets + DESIGN contract, 2. Live fragments + TUI stage (Home / How), 3. Page craft + moments, 4. Tests + validate, Parallelisation, Tasks — website-depth-pass (M16 / #110), Worker skills (every IMPL task)

### Community 919 - "Requirement: Themes and no-colour rendering"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Themes and no-colour rendering, Scenario: NO_COLOR renders without colour, Scenario: PALETTE tones match the shared source, Scenario: Status survives no-colour and quantisation, Scenario: Theme cycles on t, Spec Delta: tui

### Community 920 - "Requirement: Design-token system with checked contrast"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Design-token system with checked contrast, Scenario: Dark theme is the default, light theme selectable, Scenario: Glass composite still passes, Scenario: Token drift fails the check, Scenario: Token pairs meet AA contrast, Spec Delta: web-ui

### Community 921 - "Requirement: Deterministic watchdog suite is a named CI gate"
Cohesion: 0.25
Nodes (7): ci-gates Specification, Purpose, Requirement: Deterministic watchdog suite is a named CI gate, Requirements, Scenario: Suite stays deterministic and token-free, Scenario: Watchdog suite passes in CI, Scenario: Workflow hygiene is preserved

### Community 922 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.25
Nodes (8): Requirement: Landing claims stay accurate and scoped, Scenario: CTA points at in-repo guidance, Scenario: CTAs resolve from a dist-only hosted build, Scenario: Explainer routes stay vision-scoped, Scenario: Product imagery is labelled by capture origin, Scenario: Relative or non-repo CTA hrefs are rejected, Scenario: Secondary CTA points at in-repo guidance, Scenario: Vision-aligned supporting copy

### Community 923 - "ADR-040: Architect lease file with deterministic failover and handback"
Cohesion: 0.29
Nodes (7): ADR-040: Architect lease file with deterministic failover and handback, Consequences, Context, Decision, Native Grok tertiary cutover (2026-12-12), Ordered recovery amendment, Reversal

### Community 924 - "Baseline security review — installed review prefix + source trust boundaries"
Cohesion: 0.29
Nodes (7): 1. Method and sources, 2. Installed prefix — factual state (2026-12-13, sudo-less inspection), 4. Trust-boundary map (summary), 5. Remediation roadmap (mapped to MASTER / OWNER-ACTIONS), 6. Gaps, unknowns and honest limits, 7. Verdict, Baseline security review — installed review prefix + source trust boundaries

### Community 925 - "IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter)"
Cohesion: 0.29
Nodes (7): Commands (exact, reproducible in this worktree), Environment, Evidence artifacts, Files (all under this directory; no product code touched), Honest limitations, IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter), Verdict

### Community 926 - "IMPL-GIT-REMOTE-PUSH — disposable real `checkPush` evidence"
Cohesion: 0.25
Nodes (8): IMPL-GIT-REMOTE-PUSH — disposable real `checkPush` evidence, Limits, Live evidence — `run-remote-push.mjs`, Reproduce, Safety boundary (honoured throughout), Skills applied, The real product path (verified in source), Verdict

### Community 927 - "SEA Notices Retest — evidence"
Cohesion: 0.29
Nodes (7): 1. Environment and build (Node 26), 2. Isolated install (binary alone), 3. `about --licences` from the alone-dir, 4. Serve + `/v1/about/licences` on a free loopback port, Baseline (verified), Result, SEA Notices Retest — evidence

### Community 928 - "Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B)"
Cohesion: 0.29
Nodes (6): Capabilities, Modified Capabilities, Out of scope, Owner approval required, Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B), Traceability

### Community 929 - "Decisions"
Cohesion: 0.18
Nodes (11): D10. Platform differences that change behaviour (ADR-023), D1. Resolution order and layering (ADR-031), D2. Tighten-only is schema-driven and mechanical (ADR-031), D3. Secrets never enter config; validation fails closed (ADR-031, ADR-027), D4. One `Platform.paths()` resolution, per-OS defaults, one-folder override (ADR-032, ADR-023), D5. User-only folders; cache is disposable; the token stays tighter (ADR-032, ADR-018), D6. `doctor` is a registry, not a hard-coded list (ADR-023, ADR-032, ADR-035), D7. Own JSON-lines writer; no logger dependency (ADR-033) (+3 more)

### Community 930 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.18
Nodes (11): Requirement: Scheduler tick leasing and expiry, Scenario: Changed reasons and re-blocking emit fresh events, Scenario: Eligible candidate is leased, Scenario: Global cap reached in another project, Scenario: Leased expiry before start returns to ready, Scenario: No eligible candidate leaves the task ready with reasons recorded, Scenario: Per-project cap limits only its project, Scenario: Repeated ticks with unchanged reasons emit one event (+3 more)

### Community 931 - "Design"
Cohesion: 0.29
Nodes (6): Decisions, Design, Goals / Non-Goals, Open Questions, Platform differences, Risks / Trade-offs

### Community 932 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Regression tests first (deterministic, no long sleeps), 2. Implementation, 3. Verification and review, Apply evidence (fa4f344b, base 57f1886, branch task/cli-status-project-oneshot), Tasks, Workflow follow-up

### Community 933 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Hosted CTA hrefs, 2. Landing contract tests, 3. Targeted production navigation verification, 4. Validation and handover, Tasks, Workflow follow-up

### Community 934 - "2026-12-12-ops-am-grok-status-delivery/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

### Community 935 - "Requirement: SEA build embeds the built web UI assets"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, repository-build Specification Delta, Requirement: SEA build embeds the built web UI assets, Scenario: Embedded assets are the approved web build output, Scenario: SEA build refuses when notices cannot be embedded, Scenario: SEA build refuses when the web build cannot run

### Community 936 - "motion.ts"
Cohesion: 0.25
Nodes (8): counterValue(), MotionTransition, NAVIGATION_MAX_MS, SPRING_PRESETS, SpringPreset, STAGGER_MS, ADR-0041, ADR-0041

### Community 937 - "Design: mobile content clearance under the fixed phone bottom bar"
Cohesion: 0.29
Nodes (6): Alternatives considered, Context, Decision, Design: mobile content clearance under the fixed phone bottom bar, Platform notes, References

### Community 938 - "Proposal: mobile content clearance under the fixed phone bottom bar"
Cohesion: 0.29
Nodes (6): Out of scope, Owner approval, Proposal: mobile content clearance under the fixed phone bottom bar, Traceability, What this change does, Why

### Community 939 - "Requirement: Leadership events never stall the scheduler tick"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Leadership events never stall the scheduler tick, Scenario: Reviews wait, work does not, Scenario: Transfer tick still sweeps and leases, Scenario: Vacancy tick still leases ready work, Spec Delta

### Community 940 - "Requirement: Deterministic watchdog suite is a named CI gate"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Purpose, Requirement: Deterministic watchdog suite is a named CI gate, Scenario: Suite stays deterministic and token-free, Scenario: Watchdog suite passes in CI, Scenario: Workflow hygiene is preserved

### Community 941 - "Requirement: Correlated acknowledgement verifies recovery after the banner scrolls away"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Correlated acknowledgement verifies recovery after the banner scrolls away, Scenario: Banner no longer visible after a post-reset acknowledgement, Scenario: Holder's epoch acknowledgement after the reset, Scenario: New banner after acknowledgement, Spec Delta — development-architect-lease

### Community 942 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Hygiene — remove placeholder scaffolding, 2. Progressive TerminalStage + home craft, 3. Interactive explainers (providers, platforms, architecture), 4. Integration gates and docs, Tasks, Workflow follow-up

### Community 943 - "Requirement: An unscannable branch diff refuses completion (fail closed)"
Cohesion: 0.29
Nodes (7): Requirement: An unscannable branch diff refuses completion (fail closed), Scenario: Absent base ref refuses completion as scan unavailable, Scenario: Git failure refuses completion as scan unavailable, Scenario: Legacy task uses the merge-base fallback, Scenario: Missing checkout refuses completion as scan unavailable, Scenario: Tampered checkout pointer refuses completion as scan unavailable, Scenario: Task created without an explicit base ref completes when the diff is clean

### Community 944 - "Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox"
Cohesion: 0.29
Nodes (7): Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox, Scenario: Absent protected path is created by the host before launch, Scenario: Every executable folder in a writable agent folder is protected, Scenario: Protected executable folder refuses writes inside a writable parent (Linux L1), Scenario: Protected subfolder underlies a writable Seatbelt grant (macOS L1), Scenario: Symlinked protected path refuses the launch fail-closed, Scenario: Windows L0 names protected paths as advisory

### Community 945 - "Requirement: Sandboxed agent never receives the host agent data folder writable"
Cohesion: 0.29
Nodes (7): Requirement: Sandboxed agent never receives the host agent data folder writable, Scenario: Definitions without a writable data folder are unchanged, Scenario: Host auth stays readable but never writable inside the sandbox, Scenario: Host snapshot path is outside every writable bind (Linux L1), Scenario: Private-dir creation failure refuses the launch fail-closed, Scenario: Private dir is created per attempt owner-only and removed on exit, Scenario: Real sandbox refuses host snapshot writes while the private dir stays writable (Linux)

### Community 946 - "StoredVaultKey"
Cohesion: 0.29
Nodes (3): InsertVaultKeyInput, StoredVaultKey, UpdateVaultKeyInput

### Community 947 - "ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product"
Cohesion: 0.33
Nodes (6): ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product, Alternatives considered, Consequences, Context, Decision, Reversal

### Community 948 - "ServeDispatcher"
Cohesion: 0.17
Nodes (7): 1. Requirements (mandate ids), 2. Workstreams, 3. Completion gates (mandate §26), 4. Master task register, 5. Owner-only items (consolidated), DevWeft master programme (owner mandate, 2026-12-13), ServeDispatcher

### Community 949 - "M11-02 web accessibility audit — WCAG 2.2 AA checklist"
Cohesion: 0.33
Nodes (5): Automated checks run (task 1.2), Deviation note, M11-02 web accessibility audit — WCAG 2.2 AA checklist, Per-surface results, Residuals recorded (non-material per design.md fix bar)

### Community 950 - "Proposal: M9-07 load cap hysteresis; never starve dispatch"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M9-07 load cap hysteresis; never starve dispatch

### Community 951 - "Requirement: Native Grok tertiary architect"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Native Grok tertiary architect, Scenario: Obsolete messages remain queued, Scenario: Resume or delivery validation fails, Scenario: Verified replacement in standby

### Community 952 - "Design: non-TTY tui one-shot"
Cohesion: 0.33
Nodes (5): Approach, Context, Design: non-TTY tui one-shot, Platforms, Tests

### Community 953 - "Requirement: Phone bottom-bar content clearance"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Phone bottom-bar content clearance, Scenario: Focus-scrolled control is not obscured, Scenario: Last Settings content clears the bottom bar at 390 px, web-ui Specification Delta

### Community 954 - "Design"
Cohesion: 0.33
Nodes (5): Context, Decisions, Design, Goals / Non-Goals, Risks / Trade-offs

### Community 955 - "Requirement: Correlated probe acknowledgement"
Cohesion: 0.33
Nodes (6): Requirement: Correlated probe acknowledgement, Scenario: Correlated probe acknowledgement records recovery, Scenario: Non-target or wrong nonce is refused, Scenario: Probe-ack before reset does not recover, Scenario: Probe-ack superseded by a later failure event, Scenario: Probe acknowledgement does not grant authority

### Community 956 - "Requirement: L2 sealed runs are offline and read-only"
Cohesion: 0.33
Nodes (6): Requirement: L2 sealed runs are offline and read-only, Scenario: L2 home contents are not readable, Scenario: L2 ignores network and writable requests, Scenario: L2 is the default for quarantined skills, Scenario: L2 network is blocked, Scenario: L2 workspace cannot be written

### Community 958 - "Providers.tsx"
Cohesion: 0.33
Nodes (5): LaneId, LANES, MERIT_INPUTS, Providers(), ADR-0021

### Community 961 - "R-K16 rerun after R-H14 (2026-12-14)"
Cohesion: 0.20
Nodes (9): Environment, Files, Findings, Not covered, Processes, R1 (mid-run note): PASS (second task, r2), r1 side observation (note posted after completion), R2 (late note, deferral path): NOT RUN (+1 more)

### Community 962 - "Tasks: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.40
Nodes (4): 1. Specification, 3. Checks, 4. Integration, Tasks: M7-04b specialist tools on the per-attempt MCP server

### Community 963 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Tests first, 2. Implementation, 3. Verification, Tasks

### Community 964 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Draft the change (this task, IMPL-AUDIT-02), 2. Validate, 3. Archive (lead architect), Tasks

### Community 965 - "2026-12-13-ops-architect-activation-protocol/tasks.md"
Cohesion: 0.40
Nodes (4): 1. OpenSpec, 2. Watchdog implementation (`scripts/ops/devweft_watchdog.py`), 3. Documentation, 4. Validation

### Community 966 - "Requirement: Watchdog regressions are gated in CI"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Watchdog regressions are gated in CI, Scenario: A failing watchdog test blocks the change, Scenario: The gate adds no cost or nondeterminism

### Community 967 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. CI gate, 2. Validation, Notes, Tasks

### Community 968 - "Proposal: ops-watchdog-probe-ack-scrolled-banner"
Cohesion: 0.40
Nodes (4): Out of scope, Proposal: ops-watchdog-probe-ack-scrolled-banner, What changes, Why

### Community 969 - "Requirement: Adaptive multi-pane layout"
Cohesion: 0.40
Nodes (5): Requirement: Adaptive multi-pane layout, Scenario: Exact terminal fit is preserved, Scenario: Medium terminal shows the focused pane, Scenario: Narrow terminal shows one pane, Scenario: Wide terminal shows all panes

### Community 970 - "Requirement: Setup flag and palette walk live routes"
Cohesion: 0.40
Nodes (5): Requirement: Setup flag and palette walk live routes, Scenario: CLI --setup degrades missing routes, Scenario: CLI --setup walks present routes, Scenario: Palette Setup uses the same walk, Scenario: Setup walk never shows secrets

### Community 971 - "Tasks: website-brand-redesign (R-J01)"
Cohesion: 0.40
Nodes (4): Slice 2 — remaining pages (R-J01, architect brief 2026-12-13), Slice 3 — narrative copy (R-J01, architect brief 2026-12-13), Slice 3 review fixes (R-J01, architect brief 2026-12-13), Tasks: website-brand-redesign (R-J01)

### Community 972 - "Requirement: Confirmed quota overrides a `working` report"
Cohesion: 0.40
Nodes (5): Requirement: Confirmed quota overrides a `working` report, Scenario: Codex quota while Agent Manager reports working, Scenario: Confirmed quota clears only on correlated recovery, Scenario: Ordinary working session without quota history, Scenario: Worker message does not clear confirmed quota

### Community 973 - "Requirement: Durable quota-reset deadline"
Cohesion: 0.40
Nodes (5): Requirement: Durable quota-reset deadline, Scenario: Deadline survives respawn under the same roster name, Scenario: Distinct quota errors start new episodes, Scenario: Independent deadlines per architect, Scenario: Relative reset time is stable across polls

### Community 974 - "Requirement: Held deliveries are surfaced to the lease holder"
Cohesion: 0.40
Nodes (5): Requirement: Held deliveries are surfaced to the lease holder, Scenario: Held continuation wake-up is reported, not only waited on, Scenario: Held reason is shown when available, Scenario: Persisted held activation is reported with its session and message id, Scenario: Unacknowledged holder is still reported

### Community 975 - "Requirement: Held findings are not-spammy and always clear on release"
Cohesion: 0.40
Nodes (5): Requirement: Held findings are not-spammy and always clear on release, Scenario: Dropped held delivery clears without a stuck alert, Scenario: Parked held wakes once per message, Scenario: Release clears the finding, Scenario: Transient held does not wake

### Community 976 - "Requirement: Embedded assets carry the static-serving guarantees"
Cohesion: 0.40
Nodes (5): Requirement: Embedded assets carry the static-serving guarantees, Scenario: Embedded responses carry the strict CSP, Scenario: Missing embedded asset keeps the envelope, Scenario: Path escaping the embedded set is refused, Scenario: Unadmitted browser is refused embedded content

### Community 977 - "Requirement: Overview metrics come only from real counts"
Cohesion: 0.40
Nodes (5): Requirement: Overview metrics come only from real counts, Scenario: Absent state renders unknown, Scenario: Metric drills into Tasks, Scenario: Missing state beside real counts is zero, Scenario: No fabricated trend

### Community 978 - "Requirement: Real product and terminal visuals"
Cohesion: 0.40
Nodes (5): Requirement: Real product and terminal visuals, Scenario: App frames may show developer chrome without fake metrics, Scenario: At least one verified product screenshot ships, Scenario: Invented social proof is absent, Scenario: Terminal or live-work visual is present

### Community 979 - "Requirement: Unsupported platforms report every level unavailable"
Cohesion: 0.40
Nodes (5): Requirement: Unsupported platforms report every level unavailable, Scenario: Doctor names the tier and level reached, Scenario: Doctor refuses an unsupported platform, Scenario: Unsupported macOS version reports every level unavailable, Scenario: Unsupported Windows version reports every level unavailable

### Community 980 - "IMPL-VAULT-FAIL — locked-vault & bad-credential failure matrix evidence"
Cohesion: 0.20
Nodes (10): Automated evidence, Failure-matrix summary (all cells exercised), Files in this pack, Gaps found and closed (this task), IMPL-VAULT-FAIL — locked-vault & bad-credential failure matrix evidence, Live evidence — `run-matrix.mjs` (real `serve` + CLI), Remaining unknowns (honest limits), Safety boundary (honoured throughout) (+2 more)

### Community 981 - "Brand asset integrity (R-G01, OpenSpec `brand-design-system`)"
Cohesion: 0.50
Nodes (3): Brand asset integrity (R-G01, OpenSpec `brand-design-system`), Font decision (Geist) — local check + licence evidence, Original logo PNG — record before any asset work (task 1.1)

### Community 982 - "2026-12-10-m6-01-adaptive-concurrency/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Device profile, 2. Live concurrency, 3. Review

### Community 983 - "2026-12-13-log-files-owner-only/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 984 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Log files are owner-only, Scenario: Log files are owner-only

### Community 985 - "Requirement: Board selection keys move the task cursor"
Cohesion: 0.50
Nodes (4): Requirement: Board selection keys move the task cursor, Scenario: Board arrows move selection, Scenario: Board vim keys move selection up, Scenario: Selection clamps at the board ends

### Community 986 - "Requirement: Learning labels in existing TUI panes"
Cohesion: 0.50
Nodes (4): Requirement: Learning labels in existing TUI panes, Scenario: Explanation line in task detail, Scenario: Git and checklist aids in context, Scenario: Learning off omits TUI learning lines

### Community 987 - "Requirement: Move keys preserve modal behaviour"
Cohesion: 0.50
Nodes (4): Requirement: Move keys preserve modal behaviour, Scenario: Help and detail keep their keys, Scenario: Page keys still scroll on the board, Scenario: Palette keeps its keys

### Community 988 - "Requirement: No engine installed, no silent install"
Cohesion: 0.50
Nodes (4): Requirement: No engine installed, no silent install, Scenario: Engine missing offers installation, Scenario: User agrees to installation, Scenario: User declines installation

### Community 989 - "Requirements"
Cohesion: 0.50
Nodes (4): Requirement: No qualifying engine means unsupported, Requirements, Scenario: Cross-browser needed but no cross-browser engine installed, Scenario: PDF needed but only the light engine is installed

### Community 990 - "Requirement: Origin allowlist aborts undeclared origins"
Cohesion: 0.50
Nodes (4): Requirement: Origin allowlist aborts undeclared origins, Scenario: Declared origin is allowed, Scenario: Production origin without approval is not allowlisted, Scenario: Undeclared origin request is aborted

### Community 991 - "Requirement: Per-task isolation with no shared cookies"
Cohesion: 0.50
Nodes (4): Requirement: Per-task isolation with no shared cookies, Scenario: Cookies do not carry over between tasks, Scenario: Crashed task context is not reused, Scenario: Release deletes the task context

### Community 992 - "Requirement: Visual and full-fidelity checks always use a full engine"
Cohesion: 0.50
Nodes (4): Requirement: Visual and full-fidelity checks always use a full engine, Scenario: Cross-browser check uses an optional full engine, Scenario: Layout, PDF and E2E checks use a full engine, Scenario: Visual check uses Chromium, not the light engine

### Community 993 - "Requirement: Bounded mismatch notice, never failover"
Cohesion: 0.50
Nodes (4): Requirement: Bounded mismatch notice, never failover, Scenario: Exactly one notice per new digest, Scenario: Mismatch never fails over, Scenario: Re-ack clears the mismatch

### Community 994 - "Requirement: Correlated acknowledgement verifies recovery after the banner scrolls away"
Cohesion: 0.50
Nodes (4): Requirement: Correlated acknowledgement verifies recovery after the banner scrolls away, Scenario: Banner no longer visible after a post-reset acknowledgement, Scenario: Holder's epoch acknowledgement after the reset, Scenario: New banner after acknowledgement

### Community 995 - "Requirement: Durable notification and blocker recovery"
Cohesion: 0.50
Nodes (4): Requirement: Durable notification and blocker recovery, Scenario: Duplicate or undelivered notification, Scenario: Leadership transfer or context restart, Scenario: Owner resolves an action

### Community 996 - "Requirement: Historical banner is not recovery and not a new episode"
Cohesion: 0.50
Nodes (4): Requirement: Historical banner is not recovery and not a new episode, Scenario: Changed banner after verification invalidates it, Scenario: Expired unchanged banner alone is not recovery, Scenario: Unchanged banner past reset does not roll to tomorrow

### Community 997 - "Requirement: Independent development remains eligible"
Cohesion: 0.50
Nodes (4): Requirement: Independent development remains eligible, Scenario: Architect is idle or waiting, Scenario: Empty and fully blocked queues, Scenario: One or more workers are blocked

### Community 998 - "Requirement: Lease check and status report instruction match"
Cohesion: 0.50
Nodes (4): Requirement: Lease check and status report instruction match, Scenario: Legacy ack is reported but not punished, Scenario: Matching ack is reported as matched, Scenario: Stale ack is reported as mismatch

### Community 999 - "Requirement: Native Grok tertiary architect"
Cohesion: 0.50
Nodes (4): Requirement: Native Grok tertiary architect, Scenario: Obsolete messages remain queued, Scenario: Resume or delivery validation fails, Scenario: Verified replacement in standby

### Community 1000 - "Requirement: No probe before reset"
Cohesion: 0.50
Nodes (4): Requirement: No probe before reset, Scenario: Missing reset does not authorise an early probe, Scenario: Probe budget remains bounded after reset, Scenario: Probe gated until own reset passes

### Community 1001 - "Requirement: No resend or dialog action while held"
Cohesion: 0.50
Nodes (4): Requirement: No resend or dialog action while held, Scenario: Held activation is never resent, Scenario: Held continuation is never duplicated, Scenario: Held finding is not posted to the blocked session

### Community 1002 - "Requirement: Sustained working verifies recovery without a new banner"
Cohesion: 0.50
Nodes (4): Requirement: Sustained working verifies recovery without a new banner, Scenario: Brief working does not verify, Scenario: Sustained working primary with no new banner is verified and hands back, Scenario: Working primary showing a new banner is not verified

### Community 1003 - "Requirement: A secret in the branch diff refuses completion with secret-detected"
Cohesion: 0.50
Nodes (4): Requirement: A secret in the branch diff refuses completion with secret-detected, Scenario: Clean diff completes normally, Scenario: Known key pattern in the diff blocks review, Scenario: Vault secret in the diff blocks review

### Community 1004 - "Requirement: Blocked and draft tasks never delay independent work"
Cohesion: 0.50
Nodes (4): Requirement: Blocked and draft tasks never delay independent work, Scenario: Blocked task beside runnable task, Scenario: Blocker clearing resumes automatically, Scenario: Incomplete draft beside runnable task

### Community 1005 - "Requirement: Classifiable blocker reasons"
Cohesion: 0.50
Nodes (4): Requirement: Classifiable blocker reasons, Scenario: Dependency-blocked task names its blockers, Scenario: Incomplete draft names what is missing, Scenario: Owner-only block is explicit

### Community 1006 - "Requirement: Board selection keys move the task cursor"
Cohesion: 0.50
Nodes (4): Requirement: Board selection keys move the task cursor, Scenario: Board arrows move selection, Scenario: Board vim keys move selection up, Scenario: Selection clamps at the board ends

### Community 1007 - "Requirement: Move keys preserve modal behaviour"
Cohesion: 0.50
Nodes (4): Requirement: Move keys preserve modal behaviour, Scenario: Help and detail keep their keys, Scenario: Page keys still scroll on the board, Scenario: Palette keeps its keys

### Community 1008 - "Requirement: Accessible document structure"
Cohesion: 0.50
Nodes (4): Requirement: Accessible document structure, Scenario: Brand image alternative text, Scenario: Main landmark and title, Scenario: Primary navigation is keyboard reachable

### Community 1009 - "Requirement: CI gates marketing package test and production build"
Cohesion: 0.50
Nodes (4): Requirement: CI gates marketing package test and production build, Scenario: CI does not publish the marketing site, Scenario: Website production build runs in CI, Scenario: Website test runs in CI

### Community 1010 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 1011 - "Requirement: Dealt moments on explainer pages"
Cohesion: 0.50
Nodes (4): Requirement: Dealt moments on explainer pages, Scenario: Every explainer page declares a moment, Scenario: Home keeps hero enter without scroll-jacking, Scenario: Reduced-motion static fallback

### Community 1012 - "Requirements"
Cohesion: 0.20
Nodes (10): Requirement: Protected-approval refusal records from/to, Requirement: Retries carry every owner note, Requirement: Tick result surfaces the reconciliation outcome, Requirement: Worker pulls owner notes through task.notes, Requirements, Scenario: Existing consumers are unaffected, Scenario: Leased work needs no classification, Scenario: Other task's notes unreachable (+2 more)

### Community 1013 - "Requirement: Interactive provider and platform explainers"
Cohesion: 0.50
Nodes (4): Requirement: Interactive provider and platform explainers, Scenario: Platforms state Windows honesty, Scenario: Provider and platform controls are keyboard reachable, Scenario: Provider lane selection updates the explanation

### Community 1014 - "Requirement: Live HTML app-frame fragments"
Cohesion: 0.50
Nodes (4): Requirement: Live HTML app-frame fragments, Scenario: Fragment stays readable under reduced motion, Scenario: Live fragment marker present, Scenario: No invented dashboard metrics

### Community 1015 - "Requirement: Original brand assets ship with the site"
Cohesion: 0.50
Nodes (4): Requirement: Original brand assets ship with the site, Scenario: Brand is visible without relying on navigation alone, Scenario: Expressive PNG is untouched and light-surface only, Scenario: No third-party logo dependency

### Community 1016 - "Requirement: Progressive terminal work-in-progress education"
Cohesion: 0.50
Nodes (4): Requirement: Progressive terminal work-in-progress education, Scenario: Progressive reveal when motion is allowed, Scenario: Reduced-motion shows the full static sequence, Scenario: Terminal copy stays vision-scoped

### Community 1017 - "Requirement: Social preview metadata matches accurate landing claims"
Cohesion: 0.50
Nodes (4): Requirement: Social preview metadata matches accurate landing claims, Scenario: Open Graph title and description are present, Scenario: Social tags stay aligned with the page description, Scenario: Twitter Card tags are present without external scripts

### Community 1018 - "Requirement: Token-timed restrained motion"
Cohesion: 0.50
Nodes (4): Requirement: Token-timed restrained motion, Scenario: Hero entrance runs once at hero duration, Scenario: Motion never gates content, Scenario: Reduced motion shows static content

### Community 1019 - "Requirement: TUI mission-control stage"
Cohesion: 0.50
Nodes (4): Requirement: TUI mission-control stage, Scenario: No third-party media hosts, Scenario: Progressive reveal respects reduced motion, Scenario: TUI stage ships in package source

### Community 1020 - "Requirement: Verified product screenshot gallery"
Cohesion: 0.40
Nodes (5): Requirement: Verified product screenshot gallery, Scenario: Assets module paths resolve in the production build, Scenario: Gallery inventory meets minimum count, Scenario: Missing evidence file fails the test suite, Scenario: Screenshots come from the current build

### Community 1021 - "Requirement: L0 runs on Linux with cleared env, group kill and reported limits"
Cohesion: 0.50
Nodes (4): Requirement: L0 runs on Linux with cleared env, group kill and reported limits, Scenario: L0 environment is cleared to the spec map, Scenario: Stop kills children and grandchildren at L0, Scenario: Unenforced limits are reported, never silent

### Community 1022 - "Requirement: L2 runs on macOS sealed by Seatbelt"
Cohesion: 0.50
Nodes (4): Requirement: L2 runs on macOS sealed by Seatbelt, Scenario: L2 macOS home is not readable, Scenario: L2 macOS network is blocked, Scenario: L2 macOS workspace write is refused

### Community 1023 - "Requirement: Unavailable L1 is reported, L0 offered under its label, never silent"
Cohesion: 0.50
Nodes (4): Requirement: Unavailable L1 is reported, L0 offered under its label, never silent, Scenario: Fallback never happens without the label, Scenario: Missing bwrap is reported, not hidden, Scenario: No worker runs under a false L1 label

### Community 1025 - "Requirement: Agents panel fields"
Cohesion: 0.67
Nodes (3): Requirement: Agents panel fields, Scenario: Agents render their fields, Scenario: Unknown quota stays neutral

### Community 1026 - "Requirement: Command palette"
Cohesion: 0.67
Nodes (3): Requirement: Command palette, Scenario: Palette approve calls the approve route, Scenario: Palette refuses without scope

### Community 1027 - "Requirement: Filter and help overlay"
Cohesion: 0.67
Nodes (3): Requirement: Filter and help overlay, Scenario: Filter narrows the board, Scenario: Help overlay lists every binding

### Community 1028 - "Requirement: Ink loads only for full-screen TUI"
Cohesion: 0.67
Nodes (3): Requirement: Ink loads only for full-screen TUI, Scenario: Full-screen TUI still loads Ink when available, Scenario: Non-TUI CLI entry does not need react

### Community 1029 - "Requirement: Mission-control tree and detail semantics"
Cohesion: 0.67
Nodes (3): Requirement: Mission-control tree and detail semantics, Scenario: Needs-you lane floats to the top, Scenario: While you were away summary

### Community 1030 - "Requirement: Scrollable-pane keys keep scrolling"
Cohesion: 0.67
Nodes (3): Requirement: Scrollable-pane keys keep scrolling, Scenario: Events arrows scroll, Scenario: Log keys scroll the log

### Community 1031 - "Requirement: Terminal setup wizard"
Cohesion: 0.67
Nodes (3): Requirement: Terminal setup wizard, Scenario: Missing setup route degrades gracefully, Scenario: Present setup steps walk in order

### Community 1033 - "Requirement: Cheapest qualifying engine is selected"
Cohesion: 0.67
Nodes (3): Requirement: Cheapest qualifying engine is selected, Scenario: DOM-only task uses the light engine, Scenario: Only full engine installed for a DOM task

### Community 1034 - "Requirement: Engine bound to loopback only"
Cohesion: 0.67
Nodes (3): Requirement: Engine bound to loopback only, Scenario: Engine listens on loopback only, Scenario: Worker receives only the endpoint

### Community 1035 - "Requirement: Engine capability declaration"
Cohesion: 0.67
Nodes (3): Requirement: Engine capability declaration, Scenario: Capability claimed only where verified, Scenario: Undeclared capability is not routed

### Community 1036 - "Requirement: Engine crash mid-check ends the attempt without passing"
Cohesion: 0.67
Nodes (3): Requirement: Engine crash mid-check ends the attempt without passing, Scenario: Crash during a DOM check with no fallback available, Scenario: Crash during a visual check

### Community 1037 - "Requirement: Non-absence load failures fail closed"
Cohesion: 0.67
Nodes (3): Requirement: Non-absence load failures fail closed, Scenario: Absence classification stays narrow, Scenario: Import-time error propagates

### Community 1038 - "Requirement: Packaged-mode absence reports not installed"
Cohesion: 0.67
Nodes (3): Requirement: Packaged-mode absence reports not installed, Scenario: Packaged absence is indistinguishable from npm absence, Scenario: Packaged serve starts with no engine registered

### Community 1039 - "Requirement: Startup names browser availability honestly"
Cohesion: 0.67
Nodes (3): Requirement: Startup names browser availability honestly, Scenario: Absent engine is named at startup, Scenario: Ready engine is named at startup

### Community 1040 - "Requirement: Tasks run browser checks through the controller with evidence"
Cohesion: 0.67
Nodes (3): Requirement: Tasks run browser checks through the controller with evidence, Scenario: Check is scoped to the calling task, Scenario: No engine installed records unsupported evidence

### Community 1042 - "Requirement: Held surfacing is honest under unknown delivery"
Cohesion: 0.67
Nodes (3): Requirement: Held surfacing is honest under unknown delivery, Scenario: Held record without a message id still surfaces, Scenario: Unreachable manager preserves the last verdict

### Community 1043 - "Requirement: Instruction revision digest"
Cohesion: 0.67
Nodes (3): Requirement: Instruction revision digest, Scenario: Digest changes when any listed file changes, Scenario: Digest is stable and order-fixed

### Community 1044 - "logs.ts"
Cohesion: 0.33
Nodes (9): controllerLogPath(), LogRecord, LogsOptions, parseLine(), readHistory(), renderRecord(), runLogs(), taskLogFiles() (+1 more)

### Community 1045 - "Installed-SEA acceptance rerun (R-L02) — human-style E2E on the reinstalled review build"
Cohesion: 0.22
Nodes (8): Architect review note (2026-12-13), Artifacts, Installed-SEA acceptance rerun (R-L02) — human-style E2E on the reinstalled review build, Observations (not defects), Reproduce (summary), Stop state, TUI cursor regression — detail (T2), Verdict matrix

### Community 1046 - "Requirement: No notification to exhausted architects"
Cohesion: 0.67
Nodes (3): Requirement: No notification to exhausted architects, Scenario: Continuation suppressed for quota-classified holder, Scenario: Post-reset probe is the only permitted wake

### Community 1048 - "Requirement: Short continuation messages"
Cohesion: 0.67
Nodes (3): Requirement: Short continuation messages, Scenario: Single bounded continuation line, Scenario: Unchanged condition is not resent

### Community 1049 - "Requirement: Watchdog regressions are gated in CI"
Cohesion: 0.67
Nodes (3): Requirement: Watchdog regressions are gated in CI, Scenario: A failing watchdog test blocks the change, Scenario: The gate adds no cost or nondeterminism

### Community 1050 - "Requirement: Working candidate is probed via queued delivery"
Cohesion: 0.67
Nodes (3): Requirement: Working candidate is probed via queued delivery, Scenario: Working candidate is not re-probed inside the interval or over budget, Scenario: Working primary receives a queued bounded probe

### Community 1051 - "Requirement: MCP task tools"
Cohesion: 0.67
Nodes (3): Requirement: MCP task tools, Scenario: checkpoint during work saves a row and keeps running, Scenario: task_complete with valid token

### Community 1052 - "Requirement: Focus mode"
Cohesion: 0.67
Nodes (3): Requirement: Focus mode, Scenario: f toggles focus mode without breaking bindings, Scenario: Focus mode preserves state and exact fit

### Community 1053 - "Requirement: Help lists the actual bindings"
Cohesion: 0.67
Nodes (3): Requirement: Help lists the actual bindings, Scenario: Documented bindings are exactly the acted-on bindings, Scenario: Help/keymap consistency is enforced

### Community 1054 - "Requirement: Scrollable-pane keys keep scrolling"
Cohesion: 0.67
Nodes (3): Requirement: Scrollable-pane keys keep scrolling, Scenario: Events arrows scroll, Scenario: Log keys scroll the log

### Community 1055 - "Requirement: Status glyph, word, colour with ASCII fallback"
Cohesion: 0.67
Nodes (3): Requirement: Status glyph, word, colour with ASCII fallback, Scenario: Narrow ASCII fallback keeps glyph plus word, Scenario: NO_COLOR and high-contrast keep glyph plus word

### Community 1056 - "Requirement: First-run banner points to the wizard when no usable provider exists"
Cohesion: 0.67
Nodes (3): Requirement: First-run banner points to the wizard when no usable provider exists, Scenario: No usable provider shows the banner, Scenario: Usable provider hides the banner

### Community 1057 - "Requirement: Inert Markdown rendering"
Cohesion: 0.67
Nodes (3): Requirement: Inert Markdown rendering, Scenario: Script in Markdown is inert, Scenario: Unsafe link schemes lose their anchor

### Community 1058 - "Requirement: One persistent needs-attention entry"
Cohesion: 0.67
Nodes (3): Requirement: One persistent needs-attention entry, Scenario: Escalation appears once with its reason, Scenario: Quota never claims healthy without telemetry

### Community 1059 - "Requirement: Phone bottom-bar content clearance"
Cohesion: 0.67
Nodes (3): Requirement: Phone bottom-bar content clearance, Scenario: Focus-scrolled control is not obscured, Scenario: Last Settings content clears the bottom bar at 390 px

### Community 1060 - "Requirement: Providers and Setup share the control-center components"
Cohesion: 0.67
Nodes (3): Requirement: Providers and Setup share the control-center components, Scenario: Unknown quota is labelled, not percentaged, Scenario: Wizard glosses first-use terms

### Community 1061 - "Requirement: Same-origin serving behind admission"
Cohesion: 0.67
Nodes (3): Requirement: Same-origin serving behind admission, Scenario: Admitted browser loads the SPA, Scenario: Unadmitted browser is refused

### Community 1062 - "Requirement: Source mode is unchanged by embedding"
Cohesion: 0.67
Nodes (3): Requirement: Source mode is unchanged by embedding, Scenario: npm mode without a dist still answers the envelope, Scenario: Packaged without assets does not break startup

### Community 1063 - "Requirement: Web project registration uses the controller"
Cohesion: 0.67
Nodes (3): Requirement: Web project registration uses the controller, Scenario: First web project is registered, Scenario: Registration is refused

### Community 1066 - "Requirement: A tampered .git pointer fails closed before host git runs"
Cohesion: 0.67
Nodes (3): Requirement: A tampered .git pointer fails closed before host git runs, Scenario: Genuine shared-clone directory is accepted, Scenario: Redirected .git pointer is refused

### Community 1067 - "Requirement: doctor reports protected executable paths"
Cohesion: 0.67
Nodes (3): Requirement: doctor reports protected executable paths, Scenario: doctor lists protected paths, Scenario: doctor names nothing when no protected folder exists

### Community 1068 - "Requirement: Host git on agent checkouts neutralizes agent programs"
Cohesion: 0.67
Nodes (3): Requirement: Host git on agent checkouts neutralizes agent programs, Scenario: Tampered fsmonitor config does not execute on the host, Scenario: Tampered hooksPath does not execute on the host

### Community 1069 - "Requirement: L0 runs on macOS with cleared env and group kill"
Cohesion: 0.67
Nodes (3): Requirement: L0 runs on macOS with cleared env and group kill, Scenario: macOS L0 environment is cleared to the spec map, Scenario: Stop kills children at macOS L0

### Community 1070 - "Requirement: L1 runs on macOS confined by Seatbelt"
Cohesion: 0.67
Nodes (3): Requirement: L1 runs on macOS confined by Seatbelt, Scenario: L1 macOS network follows the spec, Scenario: L1 macOS worker is confined to listed writable paths

### Community 1076 - "Design: M7-01 plugin host core"
Cohesion: 0.22
Nodes (8): Architect review (2026-12-10), Context, Decisions, Design: M7-01 plugin host core, Goals / Non-Goals, Open questions (not invented here), Scenario mapping (living spec → test or deferral), Shared contracts (verbatim from proposal.md / archived design)

### Community 1077 - "Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)"
Cohesion: 0.22
Nodes (8): 1. Specification, 2. Discovery plugin detection (failing-first), 3. Agent plugins module (failing-first), 5. Serve wiring, 6. CLI (failing-first), 8. Gates and real-machine evidence, Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91), DiscoveryPlugin

### Community 1078 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Detail shows the task conversation, Requirement: Owner can steer a task from the terminal, Scenario: Entries render safely, Scenario: Load failure, Scenario: Note sent, Scenario: Terminal task, Spec Delta: tui

### Community 1080 - "ADR-030 — Consuming Ordewell: exact-pinned npm dependency"
Cohesion: 0.25
Nodes (8): ADR-030 — Consuming Ordewell: exact-pinned npm dependency, Alternatives, Consequences, Context, Decision, Evidence (npm registry metadata, read 2026-12-08; nothing installed), Not yet verified (needs a local install, which needs owner approval), Reversal

### Community 1081 - "R-J02 product screens refresh — evidence"
Cohesion: 0.25
Nodes (7): Captions, Checks (this run), Phone gutter (390px), R-J02 product screens refresh — evidence, Screenshots, Stop state, Website evidence

### Community 1082 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 1083 - "runAbout"
Cohesion: 0.29
Nodes (7): Approach, 1. Tests first, 2. Implementation, 3. Verification, Tasks, parseNoticesEntries(), runAbout()

### Community 1084 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: TUI reads the live dashboard, Requirement: TUI shows the next action and architect epoch, Scenario: Live dashboard fills the runs block, Scenario: Older controller answers 404, Scenario: Reviews are waiting, Spec Delta: tui

### Community 1085 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Command palette reaches every section, Requirement: Every section page carries an area eyebrow, Scenario: Arrow-key navigation, Scenario: Grouped section, Scenario: Many tasks loaded, Scenario: Ungrouped section

### Community 1086 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Agents page shows worker state history, Requirement: History route lists task transitions, Scenario: Gap shown as unknown, Scenario: No project, Scenario: Project required, Scenario: Transitions listed

### Community 1087 - "Requirement: Views cover control surface"
Cohesion: 0.25
Nodes (8): Requirement: Views cover control surface, Scenario: Dashboard route fixture is not a section placeholder, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data, Scenario: Placeholder section renders contract fixture, Scenario: Setup wizard and providers hub load their data, Scenario: Tasks for a selected project still loads, Scenario: Tasks with no project selected shows guidance

### Community 1088 - "R-K12 acceptance run on the installed build (2026-12-14)"
Cohesion: 0.29
Nodes (6): Commands (tokens elided), Environment, Findings, Not covered, R-K12 acceptance run on the installed build (2026-12-14), Results

### Community 1089 - "R-K15: real OpenCode steering end-to-end (2026-12-14)"
Cohesion: 0.29
Nodes (6): Cost, processes, cleanup, Environment, Findings, R-K15: real OpenCode steering end-to-end (2026-12-14), S1: prompt delivery. PASS, S2: mid-run pull. FINDING (worker never polled)

### Community 1090 - "Proposal: M2-01 Provider catalogue (#32)"
Cohesion: 0.29
Nodes (6): Owner approval, Proposal: M2-01 Provider catalogue (#32), Scope, Traceability, What changes, Why

### Community 1091 - "Context"
Cohesion: 0.29
Nodes (6): Context, Design, Goals / Non-Goals, Open questions, Platform differences, Risks / Trade-offs

### Community 1092 - "Requirement: Views cover control surface"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Views cover control surface, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data, Scenario: Placeholder section renders contract fixture, Scenario: Setup wizard and providers hub load their data

### Community 1093 - "Requirement: Verified product screenshot gallery"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Verified product screenshot gallery, Scenario: Assets module paths resolve in the production build, Scenario: Gallery inventory meets minimum count, Scenario: Missing evidence file fails the test suite, Scenario: Screenshots come from the current build

### Community 1094 - "Tasks: R-M02 private per-attempt agent data dir (GitHub #113)"
Cohesion: 0.29
Nodes (6): 1. Specification, 2. Execution adapter — private dir helper (failing-first), 3. Launch wiring (failing-first), 4. Real-sandbox proof (failing-first), 5. Gates, Tasks: R-M02 private per-attempt agent data dir (GitHub #113)

### Community 1095 - "Proposal"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal, What Changes, Why

### Community 1096 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Completion waits for undelivered owner notes, Requirement: Retries carry every owner note, Scenario: Note posted while the worker runs, Scenario: Retry after a failed attempt, Scenario: Second call completes

### Community 1097 - "Proposal"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal, What Changes, Why

### Community 1098 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Owner can steer a task with a note, Requirement: Task sheet shows a task-scoped conversation, Scenario: Notes show delivery state, Scenario: Terminal task, Spec Delta: web-ui

### Community 1099 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Failed count stays visible in the header, Requirement: Per-task next action in the detail column, Scenario: 100 columns, Scenario: Selected failed task, Spec Delta: tui

### Community 1100 - "Proposal"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal, What Changes, Why

### Community 1101 - "2026-12-14-webui-acceptance-polish/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 1102 - "2026-12-14-webui-guide-overview/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 1103 - "Proposal"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal, What Changes, Why

### Community 1104 - "Proposal"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal, What Changes, Why

### Community 1105 - "Proposal"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal, What Changes, Why

### Community 1106 - "createLogger"
Cohesion: 0.52
Nodes (7): createLogger(), appendLine(), deleteAged(), maybeRotate(), noteFailure(), redactValue(), rotatedPath()

### Community 1107 - "depth-pass.test.ts"
Cohesion: 0.29
Nodes (5): EXPLOINER_MOMENTS, OWN_PAGES, pkgDir, ADR-0019, walk()

### Community 1108 - "OA-24 brand derivatives: owner review draft (2026-12-13)"
Cohesion: 0.33
Nodes (5): Assets, Checks (rendered with Chromium via the installed Playwright), Not done / limits, OA-24 brand derivatives: owner review draft (2026-12-13), Provenance

### Community 1109 - "ADR-031 — Configuration: JSON files with schema; repository files may only tighten"
Cohesion: 0.33
Nodes (6): ADR-031 — Configuration: JSON files with schema; repository files may only tighten, Alternatives, Consequences, Context, Decision, Reversal

### Community 1110 - "Worker procedure"
Cohesion: 0.33
Nodes (6): Architect lease (ADR-040), Recovery (architect), Rules, Steps, Task template and worker questions, Worker procedure

### Community 1111 - "M9-06 TUI evidence: real tmux captures (CORRECTION 1 + addendum, CORRECTION 2, CORRECTION 3)"
Cohesion: 0.33
Nodes (5): CORRECTION 2 captures (2026-12-11), CORRECTION 3 captures (2026-12-11, 160x42), M9-06 TUI evidence: real tmux captures (CORRECTION 1 + addendum, CORRECTION 2, CORRECTION 3), Notes, What the captures prove

### Community 1112 - "Design: M2-01 Provider catalogue"
Cohesion: 0.33
Nodes (5): Design: M2-01 Provider catalogue, Failure states, Platform differences (ADR-023), Refresh (opt-in only, ADR-035), Store migration 4

### Community 1113 - "2026-12-10-m2-09-provider-quota-view/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 1114 - "2026-12-10-m3-08-release-0-3-wiring/tasks.md"
Cohesion: 0.33
Nodes (5): 1. Skill activation at dispatch, 2. Browser check tool, 2b. Owner skill intake surface, 3. Runbook, 4. Review

### Community 1115 - "Tasks: M9-04 Roles designer backend (GitHub #86)"
Cohesion: 0.33
Nodes (5): 1. Specification, 3. Wiring: coder selection, architect chain, blocking event (TDD), 5. Gates, 6. Review, Tasks: M9-04 Roles designer backend (GitHub #86)

### Community 1116 - "Proposal: product-screens-refresh (R-J02)"
Cohesion: 0.33
Nodes (5): Out of scope, Proposal: product-screens-refresh (R-J02), Traceability, What changes, Why

### Community 1117 - "Tasks"
Cohesion: 0.33
Nodes (5): 2. SEA build embeds the web assets (repository-build), 3. Smoke harness and CI (repository-build), 4. Validation and handover, Tasks, Workflow follow-up

### Community 1118 - "2026-12-13-webui-projects-agents-pages/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 1119 - "2026-12-14-review-workspace-contract-diff/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 1120 - "Requirement: Three-layer catalogue"
Cohesion: 0.33
Nodes (6): Requirement: Three-layer catalogue, Scenario: Only listed models can be chosen, Scenario: Snapshot bundled with release, Scenario: Snapshot loaded from the owner-supplied file, Scenario: Startup rebuild reads reviewed file evidence when stored layers are empty, Scenario: Until the overlay is verified only local and explicitly approved models are eligible

### Community 1121 - "Architect failover evidence"
Cohesion: 0.40
Nodes (5): Architect failover evidence, Automatic failover drill, 2026-12-10 (ADR-040), Native Grok tertiary cutover, 2026-12-12, Operating implications, Watchdog validation, 2026-12-10

### Community 1122 - "Scratch home — safe isolated paths for owner acceptance"
Cohesion: 0.40
Nodes (4): Layout (one root per scenario, so evidence stays separable), Principle, Rules, Scratch home — safe isolated paths for owner acceptance

### Community 1123 - "Tasks: M1-07 Loopback API module"
Cohesion: 0.40
Nodes (4): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 4. Checks, Tasks: M1-07 Loopback API module

### Community 1124 - "Design: product-screens-refresh (R-J02)"
Cohesion: 0.40
Nodes (4): Captions, Design: product-screens-refresh (R-J02), Phone gutter, Screenshots

### Community 1125 - "Requirement: Overview shows the current architect lease"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Overview shows the current architect lease, Scenario: Live lease, Scenario: Older controller

### Community 1126 - "Proposal"
Cohesion: 0.40
Nodes (4): Impact, Proposal, What Changes, Why

### Community 1127 - "Requirement: Overview follows the brand guide layout"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Overview follows the brand guide layout, Scenario: Dark by default, Scenario: Flow counts are real

### Community 1128 - "Requirement: Tasks table follows the brand guide"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Tasks table follows the brand guide, Scenario: One-line row with owner, Scenario: Unowned task

### Community 1129 - "Requirement: Owner can steer a task with a note"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: Owner can steer a task with a note, Scenario: Task awaiting review, Scenario: Terminal task

### Community 1130 - "Design"
Cohesion: 0.40
Nodes (4): Design, Pull delivery, Storage, Threat notes

### Community 1131 - "ADDED Requirements"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Worker pulls owner notes through task.notes, Scenario: Other task's notes unreachable, Spec Delta: controller

### Community 1132 - "Proposal"
Cohesion: 0.40
Nodes (4): Impact, Proposal, What Changes, Why

### Community 1133 - "ADDED Requirements"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Honest draft label in human task output, Scenario: Freshly planned task, Spec Delta: cli

### Community 1134 - "Requirement: Agent plugin setup subcommands"
Cohesion: 0.40
Nodes (5): Requirement: Agent plugin setup subcommands, Scenario: Confirmed install prints the commands run, Scenario: Install asks before it dials, Scenario: Plugin subcommands with no controller are unreachable, Scenario: Plugins list renders the catalogue

### Community 1135 - "Requirement: Controller transition chokepoint"
Cohesion: 0.40
Nodes (5): Requirement: Controller transition chokepoint, Scenario: Legal transition writes status and event, Scenario: Refusal event names the attempted endpoints, Scenario: Terminal states have no outgoing edges, Scenario: Undeclared transition is refused

### Community 1136 - "Requirement: Fenced worker calls"
Cohesion: 0.40
Nodes (5): Requirement: Fenced worker calls, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Leased to running, Scenario: task_complete with a stale token changes nothing

### Community 1137 - "Requirement: Review queue recording and human approval gate"
Cohesion: 0.40
Nodes (5): Requirement: Review queue recording and human approval gate, Scenario: Agent or architect cannot approve-merge, Scenario: Review fail sets rejected, Scenario: Review pass integrates to ai/integration, Scenario: Running to awaiting-review on completion

### Community 1138 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.40
Nodes (5): Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Missing catalogue CLI failure explains how to obtain one, Scenario: Refresh failure keeps serving the previous snapshot

### Community 1139 - "Requirement: Environment is cleared to an allowlist plus selected-account variables"
Cohesion: 0.40
Nodes (5): Requirement: Environment is cleared to an allowlist plus selected-account variables, Scenario: Account variables present only for the selected account, Scenario: agent-manager worker environment is reported, Scenario: Stale account variables are not carried across tasks, Scenario: Unlisted variable is absent

### Community 1140 - "Requirement: MCP task tools are DevWeft-hosted and fencing-checked"
Cohesion: 0.40
Nodes (5): Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Scenario: checkpoint during work keeps the task running, Scenario: Process adapter registers the MCP server in the task checkout, Scenario: Stale fencing token MCP call is refused, Scenario: task_complete passes with the current token

### Community 1141 - "Requirement: Serve supervises the process adapter"
Cohesion: 0.40
Nodes (5): Requirement: Serve supervises the process adapter, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Project added after startup dispatches without restart, Scenario: Real serve launches work end to end

### Community 1142 - "2026-12-10-m3-08-release-0-3-wiring/design.md"
Cohesion: 0.50
Nodes (3): Context, Decisions, Risks / Trade-offs

### Community 1143 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Live attempts keep their task lease, Scenario: Live attempt renews its lease

### Community 1144 - "2026-12-13-opencode-sandbox-standalone/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1145 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: OpenCode runs inside the sandbox it is given, Scenario: Background service stays out of reach

### Community 1146 - "2026-12-13-ops-lease-holder-git/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1147 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Lease holder integrates through a checked git helper, Scenario: Force push refused

### Community 1149 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Phone content keeps a readable gutter, Scenario: Overview cards clear the screen edge at 390px

### Community 1150 - "2026-12-13-sandbox-toolchain-paths/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1151 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Owner-chosen toolchain folders are visible read-only, Scenario: Home-installed node runs inside the sandbox

### Community 1152 - "2026-12-13-tui-mission-control-guide/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1153 - "2026-12-13-webui-architect-panel/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1154 - "2026-12-13-webui-tasks-table/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1155 - "2026-12-13-webui-tasks-table/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Backend, 2. Web, 3. Validation

### Community 1156 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Task attempts commit under a fixed worker identity, Scenario: Commit without home git configuration

### Community 1157 - "2026-12-13-worker-task-prompt/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1158 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Each attempt's prompt is its task contract, Scenario: Agent learns its objective

### Community 1159 - "2026-12-14-steerable-states/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1160 - "2026-12-14-steering-delivery-guarantee/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1161 - "2026-12-14-website-hero-guide/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1162 - "2026-12-14-website-hero-guide/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Tests first, 2. Implementation, 3. Verification

### Community 1163 - "Tasks"
Cohesion: 0.50
Nodes (3): 1. Pages, 2. Verification, Tasks

### Community 1164 - "2026-12-14-worker-state-history/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1165 - "2026-12-14-worker-state-history/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Tests first, 2. Implementation, 3. Verification

### Community 1166 - "Requirement: Roles subcommands manage the designer through the loopback API"
Cohesion: 0.50
Nodes (4): Requirement: Roles subcommands manage the designer through the loopback API, Scenario: Roles set writes a chain through the API, Scenario: Roles show renders the configuration, Scenario: Roles with no controller is unreachable, never a store fallback

### Community 1167 - "Requirement: Task contract validation and draft creation"
Cohesion: 0.50
Nodes (4): Requirement: Task contract validation and draft creation, Scenario: Architect plans a task in draft state, Scenario: Incomplete draft stays out of the scheduler, Scenario: Invalid branch or self-dependency is rejected

### Community 1168 - "Requirement: Every section page carries an area eyebrow"
Cohesion: 0.50
Nodes (4): Requirement: Every section page carries an area eyebrow, Scenario: Grouped section, Scenario: Renamed first tab, Scenario: Ungrouped section

### Community 1169 - "Requirement: Interactive architecture and provider education"
Cohesion: 0.50
Nodes (4): Requirement: Interactive architecture and provider education, Scenario: Architecture explainer is interactive or animated, Scenario: Platforms section names Linux, macOS, and Windows, Scenario: Provider section names neutrality without free-forever promises

### Community 1170 - "Requirement: Multi-route product explainer"
Cohesion: 0.50
Nodes (4): Requirement: Multi-route product explainer, Scenario: Core explainer routes exist in the production build, Scenario: Navigation reaches each explainer without leaving the marketing origin, Scenario: Unverified capability claims are rejected

### Community 1171 - "Requirement: Agent-manager exit reasons map session state to lifecycle reasons"
Cohesion: 0.50
Nodes (4): Requirement: Agent-manager exit reasons map session state to lifecycle reasons, Scenario: Dead session crashes, Scenario: Finished session completes, Scenario: Stopped session is killed with its reason

### Community 1172 - "Requirement: Stop and crash kill the whole process tree"
Cohesion: 0.50
Nodes (4): Requirement: Stop and crash kill the whole process tree, Scenario: Crash keeps checkout and checkpoints, Scenario: Stop is idempotent, Scenario: Stop kills children and grandchildren

### Community 1173 - "Requirement: The dispatcher chooses the worker model from the coder role chain"
Cohesion: 0.50
Nodes (4): Requirement: The dispatcher chooses the worker model from the coder role chain, Scenario: Blocked coder chain refuses the launch, Scenario: Coder chain primary is launched, Scenario: Empty coder chain keeps today's resolution

### Community 1174 - "Requirement: The process adapter owns per-attempt logs and never kills work"
Cohesion: 0.50
Nodes (4): Requirement: The process adapter owns per-attempt logs and never kills work, Scenario: Attempt number comes from the lease count, Scenario: Ordinary account variables are never registered as secrets, Scenario: Secret account variable values are redacted from output

### Community 1175 - "Requirement: Worker output goes to the per-attempt log through the redactor"
Cohesion: 0.50
Nodes (4): Requirement: Worker output goes to the per-attempt log through the redactor, Scenario: Log write failure does not kill the task, Scenario: Output lines are captured per attempt, Scenario: Secret-shaped output is redacted before it leaves

### Community 1177 - "Owner-action register"
Cohesion: 0.67
Nodes (3): OA-22 — Agent Manager native Grok visibility, Owner-action register, Recording a blocked decision

### Community 1182 - "Requirement: Non-TTY degradation"
Cohesion: 0.67
Nodes (3): Requirement: Non-TTY degradation, Scenario: Non-TTY `status` stays one-shot, Scenario: Piping disables the TUI

### Community 1183 - "Requirement: Version check on connect"
Cohesion: 0.67
Nodes (3): Requirement: Version check on connect, Scenario: Version match proceeds, Scenario: Version mismatch refused

### Community 1185 - "Requirement: Completion waits for undelivered owner notes"
Cohesion: 0.67
Nodes (3): Requirement: Completion waits for undelivered owner notes, Scenario: Note posted while the worker runs, Scenario: Second call completes

### Community 1186 - "Requirement: Persisted attempt accounting"
Cohesion: 0.67
Nodes (3): Requirement: Persisted attempt accounting, Scenario: Attempt advances on lease acquisition, Scenario: Retry bound uses the persisted attempt

### Community 1187 - "Requirement: Renderers never fabricate unknown states"
Cohesion: 0.67
Nodes (3): Requirement: Renderers never fabricate unknown states, Scenario: Refusal with endpoints renders the pair, Scenario: Refusal without endpoints renders reason only

### Community 1188 - "Requirement: Failover preserves a dirty integration worktree"
Cohesion: 0.67
Nodes (3): Requirement: Failover preserves a dirty integration worktree, Scenario: Involuntary failover with dirty tree, Scenario: Voluntary handback still requires clean checkpoint

### Community 1189 - "Requirement: Stale REVIEW does not block unrelated work"
Cohesion: 0.67
Nodes (3): Requirement: Stale REVIEW does not block unrelated work, Scenario: Stale REVIEW does not strand handback of other work, Scenario: Stale REVIEW surfaced without blocking ready work

### Community 1190 - "Requirement: Worker cleanup requires completion evidence"
Cohesion: 0.67
Nodes (3): Requirement: Worker cleanup requires completion evidence, Scenario: Finished worker still has pending work, Scenario: Integrated worker remains running

### Community 1191 - "Requirement: Admission and approval scope"
Cohesion: 0.67
Nodes (3): Requirement: Admission and approval scope, Scenario: Approval refused by admission in-TUI, Scenario: Approval shows the item first

### Community 1192 - "Requirement: Detail shows the task conversation"
Cohesion: 0.67
Nodes (3): Requirement: Detail shows the task conversation, Scenario: Entries render safely, Scenario: Load failure

### Community 1193 - "Requirement: Live log lines are readable"
Cohesion: 0.67
Nodes (3): Requirement: Live log lines are readable, Scenario: Error event is toned, Scenario: Tool event is summarised

### Community 1194 - "Requirement: Owner can steer a task from the terminal"
Cohesion: 0.67
Nodes (3): Requirement: Owner can steer a task from the terminal, Scenario: Note sent, Scenario: Terminal task

### Community 1195 - "Requirement: Task list rows are one line"
Cohesion: 0.67
Nodes (3): Requirement: Task list rows are one line, Scenario: Long title truncates, Scenario: Reason line is selective

### Community 1196 - "Requirement: TUI reads the live dashboard"
Cohesion: 0.67
Nodes (3): Requirement: TUI reads the live dashboard, Scenario: Live dashboard fills the runs block, Scenario: Older controller answers 404

### Community 1197 - "Requirement: Agent, knowledge and settings pages use the guide's language"
Cohesion: 0.67
Nodes (3): Requirement: Agent, knowledge and settings pages use the guide's language, Scenario: Settings General shows paths home-relative, Scenario: Setup collapses model lists

### Community 1198 - "Requirement: Agents page shows architect, workers and recent incidents"
Cohesion: 0.67
Nodes (3): Requirement: Agents page shows architect, workers and recent incidents, Scenario: Supervision available, Scenario: Supervision seam absent

### Community 1199 - "Requirement: Agents page shows worker state history"
Cohesion: 0.67
Nodes (3): Requirement: Agents page shows worker state history, Scenario: Gap shown as unknown, Scenario: No project

### Community 1200 - "Requirement: Command palette reaches every section"
Cohesion: 0.67
Nodes (3): Requirement: Command palette reaches every section, Scenario: Arrow-key navigation, Scenario: Many tasks loaded

### Community 1201 - "Requirement: History route lists task transitions"
Cohesion: 0.67
Nodes (3): Requirement: History route lists task transitions, Scenario: Project required, Scenario: Transitions listed

### Community 1202 - "Requirement: Motion respects reduced-motion"
Cohesion: 0.67
Nodes (3): Requirement: Motion respects reduced-motion, Scenario: Navigation animation stays within budget, Scenario: Reduced motion disables animation

### Community 1203 - "Requirement: Overview follows the brand guide layout"
Cohesion: 0.67
Nodes (3): Requirement: Overview follows the brand guide layout, Scenario: Dark by default, Scenario: Flow counts are real

### Community 1204 - "Requirement: Overview shows the current architect lease"
Cohesion: 0.67
Nodes (3): Requirement: Overview shows the current architect lease, Scenario: Live lease, Scenario: Older controller

### Community 1205 - "Requirement: Overview shows the project workstream"
Cohesion: 0.67
Nodes (3): Requirement: Overview shows the project workstream, Scenario: No project selected, Scenario: Recent tasks listed

### Community 1206 - "Requirement: Owner can steer a task with a note"
Cohesion: 0.67
Nodes (3): Requirement: Owner can steer a task with a note, Scenario: Task awaiting review, Scenario: Terminal task

### Community 1207 - "Requirement: Plugin text rendered inert"
Cohesion: 0.67
Nodes (3): Requirement: Plugin text rendered inert, Scenario: Malicious plugin text stays inert, Scenario: Plugin list failure is explicit, not blank

### Community 1208 - "Requirement: Task diff comes from the task branch"
Cohesion: 0.67
Nodes (3): Requirement: Task diff comes from the task branch, Scenario: Branch diff, Scenario: Unavailable checkout

### Community 1209 - "Requirement: Tasks state column and review-versus-verified honesty"
Cohesion: 0.67
Nodes (3): Requirement: Tasks state column and review-versus-verified honesty, Scenario: Awaiting-review sheet distinguishes implemented from verified, Scenario: State column labels every row

### Community 1210 - "Requirement: Tasks table follows the brand guide"
Cohesion: 0.67
Nodes (3): Requirement: Tasks table follows the brand guide, Scenario: One-line row with owner, Scenario: Unowned task

### Community 1211 - "Requirement: Work, provider and activity pages use the guide's table language"
Cohesion: 0.67
Nodes (3): Requirement: Work, provider and activity pages use the guide's table language, Scenario: Approvals table, Scenario: Providers table

### Community 1212 - "Requirement: Architecture hub remains keyboard-complete"
Cohesion: 0.67
Nodes (3): Requirement: Architecture hub remains keyboard-complete, Scenario: Keyboard step selection, Scenario: Reduced-motion keeps selection without decorative motion

### Community 1214 - "Requirement: Agent CLI definitions are small and version-gated"
Cohesion: 0.67
Nodes (3): Requirement: Agent CLI definitions are small and version-gated, Scenario: OpenCode definition builds the headless run invocation, Scenario: Version probe parses the reported version

### Community 1215 - "Requirement: Agent definitions declare home sign-in folders, resolved at launch"
Cohesion: 0.67
Nodes (3): Requirement: Agent definitions declare home sign-in folders, resolved at launch, Scenario: Missing folders are skipped, never created, Scenario: OpenCode definition declares its folders

### Community 1216 - "Requirement: Agent-manager adapter refuses L1 and missing CLI starts"
Cohesion: 0.67
Nodes (3): Requirement: Agent-manager adapter refuses L1 and missing CLI starts, Scenario: Absent CLI is unavailable, never a crash, Scenario: L1 start is refused

### Community 1217 - "Requirement: Agent-manager stop kills and archives only its own session"
Cohesion: 0.67
Nodes (3): Requirement: Agent-manager stop kills and archives only its own session, Scenario: Stop addresses only the created session, Scenario: Stop after exit is idempotent

### Community 1218 - "Requirement: Execution backend is selected by config with process as default"
Cohesion: 0.67
Nodes (3): Requirement: Execution backend is selected by config with process as default, Scenario: Configured agent-manager backend is opt-in, Scenario: Default backend is process

### Community 1219 - "Requirement: Host git on agent checkouts ignores host git configuration"
Cohesion: 0.67
Nodes (3): Requirement: Host git on agent checkouts ignores host git configuration, Scenario: Global config cannot smuggle a program into host git, Scenario: Normal checkout operations still work

### Community 1220 - "Requirement: L1 runs on Linux confined by bubblewrap"
Cohesion: 0.67
Nodes (3): Requirement: L1 runs on Linux confined by bubblewrap, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker is confined to listed writable paths

### Community 1221 - "QuotaViewRow"
Cohesion: 0.67
Nodes (3): QuotaViewRow, QuotaBody, QuotaBody

## Knowledge Gaps
- **654 isolated node(s):** `ADR-0018`, `ADR-0017`, `ADR-0027`, `ADR-0025`, `ADR-0023` (+649 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 10719 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **83 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `eligible()` connect `eligible` to `ADDED Requirements`, `render.ts`, `candidates.ts`, `serve-gateway.test.ts`, `specialist-tools.test.ts`, `Requirement: Scheduler tick leasing and expiry`, `Proposal: M7-04 specialist integrations`, `rank`, `Proposal: M9-04 Roles designer backend (GitHub #86)`, `Requirement: Preview resolves each role through eligibility plus role rules`, `serve.ts`, `ADDED Requirements`, `config/index.ts`, `candidates.test.ts`, `Requirements`, `createController`, `DevWeft — project status`, `Decisions`, `Decisions`, `Proposal: task-lifecycle-controller`, `Requirements`, `ADDED Requirements`, `Proposal`, `Requirement: Scheduler tick leasing and expiry`, `plugins/intake.test.ts`, `listing/index.ts`, `Decisions`, `SandboxBackend`, `ADDED Requirements`, `Proposal`, `Requirement: Preview resolves each role through eligibility plus role rules`, `Requirements`, `Reason`, `2026-12-10-m1-14-reviewed-overlay/proposal.md`, `Requirement: Preview resolves each role through eligibility plus role rules`, `Requirements`, `MODIFIED Requirements`, `ADDED Requirements`, `Context`, `agentmanager/index.ts`, `Requirements`, `ServeHandler`, `Requirement: Interruption and recovery transitions`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `ref_node_assert`, `localmodels/index.ts`, `Proposal`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `learning/learning.ts`, `controller/index.ts`, `Proposal`, `roles/index.ts`, `2. Modules and ports`, `Proposal`, `loadConfig`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Decisions`, `ExecutionBackend`, `execution/index.ts`, `api/api.ts`, `Decisions`, `Requirement: Scheduler tick leasing and expiry`, `eligible.test.ts`, `Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)`, `Design: M6-04 learning support (student preset)`, `MODIFIED Requirements`, `leadership.ts`, `catalogue/catalogue.test.ts`, `Proposal: M6-04 learning support (student preset)`, `.get`, `Lease`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **Are the 167 inferred relationships involving `eligible()` (e.g. with `2. Modules and ports` and `M1 tasks`) actually correct?**
  _`eligible()` has 167 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADR-0018`, `ADR-0017`, `ADR-0027` to the rest of the system?**
  _654 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `harness.py` be split into smaller, more focused modules?**
  _Cohesion score 0.140534262485482 - nodes in this community are weakly interconnected._
- **Why does `Table B — Living specs (all 44 at baseline; 46 at refresh, `openspec/specs/*/spec.md`)` connect `ExecutionBackend` to `eligible`, `.search`, `sess`, `execution/index.ts`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `tui.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1341991341991342 - nodes in this community are weakly interconnected._
- **Why does `classify()` connect `sess` to `home`, `plan_lease`, `Proposal: ops-watchdog-quota-hardening`, `parse_quota_reset`, `devweft_watchdog.py`, `ExecutionBackend`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._