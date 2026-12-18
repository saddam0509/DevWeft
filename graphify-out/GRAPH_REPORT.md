# Graph Report - fae827f00fdd7c6d77e7c4dd  (2026-12-18)

## Corpus Check
- 2451 files · ~2,752,954 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 70 file(s) not represented in the graph (top: .log 37, (none) 8, .toml 6)

## Summary
- 30725 nodes · 57164 edges · 1751 communities (1665 shown, 86 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 3872 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f5e9f14a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ADDED Requirements
- PROJECT-STATUS.md
- os
- tui.tsx
- eligibility_gate.mjs
- ipc_gate.mjs
- skill_intake_gate.mjs
- browser_gate.mjs
- ADDED Requirements
- ADDED Requirements
- Requirements
- Requirement: Three-layer catalogue
- Store
- src/api.ts
- .appendEvent
- Requirement: Interruption and recovery transitions
- Requirement: Interruption and recovery transitions
- ADDED Requirements
- cli/index.ts
- ADDED Requirements
- loadConfig
- config.yaml
- Requirements
- ADDED Requirements
- devweft_watchdog.py
- ADDED Requirements
- Foundation candidates — selected source review
- Proposal: task-lifecycle-controller
- Requirements
- ADR-028 — Release milestones, validation gates and branch policy
- setup-model.ts
- ADDED Requirements
- eligible
- ADR-015 — Provider gateway: optional, replaceable, API-key/local only
- sea.ts
- check
- Decisions
- Task execution and evidence
- ADR-014 — Execution boundary: DevWeft controller, Ordewell runner layer as library
- ADR-016 — Core language and runtime: TypeScript on Node.js, one process
- ADR-017 — Durable store: node:sqlite behind a DevWeft Store port
- ADR-018 — IPC and adapter protocol: loopback HTTP/JSON + SSE; MCP for agents and tools
- specsync/index.ts
- ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands
- ADR-021 — Provider catalogue, model eligibility and account policy
- plan_lease
- ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities
- ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port
- Proposal
- BrowserEngine
- ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions
- ADR-036 — OpenSpec is the mandatory specification-driven workflow
- Proposal
- Requirements
- ADR-013 — Modular open-source component reuse
- ADR-032 — Per-OS data roots with a single-folder override
- Proposal: Tasks view shows guidance (not a raw 400) when no project is selected
- sess
- execution/index.ts
- projectfiles/index.ts
- ADR-035 — No telemetry; no automatic network calls the user did not configure
- Research and component selection
- playwright.ts
- apartment-acceptance.ts
- Requirements
- Controller
- Requirements
- Requirements
- Requirement: Fenced leases and stale-writer refusal
- MODIFIED Requirements
- Requirement: Interruption and recovery transitions
- ref_node_assert
- ADDED Requirements
- Requirements
- ADDED Requirements
- Design: Logging module (M1-03c)
- Requirement: Doctor command reports paths, warnings and checks
- Requirement: Exit reasons map to task-lifecycle events
- controller/index.ts
- playgrounds.ts
- learning/index.ts
- Tasks
- store.ts
- serve.ts
- ADDED Requirements
- MODIFIED Requirements
- MODIFIED Requirements
- Config
- Requirement: Global and per-project concurrency limits
- Requirement: Permissions
- ai-engineering-evidence.test.ts
- Requirement: Task CLI commands
- Requirements
- ADDED Requirements
- run-browser-evidence.ts
- Steps
- leadership-view.ts
- Requirement: Leases with fencing tokens
- projects-agents-pages.tsx
- lab-evidence.ts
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
- Requirement: Doctor command reports paths, warnings and checks
- Requirements
- Requirement: Exit reasons map to task-lifecycle events
- ADDED Requirements
- Requirements
- Requirements
- sandbox/index.ts
- security-view.tsx
- Decisions
- ADDED Requirements
- Proposal
- tui/index.ts
- agents-view.ts
- onboarding.ts
- Requirements
- ADDED Requirements
- Requirement: Fallback after error is DOM-only and logged
- ADDED Requirements
- Requirement: Inspection never executes skill code
- createApiServer
- Requirement: High-severity file inventory findings
- Requirement: High-severity file inventory findings
- Tasks
- Manual test guide (owner)
- Requirement: Agent Skills validation
- Requirement: Tree digest
- browser.ts
- Requirement: Automatic succession uses merit ranking over eligible architects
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
- plugins/index.ts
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
- Requirement: Empty or corrupt index fails safe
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
- fit.ts
- Requirement: Level detection is probed with reasons, never a false L1
- Decisions
- assistance.ts
- Proposal
- primitives.ts
- web/src/main.tsx
- Proposal
- Proposal
- parse_quota_reset
- milestones.ts
- checks.ts
- Proposal
- Proposal
- Proposal
- ordewell-standalone.test.ts
- src/dashboard.ts
- transparency.ts
- SandboxBackend
- Product vision
- Tasks
- Tasks
- learn-mission.ts
- Tasks: presentation-surfaces
- Tasks
- Skills, capabilities and security
- MODIFIED Requirements
- Tasks
- exercise-workspace.ts
- Tasks
- Tasks
- apartment-fixtures.ts
- Product requirements (initial baseline)
- DevWeft
- release.ts
- compilerOptions
- sandbox_gate.mjs
- scripts
- Requirements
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
- progress.ts
- 2026-12-09-m1-01-repository-scaffold/design.md
- 2026-12-09-integration-first-alignment/tasks.md
- 2026-12-09-m1-01-repository-scaffold/tasks.md
- shell.tsx
- Store
- Requirement: Empty-runnable-queue reconciliation classification
- DevWeft — Modular Learning & Community Ecosystem
- MODIFIED Requirements
- cohort-consent.ts
- web/package.json
- failure-academy.ts
- ensureRoots
- website/package.json
- log/index.ts
- Design: Configuration module (M1-03b)
- Requirement: Scheduler tick leasing and expiry
- Requirement: Scheduler tick leasing and expiry
- Requirement: Doctor command reports paths, warnings and checks
- MODIFIED Requirements
- Requirements
- StaleTokenError
- Requirement: Leases with fencing tokens
- .start
- ingest_events
- ADDED Requirements
- ADDED Requirements
- 2026-12-09-m1-13-release-gate/proposal.md
- Decisions
- Decisions
- secret-scan.ts
- openspec-explore/SKILL.md
- Requirement: One redactor runs before every sink
- 2026-12-11-m9-01-web-foundation/tasks.md
- Requirement: Release artefacts are deterministic and checksummed
- Proposal
- Proposal
- Design: M1-07 Loopback API module
- platform/index.ts
- Requirement: Logs command reads local logs
- omniroute.ts
- Requirement: Doctor command reports paths, warnings and checks
- Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases
- Requirement: Checkout cloning never exposes main
- failure.ts
- catalogue/catalogue.ts
- MODIFIED Requirements
- jobs
- Requirement: M1 key inventory, defaults and widening-hash approval binding
- Proposal: Logging module (M1-03c)
- Lease
- Proposal
- Requirement: Per-task checkout
- Requirement: doctor reports available levels with reasons
- Requirement: Controller crash restart reconciliation
- Proposal
- website-v2-story/proposal.md
- Requirement: Preview resolves each role through eligibility plus role rules
- btnClass
- MODIFIED Requirements
- Requirements
- playground-runtime.ts
- Requirement: Config commands validate before writing
- ADDED Requirements
- Requirement: Interruption and recovery transitions
- specialty-activities.ts
- Requirement: Stale-writer refusal
- Requirement: Store schema
- Decisions
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Requirement: Fenced leadership lease accessors
- Requirement: Training on prompts requires per-project consent, asked once at setup
- Requirement: Task CLI commands
- 2026-12-09-m1-12-restart-reconciliation/proposal.md
- brand-polish.test.ts
- MODIFIED Requirements
- Tasks: M1-04 Store module
- Requirement: UI session bootstrap
- ADDED Requirements
- FailureState
- Requirement: Loopback HTTP/JSON and SSE task endpoints
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- remote/remote.ts
- run-browser-ff-wk-evidence.ts
- Remote access (owner)
- ADDED Requirements
- test_devweft_watchdog.py
- Requirement: Loopback-only versioned contract
- contribution.ts
- Decisions
- resources/index.ts
- Requirement: Landing claims stay accurate and scoped
- skill-registry-view.ts
- detect.test.ts
- 2026-12-09-m1-12-restart-reconciliation/tasks.md
- career-rehearsal.test.ts
- Requirements
- 2026-12-09-m1-03b-configuration/README.md
- 2026-12-09-m1-04-store/README.md
- 2026-12-09-m1-06-task-state-machine/README.md
- sbom.test.ts
- ADDED Requirements
- MODIFIED Requirements
- ADDED Requirements
- loadPlaywrightEngine
- ADDED Requirements
- agent_alive_fn
- Requirements
- Decisions
- 2026-12-10-m1-14-reviewed-overlay/design.md
- Tasks: M8-04 end-to-end fixes (GitHub #76)
- Requirement: Automatic local discovery report
- KnowledgeIndex
- 2026-12-09-m1-13-release-gate/design.md
- Third-party notices
- Design: Lint gate with oxlint (M1-16)
- acl.ts
- Requirement: Stale-writer refusal
- Decisions
- load_dispatch
- Scope
- Decisions
- instances.ts
- educator-authoring.ts
- apartment-gating.ts
- Requirement: Account state gates eligibility
- discovery/index.ts
- ADR-029 — Source layout: two-package npm workspace
- knowledge/index.ts
- Requirement: Cooperative handover writes a real holder ID
- indexfile.ts
- Proposal
- Requirement: Eligibility candidates are backed by provider evidence
- Requirement: CLI subcommands
- Requirements
- ADDED Requirements
- compilerOptions
- Decisions
- Proposal
- Requirement: Fenced leadership lease accessors
- Requirement: Forward-only numbered migrations
- Requirement: Open a WAL single-writer store
- ADDED Requirements
- M10-06 reconcile findings — idle worker, REVIEW claim, PR #97
- Approval and dependencies
- task-templates-routes.test.ts
- sqlite_gate.mjs
- Proposal: M6-05 macOS and Windows sandbox backends and OS CI
- ADDED Requirements
- Design: tui-mission-control-v2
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
- sanitize
- Proposal
- Release 0.3 runbook (owner)
- 2. Findings
- virtual-company.ts
- mermaid.ts
- ADDED Requirements
- Proposal
- ADDED Requirements
- ADDED Requirements
- DispatchRuntimeModelVerify
- knowledge-entry.ts
- Requirement: Configured gateway feeds route evidence to the controller
- ADDED Requirements
- skills/index.ts
- knowledge_gate.mjs
- Requirement: CI runs the gates on every change
- ref_node_url
- 2026-12-10-m3-08-release-0-3-wiring/proposal.md
- webui-functional-audit-2026-12-14/audit.mjs
- Requirement: Dispatch activates selected skills or refuses the attempt
- Requirement: Automatic succession uses merit ranking over eligible architects
- Proposal
- Requirement: `--json` machine output
- Requirement: M2 key inventory for catalogue refresh and gateway
- Requirement: Catalogue snapshot refresh is opt-in only
- Requirement: Exit reasons map to task-lifecycle events
- ADDED Requirements
- variation-serving.test.ts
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
- submitChat
- ADDED Requirements
- Proposal: M7-01 plugin host core
- store/types.ts
- 2026-12-10-m5-01-web-ui-foundation/proposal.md
- check-boundaries.ts
- Requirement: CI refuses a disallowed or undetectable licence
- ADDED Requirements
- Requirement: Quota view shows only known quota with its source
- Decisions
- roles/index.ts
- wizardStepsToTuiState
- Decisions
- Gateway
- Settled implementation decisions
- createDiscoveryService
- _record_classifications
- 2026-12-10-m3-09-worker-supervision/proposal.md
- 2026-12-10-m6-01-adaptive-concurrency/proposal.md
- Requirement: Scheduler adapts live worker concurrency to the device
- Requirement: Scheduler tick leasing and expiry
- tui.ts
- ADDED Requirements
- Proposal
- agentplugins/index.ts
- Proposal: M1-15 TypeScript typecheck to zero
- Proposal: M6-03 third-party transparency completion
- Requirement: maxWorkers caps parallel workers
- device/index.ts
- ADDED Requirements
- Proposal: M7-04b specialist tools on the per-attempt MCP server
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- Requirements
- DevWeft — Brand & Experience Design System
- Design: M6-04 learning support (student preset)
- Typecheck baseline (M1-02)
- Tasks: M6-06 SEA single-executable packaging
- Tasks: CI and typecheck (M1-02)
- ADDED Requirements
- tui/conversation.test.ts
- mermaid.test.ts
- recipes.ts
- Requirement: Accessibility baseline
- Requirement: CI refuses a disallowed or undetectable licence
- Design: M1-15 TypeScript typecheck to zero
- Proposal: M6-04 learning support (student preset)
- 🟡 Major
- Proposal: M7-03 remote access (opt-in, paired, scoped)
- Decisions
- Requirement: Views cover control surface
- fixture-plugin.ts
- Requirement: Lint runs as a CI gate
- 2026-12-10-m2-09-provider-quota-view/design.md
- 2026-12-10-m3-09-worker-supervision/design.md
- 2026-12-10-m3-09-worker-supervision/tasks.md
- Requirement: Plugin install requires consent and a human principal
- Proposal: M9-02 key vault (GitHub #84)
- Requirement: Accessibility baseline in initial views
- Proposal
- knowledge-retrieval.ts
- Proposal
- release.test.ts
- sign-off.test.ts
- helpText
- Requirement: Preview resolves each role through eligibility plus role rules
- Requirement: Markdown rendered with HTML disabled
- webui-functional-audit-2026-12-14b/audit.mjs
- Proposal
- Requirement: Static serving behind admission
- Proposal
- Requirement: Strict CSP on static responses
- Requirement: Task views over the existing contract
- Requirement: Plugin install requires consent and a human principal
- createController
- mcp-exercise.ts
- Requirements
- Findings (ranked)
- Design: M6-03 third-party transparency completion
- Proposal: M7-02 plugin intake core (part A)
- Tasks: M7-03 remote access
- Proposal: M8-01 L2 sealed sandbox runs
- Requirement: Setup discovery and dashboard endpoints
- ADDED Requirements
- checkLicences
- Development skill inventory
- Requirement: CLI subcommands
- Requirement: Serve supervises the process adapter
- Requirement: Ordered architect recovery and safe automatic handback
- probe.mjs
- Requirement: Landing claims stay accurate and scoped
- run-remote-push.mjs
- Proposal: M8-03 plugin approvals in the web UI (#75)
- Proposal
- Requirement: Three-layer catalogue
- Requirement: CI gates marketing package test and production build
- Requirement: Exit reasons map to task-lifecycle events
- ADDED Requirements
- Requirements
- Requirement: Preview resolves each role through eligibility plus role rules
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- ADDED Requirements
- ADDED Requirements
- test/api.test.ts
- _apply_dispatch_decision
- 2026-12-12-m12-web-project-registration/proposal.md
- Requirement: Project registry rows are stored
- Requirement: Licence (About) view
- record.mjs
- packs/resolve.ts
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
- checkout/index.ts
- outbound-probe.ts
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
- modules-m7m8.test.ts
- MODIFIED Requirements
- Requirement: Accessibility baseline
- DevWeft agent instructions
- ADDED Requirements
- DevWeft — session handover
- Requirement: Project registry rows are stored
- Release 0.2 runbook (owner)
- Tasks
- MODIFIED Requirements
- Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)
- ADDED Requirements
- Branch / worktree inventory — 2026-12-13 (R-D06, MM-09)
- ADDED Requirements
- ADDED Requirements
- magpie_gate.py
- createTeamProjects
- ADDED Requirements
- Requirement: Licence detection and unknown licence
- Requirement: Owner adds a skill through the controller
- App.tsx
- Requirement: Seeding writes only through public paths
- devweft_lease_git.py
- EGM + TokenEconomizer compatibility probe (2026-12-11)
- frameRows
- cli.test.ts
- MATRIX.md
- Tasks: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)
- _send_lease_message
- run-provider-badcred.mjs
- ADDED Requirements
- Requirement: Agent plugin setup subcommands
- Tasks: M7-04 specialist integrations
- Requirement: Status shows TokenEconomizer measurements when present
- Tasks: M10-02 EGM review step for the reviewer role (GitHub #93)
- FailoverOrderFour
- Requirement: New task flow with templates
- ADDED Requirements
- DevWeft — Independent Architecture, Product-Experience & Requirements Audit
- Requirement: CLI subcommands
- Requirement: Empty-runnable-queue reconciliation classification
- Proposal
- models/index.ts
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- UX API contracts (ADR-041)
- Requirement: Navigation, search, palette, help, quit
- Proposal: M9-04 Roles designer backend (GitHub #86)
- 2026-12-09-m1-11-cli/proposal.md
- Requirement: Load cap uses hysteresis and never starves dispatch
- Requirement: CLI subcommands
- ADDED Requirements
- Requirement: Web project registration uses the controller
- Requirement: Roles endpoints expose and validate the roles configuration
- Requirement: The roles key holds RolesConfig and tightens only
- Design
- Requirement: Overlay and recipe subcommands run through the loopback API
- Requirement: Native Codex allocation stays within the subscription
- Requirement: Built assets served only when present
- Decisions
- about.ts
- Requirement: CLI exit codes
- Design
- Requirement: Web-ui tokens derive from the canonical brand token source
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
- Design: M9-02 key vault (GitHub #84)
- 2026-12-10-m5-03-tui/proposal.md
- Command table
- playwright
- companions/index.ts
- ADDED Requirements
- Requirement: Overlay and recipe subcommands run through the loopback API
- Design
- 2026-12-12-ops-priority-architect-recovery/design.md
- Design — M5-03 terminal interface
- 2026-12-11-m12-01-setup-deeplink-skiplink/tasks.md
- Requirement: Grouped navigation keeps every route reachable
- createMcpServer
- Requirement: Approval scope gate
- professional-skills.ts
- Decisions
- Proposal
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
- packs/index.ts
- Proposal: M10-02 EGM review step for the reviewer role (GitHub #93)
- ADDED Requirements
- Requirement: Interruption and recovery transitions
- Decisions
- Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95)
- Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)
- 2026-12-12-m12-review-workflow/proposal.md
- evidence/index.ts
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
- rn12-http-probe.mjs
- Plan
- Decisions
- Requirement: Learning aids appear on the web UI and the TUI
- ADDED Requirements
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
- tui/lifecycle.test.ts
- M10-04 roles designer + recipes gallery — screenshot evidence
- Tasks
- Requirements
- IMPL-BROWSER-FF-WK — Firefox/WebKit adapter evidence (headless)
- ADDED Requirements
- Tasks
- Requirement: Command palette
- Requirement: Filter, search and help overlays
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
- run-clearance.mjs
- R-F01 — UX research: personas and journeys (MM-13)
- Requirement: Vault mutations never echo a secret
- 2026-12-12-ops-codex-native-model-allocation/design.md
- Requirement: Roles and Recipes views are explicit, inert and accessible
- Publishing the DevWeft website (free static hosts)
- Decisions
- Requirement: TokenEconomizer panel
- Requirement: Landing claims stay accurate and scoped
- 2026-12-12-ops-codex-native-model-allocation/tasks.md
- 2026-12-12-ops-priority-architect-recovery/tasks.md
- Requirement: Learning panels in task and failure views
- Tasks
- Website publish checklist — DevWeft marketing site (owner-operated)
- egm-proof/README.md
- ui-m9-01/README.md
- GitRunner
- Requirement: CLI subcommands
- probe-lifecycle.mjs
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
- weak-topics.ts
- Requirement: New task flow with templates
- src/companions.ts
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
- ADDED Requirements
- Tasks: M7-02 plugin intake core (part A)
- architecture-lab.ts
- rn12-audit-replay2.mjs
- Decisions
- web-ui Specification
- imports.ts
- R-J01 Website redesign — worker progress
- Requirement: Premium shell chrome
- ADDED Requirements
- Requirement: about licences without Ink
- Requirement: Ink loads only for full-screen TUI
- Tasks
- invalid-host-metadata/pack.json
- ADDED Requirements
- Proposal: Product continuous scheduling and empty-queue reconciliation
- mermaid-rendering-2026-12-15/capture.mjs
- Decisions
- MODIFIED Requirements
- ADDED Requirements
- Evidence: SEA reinstall + embedded UI proof on Ubuntu (isolated install)
- Proposal
- ADDED Requirements
- Requirement: A secret in the branch diff refuses completion with secret-detected
- Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox
- Requirement: Worker start is adapter-owned and leased-only
- runLifecycleCommand
- Requirement: Checkout cloning never exposes main
- createFailureAcademy
- Requirement: Windows offers L0 only, labelled reduced isolation
- DevWeft marketing site — design contract
- HowItWorks.tsx
- Shell.tsx
- tuiActionForKey
- cli/accounts.test.ts
- Expected results — pass/fail criteria + #29 attachments (prep template)
- Requirement: doctor reports available levels with reasons
- Requirement: Design-token system with checked contrast
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- Requirement: L2 runs on Linux sealed by bubblewrap
- SEA upgrade + rollback — evidence (isolated install)
- ServeHandler
- Proposal
- Proposal
- agent-log.ts
- Requirement: Views cover control surface
- Proposal: Correct the repository-build install-free test claim
- Proposal
- learn-m9.test.ts
- Requirement: Navigation, search, palette, help, quit
- Requirement: Strict CSP
- Requirement: Recovery leasing uses different-provider candidates
- Requirement: Blocked and draft tasks never delay independent work
- Proposal
- Requirement: Sandboxed agent never receives the host agent data folder writable
- Proposal
- Proposal
- Proposal
- local-models-view.tsx
- Requirement: Ordered architect recovery and safe automatic handback
- playwright-pass1.mjs
- App E2E — installed SEA as a new user (2026-12-13)
- Release readiness reconciliation (docs task `dedd8d81`)
- Release-gate refresh — evidence (2026-12-13)
- platform/doctor.ts
- ADDED Requirements
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- Proposal
- Proposal
- scanBranchDiff
- Proposal: ops-watchdog-held-message-surface
- Proposal: ops-watchdog-quota-hardening
- Proposal: SEA embeds web UI assets so packaged `GET /` serves the SPA
- Proposal
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- Decisions
- Proposal
- invalid-hook-field/pack.json
- modules/ProductTour.tsx
- invalid-unknown-field/pack.json
- IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app
- invalid-unknown-permission/pack.json
- ADDED Requirements
- Requirements
- R-J01 website-brand-redesign — evidence note
- ADDED Requirements
- Design
- Requirement: Landing claims stay accurate and scoped
- ADDED Requirements
- Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump
- MODIFIED Requirements
- appendEvents
- Design
- Tasks
- Requirement: Paths never escape the project root
- Requirements
- website/src/theme.ts
- ArchitectureDiagram.tsx
- 3. Findings (severity-ranked)
- learning/learning.ts
- Requirements
- Proposal: packaged SEA carries THIRD-PARTY-NOTICES so About/licences work installed
- Requirement: Licence view on CLI and web UI
- Design: Correct the repository-build install-free test claim
- Proposal: M10-06 protected executable paths inside writable agent folders (GitHub #92)
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- roots.ts
- Design
- Tasks — website-depth-pass (M16 / #110)
- Requirement: Paths never escape the project root
- probes.ts
- Requirement: Deterministic watchdog suite is a named CI gate
- Requirement: Landing claims stay accurate and scoped
- ADR-040: Architect lease file with deterministic failover and handback
- ADDED Requirements
- Settled decisions
- invalid-data-pack-shell/pack.json
- invalid-dependency-url/pack.json
- invalid-escaping-entrypoint/pack.json
- Decisions
- Requirement: Scheduler tick leasing and expiry
- Proposal
- Tasks
- Tasks
- 2026-12-12-ops-am-grok-status-delivery/proposal.md
- Requirement: SEA build embeds the built web UI assets
- invalid-future-schema/pack.json
- Design: mobile content clearance under the fixed phone bottom bar
- Proposal: mobile content clearance under the fixed phone bottom bar
- Requirement: Leadership events never stall the scheduler tick
- Requirement: Deterministic watchdog suite is a named CI gate
- Requirement: Correlated acknowledgement verifies recovery after the banner scrolls away
- Tasks
- Requirement: An unscannable branch diff refuses completion (fail closed)
- Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox
- Requirement: Sandboxed agent never receives the host agent data folder writable
- Design: Provider catalogue, model eligibility and accounts
- ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product
- localmodels/index.ts
- invalid-host-excluded-core/pack.json
- invalid-malformed-core-range/pack.json
- Requirement: Native Grok tertiary architect
- Design: non-TTY tui one-shot
- Requirement: Phone bottom-bar content clearance
- Design
- Requirement: Correlated probe acknowledgement
- Requirement: L2 sealed runs are offline and read-only
- invalid-non-semver-version/pack.json
- SteeringChat.tsx
- LeaseHooks
- OpenDesign proof of concept (OA-28, R-P01 task 1.4)
- R-K16 rerun after R-H14 (2026-12-14)
- Proposal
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
- invalid-unknown-kind/pack.json
- Requirement: Unsupported platforms report every level unavailable
- rn12-audit-replay.mjs
- Brand asset integrity (R-G01, OpenSpec `brand-design-system`)
- ADDED Requirements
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
- ADDED Requirements
- Requirement: Sustained working verifies recovery without a new banner
- Requirement: A secret in the branch diff refuses completion with secret-detected
- Requirement: Blocked and draft tasks never delay independent work
- Requirement: Classifiable blocker reasons
- Requirement: Board selection keys move the task cursor
- Requirement: Move keys preserve modal behaviour
- markdown-view.ts
- valid-mission/pack.json
- Proposal
- invalid-missing-schema-version/pack.json
- Requirements
- valid-course/pack.json
- valid-path/pack.json
- ADDED Requirements
- cli/companions.test.ts
- How tasks, projects and OpenSpec work in DevWeft
- launch.ts
- packs/manifest.test.ts
- Requirement: Verified product screenshot gallery
- semver.ts
- ADDED Requirements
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
- steps
- ADDED Requirements
- Requirement: No notification to exhausted architects
- Screen
- Requirement: Short continuation messages
- Requirement: Watchdog regressions are gated in CI
- tui/palette.test.ts
- foundation-v2.test.ts
- companions/catalogue.ts
- Requirement: Help lists the actual bindings
- Requirement: Scrollable-pane keys keep scrolling
- web/src/motion.ts
- Requirement: First-run banner points to the wizard when no usable provider exists
- createLabEvidence
- Home.tsx
- Requirement: Mermaid diagrams sandboxed
- LearnPaths.tsx
- Requirement: Same-origin serving behind admission
- Requirement: Source mode is unchanged by embedding
- Design — M5-01 web UI foundation
- Screen
- Screen
- quality-5-1/run.mjs
- createRevisionSchedule
- Design
- Requirement: Overview metrics come only from real counts
- Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help
- Branch and worktree cleanup (R-D06), 2026-12-13
- 2026-12-12-ops-am-grok-status-delivery/tasks.md
- 2026-12-13-log-files-owner-only/tasks.md
- 2026-12-13-mobile-settings-bottom-clearance/tasks.md
- 2026-12-13-ops-continuous-scheduler-reliability/README.md
- Decisions
- Decisions
- ADDED Requirements
- Decisions
- Decisions
- R-J02 product screens refresh — evidence
- Design
- Tasks
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- Decisions
- R-K12 acceptance run on the installed build (2026-12-14)
- mcp.ts
- Proposal: M2-01 Provider catalogue (#32)
- Requirement: Knowledge search view (DW-013, ADR-025)
- Requirement: Views cover control surface
- Requirement: Verified product screenshot gallery
- Tasks: R-M02 private per-attempt agent data dir (GitHub #113)
- Proposal
- ADDED Requirements
- quality-5-1.test.ts
- ADDED Requirements
- ADDED Requirements
- Proposal
- 2026-12-14-webui-acceptance-polish/proposal.md
- 2026-12-14-webui-guide-overview/proposal.md
- Proposal
- Proposal
- Proposal
- Requirement: Navigation, search, palette, help, quit
- ADDED Requirements
- OA-24 brand derivatives: owner review draft (2026-12-13)
- ADR-031 — Configuration: JSON files with schema; repository files may only tighten
- Decisions
- Requirement: Paginated list contract
- localmodels/recommend.ts
- Design
- 2026-12-10-m3-08-release-0-3-wiring/tasks.md
- fixtures.test.ts
- Proposal: product-screens-refresh (R-J02)
- Requirement: Setup discovery and dashboard endpoints
- 2026-12-13-webui-projects-agents-pages/proposal.md
- 2026-12-14-review-workspace-contract-diff/proposal.md
- Tasks — R-H01 Web UI Control Center (MM-14, workstream H)
- MODIFIED Requirements
- Decisions
- TaskCommandHandler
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
- Design — task ↔ OpenSpec synchronisation (R-U03)
- Requirement: Controller transition chokepoint
- Requirement: Fenced worker calls
- Requirement: Review queue recording and human approval gate
- Design
- Design
- dispatch.ts
- Requirement: Serve supervises the process adapter
- DevWeft — Interactive Learning, Design & Zero-Cost Product Development
- ADDED Requirements
- 2026-12-13-opencode-sandbox-standalone/proposal.md
- ADDED Requirements
- 2026-12-13-ops-lease-holder-git/proposal.md
- ADDED Requirements
- cli/doctor.ts
- ADDED Requirements
- 2026-12-13-sandbox-toolchain-paths/proposal.md
- ADDED Requirements
- 2026-12-13-tui-mission-control-guide/proposal.md
- 2026-12-13-webui-architect-panel/proposal.md
- 2026-12-13-webui-tasks-table/proposal.md
- 2026-12-13-webui-tasks-table/tasks.md
- ADDED Requirements
- issue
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
- architecture-lab.test.ts
- mcp/index.ts
- Design: Per-task checkout with `git clone --shared` (M1-09)
- run-browser-interact.mjs
- Decisions
- createProfessionalSkillsExercises
- weak-topics.test.ts
- api/remote-access.test.ts
- Proposal
- ADDED Requirements
- Tasks
- Tasks
- ADDED Requirements
- Requirement: Non-TTY degradation
- learn-screenshots-2026-12-15/capture.mjs
- quality-5-2.test.ts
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
- Decisions
- Requirement: Agent, knowledge and settings pages use the guide's language
- Requirement: Agents page shows architect, workers and recent incidents
- Requirement: Agents page shows worker state history
- Requirement: Command palette reaches every section
- Requirement: History route lists task transitions
- IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter)
- Requirement: Overview follows the brand guide layout
- Requirement: Overview shows the current architect lease
- Requirement: Overview shows the project workstream
- Requirement: Owner can steer a task with a note
- ADDED Requirements
- Requirement: Task diff comes from the task branch
- Requirement: Confirmed quota overrides a `working` report
- Requirement: Tasks table follows the brand guide
- Requirement: Work, provider and activity pages use the guide's table language
- Requirements
- Requirement: Custom endpoints face a strict outbound probe policy
- serve-seam-bind.test.ts
- quality-5-2/run.mjs
- Proposal: M7-04 specialist integrations
- Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)
- 3. Work phases
- Tasks: M9-02 key vault (GitHub #84)
- catalogue/catalogue.test.ts
- ADR-030 — Consuming Ordewell: exact-pinned npm dependency
- Requirement: Controller transition chokepoint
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
- ADDED Requirements
- ADDED Requirements
- Decisions
- R-N06 Web UI functional audit — evidence (2026-12-14)
- ADDED Requirements
- Proposal
- plugin.test.ts
- LeadershipLease
- ADDED Requirements
- StoredEvidence
- Proposal
- Tasks
- Decisions
- ADDED Requirements
- Requirement: Task views over the existing contract
- Requirement: CI runs the gates on every change
- companions/evidence.test.ts
- Proposal
- Tasks
- probes.test.ts
- Requirements
- TeamProjects
- crop-icon.py
- Proposal
- Proposal: R-N13 — Fix R-K20 runtime findings (F1, F2, F7, F8)
- Proposal: TUI task lifecycle keys (R-N08)
- ADDED Requirements
- Proposal
- ADDED Requirements
- Proposal
- RevisionSchedule
- remote/remote.test.ts
- website-v2-story/design.md
- Requirement: Inspector sections
- Installed-SEA acceptance (R-L01) - human-style E2E on the review prefix
- Screen
- .sync
- Requirement: The process adapter owns per-attempt logs and never kills work
- Proposal: R-M02 private per-attempt agent data dir (GitHub #113)
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- Requirement: Request-changes note is required and preserved
- ADDED Requirements
- Proposal
- Decisions
- Proposal
- Owner acceptance checklist — packaged evidence pack (prep only)
- Proposal
- Requirement: Skill decision subcommands render their own decision results
- Tasks
- Design: M7-04b specialist tools on the per-attempt MCP server
- Design: M8-05 runbook path fixes (GitHub #79)
- Requirement: Design system contract for the marketing site
- Decisions
- Requirement: Leadership lease expiry and restart
- Proposal
- Requirement: Owner-command transitions
- Tasks: task-lifecycle-controls (IMPL f7d3b67e)
- ADDED Requirements
- ADDED Requirements
- Requirement: Five profiles are editable lists of packs over one core
- ADDED Requirements
- dependencies
- DevWeft product capability reconciliation matrix
- Proposal
- Proposal
- Proposal
- Requirements
- ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components
- Proposal
- Requirement: Controller candidates are built from stored evidence and ranked
- 2026-12-10-m5-02-web-ui-views/proposal.md
- Proposal: M6-02 — Local model fit (#53)
- Proposal
- Requirement: Dashboard feature detection
- sea-smoke.mjs
- Proposal
- Design: Tasks no-project empty state
- Requirement: Sync triggers and counts
- Proposal: task-lifecycle-controls
- Proposal
- 2026-12-14-watchdog-auto-dispatch/proposal.md
- Tasks
- Web UI project detail: Git remote & GitHub, push, onboarding, removal
- Tasks
- ADDED Requirements
- Requirement: Essential footprint is measured as a baseline and regression-checked
- Requirement: Switching profiles is previewed, reference-aware and lossless
- Requirement: Capability fits the role
- ADDED Requirements
- website-v2-story/tasks.md
- Upstream
- 4. Flagship mission — A Better Place to Live
- R-K20: clean Ubuntu install + end-to-end run (new Web UI + TUI) — 2026-12-15
- Master technology register
- Requirement: Deleting an in-use provider is refused or reassigned
- Proposal: Render Mermaid diagrams in the Web UI
- Design — M5-02 web UI views
- Requirement: Custom CLI agents start only through the leased sandbox path
- Requirement: Navigation, search, palette, help, quit
- Proposal
- Requirement: Empty or corrupt index fails safe
- 2026-12-14-watchdog-auto-dispatch/tasks.md
- Design
- Web UI functional-audit fixes (R-N07)
- Requirement: Admission refuses hostile entries and writes nothing outside staging
- Proposal
- Requirement: Setup discovery and dashboard endpoints
- Requirement: Owner-command transitions
- Requirement: Lifecycle actions confirm before sending
- Proposal
- recommend.test.ts
- website/test/brand-parity.test.ts
- 11. GitHub README redesign — `docs/foundation`
- 6. Research, design and specialist integrations
- 8. Proposed architecture and implementation contracts
- opencode.json
- Tasks
- Proposal
- Proposal
- Requirement: Task lifecycle subcommands
- 2026-12-10-m2-06-leadership/proposal.md
- cli/remote.test.ts
- Proposal
- Worker procedure
- cli/roles.test.ts
- Requirement: First-run setup offers a profile with a full plan before any mutation
- Requirement: Each declared capability is prompted separately before activation
- Requirement: Executables are refused at admission for local packs
- Requirement: The sandbox floor is absolute; packs execute no code
- renderDiagram
- Requirement: Knowledge search view (DW-013, ADR-025)
- Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028)
- Proposal
- Requirement: Design-token system with checked contrast
- 10. Public marketing website requirements
- 3. Learning product requirements
- R-K20 F4/F5/F6 fixes — evidence (rk20-ui-fixes) — 2026-12-15
- ADDED Requirements
- Requirement: Provider mutations require a human principal
- Task ↔ OpenSpec synchronisation (R-U03)
- Requirement: Change metadata is served from the project tree
- ADDED Requirements
- ADDED Requirements
- Requirement: Core and optional components are classified, and Essential is core only
- Requirement: Per-profile disk use is visible and measured
- Requirement: Admission enforces expansion bounds before activation
- Requirement: Integrity failure discards staging and records quarantine
- Requirement: Pack content is data, never instructions
- Requirement: Trust tiers are derived by the host, never declared
- Proposal
- Tasks
- Tasks
- Tasks
- Proposal
- createArchitectureLab
- TeamStore
- Requirement: Project registry endpoints
- ADR-043: Freeze the `pack.json` envelope (v1) and folder-only import
- Requirement: Live dispatched workers are re-verified on every check
- Requirement: Spawned worker model is verified before work proceeds
- Requirement: Key strip and help show only valid actions
- playwright-smoke.mjs
- Requirement: Focus is retained across dialogs and view switches
- Requirement: Local-models route is read-only behind admission
- Requirement: Pairing code has a one-time lifecycle in the UI
- Requirement: Settings Local models recommends only fitting eligible models
- 2026-12-10-m2-09-provider-quota-view/proposal.md
- Proposal
- Tasks
- 2026-12-15-design-companions/proposal.md
- Requirement: L0 is always available with clone, allowlist, group kill and limits
- 1. Vision and outcome
- 7. Free Resource Catalogue and project cost governance
- 9. Product UX — Control Center and Mission Control
- 2026-12-15-learning-paths/proposal.md
- Requirement: Profile state is offline, controller-owned and network-free
- Requirement: Profiles are distinct from config and UX presets
- Requirement: Profiles never widen spend, permissions or trust
- Requirement: Denied and unasked capabilities fail closed
- Requirement: Revoked packs cannot execute; learner work is retained
- Requirement: Rollback and freeze never resurrect superseded content
- Requirement: Secret-shaped content refuses admission
- Proposal: tui-mission-control-v2
- ADDED Requirements
- Requirement: Owner lifecycle commands
- Requirement: Tick result surfaces the reconciliation outcome
- Tasks
- Requirement: Observable classifications, deadlines, and refusals
- ADDED Requirements
- Requirement: Resource-gated automatic launch
- Requirement: Strict quota-evidence architect identity
- Requirement: Skill decision subcommands render their own decision results
- Requirement: Widening project values are ignored, reported and approval-bound
- Requirement: Checked-out ai/integration refuses integration
- onboard.test.ts
- research-links.test.ts
- Requirement: Task contract
- Requirement: Work continues without an architect
- companions-screenshots-2026-12-15/capture.mjs
- Requirement: Footer hints fit whole at 120 cols
- brand-derivatives.test.ts
- Requirement: TUI lifecycle keys act on the selected task
- Requirement: Agent plugin offers disclose changes and install only after consent
- Requirement: Approvals request-changes
- ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development
- Requirement: Choose architects editor
- Requirement: GitHub connect without tokens (DW-014; ADR-028)
- Learning, design and zero-cost product expansion: reconciliation plan
- review-workflow.test.ts
- Requirement: Mermaid diagrams sandboxed
- Design
- Requirement: New task can be saved as a held draft
- Requirement: Overview matches the brand-guide mock
- Requirement: Paired devices revoke with confirmation
- Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019)
- Requirement: Projects page lists registered projects
- Requirement: Themes and no-colour rendering
- Requirement: Push task branches with preview (DW-014; ADR-028)
- Requirement: Remove project with typed confirmation (DW-004; ADR-017)
- Requirement: Roles live preview
- Proposal
- Requirement: Reasons form a closed set, are all reported, in canonical order
- Requirement: Skill registry lifecycle (DW-012, ADR-024)
- Requirement: Spacing and control geometry follow the guide
- MODIFIED Requirements
- 2026-12-10-m6-02-local-models/tasks.md
- Design: Render Mermaid diagrams in the Web UI
- Tasks
- MODIFIED Requirements
- 2026-12-18-cli-task-lifecycle-subcommands/proposal.md
- 2026-12-18-gap-analysis-uncommitted/design.md
- Requirement: Task lifecycle subcommands
- 2026-12-14-web-accounts-leadership/tasks.md
- Requirement: Views cover control surface
- Demo workspace seeder (R-U06 / UF-11)
- manual.test.ts
- Requirement: M1 key inventory, defaults and widening-hash approval binding
- Requirement: Project files only tighten trust settings
- ArchitectureLab
- 2026-12-10-m3-08-release-0-3-wiring/design.md
- CareerPaths
- professional-skills.test.ts
- ProfessionalSkillsExercises
- ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation
- SEA Notices Retest — evidence
- IMPL-AUDIT-08 — prechecks (agent-run, 2026-12-13)
- Design
- Design: M2-01 Provider catalogue
- Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)
- Design
- Design
- Requirement: editor.command names the user's editor, user layer only
- Tasks
- Requirement: Secrets are accepted only in POST bodies and never returned
- Requirement: Adaptive multi-pane layout
- ADDED Requirements
- scripts
- Tasks
- Requirement: Brand icon assets from the supplied logo
- Requirement: Full-network acknowledgement in the UI
- Requirement: Onboarding choices (DW-015; ADR-017, ADR-018)
- 2026-12-18-cli-task-lifecycle-subcommands/design.md
- Requirement: Task diff route over checkpoint state
- Requirement: Virtualised logs
- 2026-12-18-gap-analysis-uncommitted/proposal.md
- model.ts
- release-readiness-fixes/proposal.md
- 2026-12-10-m2-priced-candidate-resolution/proposal.md
- Requirement: Discovered agents seed manageable records
- Requirement: Agent plugin setup subcommands
- Requirement: Paginated list contract
- runScratchCheck
- Requirement: Status shows TokenEconomizer measurements when present
- deriveWeakTopics
- Requirement: Multi-route product explainer
- Website media recording — prep (website-v2-story task 4.1)
- Requirement: Stop and crash kill the whole process tree
- Requirement: The process adapter owns per-attempt logs and never kills work
- home-terminal.test.ts
- Requirement: Version check on connect
- Requirement: Approvals view with scope gate
- Requirement: One persistent needs-attention entry
- Requirement: One status-tone authority with guide symbols
- Requirement: Phone bottom-bar content clearance
- Requirement: Providers and Setup share the control-center components
- landing.test.ts
- DevWeft brand derivatives — provenance and verification (R-J12)
- ADR-041: Guided setup, key vault, roles designer and premium web and terminal UX
- OA-33 learning tools: licence, version and default network/telemetry verification
- TUI Mission Control v2 — acceptance evidence (R-U05b, task 945dfbdb; R-U04b wiring follow-up; round-2 fixes; R-U01b integration; round-3 close; round-4 polish)
- 2026-12-09-m1-11-cli/tasks.md
- 2026-12-10-m1-14-reviewed-overlay/proposal.md
- Proposal: M9-01 Premium web foundation (#83)
- Requirement: Registered providers and agents are metadata-only store rows
- Requirement: Project files and specs live in the project repository
- Tasks — task-openspec-sync (implementation, later IMPL tasks)
- REMOVED Requirements
- Requirement: Bootstrap token TTL is 1 hour
- Requirement: Motion-gate forces entering content visible
- production-pilot-readiness/proposal.md
- production-pilot-readiness/tasks.md
- Requirement: Global search endpoint
- Requirement: Browser runtimes run only as Group A optional packs in a sandboxed iframe
- Requirement: Model Arena runs one pinned bounded task identically on eligible models
- Requirement: Secret leaks stay synthetic; recovery is verified, never claimed
- Requirement: Conflict rules — git for text, store for status
- Requirement: Manual creation appends to tasks.md or creates the change
- validateScratchCommand
- RevisionScheduleStore
- TuiSearchGroup
- provider-agent-api.test.ts
- Quality 5.1 — Playwright viewport/theme matrix (website-v2-story task 5.1)
- Quality 5.2 — Lighthouse budgets and bundle budget (website-v2-story task 5.2)
- R-P01 design companions: licence, version and terms verification
- 2026-12-10-m5-02-web-ui-views/tasks.md
- Requirement: Enter focus and step-back
- Requirement: No visible control is dead
- ADDED Requirements
- Tasks: gap-analysis-uncommitted
- Requirement: Sync triggers and counts
- Requirement: Complaint lifecycle has explicit transitions
- Requirement: Failure Academy injects only labelled, reversible faults
- Requirement: Labs run disposable, fenced, and resettable
- Requirement: Playground state can never reach the learner's real project or credentials
- Requirement: Portfolio export is local, selected and redacted
- Requirement: Third-party runtimes follow OA-33 groups, never silently fetched
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Requirement: Every task belongs to a change; standalone is warned
- Requirement: Enter focus and step-back
- Requirement: No visible control is dead
- Requirement: Real product and terminal visuals
- Requirement: Custom CLI agents start only through the leased sandbox path
- Requirement: Environment is cleared to an allowlist plus selected-account variables
- Requirement: L1 confines the whole worker process where available
- profileFromProbe
- Proposed architecture
- Approval and dependencies
- Tasks: M2-04 merit ranking
- Requirement: Colour depth fallbacks and no-colour mode
- Requirement: Filter, search and help overlays
- Requirement: Motion tokens and event-driven redraw
- Requirement: Shared view-model data binding
- Requirement: Worker state history timeline
- Requirement: Command palette
- Requirement: Every list is server-paginated with a keyboard pager
- Requirement: Focus is retained across dialogs and view switches
- Requirement: Global search dialog
- Requirement: One button family and page-header placement
- Requirement: Record creation happens in a modal dialog
- Requirement: Row actions in a trailing kebab; no meaningless chevrons
- Requirement: Spacing and control geometry follow the guide
- Tasks: cli-task-lifecycle-subcommands
- 1. TUI lifecycle (one worker)
- Requirement: Leadership is configured through the controller by a human
- Requirement: Project files endpoints are local-scope and confined
- Requirement: Provider mutations require a human principal
- Requirement: No resend or dialog action while held
- Requirement: Incremental sync by content hash
- Requirement: Research imports join the indexed content classes
- Requirement: A learning instance pins its pack and survives lifecycle events
- Requirement: Arena and AI lessons never spend, publish or require accounts
- Requirement: Arena reports one sample honestly; unknown metrics stay unknown
- Requirement: Chapters advance only on the learner's evidence
- Requirement: Comprehension follows Predict–Run–Investigate–Modify–Make
- Requirement: Comprehension works on a copy of the learner's code
- Requirement: CS fundamentals are embedded in project work
- Requirement: Debug Lab proves failure before and pass after the fix
- Requirement: Every scale activity is checked only at the sandbox floor
- Requirement: Evidence, assistance and assessment rules hold at every scale
- Requirement: Explain-back judges understanding in the learner's words
- Requirement: Fault simulations run only in disposable fixtures
- Requirement: Flagship roles are enforced on the server
- Requirement: Instance lifecycle derives from primitive evidence
- Requirement: Packs compose from shared learning primitives
- Requirement: Personal knowledge entries are learner-owned with provenance
- Requirement: Playground comprehension records prediction before any run
- Requirement: Playground evidence is checked only by host-reviewed validators
- Requirement: Playgrounds run a deterministic step, predict, modify, reset loop
- Requirement: Professional skills use scratch workspaces and validated commands
- Requirement: Progress is computed from evidence, never activity counts
- Requirement: Reference path is local-first with tested restore
- Requirement: Safety notice and MVP exclusions are explicit
- Requirement: Spaced revision is optional, local and coercion-free
- Requirement: Team projects share local Git and OpenSpec with scoped rotating roles
- Requirement: Three scales compose over one primitive set
- Requirement: Checkbox follows the task's completed states
- Requirement: Checkpoints
- Requirement: Colour depth fallbacks and no-colour mode
- Requirement: Dashboard feature detection
- Requirement: Motion tokens and event-driven redraw
- Requirement: Shared view-model data binding
- Requirement: TUI renders the shared provider and agent records
- Requirement: Worker state history timeline
- Requirement: Change picker with New change creates a stub
- Requirement: Every list is server-paginated with a keyboard pager
- Requirement: Files view is read-only with explicit states
- Requirement: Global search dialog
- Requirement: Management views are keyboard operable at WCAG 2.2 AA
- Requirement: One button family and page-header placement
- Requirement: Record creation happens in a modal dialog
- Requirement: Row actions in a trailing kebab; no meaningless chevrons
- Requirement: CI gates marketing package test and production build
- Requirement: Interactive architecture and provider education
- Requirement: Live HTML app-frame fragments
- Requirement: Social preview metadata matches accurate landing claims
- Requirement: The dispatcher chooses the worker model from the coder role chain
- Requirement: Worker output goes to the per-attempt log through the redactor
- Requirement: L0 runs on Linux with cleared env, group kill and reported limits
- Requirement: L2 runs on macOS sealed by Seatbelt
- Fixture
- ProfessionalSkillsStore
- TuiFilesSource
- TuiLearnSource
- Requirement: Untrusted output rendered as data
- Requirement: Bootstrap token TTL is 1 hour
- Requirement: Host must be DevWeft's loopback authority
- Requirement: Loopback-only versioned contract
- Requirement: Provider and agent management routes
- Requirement: Single error envelope
- Requirement: Active lease hold fences voluntary handback
- Requirement: Lease ack records acknowledged instructions
- Requirement: Worker continuation without the architect
- knowledge-index Specification
- Requirement: BM25 word index always on, trigram opt-in
- Requirement: Deletions leave the index
- Requirement: Every import carries provenance and verification labels
- Requirement: Indexed content classes
- Requirement: One rebuildable index file per project
- Requirement: Oversize files are skipped
- Requirement: Rebuild from scratch is equivalent
- Requirement: Repository-noise exclusions
- learning-paths Specification
- Requirement: Acceptance suite AM-01..AM-10 runs deterministically
- Requirement: AI claims and AI code verify only on evidence, never on confidence
- Requirement: Architecture Lab records assumptions and labels every figure
- Requirement: Artefacts link by version to tasks, requirements and chapters
- Requirement: Assessment records survive restart and stay local
- Requirement: Assistance defaults and viva reuse settled assessment rules
- Requirement: Assistance levels govern guidance, never permissions
- Requirement: Backup and restore are proven, not copied
- Requirement: Bangla and English first, glossary keeps original terms
- Requirement: Career output never fabricates credentials or guarantees
- Requirement: Career paths compose over shared packs without deleting progress
- Requirement: Client changes and defects stay inside the simulation
- Requirement: Cohort evidence is local, selected and consent-gated
- Requirement: Contribution attribution separates learner, AI and tool work
- Requirement: Contribution runs on a local simulated upstream, never a real one
- Requirement: Deadlines stay separate from status
- Requirement: Delegation is taught as a constrained task, never a bare instruction
- Requirement: Every change leaves an audit record
- Requirement: Every visual step has keyboard and screen-reader equivalents
- Requirement: Export manifest lists only selected artefacts
- Requirement: Founder path builds an evidence-backed business case
- Requirement: Hidden tests are host-reviewed and never shown to learners
- Requirement: Imported research is untrusted data, sanitised when rendered
- Requirement: Independent mode disables in-app generative assistance honestly
- Requirement: Knowledge exports as local redacted Markdown
- Requirement: Lab outcomes stay instance evidence, honestly labelled
- Requirement: Learning content and mentor output are data; injection cannot escalate
- Requirement: Licence and contribution rules gate the pathway before branching
- Requirement: Local completion never needs hosting or accounts
- Requirement: Locales map onto stable ids without resetting progress
- Requirement: Low-bandwidth text path stays complete offline
- Requirement: Milestones derive from evidence with labelled origins
- Requirement: Missing runtime falls back to the deterministic text alternative
- Requirement: Missions are versioned packs with registered checks
- Requirement: Model choice explains eligibility from the catalogue, free-only
- Requirement: Money is stored as integer minor units
- Requirement: Only host-reviewed validators and actions execute
- Requirement: Optional external actions stay approval-gated
- Requirement: Portfolio never uploads and GitHub stays optional
- Requirement: Presets change presentation only
- Requirement: Product evidence never proves competency alone
- Requirement: Research uses eligible models or labelled scripts, and imports are untrusted
- Requirement: Rubric levels are evidence-linked, never numeric
- Requirement: Sign-off is optional and separate from checks
- Requirement: Specialist tools follow OA-33 groups, never silently installed
- Requirement: Specialist tracks are reviewed reference activities
- Requirement: Synthetic fixtures tell the flagship story
- Requirement: The mentor guides but never takes over
- Requirement: The safe MCP example is loopback, scoped and permission-prompted
- Requirement: Virtual company runs a labelled simulated sprint cycle
- Requirement: Checkpoints save without changing status
- Requirement: Archived changes keep their links
- Requirement: Integration reads the task tip from its checkout
- Requirement: Sync is explicit; watcher is optional and off by default
- Requirement: Acceptance screenshots at three sizes
- Requirement: Agents panel fields
- Requirement: Global search over the shared endpoint
- Requirement: Mission Control layout at 160×44
- Requirement: TUI files pane is read-only and keyboard-bound
- Requirement: TUI management actions use the shared routes
- Requirement: TUI palettes derive from the canonical brand token source
- Requirement: Area tabs use the tab pattern
- Requirement: Grouped navigation keeps every route reachable
- Requirement: Management controls are wired, named and confirmed
- Requirement: Motion respects reduced-motion
- Requirement: One form field pattern
- Requirement: Plugin text rendered inert
- Requirement: Provider and agent create and edit happen in a modal dialog
- Requirement: Provider and agent lists carry explicit states
- Requirement: Provider dialogs never expose a secret
- Requirement: Settings Device shows sourced readings and worker recommendation
- Requirement: Shared empty state with the logo mark
- Requirement: Skill approvals in the UI
- Requirement: Tasks state column and review-versus-verified honesty
- Requirement: Controller owns worker task-tool mutations
- worker-sandbox Specification
- Requirement: A tampered .git pointer fails closed before host git runs
- Requirement: Host git on agent checkouts ignores host git configuration
- Requirement: L0 runs on macOS with cleared env and group kill
- Requirement: L0 runs on Windows labelled reduced isolation
- Requirement: L1 runs on macOS confined by Seatbelt
- Requirement: Owner-chosen toolchain folders are visible read-only
- 2026-12-15-tui-mission-control-v2/tasks.md

## God Nodes (most connected - your core abstractions)
1. `openStore()` - 304 edges
2. `eligible()` - 288 edges
3. `Store` - 233 edges
4. `ServeHandler` - 231 edges
5. `createApiServer()` - 177 edges
6. `Store` - 170 edges
7. `DataRoots` - 150 edges
8. `Requirements` - 136 edges
9. `createController()` - 128 edges
10. `loadConfig()` - 121 edges

## Surprising Connections (you probably didn't know these)
- `D3. Accounts module (`src/accounts/`)` --references--> `AccountsError`  [INFERRED]
  openspec/changes/archive/2026-12-10-m2-03-accounts/design.md → packages/devweft/src/accounts/accounts.ts
- `Promotion (spec: Registry promotes only after approval)` --references--> `requireHumanPrincipal()`  [INFERRED]
  openspec/changes/archive/2026-12-10-m3-05-skill-registry/design.md → packages/devweft/src/accounts/accounts.ts
- `Revoke / rollback (local-only)` --references--> `requireHumanPrincipal()`  [INFERRED]
  openspec/changes/archive/2026-12-10-m3-05-skill-registry/design.md → packages/devweft/src/accounts/accounts.ts
- `Architect review (2026-12-11)` --references--> `requireHumanPrincipal()`  [INFERRED]
  openspec/changes/archive/2026-12-11-m10-01-agent-plugins/design.md → packages/devweft/src/accounts/accounts.ts
- `What Changes` --references--> `QuotaReader`  [INFERRED]
  openspec/changes/archive/2026-12-10-m2-09-provider-quota-view/proposal.md → packages/devweft/src/accounts/quota.ts

## Import Cycles
- 2-file cycle: `packages/devweft/src/models/index.ts -> packages/devweft/src/models/resolve.ts -> packages/devweft/src/models/index.ts`
- 2-file cycle: `packages/devweft/src/api/api.ts -> packages/devweft/src/api/provider-agents.ts -> packages/devweft/src/api/api.ts`
- 2-file cycle: `packages/devweft/src/resources/index.ts -> packages/devweft/src/resources/package.ts -> packages/devweft/src/resources/index.ts`
- 2-file cycle: `packages/devweft/src/learning/index.ts -> packages/devweft/src/learning/missions-api.ts -> packages/devweft/src/learning/index.ts`
- 2-file cycle: `packages/devweft/src/checkout/index.ts -> packages/devweft/src/checkout/merge.ts -> packages/devweft/src/checkout/index.ts`
- 2-file cycle: `packages/devweft/src/checkout/diff.ts -> packages/devweft/src/checkout/index.ts -> packages/devweft/src/checkout/diff.ts`
- 2-file cycle: `packages/devweft/src/execution/agentmanager/index.ts -> packages/devweft/src/execution/index.ts -> packages/devweft/src/execution/agentmanager/index.ts`
- 2-file cycle: `packages/devweft/src/learning/learning.ts -> packages/devweft/src/learning/present.ts -> packages/devweft/src/learning/learning.ts`
- 3-file cycle: `packages/devweft/src/resources/index.ts -> packages/devweft/src/resources/package.ts -> packages/devweft/src/resources/seeds.ts -> packages/devweft/src/resources/index.ts`

## Communities (1751 total, 86 thin omitted)

### Community 0 - "ADDED Requirements"
Cohesion: 0.18
Nodes (11): ADDED Requirements, Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: Task contract, Requirement: Work continues without an architect, Scenario: Architect plans a task in draft state, Scenario: Eligible candidate is leased, Scenario: Incomplete draft stays out of the scheduler (+3 more)

### Community 1 - "PROJECT-STATUS.md"
Cohesion: 0.14
Nodes (5): Code layout and checks, Contributing, Completion matrix, Roadmap, Security

### Community 2 - "os"
Cohesion: 0.12
Nodes (15): main(), pump(), winsize(), main(), pump(), winsize(), free_port(), main() (+7 more)

### Community 3 - "tui.tsx"
Cohesion: 0.11
Nodes (18): m, target, follow(), metricsWriter(), ADR-0018, App(), App(), count0() (+10 more)

### Community 4 - "eligibility_gate.mjs"
Cohesion: 0.09
Nodes (21): ADR-0010, all, AUTHORISED_ACCESS, catalog, ctx(), failed, freeTool, has() (+13 more)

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
Cohesion: 0.04
Nodes (46): provider-accounts Specification, Purpose, Requirement: Account mutations require a human principal at the CLI boundary, Requirement: Accounts store identity reference and sign-in state only, never credentials, Requirement: Configured gateway feeds route evidence to the controller, Requirement: Deleting an in-use provider is refused or reassigned, Requirement: Gateway route evidence is read-only and fails closed on unknown topology, Requirement: Gateway token is read only from an owner-only file (+38 more)

### Community 11 - "Requirement: Three-layer catalogue"
Cohesion: 0.08
Nodes (23): provider-catalogue Specification, Purpose, Requirement: Catalogue reads and refresh go through the running controller, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue, Requirements (+15 more)

### Community 12 - "Store"
Cohesion: 0.01
Nodes (179): ADDED Requirements, client-api delta, Requirement: Bearer token creation is race-safe, Scenario: Concurrent creators share one token and keep the file, Scenario: Existing empty token file is still refused, Fixture, OFFERS, Resp (+171 more)

### Community 13 - "src/api.ts"
Cohesion: 0.03
Nodes (145): 2. F5 index on registration + completion sync (knowledge), Decisions, 4. Surfaces, AccountsHub(), AccountsHubProps, ADR-0018, accountRows(), AccountWire (+137 more)

### Community 14 - ".appendEvent"
Cohesion: 0.25
Nodes (6): 4. Audit, Impact, 1. Spec artifacts (this task), 2. Implementation (this IMPL task 7354acd8), Tasks: provider-and-agent-management, AppendEventInput

### Community 15 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (18): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running, Scenario: ready to blocked when a decision is needed (+10 more)

### Community 16 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (19): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running (+11 more)

### Community 17 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, Requirement: Config commands validate before writing, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings, Requirement: Schema rejects secrets, remote-access and runtime state, Requirement: Schema validation reports file and key path, Requirement: Widening project values are ignored, reported and approval-bound (+27 more)

### Community 18 - "cli/index.ts"
Cohesion: 0.01
Nodes (332): 4. CLI command (cli), D10. CLI (`devweft onboard`), 7. CLI (`cli/`), Approach (client-side only), 3. Implementation (client-side rendering only), fail(), parseUntil(), printStatus() (+324 more)

### Community 19 - "ADDED Requirements"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Purpose, REMOVED Requirements, Requirement: Controller crash restart reconciliation, Requirement: Limit-pause recovery, Requirement: No eligible model, Requirement: Stale-writer refusal, Scenario: Account limit pause recovery (+5 more)

### Community 20 - "loadConfig"
Cohesion: 0.02
Nodes (131): D1. Published schema identifier (settles archived OQ11), D2. Hand-written validator over a declared key inventory (ADR-031), D3. Trust-setting inventory and wider directions (settles archived OQ2), D4. Resolution and the tighten-only rule (ADR-031), D5. Widening approval binding (settles archived OQ1, config side), D6. Presets do not expand in v1, D7. Validate-before-write writers (ADR-031), D8. Public port shape (+123 more)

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
Nodes (143): 2026-12-11 — epoch 5: Cursor activation delivery fix, Approach, Context, Design: ops-lease-handover-holder-id, Goals / Non-Goals, Open questions, Platform, Risks (+135 more)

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
Cohesion: 0.07
Nodes (28): Purpose, Requirement: Allowed state transitions, Requirement: Conflicting integration changes nothing, Requirement: Duplicate-safe specItemId reuse, Requirement: Eligibility-gated leasing, Requirement: Integration merges the task branch into ai/integration, Requirement: Integration never touches the user's working tree, Requirement: Integration records the merge commit (+20 more)

### Community 29 - "ADR-028 — Release milestones, validation gates and branch policy"
Cohesion: 0.18
Nodes (11): ADR-028 — Release milestones, validation gates and branch policy, Alternatives, Amendment 2026-12-10: licence expressions, Branch policy, Consequences, Context, Decision, Evidence (+3 more)

### Community 30 - "setup-model.ts"
Cohesion: 0.03
Nodes (152): M10-03 setup wizard + providers hub — screenshot evidence, 1. Sources cited, Decisions, 1. OpenSpec, 2. Pure models (tests first), 3. API client (additive), 4. Views (JSX-free, server-render tested), 5. Containers (+144 more)

### Community 31 - "ADDED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+29 more)

### Community 32 - "eligible"
Cohesion: 0.02
Nodes (113): Context, Decisions, Design, Explanation flow, Free-first ordering, Goals / Non-Goals, Learning aids: which need a model, Migration Plan (+105 more)

### Community 33 - "ADR-015 — Provider gateway: optional, replaceable, API-key/local only"
Cohesion: 0.25
Nodes (8): ADR-015 — Provider gateway: optional, replaceable, API-key/local only, Alternatives, Consequences, Context, Decision, Gate result, Open conditions (before Magpie is enabled by default anywhere), Reversal

### Community 34 - "sea.ts"
Cohesion: 0.07
Nodes (41): 6. SEA notices embed — still present, unchanged, D7: CI and smoke assert the embedded leg as required, Impact, 2. SEA build embeds the web assets (repository-build), 3. Smoke harness and CI (repository-build), 4. Validation and handover, Tasks, Workflow follow-up (+33 more)

### Community 35 - "check"
Cohesion: 0.05
Nodes (27): Review correction 2 (2026-12-12, last pre-drill blocker): gated roadmap evidence, Task 1.4 evidence (2026-12-12, same claim), _architect_roster_view(), check(), cmd_mode(), dispatch_path(), ensure_home(), home() (+19 more)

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
Cohesion: 0.29
Nodes (7): ADR-016 — Core language and runtime: TypeScript on Node.js, one process, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 40 - "ADR-017 — Durable store: node:sqlite behind a DevWeft Store port"
Cohesion: 0.29
Nodes (7): ADR-017 — Durable store: node:sqlite behind a DevWeft Store port, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 41 - "ADR-018 — IPC and adapter protocol: loopback HTTP/JSON + SSE; MCP for agents and tools"
Cohesion: 0.29
Nodes (7): ADR-018 — IPC and adapter protocol: loopback HTTP/JSON + SSE; MCP for agents and tools, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 42 - "specsync/index.ts"
Cohesion: 0.09
Nodes (54): The new module: packages/devweft/src/specsync/, 2. specsync module (shared by API, TUI, CLI — UF-14), hardenedGitArgs(), acquireLock(), allocateSpecItemId(), appendTaskLine(), appendTaskLineAndCommit(), applyHandTicks() (+46 more)

### Community 43 - "ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands"
Cohesion: 0.29
Nodes (7): ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 44 - "ADR-021 — Provider catalogue, model eligibility and account policy"
Cohesion: 0.29
Nodes (7): ADR-021 — Provider catalogue, model eligibility and account policy, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 45 - "plan_lease"
Cohesion: 0.02
Nodes (124): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs, State and Verification Notes (+116 more)

### Community 46 - "ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities"
Cohesion: 0.29
Nodes (7): ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 47 - "ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port"
Cohesion: 0.29
Nodes (7): ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 48 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 49 - "BrowserEngine"
Cohesion: 0.06
Nodes (36): ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist, Alternatives, Consequences, Context, Decision, Evidence, Reversal, 1. Browser module: port, registry, selection (+28 more)

### Community 50 - "ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions"
Cohesion: 0.29
Nodes (7): ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 51 - "ADR-036 — OpenSpec is the mandatory specification-driven workflow"
Cohesion: 0.29
Nodes (7): ADR-036 — OpenSpec is the mandatory specification-driven workflow, Alternatives, Consequences, Context, Decision, Enforcement, Reversal

### Community 52 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+1 more)

### Community 53 - "Requirements"
Cohesion: 0.05
Nodes (38): learning-support Specification, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+30 more)

### Community 54 - "ADR-013 — Modular open-source component reuse"
Cohesion: 0.33
Nodes (6): ADR-013 — Modular open-source component reuse, Alternatives, Consequences, Context, Decision, Reversal

### Community 55 - "ADR-032 — Per-OS data roots with a single-folder override"
Cohesion: 0.33
Nodes (6): ADR-032 — Per-OS data roots with a single-folder override, Alternatives, Consequences, Context, Decision, Reversal

### Community 56 - "Proposal: Tasks view shows guidance (not a raw 400) when no project is selected"
Cohesion: 0.22
Nodes (8): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Proposal: Tasks view shows guidance (not a raw 400) when no project is selected, Traceability, What Changes, Why

### Community 57 - "sess"
Cohesion: 0.05
Nodes (26): 1. Existing watchdog, 2. Review and records, Evidence (2026-12-12, baseline 568e91c), Review corrections (2026-12-12, independent review of the first pass), Context, classify(), _condition_fingerprint(), plan_notifications() (+18 more)

### Community 58 - "execution/index.ts"
Cohesion: 0.02
Nodes (171): 3.10 Continuous scheduling, 3.11 Remaining living specs (grouped; all integrated, none release-verified), 3.1 Core serve / store / scheduler, 3.2 Sandbox (incl. OA-20 Linux-only note for M10-06), 3.4 Knowledge / skills, 3.5 Web UI, 3.6 TUI, 3.7 Website (+163 more)

### Community 59 - "projectfiles/index.ts"
Cohesion: 0.06
Nodes (45): changeFor(), createProjectFiles(), branchHead(), diffNameOnly(), list(), lsFiles(), mergeFilesOf(), openInEditor() (+37 more)

### Community 60 - "ADR-035 — No telemetry; no automatic network calls the user did not configure"
Cohesion: 0.33
Nodes (6): ADR-035 — No telemetry; no automatic network calls the user did not configure, Alternatives, Consequences, Context, Decision, Reversal

### Community 61 - "Research and component selection"
Cohesion: 0.33
Nodes (6): Current research checkpoint, Known failure pattern motivating design, Method, Priority questions, Priority research groups, Research and component selection

### Community 62 - "playwright.ts"
Cohesion: 0.04
Nodes (39): defaultPlaywrightImporter(), PwBrowser, PwChromium, PwContext, PwCookie, PwImporter, PwModule, PwPage (+31 more)

### Community 63 - "apartment-acceptance.ts"
Cohesion: 0.02
Nodes (180): 0. Traceability (AM-01..AM-10 and QA ids → requirements), 1. Specification (this change), 2. Reference solution and fixtures (implementation, after `learning-paths`), 3. Acceptance suite and simulations (implementation), 4. Validation and handover, Tasks, Workflow follow-up, ACCEPTANCE_TITLES (+172 more)

### Community 64 - "Requirements"
Cohesion: 0.02
Nodes (86): provider-eligibility Specification, Purpose, Requirement: Account state gates eligibility, Requirement: API keys are accessed only through the settling keychain method, Requirement: Capability fits the role, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Custom provider models are unpriced until owner-attested, Requirement: Eligibility candidates are backed by provider evidence (+78 more)

### Community 65 - "Controller"
Cohesion: 0.04
Nodes (43): Existing code reused, not duplicated, Controller, NOW, PROOF, reviewerClaude, task, ADR-0042, ADR-0042 (+35 more)

### Community 66 - "Requirements"
Cohesion: 0.05
Nodes (40): configuration Specification, Purpose, Requirement: Config commands validate before writing, Requirement: editor.command names the user's editor, user layer only, Requirement: M2 key inventory for catalogue refresh and gateway, Requirement: maxWorkers caps parallel workers, Requirement: One validation path for CLI and web UI, Requirement: Schema rejects secrets, remote-access and runtime state (+32 more)

### Community 67 - "Requirements"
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
Cohesion: 0.01
Nodes (250): 2. F3 backup and restore, Resp, withServer(), HistoryEntry, Resp, ADR-0018, withServer(), fixture() (+242 more)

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
Cohesion: 0.06
Nodes (30): MODIFIED Requirements, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: Exit reasons map to task-lifecycle events, Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Requirement: Stop and crash kill the whole process tree, Requirement: Worker output goes to the per-attempt log through the redactor, Scenario: Account variables present only for the selected account, Scenario: agent-manager worker environment is reported (+22 more)

### Community 78 - "controller/index.ts"
Cohesion: 0.05
Nodes (66): D3. `serve` wiring, Context, classifyEmptyQueue(), ClassifyInput, isQuotaReasons(), missingFieldsOf(), OWNER_ACTIONS, ownerActionFor() (+58 more)

### Community 79 - "playgrounds.ts"
Cohesion: 0.02
Nodes (158): treeFingerprint(), ExplainBack, SubmitExplainBackInput, AcceptedPlaygroundFrameMessage, acceptPlaygroundFrameMessage(), ACTION_FIELDS, ACTION_SET, applyAcceptedPlaygroundMessage() (+150 more)

### Community 80 - "learning/index.ts"
Cohesion: 0.01
Nodes (261): 3. Assistance, mentor boundaries and locales (implementation), AiEngineeringEvidenceAssessmentInput, ApartmentStakeholderBrief, RubricLevel, ExportManifestAttribution, CareerPathsOptions, CareerPathsOutcome, CareerPathsRefusalReason (+253 more)

### Community 81 - "Tasks"
Cohesion: 0.50
Nodes (3): 1. Documentation completeness, 2. Validation, Tasks

### Community 82 - "store.ts"
Cohesion: 0.02
Nodes (55): ADR-0046, AccountDbRow, AgentDbRow, AttemptDbRow, CatalogueSnapshotDbRow, CheckpointDbRow, EventDbRow, EvidenceDbRow (+47 more)

### Community 83 - "serve.ts"
Cohesion: 0.02
Nodes (113): D4. CLI (`devweft account …`, ADR-020), What Changes, 1. Quota view, 2. Review, 6. Dashboard assembly (handler-side, read-only), Context, AccountsError, AccountState (+105 more)

### Community 84 - "ADDED Requirements"
Cohesion: 0.06
Nodes (33): ADDED Requirements, Purpose, Requirement: Append-only events with never-reused ids, Requirement: Checkpoints save without changing status, Requirement: Crash safety under SIGKILL, Requirement: Fenced leases and stale-writer refusal, Requirement: Forward-only numbered migrations, Requirement: Open a WAL single-writer store (+25 more)

### Community 85 - "MODIFIED Requirements"
Cohesion: 0.07
Nodes (29): MODIFIED Requirements, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin, Requirement: Single error envelope, Requirement: SSE streams resume by event id (+21 more)

### Community 86 - "MODIFIED Requirements"
Cohesion: 0.06
Nodes (32): MODIFIED Requirements, Requirement: Approval scope gate, Requirement: CLI exit codes, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history, Requirement: Non-TTY degradation, Requirement: Untrusted output rendered as data (+24 more)

### Community 87 - "Config"
Cohesion: 0.03
Nodes (57): 1. Runtime topology, 2. Modules and ports, 3. Data, 4. Main flows, 5. Trust zones, 6. Packaging and platforms, 7. Architecture questions closed for Point 2, Data folder layout (roots: [ADR-032](../decisions/ADR-032-DATA-ROOTS.md)) (+49 more)

### Community 88 - "Requirement: Global and per-project concurrency limits"
Cohesion: 0.50
Nodes (4): Requirement: Global and per-project concurrency limits, Scenario: Global cap reached in another project, Scenario: No cross-project reads, Scenario: Per-project cap limits only its project

### Community 89 - "Requirement: Permissions"
Cohesion: 0.50
Nodes (4): Requirement: Permissions, Scenario: Agent confined to its checkout, Scenario: Architect integrates, human approves, Scenario: Scheduler assigns leases, not the architect

### Community 90 - "ai-engineering-evidence.test.ts"
Cohesion: 0.02
Nodes (157): CheckStatus, AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL, AI_ENGINEERING_EVIDENCE_TASK_ID_PREFIX, AI_ENGINEERING_FIXTURE_LABEL, aiEngineeringAttributions(), AiEngineeringEvidence, AiEngineeringEvidenceEntry, AiEngineeringEvidenceOptions (+149 more)

### Community 91 - "Requirement: Task CLI commands"
Cohesion: 0.40
Nodes (5): Requirement: Task CLI commands, Scenario: Agent or architect cannot approve-merge, Scenario: Checkout command renders branch and path as data, Scenario: Human approves a protected-branch merge, Scenario: Task list shows per-project status

### Community 92 - "Requirements"
Cohesion: 0.04
Nodes (46): client-api Specification, Purpose, Requirement: Change metadata is served from the project tree, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Doctor report read endpoint, Requirement: Leadership history is bounded and newest-first, Requirement: Leadership read carries lease times (+38 more)

### Community 93 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, remote-access Specification, Requirement: Allowed hosts are exact and changes need https Origin, Requirement: Bearer token never accepted remotely, Requirement: Default remote scopes are read and approve, Requirement: No remote settings in files, Requirement: Pairing codes are local, single-use, 5-minute (+27 more)

### Community 94 - "run-browser-evidence.ts"
Cohesion: 0.07
Nodes (24): acquired, engine, evidence, here, isoA, isoAval, isoB, isoBval (+16 more)

### Community 95 - "Steps"
Cohesion: 0.12
Nodes (14): 1. Verify nothing has moved since this reconcile, 2. Preserve, then commit the uncommitted macOS test, 3. Architect REVIEW of the actual diff (gate — do not skip), 4. Get the macOS live proof (the whole point of step 2), 5. Merge into `docs/foundation`, 6. Validate the merged tree (never skip), 7. Archive the OpenSpec change and sync living specs, 8. Close out tracking (+6 more)

### Community 96 - "leadership-view.ts"
Cohesion: 0.08
Nodes (37): Context, Decisions, Design, Open questions settled, RESET_REASON_LABELS, addCandidate(), ArchitectPreviewWire, candidatePool() (+29 more)

### Community 97 - "Requirement: Leases with fencing tokens"
Cohesion: 0.40
Nodes (5): Requirement: Leases with fencing tokens, Scenario: Acquire while leased is refused, Scenario: Lease renewal extends expiry, Scenario: Renew with a stale token is refused, Scenario: Tokens increase across a task's leases

### Community 98 - "projects-agents-pages.tsx"
Cohesion: 0.05
Nodes (93): Danger zone, Design: web-project-git-onboarding, Navigation state, Onboarding progress, Open questions settled, Platform differences, Push preview, Scope gating (presentation only) (+85 more)

### Community 99 - "lab-evidence.ts"
Cohesion: 0.02
Nodes (132): TopologyVariant, AssessmentEvidenceLink, AssessmentEvidenceLinkStatus, AssessmentProductCheckStatus, AssessmentRefusalReason, createLearningAssessments(), get(), getVerified() (+124 more)

### Community 100 - "Requirement: Per-task checkout"
Cohesion: 0.25
Nodes (8): Requirement: Per-task checkout, Scenario: A commit in the clone does not move main, Scenario: Checkout created on lease, Scenario: Cleanup leaves main untouched, Scenario: Existing task branch and checkout are reused on resume, Scenario: Invalid task id, project id or slug is refused before git runs, Scenario: Provider returns the sandbox mount paths, Scenario: Removal is idempotent and touches only the clone

### Community 101 - "Requirement: Store schema"
Cohesion: 0.40
Nodes (5): Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 103 - "AGENTS.md"
Cohesion: 0.09
Nodes (21): OA-22 — Agent Manager native Grok visibility, Owner-action register, Recording a blocked decision, 1. Requirements (mandate ids), 2. Workstreams, 3. Completion gates (mandate §26), 5. Owner-only items (consolidated), DevWeft master programme (owner mandate, 2026-12-13) (+13 more)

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

### Community 116 - "Requirement: Doctor command reports paths, warnings and checks"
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
Nodes (31): ADDED Requirements, Purpose, Requirement: Checkout cloning never exposes main, Requirement: doctor reports available levels with reasons, Requirement: L0 is always available with clone, allowlist, group kill and limits, Requirement: L1 confines the whole worker process where available, Requirement: L2 sealed runs are offline and read-only, Requirement: Unavailable L1 is reported, L0 offered under its label, never silent (+23 more)

### Community 120 - "Requirements"
Cohesion: 0.05
Nodes (41): Purpose, Requirement: Agent CLI definitions are small and version-gated, Requirement: Agent definitions declare home sign-in folders, resolved at launch, Requirement: Agent-manager adapter refuses L1 and missing CLI starts, Requirement: Agent-manager exit reasons map session state to lifecycle reasons, Requirement: Agent-manager stop kills and archives only its own session, Requirement: Agent-manager worker environment is reported uncleared, Requirement: Each attempt's prompt is its task contract (+33 more)

### Community 121 - "Requirements"
Cohesion: 0.11
Nodes (18): Requirement: doctor reports protected executable paths, Requirement: .git validation never follows symlinks, Requirement: Host git on agent checkouts ignores external diff drivers, Requirement: Host git on agent checkouts neutralizes agent programs, Requirement: L1 runs on Linux confined by bubblewrap, Requirement: M10-06 protected executable subpaths are unaffected, Requirement: The trusted project repository keeps its own configuration, Requirements (+10 more)

### Community 122 - "sandbox/index.ts"
Cohesion: 0.02
Nodes (152): 4. Master task register, Phase U — UI completion from owner review 2026-12-15 ([feedback](../requirements/OWNER-UI-FEEDBACK-2026-12-15.md)), Cost, processes, cleanup, Environment, Findings, R-K15: real OpenCode steering end-to-end (2026-12-14), S1: prompt delivery. PASS, S2: mid-run pull. FINDING (worker never polled) (+144 more)

### Community 123 - "security-view.tsx"
Cohesion: 0.07
Nodes (51): D2. Pairing-code lifecycle lives in a pure model + a countdown tick, 2. Web models: pairing lifecycle, device and local-models parsers, 3. Web views: Security, Device, Local models + Settings tabs, 4. Validation and live verification, Notes, Tasks, getDeviceSnapshot(), getLocalModels() (+43 more)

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
Cohesion: 0.03
Nodes (153): Notes / honest limits, R-U07 — Web UI ⇄ TUI sync evidence (2026-12-15), Test, Visual evidence, dashboardRowsFromUnknown(), TuiChangesSource, TuiCompanionsSource, TuiDashboardSource (+145 more)

### Community 128 - "agents-view.ts"
Cohesion: 0.10
Nodes (30): 2. Web, 1. Naming, 2. Agents, 3. Projects, Knowledge, Settings, 4. Verify, CLEAN_EXIT_REASONS, idleLabel(), INCIDENT_LABELS (+22 more)

### Community 129 - "onboarding.ts"
Cohesion: 0.06
Nodes (48): ADR-0017, ADR-0018, ADR-0021, ADR-0025, ADR-0028, ADR-0029, bulletItems(), CHOICES (+40 more)

### Community 130 - "Requirements"
Cohesion: 0.15
Nodes (13): Requirement: No embeddings or model calls in the default path, Requirement: Per-project isolation, Requirement: Permission errors are reported, not fatal, Requirement: Research indexing is local only, Requirement: Secrets are never indexed, Requirement: Unsafe or oversized imports are rejected before indexing, Requirements, Scenario: Cross-project term is not leaked (+5 more)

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

### Community 135 - "createApiServer"
Cohesion: 0.02
Nodes (162): F-06 — **FYI / no defect:** loopback admission design is sound, F-07 — **FYI / no defect:** redaction covers logs, API bodies, SSE and plugin output, Shared contracts (owned here), Shared contracts, 2. API route (api), Context, 3. API via injected seam (ADR-017, ADR-018), Decisions (+154 more)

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
Cohesion: 0.06
Nodes (31): Backup, Backup, restore and event retention, Drill, Event retention, Restore, Upgrade and rollback, What a backup covers, 0. Build and scratch space (about 2 minutes) (+23 more)

### Community 140 - "Requirement: Agent Skills validation"
Cohesion: 0.33
Nodes (6): Requirement: Agent Skills validation, Scenario: Invalid name format is high, Scenario: Missing description is high, Scenario: Missing SKILL.md is high, Scenario: Name not matching parent folder is high, Scenario: Oversize description is high

### Community 141 - "Requirement: Tree digest"
Cohesion: 0.33
Nodes (6): Requirement: Tree digest, Scenario: Added file changes digest, Scenario: Content edit changes digest, Scenario: Digest is stable across copies, Scenario: Executable-bit change changes digest, Scenario: Symlink retarget changes digest

### Community 142 - "browser.ts"
Cohesion: 0.05
Nodes (56): D1. Port shape: capability declaration, cost class, fidelity, binding, D4. Result mapping to evidence: `unsupported` is a value, never a pass, D6. Loopback-only binding, AcquiredEngine, bindingHost(), bindingPort(), BrowserCapability, BrowserCheckOutcome (+48 more)

### Community 143 - "Requirement: Automatic succession uses merit ranking over eligible architects"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Automatic succession uses merit ranking over eligible architects, Scenario: Architect chain bounds the leadership pool, Scenario: Limit pause hands leadership to the ranked deputy, Scenario: No eligible architect records vacancy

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

### Community 167 - "plugins/index.ts"
Cohesion: 0.02
Nodes (202): F-01 — **Critical:** sandbox host-exec path hole (OA-20 / M10-06, #92) is still open on foundation, What Changes, 2. Implementation (tests first, `node:test`, next to the code), Architect review (2026-12-10), Decisions, Design: M7-02b plugin intake API routes, serve handlers, and CLI (part B), Platforms, Scenario → test map (living spec + task acceptance) (+194 more)

### Community 168 - "ADDED Requirements"
Cohesion: 0.06
Nodes (34): ADDED Requirements, Purpose, Requirement: Approval and digest gate, off by default, Requirement: Capability matching from task needs, Requirement: Deactivation at lease end, Requirement: Declared origins only, Requirement: Deterministic adapter selection, Requirement: File outputs linked as evidence (+26 more)

### Community 169 - "Requirements"
Cohesion: 0.04
Nodes (47): Purpose, Requirement: A manual design route always works, Requirement: Approval and digest gate, off by default, Requirement: Capability matching from task needs, Requirement: Companion model use is eligible or refused, Requirement: Companions are detected, never installed, Requirement: Deactivation at lease end, Requirement: Declared origins only (+39 more)

### Community 170 - "ADDED Requirements"
Cohesion: 0.05
Nodes (36): ADDED Requirements, Purpose, Requirement: Accessibility baseline, Requirement: Approval UX with scope gate, Requirement: Diffs shown in a viewer, Requirement: Failure states are explicit, Requirement: Markdown rendered with HTML disabled, Requirement: Mermaid diagrams sandboxed (+28 more)

### Community 171 - "Requirements"
Cohesion: 0.03
Nodes (60): Requirement: Architect leadership section, Requirement: Design-token system with checked contrast, Requirement: Diagram source never reaches the DOM as markup, Requirement: Diffs shown in a viewer, Requirement: Doctor surface reachable from Settings, Requirement: Glass chrome with solid fallbacks, Requirement: Inert Markdown rendering, Requirement: Integration activity shows the merge commit (+52 more)

### Community 172 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, plugin-host Specification, Purpose, Requirement: Crash, timeout, and malformed JSON-RPC stop the plugin and fail the port, Requirement: Manifest schema validation before use, Requirement: Only declared paths, origins, and limits are allowed, Requirement: Plugin outputs pass through the redactor, Requirement: Secrets, bearer token, and store never reach a plugin (+23 more)

### Community 173 - "ADDED Requirements"
Cohesion: 0.06
Nodes (34): ADDED Requirements, Purpose, Requirement: A new version needs fresh acceptance, Requirement: Acceptance is recorded with the version before install, Requirement: CI refuses a disallowed or undetectable licence, Requirement: Declining the terms changes nothing, Requirement: Licence view on CLI and web UI, Requirement: Lightpanda stays an external binary while its licence is parked (+26 more)

### Community 174 - "Requirements"
Cohesion: 0.06
Nodes (31): plugin-host Specification, Purpose, Requirement: Crash, timeout, and malformed JSON-RPC stop the plugin and fail the port, Requirement: Manifest schema validation before use, Requirement: Only declared paths, origins, and limits are allowed, Requirement: Plugin outputs pass through the redactor, Requirement: Secrets, bearer token, and store never reach a plugin, Requirement: Two plugin kinds, no in-process code (+23 more)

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
Nodes (54): architect-leadership Specification, Purpose, Requirement: Anti-flap minimum hold time, Requirement: Automatic succession uses merit ranking over eligible architects, Requirement: Exactly one fenced leader per project, Requirement: Handover when the leader becomes ineligible, Requirement: Leadership configuration is validated and durable, Requirement: Leadership events are recorded (+46 more)

### Community 180 - "Requirements"
Cohesion: 0.12
Nodes (15): cli Specification, Purpose, Requirement: about licences without Ink, Requirement: Honest draft label in human task output, Requirement: Project commands, Requirement: Task egm-review subcommand runs through the loopback API, Requirements, Scenario: Add prints onboarding choices and runs none (+7 more)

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

### Community 185 - "Requirement: Empty or corrupt index fails safe"
Cohesion: 0.21
Nodes (8): Requirement: Empty or corrupt index fails safe, Requirement: Result shape and rank order, Scenario: Limit bounds the result count, Scenario: No match returns an empty list, Scenario: Results carry the contract shape, Scenario: Search after corruption triggers rebuild, Scenario: Search before first sync, Scenario: Synced-empty is distinguishable

### Community 186 - "ADDED Requirements"
Cohesion: 0.08
Nodes (23): ADDED Requirements, project-onboarding Specification, Purpose, Requirement: Import creates draft tasks from existing specs, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning (+15 more)

### Community 187 - "Requirements"
Cohesion: 0.07
Nodes (28): project-onboarding Specification, Purpose, Requirement: Import creates draft tasks from existing specs, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning, Requirement: Onboarding can be skipped, repeated or deferred (+20 more)

### Community 188 - "ADDED Requirements"
Cohesion: 0.08
Nodes (24): ADDED Requirements, Purpose, Requirement: Check results are passed, failed or unsupported, Requirement: Evidence linked to task and attempt, Requirement: Evidence stored by content hash, Requirement: Evidence survives attempt failure, Requirement: Evidence verification detects tampering, Requirement: Textual evidence passes through the redactor (+16 more)

### Community 189 - "ADDED Requirements"
Cohesion: 0.08
Nodes (24): ADDED Requirements, Purpose, Requirement: Admission and approval scope, Requirement: Bounded live panes, Requirement: Bracketed paste handling, Requirement: Keyboard-only operation, Requirement: Non-TTY and degradation fallback, Requirement: Resize handling (+16 more)

### Community 190 - "Requirements"
Cohesion: 0.06
Nodes (32): Purpose, Requirement: Artefact versions are retained and addressed exactly, Requirement: Check results are passed, failed or unsupported, Requirement: Evidence linked to task and attempt, Requirement: Evidence stored by content hash, Requirement: Evidence survives attempt failure, Requirement: Evidence verification detects tampering, Requirement: Rejected imports store nothing (+24 more)

### Community 191 - "Requirements"
Cohesion: 0.04
Nodes (46): Requirement: Archived work kept out of the active list, Requirement: Bounded live panes, Requirement: Bracketed paste handling, Requirement: CLI lists the same records read-only, Requirement: Failed count stays visible in the header, Requirement: Ink loads only for full-screen TUI, Requirement: KPI strip tiles, Requirement: Lifecycle command refusals render verbatim (+38 more)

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
Cohesion: 0.10
Nodes (19): ADDED Requirements, Purpose, Requirement: Free-only single-model mode ranks one model sequentially, Requirement: Ranking inputs are declared and inspectable, Requirement: Ranking is explainable, Requirement: Ranking order is deterministic with stable ties, Requirement: Ranking runs only on the eligible set, Scenario: Account headroom contributes (+11 more)

### Community 197 - "Requirements"
Cohesion: 0.10
Nodes (19): merit-ranking Specification, Purpose, Requirement: Free-only single-model mode ranks one model sequentially, Requirement: Ranking inputs are declared and inspectable, Requirement: Ranking is explainable, Requirement: Ranking order is deterministic with stable ties, Requirement: Ranking runs only on the eligible set, Requirements (+11 more)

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
Cohesion: 0.06
Nodes (68): Automated evidence, Failure-matrix summary (all cells exercised), Files in this pack, Gaps found and closed (this task), IMPL-VAULT-FAIL — locked-vault & bad-credential failure matrix evidence, Live evidence — `run-matrix.mjs` (real `serve` + CLI), Remaining unknowns (honest limits), Safety boundary (honoured throughout) (+60 more)

### Community 202 - "fit.ts"
Cohesion: 0.17
Nodes (16): What Changes, estimateCandidateFit(), classifyFit(), DEFAULT_KV_BYTES_PER_TOKEN, DEFAULT_OVERHEAD_MB, estimateFit(), finiteNonNegative(), finitePositive() (+8 more)

### Community 203 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.08
Nodes (24): ADDED Requirements, MODIFIED Requirements, REMOVED Requirements, Requirement: L0 runs on macOS with cleared env and group kill, Requirement: L0 runs on Windows labelled reduced isolation, Requirement: L1 runs on macOS confined by Seatbelt, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Unsupported platforms report every level unavailable (+16 more)

### Community 204 - "Decisions"
Cohesion: 0.14
Nodes (13): CI licence gate (ADR-028), Context, Decisions, Design: third-party transparency, Goals / Non-Goals, Install-time terms acceptance, Lightpanda, Notices file and licence view (+5 more)

### Community 205 - "assistance.ts"
Cohesion: 0.02
Nodes (121): 2. Research and mentor, 2. Debug Lab (implementation, after `learning-primitives-and-progress`), Assistance, ASSISTANCE_LEVELS, ASSISTANCE_SET, AssistanceAttemptRecord, AssistanceCheckpointWriter, AssistanceDeps (+113 more)

### Community 206 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 207 - "primitives.ts"
Cohesion: 0.02
Nodes (127): AssistanceSwitchResult, GLOSSARY_ORIGINAL_ONLY_LABEL, GlossaryEntry, glossaryForLocaleView(), GlossaryPack, GlossaryPackValidation, GlossaryTermSource, GlossaryTermView (+119 more)

### Community 208 - "web/src/main.tsx"
Cohesion: 0.03
Nodes (145): Automated checks run (task 1.2), Deviation note, Findings and fixes (task 2.1), M11-02 web accessibility audit — WCAG 2.2 AA checklist, Per-surface results, Residuals recorded (non-material per design.md fix bar), API client (`src/api.ts`), Decisions (+137 more)

### Community 209 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 210 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 211 - "parse_quota_reset"
Cohesion: 0.07
Nodes (23): 1. Specification Alignment, 2. Verification, 3. Documentation Update (post-review, not in this draft), Tasks, Workflow follow-up, D2. Reset parsing: extend the existing parser, don't replace it, Requirement: Codex and Claude reset-time parsing, Scenario: Claude calendar reset with explicit timezone (+15 more)

### Community 212 - "milestones.ts"
Cohesion: 0.02
Nodes (116): Worker note (IMPL cbb5ea1d, milestone derivation + flow seam 3.4 CORE), WiredAiEngineeringEvidence, ArtefactAttribution, ArtefactProvenanceInput, AssessmentAttributionRow, AssessmentAttributionView, assessmentAttributionView(), attributeArtefact() (+108 more)

### Community 213 - "checks.ts"
Cohesion: 0.03
Nodes (102): 0. Traceability (brief §7 / AC ids → requirements), 1. Specification (this change), 2. Primitive loader and instance store (implementation, after `learning-paths`), 4. Validation and handover, Tasks, Workflow follow-up, 0. Traceability (brief §8 EDU ids + §7 → requirements), 1. Specification (this change) (+94 more)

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
Cohesion: 0.02
Nodes (152): 2026-12-11 — M10-05 integrated (epoch 5), Explicit verdicts (acceptance questions), Note (architect review, 2026-12-13), Out of Scope, Proposal: M10-05 Live dashboard, TokenEconomizer panel and vault page (web) (#96), Traceability, What Changes, Why (+144 more)

### Community 219 - "transparency.ts"
Cohesion: 0.10
Nodes (30): Optional-install terms module (`packages/devweft/src/transparency/`), Tasks: M6-03 third-party transparency completion, ADR-0017, ADR-0018, ADR-0026, ADR-0028, ADR-0029, decline() (+22 more)

### Community 220 - "SandboxBackend"
Cohesion: 0.01
Nodes (213): Agent Manager versus Ordewell for execution, Integration-first decision matrix, Requirements, Verified components (2026-12-09, this machine), ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform, Alternatives, Consequences, Context (+205 more)

### Community 221 - "Product vision"
Cohesion: 0.40
Nodes (5): Audiences, Mission, Product principles, Product vision, Success

### Community 222 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability and contract checks, 2. Acceptance criteria 1-4 coverage, 3. Validation, 4. Integration, Tasks

### Community 223 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1–4), 3. Validation, 4. Integration, Tasks

### Community 224 - "learn-mission.ts"
Cohesion: 0.03
Nodes (111): ApiResult, AI_ENGINEERING_ARENA_LABEL, AI_ENGINEERING_BRIEF_ELEMENTS, AI_ENGINEERING_FIXTURE_LABEL, AIENG_ASSISTANCE_LEVELS, AIENG_BRIEF_LABELS, AIENG_REGISTERED_CHECKS, AiEngineeringBriefViewModel (+103 more)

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

### Community 230 - "exercise-workspace.ts"
Cohesion: 0.04
Nodes (83): CheckResult, ClaimReviewDeps, HostCheckOutcome, FAILING, Fixture, makeExercises(), ADR-0021, DebugLabOptions (+75 more)

### Community 231 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability and contract fidelity, 2. Acceptance criteria 1-5 (proposal), 3. Validation and integration, Tasks

### Community 232 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability, 2. Acceptance criteria 1-5 (proposal.md), 3. Validation and handover, Tasks

### Community 233 - "apartment-fixtures.ts"
Cohesion: 0.03
Nodes (86): 0. Owner decisions before implementation, 1. Mission core, 3. Presets, 4. Flagship pack content, 5. Surfaces, 6. Follow-on changes (plan: docs/planning/LEARNING-EXPANSION-PLAN.md), loadInstalledMissionPacks(), APARTMENT_BRIEF_FILES (+78 more)

### Community 234 - "Product requirements (initial baseline)"
Cohesion: 0.50
Nodes (4): Explicit constraints, Open decisions, Personas and onboarding, Product requirements (initial baseline)

### Community 235 - "DevWeft"
Cohesion: 0.12
Nodes (16): Architecture, Build — planned, Contributing, DevWeft, Documentation map, Engineer — available today, Features and integrations, Known limits (+8 more)

### Community 236 - "release.ts"
Cohesion: 0.09
Nodes (32): ALLOWED_LICENCES, assertInstalled(), buildRelease(), BundledPackageEntry, checksums(), collect(), collectFromLockfile(), defaultNoticeReader() (+24 more)

### Community 237 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+6 more)

### Community 238 - "sandbox_gate.mjs"
Cohesion: 0.09
Nodes (16): ADR-0011, ACCT, AGENTS, CLONE, ENV_ALLOW, FAKE_HOME, MAIN, MAIN_OBJECTS (+8 more)

### Community 239 - "scripts"
Cohesion: 0.08
Nodes (26): devDependencies, oxlint@1.97.0, @types/node@24.19.4, typescript@7.0.2, engines, node, typescript, license (+18 more)

### Community 240 - "Requirements"
Cohesion: 0.05
Nodes (38): Purpose, repository-build Specification, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Requirement: CI runs the gates on every change, Requirement: Core tests run on Node 24 with no installed packages, Requirement: Lint runs as a CI gate, Requirement: Modules import each other only through their port file, Requirement: SEA build embeds the built web UI assets (+30 more)

### Community 241 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.06
Nodes (30): ADDED Requirements, MODIFIED Requirements, Requirement: L2 runs on Linux sealed by bubblewrap, Requirement: L2 runs on macOS sealed by Seatbelt, Requirement: L2 sealed runs are offline and read-only, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Windows offers L0 only, labelled reduced isolation, Scenario: Blocked user namespaces are reported with their reason (+22 more)

### Community 242 - "task-templates.test.ts"
Cohesion: 0.14
Nodes (26): createTask(), listSpecChanges(), listTaskTemplates(), NewTaskDialogContainer(), NewTaskDialogContainerProps, ADR-0041, NewTaskDialogProps, ADR-0041 (+18 more)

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
Nodes (34): D3. Single reconcile path: acquire, transfer, vacate, reclaim, Tasks, 1. F2 first (cheapest, independent), 2. F8 — leadership renewal in place, 3. F1/F7 — L1 binds after the `/tmp` mask, 4. Verification, Tasks: R-N13 — Fix R-K20 runtime findings (F1, F2, F7, F8), ADR-0017 (+26 more)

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

### Community 253 - "progress.ts"
Cohesion: 0.04
Nodes (73): runRegisteredChecks(), badRequest(), bodyRecord(), checkParams(), conflict(), createMissionProgressSeam(), envelope(), handleMissionProgressRoute() (+65 more)

### Community 257 - "shell.tsx"
Cohesion: 0.03
Nodes (103): Verified defects (fix wave), Context, Design: M10-03 Guided setup wizard and providers hub (web) (#94), Open questions settled, Context, Decisions, Design, Migration (+95 more)

### Community 258 - "Store"
Cohesion: 0.02
Nodes (21): Store, InsertLearningInstanceInput, InsertMissionEnrolmentInput, InsertReviewInput, MissionChapterState, ResourceRecordUpdate, SetSkillAgentPathInput, StoredAccount (+13 more)

### Community 259 - "Requirement: Empty-runnable-queue reconciliation classification"
Cohesion: 0.18
Nodes (11): Requirement: Empty-runnable-queue reconciliation classification, Scenario: Classification dedupes unchanged conditions, Scenario: Classification is per project, Scenario: Empty queue with outstanding work is not completion, Scenario: Genuine completion requires all-terminal state, Scenario: Owner-only waits classify distinctly, Scenario: Quota wait is distinguished from missing work, Scenario: Recoverable failure is distinguished from terminal failure (+3 more)

### Community 260 - "DevWeft — Modular Learning & Community Ecosystem"
Cohesion: 0.04
Nodes (47): 0. Mandate and instructions to Claude, 10.1 Local Community Hub and storage manager, 10.2 Public Community Hub and website, 10.3 README and public documentation, 10.4 Illustrative CLI contract, 10. Website, local UI, terminal and README, 11. Integration research and technology reuse, 12.1 Task delegation and evidence (+39 more)

### Community 261 - "MODIFIED Requirements"
Cohesion: 0.07
Nodes (27): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard with fixtures and live detection, Requirement: One persistent needs-attention entry, Requirement: Overview follows the brand guide layout, Requirement: Overview matches the brand-guide mock, Requirement: Overview metrics come only from real counts, Requirement: Overview shows the current architect lease (+19 more)

### Community 262 - "cohort-consent.ts"
Cohesion: 0.03
Nodes (71): CohortConsent, CohortConsentDeps, CohortFileState, CohortOutcome, CohortRefusalReason, CohortStore, CohortSummary, ConsentDecision (+63 more)

### Community 263 - "web/package.json"
Cohesion: 0.13
Nodes (18): devDependencies, @types/react@19.3.1, @types/react-dom@19.3.0, typescript@5.9.3, vite@8.4.2, @vitejs/plugin-react@6.3.1, engines, node (+10 more)

### Community 264 - "failure-academy.ts"
Cohesion: 0.03
Nodes (68): LabInternal, admitFaultFamily(), CATALOGUE, FailureAcademyOptions, FailureAcademyOutcome, FailureAcademyRefusalReason, FAKE_SECRET_KIND, FAMILY_FILES (+60 more)

### Community 265 - "ensureRoots"
Cohesion: 0.13
Nodes (16): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-03a Platform module, Capabilities, Impact, Modified Capabilities (+8 more)

### Community 266 - "website/package.json"
Cohesion: 0.09
Nodes (27): dependencies, react@19.3.1, react-dom@19.3.1, devDependencies, @types/react@19.3.1, @types/react-dom@19.3.0, typescript@5.9.3, vite@8.4.2 (+19 more)

### Community 267 - "log/index.ts"
Cohesion: 0.04
Nodes (37): 9. Skills applied, D8. Redaction: reuse `Redactor`, no new shapes, Decisions, 1. Specification, 2. Implementation (tests first, `node:test`, next to the code), 3. Checks, 4. Integration, Tasks: M7-01 plugin host core (+29 more)

### Community 268 - "Design: Configuration module (M1-03b)"
Cohesion: 0.29
Nodes (6): Context, Design: Configuration module (M1-03b), Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 269 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.10
Nodes (19): ADDED Requirements, MODIFIED Requirements, Requirement: Persisted attempt accounting, Requirement: Review queue recording and human approval gate, Requirement: Scheduler tick leasing and expiry, Scenario: Agent or architect cannot approve-merge, Scenario: Attempt advances on lease acquisition, Scenario: Eligible candidate is leased (+11 more)

### Community 270 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.07
Nodes (27): ADDED Requirements, Requirement: Controller transition chokepoint, Requirement: Fenced worker calls, Requirement: Review queue recording and human approval gate, Requirement: Scheduler tick leasing and expiry, Requirement: Task contract validation and draft creation, Scenario: Agent or architect cannot approve-merge, Scenario: Architect plans a task in draft state (+19 more)

### Community 271 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.10
Nodes (19): MODIFIED Requirements, Requirement: Doctor command reports paths, warnings and checks, Requirement: Single-folder override and absolute-only XDG, Scenario: A throwing check is reported as failed, Scenario: DEVWEFT_HOME places all four roots under one folder, Scenario: Doctor does not modify settings, Scenario: Doctor prints the resolved paths, Scenario: Doctor report carries paths, warnings, checks and destinations (+11 more)

### Community 272 - "MODIFIED Requirements"
Cohesion: 0.08
Nodes (24): ADDED Requirements, MODIFIED Requirements, Requirement: Agent, knowledge and settings pages use the guide's language, Requirement: Agents page shows architect, workers and recent incidents, Requirement: Every section page carries an area eyebrow, Requirement: Guided setup wizard walks a new user to a working setup, Requirement: Roles designer in the UI, Requirement: Roles live preview (+16 more)

### Community 273 - "Requirements"
Cohesion: 0.03
Nodes (61): Requirement: Accessible document structure, Requirement: Architecture hub remains keyboard-complete, Requirement: Built marketing CSS carries the canonical tokens, Requirement: Dark-surface text wordmark and light logo inset, Requirement: Dealt moments on explainer pages, Requirement: Design system contract for the marketing site, Requirement: Free-host instructions without publication, Requirement: Home hero follows the brand guide (+53 more)

### Community 274 - "StaleTokenError"
Cohesion: 0.06
Nodes (33): Architect review note, Context, D1. WAL single writer, secure file, explicit transactions (ADR-017), D2. Forward-only numbered migrations in `schema_version` (task body; ADR-017), D3. Schema from the archived design outline (ADR-017), D4. Leases: CAS acquire, monotonic tokens, one live lease per task (ADR-017, ADR-018), D5. Fenced guard (`assertFenced`) and stale-writer refusal (controller-recovery), D6. Events: append-only, never reused, no retention in M1 (settles archived Q1) (+25 more)

### Community 275 - "Requirement: Leases with fencing tokens"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: Checkpoints, Requirement: Leases with fencing tokens, Requirement: Store schema, Scenario: Acquire while leased is refused, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Events ids are append-only and never reused (+8 more)

### Community 276 - ".start"
Cohesion: 0.07
Nodes (30): Requirement: Worker start is adapter-owned and leased-only, Scenario: Agent CLI version outside the tested range, Scenario: agent-manager adapter is labelled and refused where L1 is required, Scenario: Leased task starts with the shared inputs, Scenario: No lease, no worker, Scenario: Process adapter refuses an out-of-range agent CLI before starting, Scenario: Start with a stale fencing token starts nothing, Scenario: Version is exact-pinned behind the port (+22 more)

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
Cohesion: 0.10
Nodes (29): AllowEntry, allowKey(), allowSetAllow(), BINARY_EXT, Finding, hasPlaceholderValue(), isEnvFile(), loadAllowlist() (+21 more)

### Community 284 - "openspec-explore/SKILL.md"
Cohesion: 0.17
Nodes (11): Check for context, Ending Discovery, Guardrails, Handling Different Entry Points, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+3 more)

### Community 285 - "Requirement: One redactor runs before every sink"
Cohesion: 0.17
Nodes (11): logging Specification, MODIFIED Requirements, Requirement: A logging failure never stops a task, Requirement: One redactor runs before every sink, Scenario: Clean text passes through unchanged, Scenario: Failure is reported once in doctor, Scenario: Redaction applies to client streams, Scenario: Redaction applies to evidence (+3 more)

### Community 286 - "2026-12-11-m9-01-web-foundation/tasks.md"
Cohesion: 0.20
Nodes (9): 11. Review, 1. OpenSpec and dependencies, 2. Design tokens and theme (tests first), 3. App shell, 4. Motion, 6. Rebuild the six views on the shell, 7. Evidence and gates, 8. Correction 1 — premium visual pass (architect correction) (+1 more)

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
Cohesion: 0.04
Nodes (43): 1. Redactor (one redactor before every sink), 2. JSON-lines writer and files, 3. Rotation and retention, 4. Best-effort writes, 5. Validation, Tasks, Context, D1. One admission gate before every route (ADR-018) (+35 more)

### Community 291 - "platform/index.ts"
Cohesion: 0.03
Nodes (52): ADD_ARGS, Captured, setupLive(), ADR-0041, Captured, fakeIo(), run(), setupLive() (+44 more)

### Community 292 - "Requirement: Logs command reads local logs"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Logs command reads local logs, Requirement: Support bundle is on request, listed first and redacted, Scenario: Bundle content is redacted, Scenario: Bundle lists contents before writing, Scenario: Follow streams new lines, Scenario: Logs without flags prints the controller log, Scenario: Missing task log is a clear error (+3 more)

### Community 293 - "omniroute.ts"
Cohesion: 0.06
Nodes (41): Design: OmniRoute gateway route-evidence adapter (M2-05), Evidence rules (fail-closed), OmniRoute contract (derived read-only), Port and module, Tests, Transport and security, Capabilities, Impact (+33 more)

### Community 294 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.08
Nodes (24): MODIFIED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Folders are created user-only and cache is deletable, Scenario: A throwing check is reported as failed, Scenario: Cache content is rebuilt on demand, Scenario: Creating existing roots leaves their content untouched, Scenario: Deleting cache loses no irreplaceable data (+16 more)

### Community 295 - "Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases"
Cohesion: 0.06
Nodes (35): Context, D1. Migration 2 adds only `ui_sessions`; reviews needs no schema change (ADR-017), D2. Review queue: one row per completion, verdict stamped on the same row (DW-009), D4. Expired leases: a store read, expiry judged by the store clock (ADR-017), D5. Checkpointed release reads task status, not memory (M1-06 D6 note), D6. UI sessions: hash computed by the api, storage owned by the store (ADR-018), D7. No other port changes (ADR-017, ADR-023), Decisions (+27 more)

### Community 296 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Checkout cloning never exposes main, Scenario: Clone commit leaves main untouched, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts, Scenario: Main refs and tree are never mounted

### Community 297 - "failure.ts"
Cohesion: 0.03
Nodes (72): Gates, RD-06 note, Screenshots, WD-19 root cause (found by `rn12-audit-replay2.mjs`), Web UI re-audit fixes (R-N12 / IMPL b342cbb7) — re-probe evidence, Out of Scope, Proposal: M10-03 Guided setup wizard and providers hub (web) (#94), Traceability (+64 more)

### Community 298 - "catalogue/catalogue.ts"
Cohesion: 0.15
Nodes (23): API / CLI (read-only, with the opt-in refresh exception), F2 — reviewed file is the source of truth (`cli/candidates.ts`, `catalogue/`, `cli/serve.ts`, `cli/overlay.ts`), CatalogueStatus, DEFAULT_REFRESH_DESTINATION, isPlainObject(), LAST_REFRESH_META_KEY, loadSnapshotFile(), OverlayJoin (+15 more)

### Community 299 - "MODIFIED Requirements"
Cohesion: 0.09
Nodes (21): MODIFIED Requirements, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue, Scenario: Bundled snapshot always present in a release, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists (+13 more)

### Community 300 - "jobs"
Cohesion: 0.07
Nodes (39): name, runs-on, steps, jobs, check, sandbox-os, sea, typecheck (+31 more)

### Community 301 - "Requirement: M1 key inventory, defaults and widening-hash approval binding"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: M1 key inventory, defaults and widening-hash approval binding, Scenario: Approval bound to the widening hash takes effect, Scenario: Approval does not transfer to another project, Scenario: Changed widening values lose the approval, Scenario: Every trust setting declares a wider direction, Scenario: Unknown schema identifier is rejected (+1 more)

### Community 302 - "Proposal: Logging module (M1-03c)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval required, Proposal: Logging module (M1-03c), Traceability, What Changes (+1 more)

### Community 303 - "Lease"
Cohesion: 0.07
Nodes (25): Defects found by the real run (fixed before the final run), R-C01: task leases were never renewed (P0), R-M06: OpenCode ran outside the sandbox (P0 security), D3. Attempts: persisted counter advanced on lease acquisition only (DW-010), D4. Scheduler tick order (deterministic), D7. Nothing becomes ready without planning, Impact, What Changes (+17 more)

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

### Community 309 - "website-v2-story/proposal.md"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Out of scope, Sequencing and approvals, Traceability, What Changes, Why

### Community 310 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.12
Nodes (15): MODIFIED Requirements, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, roles Specification, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling, Scenario: Default config reproduces today's behaviour, Scenario: Disabled role reports no active model, Scenario: Eligible primary wins (+7 more)

### Community 311 - "btnClass"
Cohesion: 0.04
Nodes (126): Before/after rows per defect, D1 — File plan, and the one additive `main.tsx` hunk, 5. Vault client and model (`src/api.ts` additive, `src/vault.ts`), 6. Vault page (`src/vault-view.ts`), Progress note (worker 1, released at ~71% context — read this first), Tasks — webui-audit-fixes (R-N07, IMPL 48d49907), Worker-2 addendum (final items closed; see progress note above), Focus return by capturing the opener (RD-03, WD-17/18) (+118 more)

### Community 312 - "MODIFIED Requirements"
Cohesion: 0.11
Nodes (18): merit-ranking Specification, MODIFIED Requirements, Requirement: Free-only single-model mode ranks one model sequentially, Requirement: Ranking inputs are declared and inspectable, Requirement: Ranking is explainable, Requirement: Ranking order is deterministic with stable ties, Requirement: Ranking runs only on the eligible set, Scenario: Account headroom contributes (+10 more)

### Community 313 - "Requirements"
Cohesion: 0.06
Nodes (31): key-vault Specification, Purpose, Requirement: Encrypted export and import move keys between machines, Requirement: Secrets are accepted only in POST bodies and never returned, Requirement: Secrets are stored through the operating system's own tools, or an encrypted fallback, Requirement: The CLI manages keys through the loopback API only, Requirement: Vault metadata is stored without the secret, Requirement: Vault mutations require local admission and a human principal (+23 more)

### Community 314 - "playground-runtime.ts"
Cohesion: 0.05
Nodes (73): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 2. Playground loop (implementation, after `learning-primitives-and-progress`), 3. Browser runtimes (implementation, OA-33 Group A only), 4. Checking, fence and evidence (implementation), 5. Accessibility and surfaces (implementation), 6. Validation and handover, Tasks (+65 more)

### Community 315 - "Requirement: Config commands validate before writing"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Config commands validate before writing, Scenario: Explain reports value, source and widening, Scenario: Invalid set is refused and the file is unchanged, Scenario: Setting a valid user value, Scenario: Setting with --project targets the project file, Scenario: Unset falls back to the next layer

### Community 316 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Controller owns worker task-tool mutations, Requirement: Serve supervises the process adapter, Scenario: Authorized worker checkpoint stays behind the controller, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Tool authority cannot be reused by a later attempt

### Community 317 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.09
Nodes (21): MODIFIED Requirements, Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready (+13 more)

### Community 318 - "specialty-activities.ts"
Cohesion: 0.05
Nodes (66): createCareerPaths(), definePath(), getGoal(), openTopic(), removePathReference(), resolvedView(), resolvePath(), setGoal() (+58 more)

### Community 319 - "Requirement: Stale-writer refusal"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Stale-writer refusal, Scenario: Current token passes the guard, Scenario: Refusal is counted, Scenario: Stale token write refusal, Spec Delta

### Community 320 - "Requirement: Store schema"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 321 - "Decisions"
Cohesion: 0.14
Nodes (13): Alternatives considered, Context, Decisions, Design, FTS5 table layout, Goals / Non-Goals, Indexing pipeline, Migration Plan (+5 more)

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

### Community 327 - "brand-polish.test.ts"
Cohesion: 0.07
Nodes (29): blendOver(), ContrastKind, contrastRatio(), DARK, DARK_STATUS, DARK_TINTS, LIGHT, LIGHT_STATUS (+21 more)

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

### Community 332 - "FailureState"
Cohesion: 0.07
Nodes (67): AgentRecordView, createAgentRecord(), createProviderRecord(), deleteAgentRecord(), deleteProviderRecord(), listAgents(), listVaultKeys(), malformedRow() (+59 more)

### Community 333 - "Requirement: Loopback HTTP/JSON and SSE task endpoints"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Loopback HTTP/JSON and SSE task endpoints, Scenario: SSE resume replays only missing events, Scenario: Task status via GET, Spec Delta

### Community 334 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.10
Nodes (20): MODIFIED Requirements, provider-eligibility Specification, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Live listing comes from the runner and the gateway, Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Entry without review evidence is refused, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart (+12 more)

### Community 335 - "remote/remote.ts"
Cohesion: 0.06
Nodes (51): IMPL-GIT-REMOTE-PUSH — disposable real `checkPush` evidence, Limits, Reproduce, Safety boundary (honoured throughout), Skills applied, The real product path (verified in source), Verdict, D1. Module shape (`packages/devweft/src/remote/`) (+43 more)

### Community 336 - "run-browser-ff-wk-evidence.ts"
Cohesion: 0.16
Nodes (10): check(), here, makeSink(), pw, results, runEngine(), Shot, shots (+2 more)

### Community 337 - "Remote access (owner)"
Cohesion: 0.33
Nodes (6): 1. SSH same-port forward (no DevWeft configuration), 2. Private mesh VPN + restricted HTTPS proxy (remote mode), Pairing a remote device, Remote access (owner), Status and revocation, What a remote session can and cannot do

### Community 338 - "ADDED Requirements"
Cohesion: 0.10
Nodes (20): ADDED Requirements, Requirement: Agent-manager adapter refuses L1 and missing CLI starts, Requirement: Agent-manager adapter starts visible sessions through the CLI, Requirement: Agent-manager exit reasons map session state to lifecycle reasons, Requirement: Agent-manager stop kills and archives only its own session, Requirement: Agent-manager worker environment is reported uncleared, Requirement: Execution backend is selected by config with process as default, Scenario: Absent CLI is unavailable, never a crash (+12 more)

### Community 339 - "test_devweft_watchdog.py"
Cohesion: 0.05
Nodes (26): iso_ts(), ActivationDeliveryStates, arch_lease(), classes(), Correction4PlannerLiveness, DeliveryStatusQuery, DirtyTreeHardeningFixtures, HandbackCheckpointFence (+18 more)

### Community 340 - "Requirement: Loopback-only versioned contract"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: Loopback-only versioned contract, Scenario: Major mismatch refused, Scenario: Version match connects

### Community 341 - "contribution.ts"
Cohesion: 0.05
Nodes (47): ContributionBranch, ContributionFileState, ContributionGate, ContributionOutcome, ContributionPathway, ContributionRefusalReason, ContributionStore, copyGate() (+39 more)

### Community 342 - "Decisions"
Cohesion: 0.10
Nodes (14): Context and contracts, D2 — `loadDashboard()` failure semantics, D3 — Refresh: SSE task events + 10 s poll, D4 — Board columns: count + "view in Tasks" (the architect fix), D5 — Navigation contract for the board link and the plugin link, D6 — Vault page behaviour, D7 — Unknown values, D8 — Accessibility, responsive, motion (+6 more)

### Community 343 - "resources/index.ts"
Cohesion: 0.05
Nodes (54): Completion note — IMPL 92986850 relaunch worker (2026-12-15), Partial file on disk — `packages/devweft/src/resources/index.ts`, Progress note — IMPL ae6b65d9 (R-P04d foreground first-run seeding, 2026-12-15), ResourcePageBody, NOW, alternativesFor(), COST_CLASSES, CostClass (+46 more)

### Community 344 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.06
Nodes (33): ADDED Requirements, MODIFIED Requirements, Requirement: Accessible document structure, Requirement: Design system contract for the marketing site, Requirement: Interactive architecture and provider education, Requirement: Landing claims stay accurate and scoped, Requirement: Multi-route product explainer, Requirement: Open-source and get-started CTAs stay on GitHub docs (+25 more)

### Community 345 - "skill-registry-view.ts"
Cohesion: 0.05
Nodes (67): Context, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs, 1. F4 leadership-history clipping (web-ui), 3. F5 honest empty states (knowledge-search + web-ui) (+59 more)

### Community 346 - "detect.test.ts"
Cohesion: 0.09
Nodes (15): Injected seams, tokenEconomizerPathIsSymlink(), createLoopbackHttpProbe(), createProcessCommandRunner(), KNOWN_ENV_KEYS, FakeHttp, getJson(), makeService() (+7 more)

### Community 348 - "career-rehearsal.test.ts"
Cohesion: 0.05
Nodes (56): 1. Tests first (port of the Point 1 gate), 2. Implementation, 3. Verification, Out of scope (later tasks), EvaluatedCandidate, CareerRehearsalOutcome, createCareerRehearsal(), buildRehearsalPack() (+48 more)

### Community 349 - "Requirements"
Cohesion: 0.04
Nodes (45): Purpose, Requirement: Automatic local discovery report, Requirement: Custom endpoints face a strict outbound probe policy, Requirement: Dashboard summary never guesses, Requirement: Discovered agents seed manageable records, Requirement: Discovery caching and explicit refresh, Requirement: Discovery probe ports are user-configurable loopback ports, Requirement: Per-agent plugin detection in discovery (+37 more)

### Community 357 - "sbom.test.ts"
Cohesion: 0.29
Nodes (10): SBOM module (`scripts/sbom.ts`), parseSbom(), purlName(), renderSbom(), SbomComponentInput, SbomRootComponent, COMPONENTS, ROOT (+2 more)

### Community 358 - "ADDED Requirements"
Cohesion: 0.05
Nodes (40): ADDED Requirements, Purpose, Requirement: Clean is dry-run by default and reference-aware, Requirement: CLI verbs are explicit and read-only verbs never mutate, Requirement: Five controller-owned lifecycle states, Requirement: Identical packs are shared once, by reference, Requirement: Install is staged, verified and atomic, Requirement: Local import is folder-based, JSON only and contained (+32 more)

### Community 359 - "MODIFIED Requirements"
Cohesion: 0.05
Nodes (39): ADDED Requirements, MODIFIED Requirements, Requirement: Command palette, Requirement: Failed count stays visible in the header, Requirement: Filter and help overlay, Requirement: Focus mode, Requirement: Footer hints fit whole at 120 cols, Requirement: Lifecycle actions confirm before sending (+31 more)

### Community 360 - "ADDED Requirements"
Cohesion: 0.05
Nodes (41): ADDED Requirements, MODIFIED Requirements, Requirement: Adaptive multi-pane layout, Requirement: Agents panel fields, Requirement: Command palette, Requirement: Dashboard feature detection, Requirement: Filter and help overlay, Requirement: Keyboard-only operation (+33 more)

### Community 361 - "loadPlaywrightEngine"
Cohesion: 0.05
Nodes (49): Architect review (2026-12-10), D10. Threat model (security-and-hardening), D11. Platform differences (ADR-023), D12. Test strategy, D2. Capability declaration: full Chromium, no cross-browser claim, D3. Optional dependency, dynamic import, honest absence, D4. Per-task isolation: one fresh `BrowserContext` per task, D5. Origin allowlist: manager gate plus `page.route` enforcement (+41 more)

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
Cohesion: 0.15
Nodes (12): D11. Parallel-work discipline (M3-02), D1. Module shape (`packages/devweft/src/onboarding/`), D2. Idempotency: deterministic ids + recorded sources, D3. Analyse runs the knowledge index only, D4. Spec import mapping (from the archived onboarding design, verbatim mechanics), D5. Issue import is scope-gated by the remote service, D8. Imported content is data, never instructions, Decisions (+4 more)

### Community 367 - "Tasks: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.12
Nodes (14): 10. TUI connected state (item 6), 11. Runbook + checks, 12. Integration, 1. Specification, 2. Store: projects table (item 1), 3. API + handler: project routes (item 1), 4. CLI: `project` subcommand (item 1), 6. Real-CLI E2E (item 1) (+6 more)

### Community 368 - "Requirement: Automatic local discovery report"
Cohesion: 0.07
Nodes (26): ADDED Requirements, Requirement: Automatic local discovery report, Requirement: Dashboard summary never guesses, Requirement: Discovery caching and explicit refresh, Requirement: Discovery probe ports are user-configurable loopback ports, Requirement: Provider connection test makes one minimal call, Scenario: Absent agent and unreachable server are honest unknowns, Scenario: Answering gateway without a key is reachable (+18 more)

### Community 369 - "KnowledgeIndex"
Cohesion: 0.02
Nodes (120): ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters, Alternatives, Consequences, Context, Decision, Evidence, Reversal, ADDED Requirements (+112 more)

### Community 371 - "Third-party notices"
Cohesion: 0.40
Nodes (4): es-toolkit, playwright, playwright-core, Third-party notices

### Community 372 - "Design: Lint gate with oxlint (M1-16)"
Cohesion: 0.15
Nodes (12): Architect review (2026-12-10), CI placement, Design: Lint gate with oxlint (M1-16), Fix policy, Install-free tests stay install-free, Licence record, Open questions settled, Platform differences (ADR-023) (+4 more)

### Community 373 - "acl.ts"
Cohesion: 0.16
Nodes (23): Mechanism — acl.ts in the platform module, Results, Scenario coverage (living `platform` spec), Tasks: M8-02 Windows owner-only ACL for data roots, Ace, applyOwnerOnlyAcl(), checkOwnerOnlyDir(), checkOwnerOnlyFileAcl() (+15 more)

### Community 374 - "Requirement: Stale-writer refusal"
Cohesion: 0.20
Nodes (9): ADDED Requirements, MODIFIED Requirements, Requirement: Leadership stale refusal, Requirement: Stale-writer refusal, Scenario: Current leader token passes, Scenario: Current token passes the guard, Scenario: Former leader write is refused, Scenario: Refusal is counted (+1 more)

### Community 375 - "Decisions"
Cohesion: 0.11
Nodes (18): Context, D10. Platform differences that change behaviour (ADR-023), D1. Resolution order and layering (ADR-031), D2. Tighten-only is schema-driven and mechanical (ADR-031), D3. Secrets never enter config; validation fails closed (ADR-031, ADR-027), D4. One `Platform.paths()` resolution, per-OS defaults, one-folder override (ADR-032, ADR-023), D5. User-only folders; cache is disposable; the token stays tighter (ADR-032, ADR-018), D6. `doctor` is a registry, not a hard-coded list (ADR-023, ADR-032, ADR-035) (+10 more)

### Community 376 - "load_dispatch"
Cohesion: 0.14
Nodes (9): Cleanup, Follow-up run: toolchain inside the sandbox (R-L03), Real OpenCode end-to-end run (2026-12-13), Result: PASS (after two P0 fixes), Setup, Several agents at once (R-C02 found and fixed), load_dispatch(), DispatchCheckIntegration (+1 more)

### Community 377 - "Scope"
Cohesion: 0.12
Nodes (20): Requirement: Admission before every route, Requirement: Local scope is local-only, Scenario: Handler runs only after admission passes, Scenario: Missing scope refused, Scenario: Remote principal never receives local scope, Scenario: Route without a declared scope is refused, Requirement: Admission before every route, Requirement: Local scope is local-only (+12 more)

### Community 378 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review (2026-12-10), Context, Decisions, Design: M8-01 L2 sealed sandbox runs, Goals / Non-Goals, macOS L2 — sealed Seatbelt profile, Open questions settled by this change, Platform matrix (+5 more)

### Community 379 - "instances.ts"
Cohesion: 0.07
Nodes (52): 2. Scale metadata and PRIMM protocol (implementation, after `learning-primitives-and-progress`), ASSISTANCE_SET, createLearningInstances(), closeInstance(), createInstance(), getInstance(), knownPrimitive(), recordAttempt() (+44 more)

### Community 380 - "educator-authoring.ts"
Cohesion: 0.07
Nodes (50): admitEducatorPack(), authorEducatorPack(), copyRegistration(), createFolderPackWriter(), createHiddenValidators(), learnerView(), register(), runHiddenValidator() (+42 more)

### Community 381 - "apartment-gating.ts"
Cohesion: 0.06
Nodes (51): D2. Injected ports (no shell, no network in tests), APARTMENT_GATING_CHECK_IDS, APARTMENT_GATING_STATES, ApartmentGatingCheckId, ApartmentGatingCheckResult, ApartmentGatingState, ApartmentGatingSuiteResult, bareRefVia() (+43 more)

### Community 382 - "Requirement: Account state gates eligibility"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Account state gates eligibility, Scenario: Absent account produces no account reason, Scenario: Expired pause is eligible, Scenario: Limit-paused account is excluded, Scenario: Signed-out account is excluded, Scenario: Stored pause joins into the candidate unchanged

### Community 383 - "discovery/index.ts"
Cohesion: 0.06
Nodes (64): Skills applied, What Changes, 1. Discovery module (`src/discovery/`), Agents, Environment keys, Gateways and local servers (loopback only), 8. Correction 1 (architect review), AGENT_PLUGIN_IDS (+56 more)

### Community 384 - "ADR-029 — Source layout: two-package npm workspace"
Cohesion: 0.33
Nodes (6): ADR-029 — Source layout: two-package npm workspace, Alternatives, Consequences, Context, Decision, Reversal

### Community 385 - "knowledge/index.ts"
Cohesion: 0.06
Nodes (61): createKnowledgeIndex(), ADR-0017, ADR-0025, ADR-0029, hasTrigramTable(), fixture(), buildResearchExportManifest(), EXECUTABLE_EXTENSIONS (+53 more)

### Community 386 - "Requirement: Cooperative handover writes a real holder ID"
Cohesion: 0.29
Nodes (7): Requirement: Cooperative handover writes a real holder ID, Scenario: Invalid roster target is refused without write, Scenario: Missing or ambiguous target session is refused without write, Scenario: Non-holder cannot handover, Scenario: Successful handover to a live backup, Scenario: Unacked handover remains pending acknowledgement, Scenario: Unsafe checkpoint blocks handover

### Community 387 - "indexfile.ts"
Cohesion: 0.05
Nodes (34): Port and construction, Sync pipeline (`sync.ts`), checkHealthy(), discardIndexFile(), INDEX_LAYOUT_VERSION, IndexFileHandle, migrateResearchLedger(), openIndexFile() (+26 more)

### Community 388 - "Proposal"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope and approval, Proposal, Why

### Community 389 - "Requirement: Eligibility candidates are backed by provider evidence"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Eligibility candidates are backed by provider evidence, Scenario: Configured model has missing evidence, Scenario: Gateway alias hides an unverified fallback, Scenario: Verified gateway members pass the same policy

### Community 390 - "Requirement: CLI subcommands"
Cohesion: 0.11
Nodes (17): ADDED Requirements, cli Specification, MODIFIED Requirements, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Project commands, Scenario: Add prints onboarding choices and runs none, Scenario: Happy-path subcommands succeed (+9 more)

### Community 391 - "Requirements"
Cohesion: 0.22
Nodes (9): Requirement: Crash safety under SIGKILL, Requirement: Leadership tables in the store, Requirement: Registered providers and agents are metadata-only store rows, Requirements, Scenario: Leadership rows require project_id, Scenario: Migration 6 creates the leadership tables, Scenario: Migration adds tables without touching existing rows, Scenario: No partial transaction survives SIGKILL (+1 more)

### Community 392 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Recipe import preview before importing, Requirement: Recipe plan diff then confirmed apply, Requirement: Recipes gallery and detail, Requirement: Roles and Recipes views are explicit, inert and accessible, Requirement: Roles designer in the UI, Requirement: Roles live preview (+23 more)

### Community 393 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, jsx, lib, module, moduleResolution (+5 more)

### Community 394 - "Decisions"
Cohesion: 0.14
Nodes (13): D10. Deferred scenarios (OA-14) — named here, tested at adapter task, D11. Threat model (security-and-hardening), D12. Platform notes (ADR-023), D2. Registry is caller-supplied; selection is cheapest-qualifying, D3. Visual and full-fidelity needs always require a full engine, D5. Fallback is DOM-only, logged, and never crosses fidelity, D6. Binding refusal and loopback endpoints, D7. Per-task isolation: fresh context per attempt, deleted on release (+5 more)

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
Cohesion: 0.12
Nodes (16): 10. Preservation statement (what was NOT done), 1. Executive summary, 2. Sessions and claims (Agent Manager, observed 2026-12-12), 3.1 Worker worktree (`m10-06-protected-exec-paths`), 3.2 Integration branch (`docs/foundation`), 3.3 Reconcile worktree (this investigation), 3. Git state — exact, 4. PR #97 (+8 more)

### Community 401 - "Approval and dependencies"
Cohesion: 0.50
Nodes (3): Approval and dependencies, Implementation and evidence, Tasks: Project onboarding (M4-02)

### Community 402 - "task-templates-routes.test.ts"
Cohesion: 0.12
Nodes (19): bundledSeam, Resp, ADR-0018, withServer(), BUNDLED_TEMPLATES, BUNDLED_TEMPLATE_IDS, FilledTemplate, fillTemplate() (+11 more)

### Community 403 - "sqlite_gate.mjs"
Cohesion: 0.12
Nodes (14): a, a2, acquire, b, blocked, child, db, db2 (+6 more)

### Community 404 - "Proposal: M6-05 macOS and Windows sandbox backends and OS CI"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-05 macOS and Windows sandbox backends and OS CI, Traceability (+2 more)

### Community 405 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Count-only board states link to Tasks, Requirement: Dashboard with fixtures and live detection, Requirement: Live dashboard refresh and honest absence, Requirement: TokenEconomizer panel, Requirement: Vault mutations never echo a secret, Requirement: Vault page over the vault routes (+23 more)

### Community 406 - "Design: tui-mission-control-v2"
Cohesion: 0.09
Nodes (20): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+12 more)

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

### Community 420 - "sanitize"
Cohesion: 0.07
Nodes (61): Design, Decisions, States (before), 2. Verified states: archived separation + ASCII fallback, Design, 1. Implementation, Tasks, conversationLine() (+53 more)

### Community 421 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 422 - "Release 0.3 runbook (owner)"
Cohesion: 0.29
Nodes (6): Common setup, Gate commands (run from the repository root), Publishing (owner only), Release 0.3 runbook (owner), Scenario 6 — a newly discovered skill is scanned, pinned, approved or quarantined; unsafe skills are never activated, Scenario 7 — browser fallback is capability-aware; targeted real tests produce evidence; unsupported tests are explicitly marked

### Community 423 - "2. Findings"
Cohesion: 0.17
Nodes (12): 2. Findings, 3. Suggested next tasks (for the architect to schedule; none started here), 4. Limits of this audit, 4a. Refresh outcomes (2026-12-13, IMPL-AUDIT-MATRIX), Capability audit — findings (2026-12-12), F1 — M10-06 (`worker-sandbox`) is the one real defect in the integrated build, F2 — Nothing is release-verified; three owner gates hold code that is done, F3 — `repository-build` spec claim is defective (docs-vs-reality drift) (+4 more)

### Community 424 - "virtual-company.ts"
Cohesion: 0.08
Nodes (38): CHECKPOINT_FENCED_EVENT_KINDS, createVirtualCompany(), exportSimulatedRecord(), getRecordedEvents(), landEvent(), mapInstanceRefusal(), recordedEventIds(), replayRecorded() (+30 more)

### Community 425 - "mermaid.ts"
Cohesion: 0.12
Nodes (19): adoptCapturedStyle(), CspSafeStylePrototypes, DiagramTheme, MermaidModule, prepareDiagramSvg(), realmPrototypes(), removeAdoptedSheet(), renderDiagramOnce() (+11 more)

### Community 426 - "ADDED Requirements"
Cohesion: 0.09
Nodes (21): ADDED Requirements, Requirement: Free claims in recipes are evidence-bound, Requirement: Recipe apply requires a live plan and confirms overlay separately, Requirement: Recipe plan is a pure dry run against this machine, Requirement: Recipes import and export without secrets, Requirement: Starter recipes ship as validated versioned JSON, Scenario: Apply writes exactly the planned changes, Scenario: Bundled recipes load and list (+13 more)

### Community 427 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 428 - "ADDED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, MODIFIED Requirements, Requirement: Accessible captioned media, Requirement: Home hero follows the brand guide, Requirement: Interactive explainer modules, Requirement: Learn chapter with an honest apartment demo, Requirement: Multi-route product explainer, Requirement: Real product and terminal visuals (+29 more)

### Community 429 - "ADDED Requirements"
Cohesion: 0.11
Nodes (18): ADDED Requirements, MODIFIED Requirements, Requirement: Diffs shown in a viewer, Requirement: Licence (About) view, Requirement: Mermaid diagrams sandboxed, Requirement: Plugin approvals deferred to M7-02, Requirement: Skill approvals in the UI, Requirement: Task diff route over checkpoint state (+10 more)

### Community 430 - "DispatchRuntimeModelVerify"
Cohesion: 0.06
Nodes (28): D1. Model identity comes from the on-screen footer label, matched exactly, D2. Bounded wait, then fail closed, D2b. Runtime re-verification on every check (review correction), D3. Mismatch handling: kill, archive, log, escalate once, spend a recovery, D4. Single live session: kill stale sessions before relaunch and revive, D5. Fixture mode, Decisions, Design (+20 more)

### Community 431 - "knowledge-entry.ts"
Cohesion: 0.07
Nodes (36): ASSISTANCE_SET, createLearningKnowledgeEntries(), deleteEntry(), get(), indexRowsForEntry(), listForProject(), listRevisions(), revise() (+28 more)

### Community 432 - "Requirement: Configured gateway feeds route evidence to the controller"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Configured gateway feeds route evidence to the controller, Requirement: Gateway token is read only from an owner-only file, Scenario: Gateway alias with an ineligible member is ineligible, Scenario: Group-readable token file is refused, Scenario: No gateway configured makes no gateway request, Scenario: Token never appears in output, Scenario: Unreachable gateway leaves the alias unknown

### Community 433 - "ADDED Requirements"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Requirement: Accessible document structure, Requirement: Free-host instructions without publication, Requirement: Landing claims stay accurate and scoped, Requirement: Original brand assets ship with the site, Requirement: Private marketing package builds a static site, Scenario: Brand image alternative text, Scenario: Brand is visible without relying on navigation alone (+8 more)

### Community 434 - "skills/index.ts"
Cohesion: 0.02
Nodes (197): Context, Decisions, Design: M3-03 skill intake core, Goals / Non-Goals, Migration Plan, Risks / Trade-offs, Scenario coverage, Out of scope (+189 more)

### Community 435 - "knowledge_gate.mjs"
Cohesion: 0.12
Nodes (10): A, B, dbA, dbB, lat, ADR-0025, n0, nNoop (+2 more)

### Community 436 - "Requirement: CI runs the gates on every change"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: CI runs the gates on every change, Requirement: Typecheck runs without breaking install-free tests, Scenario: A pull request runs the required gates, Scenario: A secret in the delta fails the secret scan without printing it, Scenario: Spec validation uses the pinned OpenSpec version, Scenario: Tests still run with no installed packages, Scenario: Typecheck is reported while the baseline is non-zero (+2 more)

### Community 437 - "ref_node_url"
Cohesion: 0.17
Nodes (6): shim, bundledPackages(), ADR-0019, ADR-0030, ADR-0019, ADR-0029

### Community 438 - "2026-12-10-m3-08-release-0-3-wiring/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 439 - "webui-functional-audit-2026-12-14/audit.mjs"
Cohesion: 0.08
Nodes (31): AREA_TABS, auditView(), clickByIndex(), closeOverlays(), CONFIRMISH, contrastScan(), DESTRUCTIVE, dismissDialog() (+23 more)

### Community 440 - "Requirement: Dispatch activates selected skills or refuses the attempt"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Dispatch activates selected skills or refuses the attempt, Scenario: Approved skills are present when the worker starts, Scenario: Task with no selected skills is unaffected, Scenario: Unapproved selected skill blocks launch

### Community 441 - "Requirement: Automatic succession uses merit ranking over eligible architects"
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

### Community 448 - "variation-serving.test.ts"
Cohesion: 0.06
Nodes (42): AssistanceSubmitAttemptInput, LocaleOverlayDeps, PrimitivePack, AnswerVariationInput, AuthoredVariation, authoredVariationFor(), createVariationServing(), answerVariation() (+34 more)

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
Cohesion: 0.02
Nodes (115): available, render(), ADR-0019, ACCOUNTS_PROPS, available, denied, LEAD, LEAD_PROPS (+107 more)

### Community 459 - "ADDED Requirements"
Cohesion: 0.07
Nodes (28): ADDED Requirements, MODIFIED Requirements, Requirement: Accessibility baseline, Requirement: Command palette, Requirement: Dashboard with fixtures and live detection, Requirement: Design-token system with checked contrast, Requirement: Motion respects reduced-motion, Requirement: Premium shell chrome (+20 more)

### Community 460 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, jsx, lib, module (+6 more)

### Community 461 - "2026-12-10-m1-02-ci-typecheck/proposal.md"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Traceability, What Changes, Why

### Community 462 - "submitChat"
Cohesion: 0.06
Nodes (44): CLI design, Goals / Non-Goals, Key handling (`app.ts`), Open Questions, Rendering, Tests, TUI state additions (`model.ts`), Capabilities (+36 more)

### Community 463 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Exhausted tasks are escalated for review, Requirement: Stalled workers are stopped and retried within the budget, Requirement: Supervision view is read-only, Scenario: Active worker is left alone, Scenario: Repeated crashes escalate once, Scenario: Silent worker is stopped, Scenario: View lists a stalled attempt

### Community 464 - "Proposal: M7-01 plugin host core"
Cohesion: 0.22
Nodes (8): Capabilities, Modified Capabilities, Out of scope, Owner approval required, Proposal: M7-01 plugin host core, Traceability, What Changes, Why

### Community 465 - "store/types.ts"
Cohesion: 0.03
Nodes (41): AddRemoteSessionInput, AgentRecordKind, CatalogueSnapshotInput, InsertSkillIntakeInput, InsertVaultKeyInput, InterruptAttemptInput, KNOWLEDGE_ENTRY_KIND_SET, KNOWLEDGE_ENTRY_ORIGIN_SET (+33 more)

### Community 466 - "2026-12-10-m5-01-web-ui-foundation/proposal.md"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why

### Community 467 - "check-boundaries.ts"
Cohesion: 0.23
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

### Community 472 - "roles/index.ts"
Cohesion: 0.03
Nodes (94): D6. Manual definition, skip, defer, 1. Pinned EGM clone mirrors the TE pin (`agentplugins/install.ts`), 2. Look-alike-safe detection (`discovery/detect.ts`, D-N3), 4. Review runner (`egmreview/`), 5. Role rule (`roles/index.ts`), 8. Tests (install-free), Context and constraints, Decisions (+86 more)

### Community 473 - "wizardStepsToTuiState"
Cohesion: 0.08
Nodes (31): Alternatives considered, Context, Decisions, Design, Risks, 1. Restore lazy Ink imports, 2. Regression and validation, Context (+23 more)

### Community 474 - "Decisions"
Cohesion: 0.11
Nodes (18): Architect review (2026-12-10), CI job `sandbox-os`, Context, Decisions, Design: M6-05 macOS and Windows sandbox backends and OS CI, Doctor lines (sandbox lines only), Goals / Non-Goals, macOS L0 (+10 more)

### Community 475 - "Gateway"
Cohesion: 0.04
Nodes (57): ADR-034 — Plugin interface: declarative manifests and out-of-process plugins; no third-party code in the controller, Alternatives, Consequences, Context, Decision, Reversal, MODIFIED Requirements, Requirement: Gateway is optional and behind its contract (+49 more)

### Community 476 - "Settled implementation decisions"
Cohesion: 0.08
Nodes (24): Alternatives considered, Corruption handling, Deferred, with reasons, Design: M3-01 KnowledgeIndex module, File location and layout, `.gitignore` subset (`gitignore.ts`), Kind classification (pure, `classify.ts`), Migration Plan (+16 more)

### Community 477 - "createDiscoveryService"
Cohesion: 0.27
Nodes (14): createDiscoveryService(), authArtifactPaths(), configCandidates(), probeAgent(), probeGateway(), probeLmStudio(), probeModels(), probeOllama() (+6 more)

### Community 478 - "_record_classifications"
Cohesion: 0.07
Nodes (17): D1: Past reset clears the overlay gate, D2: Hold fences voluntary handback first, D3: `lease hold` cancels pending handback, Decisions, _clear_stale_quota_exempt_evidence(), _is_quota_exempt(), _quota_evidence_by_name(), _quota_exempt_names() (+9 more)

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

### Community 483 - "tui.ts"
Cohesion: 0.05
Nodes (54): Context, eventProjectId(), formatPlainLine(), learnSourceFrom(), lifecycleCommandBody(), listProjectIds(), loadAllProjectTasks(), loadProjectTasks() (+46 more)

### Community 484 - "ADDED Requirements"
Cohesion: 0.04
Nodes (45): ADDED Requirements, Requirement: Acceptance suite AM-01..AM-10 runs deterministically, Requirement: Backup and restore are proven, not copied, Requirement: Changed criteria re-verify their evidence, Requirement: Complaint lifecycle has explicit transitions, Requirement: Deadlines stay separate from status, Requirement: Every change leaves an audit record, Requirement: Fault simulations run only in disposable fixtures (+37 more)

### Community 485 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 486 - "agentplugins/index.ts"
Cohesion: 0.05
Nodes (67): 3. Concurrent `te status` report (`agentplugins/report.ts`), 2. Pinned EGM clone and install (failing-first), CLONE_DIR, EGM_CLONE_DIR, fakeFs(), human, ok(), run() (+59 more)

### Community 487 - "Proposal: M1-15 TypeScript typecheck to zero"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M1-15 TypeScript typecheck to zero (+3 more)

### Community 488 - "Proposal: M6-03 third-party transparency completion"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-03 third-party transparency completion (+3 more)

### Community 489 - "Requirement: maxWorkers caps parallel workers"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: maxWorkers caps parallel workers, Scenario: Default cap, Scenario: Repository file cannot raise the cap

### Community 490 - "device/index.ts"
Cohesion: 0.04
Nodes (73): Architect review (2026-12-10), Decisions, 1. Device profile, 2. Live concurrency, 3. Review, Device, 0. Evidence and root cause, 1. The tracker (`device/load-cap.ts`) (+65 more)

### Community 491 - "ADDED Requirements"
Cohesion: 0.04
Nodes (45): ADDED Requirements, Pack Manifest and Compatibility, Purpose, Requirement: Author facts are separated from host-measured metadata, Requirement: Dependencies resolve to one pinned version per id, or fail reported, Requirement: Every pack ships a validated JSON envelope, Requirement: Oversized or hostile manifests fail safely within bounds, Requirement: Pack kinds are a closed, versioned enum (+37 more)

### Community 492 - "Proposal: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04b specialist tools on the per-attempt MCP server, Traceability, What Changes, Why

### Community 493 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.29
Nodes (6): ADDED Requirements, repository-build Specification, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Scenario: CI smoke-tests the SEA and uploads nothing, Scenario: SEA builds and its smoke test passes, Scenario: Unsupported platform falls back to npm

### Community 494 - "Requirements"
Cohesion: 0.04
Nodes (45): pack-manifest Specification, Purpose, Requirement: Author facts are separated from host-measured metadata, Requirement: Dependencies resolve to one pinned version per id, or fail reported, Requirement: Every pack ships a validated JSON envelope, Requirement: Oversized or hostile manifests fail safely within bounds, Requirement: Pack kinds are a closed, versioned enum, Requirement: Permissions are requested, never granted by the pack (+37 more)

### Community 495 - "DevWeft — Brand & Experience Design System"
Cohesion: 0.08
Nodes (25): 01. Brand strategy, 02. Logo and brand assets, 03. Color architecture, 04. Typography, layout and component system, 05. Website — narrative and motion, 06. Web UI — the control center, 07. Graphs, charts and AI conversations, 08. Terminal UI — DevWeft Mission Control (+17 more)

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

### Community 501 - "tui/conversation.test.ts"
Cohesion: 0.10
Nodes (29): base(), NOW, actorPrefix(), isTerminalStatus(), parseConversation(), STEER_NOTE_MAX, STEER_QUEUED, STEERABLE (+21 more)

### Community 502 - "mermaid.test.ts"
Cohesion: 0.20
Nodes (8): DIAGRAM_SECURE_KEYS, DIAGRAM_UNAVAILABLE_MESSAGE, DiagramRenderOptions, BROWSER_TEST_OPTS, BrowserHarness, here, repoRoot, ADR-0019

### Community 503 - "recipes.ts"
Cohesion: 0.09
Nodes (35): RecipesContainer(), ApplyFlight, asRecord(), asString(), canApply(), createApplyFlight(), createSelectionToken(), formatPlanValue() (+27 more)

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

### Community 510 - "Decisions"
Cohesion: 0.12
Nodes (17): Context, D10. No new dependency; reuse the merged contracts, D1. Profiles are data: named pack lists plus one runtime flag, in the Store, D2. Core/optional classification, and what Essential contains, D3. Applying a profile composes R-Q02, never bypasses it, D4. Setup-time choice is one wizard step; the default is Essential, D5. OA-30 gate: the runtime is referenced, never assumed, D6. Footprint baseline: measured per OS/arch and build form, recorded as data (+9 more)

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

### Community 518 - "Proposal: M9-02 key vault (GitHub #84)"
Cohesion: 0.20
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of Scope, Owner approval, Proposal: M9-02 key vault (GitHub #84), Traceability, What Changes (+1 more)

### Community 519 - "Requirement: Accessibility baseline in initial views"
Cohesion: 0.67
Nodes (3): Requirement: Accessibility baseline in initial views, Scenario: Landmarks and labels present, Scenario: Stream summary announced without focus theft

### Community 520 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 521 - "knowledge-retrieval.ts"
Cohesion: 0.07
Nodes (31): 0. Traceability (brief §8 EDU ids / AC ids → requirements), 1. Specification (this change), 2. Knowledge base store and retrieval (implementation, after the three siblings), 3. Spaced revision, locales and milestones (implementation), 4. Validation and handover, Tasks, Worker note (IMPL 5c7a6dd6, knowledge retrieval 2.2), Worker note (IMPL 5fda78c0, weakness derivation + cadence schedule 3.1) (+23 more)

### Community 522 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 523 - "release.test.ts"
Cohesion: 0.10
Nodes (20): Checks, Implementation, Allowlist and undetectable licences (ADR-028), Decisions, Licence view, NOTICE carrying (ADR-030; ADR-019), Owner exceptions (`docs/licensing/EXCEPTIONS.json`), Release artefacts (+12 more)

### Community 524 - "sign-off.test.ts"
Cohesion: 0.08
Nodes (29): copyRecord(), createMemorySignOffStore(), createSignOff(), get(), listForSubject(), record(), CreateSignOffOptions, errText() (+21 more)

### Community 525 - "helpText"
Cohesion: 0.04
Nodes (49): TUI (MANUAL §5), Checked and working (no defect), D-11. Long task ids/titles are truncated with `…` and never wrap (80/120 cols), D-12. Footer at 120 cols clips mid-hint (`: p…`), D-13. Provider rows render as bare `--` with no guidance, D-14. Header counters use compact glyphs at 120 cols without labels, D-4. `f` focus mode: footer still advertises it, but at 80×24 it does nothing visible, D-5. `Tab` / `Shift-Tab` pane cycling is invisible at wide widths (+41 more)

### Community 526 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.10
Nodes (19): Purpose, Requirement: A blocked role chain emits one no-eligible-candidate event naming the role, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, Requirements, roles Specification, Scenario: Blocked coder chain emits once, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling (+11 more)

### Community 527 - "Requirement: Markdown rendered with HTML disabled"
Cohesion: 0.67
Nodes (3): Requirement: Markdown rendered with HTML disabled, Scenario: Ordinary Markdown still reads well, Scenario: Script in Markdown is inert

### Community 528 - "webui-functional-audit-2026-12-14b/audit.mjs"
Cohesion: 0.08
Nodes (31): AREA_TABS, auditView(), clickByIndex(), closeOverlays(), CONFIRMISH, contrastScan(), DESTRUCTIVE, dismissDialog() (+23 more)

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
Cohesion: 0.40
Nodes (5): Requirement: Task views over the existing contract, Scenario: Linked task shows its change link, Scenario: Standalone task shows a clearly visible warning, Scenario: Task detail shows status and events, Scenario: Task list renders endpoint data

### Community 534 - "Requirement: Plugin install requires consent and a human principal"
Cohesion: 0.10
Nodes (20): ADDED Requirements, agent-plugins Specification, Purpose, Requirement: Agent plugin catalogue lists exact install effects, Requirement: Plugin install requires consent and a human principal, Requirement: Sandbox binds TokenEconomizer paths only when present, Requirement: TokenEconomizer report reads the plugin's own measurements, Scenario: A failing install step stops and reports (+12 more)

### Community 535 - "createController"
Cohesion: 0.08
Nodes (67): Shared contracts (owned here), 1. State machine (`controller/controller.ts`, `controller/types.ts`), 3. Controller commands (`controller/controller.ts`, port in `types.ts`), 5. API (`cli/serve.ts` `handleCommand`, `api/types.ts`), cancel, delete, edit, hold / release-hold (+59 more)

### Community 536 - "mcp-exercise.ts"
Cohesion: 0.07
Nodes (32): admitExercisePackBody(), createMcpExercise(), record(), refused(), EXERCISE_TOOL_SET, exerciseGrantFor(), ExercisePackAdmission, ExercisePackRefusalReason (+24 more)

### Community 537 - "Requirements"
Cohesion: 0.15
Nodes (12): Purpose, Requirement: Bundled task template catalogue, Requirement: Read API for task templates, Requirement: Template fill into draft fields, Requirements, Scenario: Admitted read lists templates, Scenario: Catalogue lists the four starter templates, Scenario: CLI override wins over scaffold (+4 more)

### Community 538 - "Findings (ranked)"
Cohesion: 0.05
Nodes (35): 1. Tool and skill setup, 2. Verification gates, 3. Main test run (`npm run check`) — partial and blocked, 4. Focused reruns and isolated failures, 5. Source, docs and spec observations, 6. Limits and unverified items, Production-Readiness Review — Evidence, Findings fixed (+27 more)

### Community 539 - "Design: M6-03 third-party transparency completion"
Cohesion: 0.22
Nodes (8): Architect review (2026-12-10), Context, Design: M6-03 third-party transparency completion, Open questions, Platforms, Risks / Trade-offs, Scenario coverage, Component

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

### Community 545 - "checkLicences"
Cohesion: 0.14
Nodes (11): Licence exceptions (ADR-028), Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why, 1. Gate (+3 more)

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

### Community 550 - "probe.mjs"
Cohesion: 0.12
Nodes (7): home, results, scratch, SELFTEST, shots, srv, VPS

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

### Community 558 - "ADDED Requirements"
Cohesion: 0.05
Nodes (38): ADDED Requirements, Purpose, Requirement: Apartment-plan seed entries carry sources and review dates, never invented limits, Requirement: Cost estimates show assumptions and confidence, distinct from billing, Requirement: Every resource has exactly one cost class; trials and unknown prices are never free, Requirement: External creation or publication needs explicit approval, Requirement: Manual and local alternatives are always shown; exhaustion pauses only affected work, Requirement: Preflight blocks DevWeft-initiated provisioning or use under uncertainty (+30 more)

### Community 559 - "Requirements"
Cohesion: 0.05
Nodes (38): free-resource-catalogue Specification, Purpose, Requirement: Apartment-plan seed entries carry sources and review dates, never invented limits, Requirement: Cost estimates show assumptions and confidence, distinct from billing, Requirement: Every resource has exactly one cost class; trials and unknown prices are never free, Requirement: External creation or publication needs explicit approval, Requirement: Manual and local alternatives are always shown; exhaustion pauses only affected work, Requirement: Preflight blocks DevWeft-initiated provisioning or use under uncertainty (+30 more)

### Community 560 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: A blocked role chain emits one no-eligible-candidate event naming the role, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, Scenario: Blocked coder chain emits once, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling, Scenario: Changed chain reasons emit a fresh event, Scenario: Default config reproduces today's behaviour (+7 more)

### Community 561 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, provider-catalogue Specification, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Missing catalogue CLI failure explains how to obtain one, Scenario: Refresh failure keeps serving the previous snapshot

### Community 562 - "ADDED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, MODIFIED Requirements, Requirement: Archived changes keep their links, Requirement: Checkbox follows the task's completed states, Requirement: Conflict rules — git for text, store for status, Requirement: Duplicate-safe specItemId reuse, Requirement: Every task belongs to a change; standalone is warned, Requirement: Manual creation appends to tasks.md or creates the change (+29 more)

### Community 563 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Bundled task template catalogue, Requirement: Read API for task templates, Requirement: Template fill into draft fields, Scenario: Admitted read lists templates, Scenario: Catalogue lists the four starter templates, Scenario: CLI override wins over scaffold, Scenario: Fill then create writes one draft (+2 more)

### Community 564 - "test/api.test.ts"
Cohesion: 0.40
Nodes (5): stubFetch(), StubResponse, ADR-0019, ADR-0041, withFetch()

### Community 565 - "_apply_dispatch_decision"
Cohesion: 0.14
Nodes (6): _apply_dispatch_decision(), _dispatch_continue_prompt(), _dispatch_worker_prompt(), DispatchExecutor, fake_run(), DispatchModelVerify

### Community 566 - "2026-12-12-m12-web-project-registration/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

### Community 567 - "Requirement: Project registry rows are stored"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Project registry rows are stored, Scenario: Duplicate project id is refused, Scenario: Project row is added and read back, Scenario: Removed project is gone, store Specification

### Community 568 - "Requirement: Licence (About) view"
Cohesion: 0.67
Nodes (3): Requirement: Licence (About) view, Scenario: Missing notices file is explicit, not fabricated, Scenario: Web UI About view lists the notices entries

### Community 569 - "record.mjs"
Cohesion: 0.11
Nodes (34): CHAPTERS, DEFERRED, formatPlan(), validatePlan(), VIEWPORT, bootstrapUrl(), checkLoopback(), defaultOut() (+26 more)

### Community 570 - "packs/resolve.ts"
Cohesion: 0.09
Nodes (30): Progress notes (R-Q01d slice, worker impl-pack-resolver-lock), canonicalLock(), CatalogOutcome, clampBound(), detectCycles(), digestLength(), exportPackLock(), importPackLock() (+22 more)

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
Nodes (32): 2026-12-10 — core rule, failover live, waves 4–5 integrated, 2026-12-10 — wave 8 and the end-to-end test, 2026-12-11 — Codex takes epoch 6, 2026-12-11 — Continuous mandate + skill enforcement (epoch 5), 2026-12-11 — epoch 4 review claim, 2026-12-11 — M10-02/03/04 integrated (epoch 5), 2026-12-11 — M11-02 a11y merged (#99), 2026-12-11 — M11-04 merged; Wave 11 complete; ESCALATE re-ack (#101) (+24 more)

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
Cohesion: 0.10
Nodes (13): Harness, MC_TASKS, renderTui, tick(), ADR-0020, TWO_PROJECT_TASKS, waitForOutput(), TuiApprover (+5 more)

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

### Community 590 - "checkout/index.ts"
Cohesion: 0.08
Nodes (36): Tasks: integrate-merges-ai-integration, git(), gitEnv, makeFixture(), makeMainRepo(), DIFF_CAP_BYTES, git(), taskBranchDiff() (+28 more)

### Community 591 - "outbound-probe.ts"
Cohesion: 0.08
Nodes (25): RFC-6890, 5. Connection test, outbound probe policy, and owner attestation (OQ-2), 8. Platform notes, BLOCKED, blockedClass(), createOutboundProbe(), customModelEntries(), CustomModelEvidence (+17 more)

### Community 592 - "Requirement: Plugin approvals in the UI"
Cohesion: 0.33
Nodes (6): Requirement: Plugin approvals in the UI, Scenario: Approve-only session sees plugins read-only, Scenario: Plugin detail shows declared capabilities and findings, Scenario: Rapid repeated confirmation sends one request, Scenario: Scoped plugin approval confirms before mutating, Scenario: Unscoped plugin approval sends nothing

### Community 593 - "ApprovalResult"
Cohesion: 0.11
Nodes (25): Design: typed, command-specific rendering for `devweft skill` decisions, Open questions, Platforms, Tests (implementation phase; proving scenarios deterministically), Verified current shapes (baseline `fcd5f4b`), Why not the alternatives, Capabilities, Modified Capabilities (+17 more)

### Community 594 - "parseGlobal"
Cohesion: 0.07
Nodes (29): 1. Environment and build, 2.1 Bug found and fixed in this worktree, 2. Installed CLI: version / help / doctor (no controller), 3.1 `setup` (non-interactive, controller running), 3. Controller from the installed binary + client commands, 4.1 Packaged UI assets — honest limitation (documented, not faked), 4. Local app URL opened with curl, 5. Stop, restart, persistence; real data untouched (+21 more)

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
Nodes (33): env, failedReqs, results, serve, consoleMsgs, failedReqs, pageErrors, results (+25 more)

### Community 605 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 606 - "Requirement: Ordered architect recovery and safe automatic handback"
Cohesion: 0.10
Nodes (20): ADDED Requirements, MODIFIED Requirements, Requirement: Correlated probe acknowledgement, Requirement: Durable quota-reset deadline, Requirement: Ordered architect recovery and safe automatic handback, Scenario: Activation is undelivered, Scenario: All architects were unavailable, Scenario: Claude recovers while a backup holds leadership (+12 more)

### Community 607 - "modules-m7m8.test.ts"
Cohesion: 0.11
Nodes (25): Start(), copyCommandText(), CopyState, initialCopyState, INSTALL_OPTIONS, InstallOption, InstallOptionId, markCopied() (+17 more)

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
Cohesion: 0.08
Nodes (26): 1. Project identity and authority, 2026-12-12 non-blocking scheduling and recovery checkpoint, 2026-12-14 (afternoon) — owner review wave 2, 2026-12-14 evening checkpoint, 2026-12-14 (evening) — owner learning and design brief, 2026-12-14 (late) — auto-dispatch and backlog, 2026-12-14 (night) — owner answers, 2026-12-15 (01:55) — Phase U unattended run: review queue for whoever holds the lease (+18 more)

### Community 613 - "Requirement: Project registry rows are stored"
Cohesion: 0.50
Nodes (4): Requirement: Project registry rows are stored, Scenario: Duplicate project id is refused, Scenario: Project row is added and read back, Scenario: Removed project is gone

### Community 614 - "Release 0.2 runbook (owner)"
Cohesion: 0.22
Nodes (8): Common setup, Gate commands (run from the repository root), Publishing (owner only), Release 0.2 runbook (owner), Scenario 1 — architect plans tasks; two independent workers commit, Scenario 2 — architect quota exhaustion transfers leadership, Scenario 3 — interrupted worker resumes without losing work, Scenario 4 — free-only single-model setup, sequentially, no paid calls

### Community 615 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Audit, 2. Fixes, 3. Validation, Tasks, Workflow follow-up

### Community 616 - "MODIFIED Requirements"
Cohesion: 0.07
Nodes (27): MODIFIED Requirements, Requirement: Agents page shows worker state history, Requirement: Design-token system with checked contrast, Requirement: Focus is retained across dialogs and view switches, Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028), Requirement: Responsive shell with bottom bar, Requirement: Stale GETs are aborted and de-duplicated, Scenario: Bottom-bar padding clears the bar edge at 390 px (+19 more)

### Community 617 - "Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)"
Cohesion: 0.07
Nodes (24): 1. Detection seams stay inside discovery, 2. New `agentplugins` module owns catalogue, install, report, 3. API seams (routes only), 5. CLI, 6. Sandbox binds (execution only; sandbox module unchanged), 7. Tests (install-free), Architect review (2026-12-11), Context and constraints (+16 more)

### Community 618 - "ADDED Requirements"
Cohesion: 0.06
Nodes (33): ADDED Requirements, Requirement: Browser runtimes run only as Group A optional packs in a sandboxed iframe, Requirement: Every visual step has keyboard and screen-reader equivalents, Requirement: Missing runtime falls back to the deterministic text alternative, Requirement: Playground assistance and offline rules compose unchanged, Requirement: Playground comprehension records prediction before any run, Requirement: Playground evidence is checked only by host-reviewed validators, Requirement: Playground state can never reach the learner's real project or credentials (+25 more)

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
Cohesion: 0.29
Nodes (3): free_port(), main(), post()

### Community 623 - "createTeamProjects"
Cohesion: 0.14
Nodes (31): copyChange(), copyHandover(), copyProject(), copyReview(), createTeamProjects(), createProject(), getChange(), getProject() (+23 more)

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
Cohesion: 0.21
Nodes (8): ROUTES, ADR-0019, ADR-0035, GetStarted(), OpenSource(), ADR-0035, SecurityAndHonesty(), ADR-0028

### Community 628 - "Requirement: Seeding writes only through public paths"
Cohesion: 0.12
Nodes (16): demo-workspace Specification, Purpose, Requirement: Demo content is fake and self-contained, Requirement: Deterministic offline demo-home seeding, Requirement: Refusal protects non-empty and live homes, Requirement: Seeded live work survives serve reconciliation, Requirement: Seeding writes only through public paths, Requirements (+8 more)

### Community 629 - "devweft_lease_git.py"
Cohesion: 0.28
Nodes (10): check_branch(), check_dir(), check_message(), clean_env(), current_branch(), git(), lease_ok(), main() (+2 more)

### Community 630 - "EGM + TokenEconomizer compatibility probe (2026-12-11)"
Cohesion: 0.22
Nodes (8): Compatibility verdict, Disable mechanisms checked, EGM has no hooks (confirmed), EGM + TokenEconomizer compatibility probe (2026-12-11), Enable recommendation summary, Hook overlap analysis (event names only), TokenEconomizer install state (confirmed), Why they appear disabled in Unified CLI (`grok inspect`)

### Community 631 - "frameRows"
Cohesion: 0.04
Nodes (63): CORRECTION 2 captures (2026-12-11), CORRECTION 3 captures (2026-12-11, 160x42), M9-06 TUI evidence: real tmux captures (CORRECTION 1 + addendum, CORRECTION 2, CORRECTION 3), Notes, What the captures prove, Checks (R-I01 worker run), R-I01 TUI Mission Control — PTY evidence (2026-12-13), Results (+55 more)

### Community 632 - "cli.test.ts"
Cohesion: 0.12
Nodes (13): Check results after the fixes, MAIN, REPO_ROOT, RunResult, seedTestProject(), ServeFixture, startServe(), StatusStubMime (+5 more)

### Community 633 - "MATRIX.md"
Cohesion: 0.08
Nodes (16): Automated evidence, Failure-matrix summary (provider half of MATRIX row 6), Files in this pack, IMPL-PROVIDER-BADCRED — fake-provider bad-credential refusal evidence, Live evidence — `run-provider-badcred.mjs`, Remaining unknowns (honest limits), Safety boundary (honoured throughout), Verdict (+8 more)

### Community 634 - "Tasks: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)"
Cohesion: 0.20
Nodes (9): 1. Specification, 2. Discovery module (failing-first), 3. Connection test (failing-first), 4. Config discovery ports, 5. API routes and dashboard, 6. CLI: setup detect, providers test, help fix, 7. Gates, 9. Correction 2 (architect review) (+1 more)

### Community 635 - "_send_lease_message"
Cohesion: 0.06
Nodes (36): ADR / port references, Alternatives rejected, Architect review amendment (2026-12-13), Context, Decisions, Design: ops-architect-activation-protocol (R-B04, MM-02), Platform differences, D1 — Refresh the tracked set every pass, before assessment (+28 more)

### Community 636 - "run-provider-badcred.mjs"
Cohesion: 0.19
Nodes (17): api(), check(), cleanEnv(), cli(), containsSecret(), failures, here, main() (+9 more)

### Community 637 - "ADDED Requirements"
Cohesion: 0.11
Nodes (17): ADDED Requirements, Requirement: A tampered .git pointer fails closed before host git runs, Requirement: .git validation never follows symlinks, Requirement: Host git on agent checkouts ignores external diff drivers, Requirement: Host git on agent checkouts ignores host git configuration, Requirement: Host git on agent checkouts neutralizes agent programs, Requirement: The trusted project repository keeps its own configuration, Scenario: External diff script is bypassed, diff still produced (+9 more)

### Community 638 - "Requirement: Agent plugin setup subcommands"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli Specification, Requirement: Agent plugin setup subcommands, Requirement: Status shows TokenEconomizer measurements when present, Scenario: Confirmed install prints the commands run, Scenario: Install asks before it dials, Scenario: Plugin subcommands with no controller are unreachable, Scenario: Plugins list renders the catalogue (+2 more)

### Community 639 - "Tasks: M7-04 specialist integrations"
Cohesion: 0.33
Nodes (5): 1. Specification, 3. Checks, 4. Follow-up (NOT this task), 5. Integration, Tasks: M7-04 specialist integrations

### Community 640 - "Requirement: Status shows TokenEconomizer measurements when present"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli Specification, MODIFIED Requirements, Requirement: Status shows TokenEconomizer measurements when present, Requirement: Task egm-review subcommand runs through the loopback API, Scenario: EGM review prints the outcome, Scenario: EGM review subcommand with no controller is unreachable, Scenario: Status and task detail show the latest EGM review (+2 more)

### Community 641 - "Tasks: M10-02 EGM review step for the reviewer role (GitHub #93)"
Cohesion: 0.18
Nodes (10): 10. Correction 1: startup reconciliation of interrupted automatic review holds (wave 10), 1. Specification, 3. Look-alike-safe detection (failing-first), 4. Concurrent TE report (failing-first), 5. Reviewer role rule (failing-first), 6. EGM review runner (failing-first), 7. API + serve wiring: command, trigger, events, surfaces (failing-first), 8. CLI (failing-first) (+2 more)

### Community 642 - "FailoverOrderFour"
Cohesion: 0.24
Nodes (4): _backup_spawn_tool(), gemini_available(), FailoverOrderFour, SpawnTool

### Community 643 - "Requirement: New task flow with templates"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: New task dialog accessibility, Requirement: New task flow with templates, Scenario: Create refusal keeps the draft edits, Scenario: Escape closes without creating, Scenario: Successful create closes and lists the draft, Scenario: Template pick pre-fills the form

### Community 644 - "ADDED Requirements"
Cohesion: 0.06
Nodes (32): ADDED Requirements, Requirement: A learning instance pins its pack and survives lifecycle events, Requirement: Assistance levels govern guidance, never permissions, Requirement: Independent mode disables in-app generative assistance honestly, Requirement: Instance lifecycle derives from primitive evidence, Requirement: Locales map onto stable ids without resetting progress, Requirement: Mentor and personas advise; only the controller acts, Requirement: Only host-reviewed validators and actions execute (+24 more)

### Community 645 - "DevWeft — Independent Architecture, Product-Experience & Requirements Audit"
Cohesion: 0.25
Nodes (7): 1. Classification key, 2. Summary counts, 4. MASTER-PROGRAMME reconciliation (MM-01…MM-20), 5. Gaps ranked, 6. Recommended next Ready items (mapped to MASTER ids), 7. Method, limits & reproducibility, DevWeft — Independent Architecture, Product-Experience & Requirements Audit

### Community 646 - "Requirement: CLI subcommands"
Cohesion: 0.12
Nodes (16): cli Specification Delta, MODIFIED Requirements, Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: Interrupted replay degrades to counts without annotations, Scenario: No completion marker degrades to counts without annotations, Scenario: Non-TTY tui is a one-shot (+8 more)

### Community 647 - "Requirement: Empty-runnable-queue reconciliation classification"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Requirement: Empty-runnable-queue reconciliation classification, Requirement: Tick result surfaces the reconciliation outcome, Scenario: Classification dedupes unchanged conditions, Scenario: Classification is per project, Scenario: Empty queue with outstanding work is not completion, Scenario: Existing consumers are unaffected, Scenario: Genuine completion requires all-terminal state (+8 more)

### Community 648 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 649 - "models/index.ts"
Cohesion: 0.02
Nodes (149): 3.3 Providers / gateway, What Changes, Contract implemented, Deferred (named, not implemented here), explain(), Requirement: Gateway adapter evidence feeds the resolver without guessing topology, Scenario: Adapter empty combo blocks as empty route, Scenario: Adapter members resolve through the existing policy (+141 more)

### Community 650 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.12
Nodes (16): ADDED Requirements, MODIFIED Requirements, repository-build Specification Delta, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Requirement: SEA build embeds the built web UI assets, Requirement: Unembedded packaged builds keep the honest absence, Scenario: Asset-less binary answers the envelope, not a fake shell, Scenario: CI smoke-tests the SEA and uploads nothing (+8 more)

### Community 651 - "UX API contracts (ADR-041)"
Cohesion: 0.18
Nodes (10): Agent plugins (ADR-042), Dashboard, Discovery, Doctor, Key vault, Provider connection test, Recipes, Reviewed overlay entries (+2 more)

### Community 652 - "Requirement: Navigation, search, palette, help, quit"
Cohesion: 0.06
Nodes (32): ADDED Requirements, MODIFIED Requirements, REMOVED Requirements, RENAMED Requirements, Requirement: Every footer key has a scenario, Requirement: Filter key f, Requirement: Focus mode toggle, Requirement: Navigation, search, palette, help, quit (+24 more)

### Community 653 - "Proposal: M9-04 Roles designer backend (GitHub #86)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of Scope, Proposal: M9-04 Roles designer backend (GitHub #86), Traceability, What Changes (+1 more)

### Community 654 - "2026-12-09-m1-11-cli/proposal.md"
Cohesion: 0.33
Nodes (5): Impact, Out of scope, Owner approval required, What Changes, Why

### Community 655 - "Requirement: Load cap uses hysteresis and never starves dispatch"
Cohesion: 0.25
Nodes (7): ADDED Requirements, device-profile Specification, Requirement: Load cap uses hysteresis and never starves dispatch, Scenario: Oscillating load inside the window produces no cap change, Scenario: Sustained high load lowers the cap once, Scenario: Sustained low load raises the cap once, Scenario: The cap never falls below one running attempt

### Community 656 - "Requirement: CLI subcommands"
Cohesion: 0.14
Nodes (14): Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: Interrupted replay degrades to counts without annotations, Scenario: No completion marker degrades to counts without annotations, Scenario: Non-TTY tui is a one-shot, Scenario: `providers test` runs the connection test, Scenario: `serve` starts the controller and API (+6 more)

### Community 657 - "ADDED Requirements"
Cohesion: 0.06
Nodes (32): ADDED Requirements, Requirement: Architecture Lab records assumptions and labels every figure, Requirement: Debug Lab proves failure before and pass after the fix, Requirement: Failure Academy injects only labelled, reversible faults, Requirement: Lab outcomes stay instance evidence, honestly labelled, Requirement: Labs run disposable, fenced, and resettable, Requirement: Secret leaks stay synthetic; recovery is verified, never claimed, Requirement: Third-party runtimes follow OA-33 groups, never silently fetched (+24 more)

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
Cohesion: 0.18
Nodes (10): D10. Work continues without an architect, D1. One transition chokepoint; illegal edges refused with an event, no write, D3. Task contract validation and completion (settles archived Q2 slug detail), D5. Eligibility ctx, actors and caps, D6. Review queue recording — store-port gap, D7. Attempt accounting — store-port gap, D8. Dependency satisfaction and `task_deps` reads — store-port gap, D9. Review outcomes, integration and human approval (+2 more)

### Community 666 - "about.ts"
Cohesion: 0.09
Nodes (28): What Changes, 1. API read routes (`packages/devweft`), Alternatives rejected, Approach, Context, Design: embed notices in SEA, Platforms, Tests (+20 more)

### Community 667 - "Requirement: CLI exit codes"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: CLI exit codes, Requirement: `--json` machine output, Scenario: Bare `help` prints the global listing, Scenario: Bare `--version` flag prints the version, Scenario: `config set` accepts a JSON array for an array key, Scenario: Controller unreachable exits 4, Scenario: Generic failure exits 1 (+8 more)

### Community 668 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 669 - "Requirement: Web-ui tokens derive from the canonical brand token source"
Cohesion: 0.40
Nodes (5): Requirement: Web-ui tokens derive from the canonical brand token source, Scenario: Glass composite still passes, Scenario: Interactive targets meet the size floor, Scenario: Token drift fails the check, Scenario: Wordmark gradient meets AA

### Community 670 - "Requirement: Explicit failure and empty states"
Cohesion: 0.50
Nodes (4): Requirement: Explicit failure and empty states, Scenario: Controller unreachable is shown with retry, Scenario: Empty list never renders blank, Scenario: Not admitted directs to re-bootstrap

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

### Community 681 - "Design: M9-02 key vault (GitHub #84)"
Cohesion: 0.14
Nodes (12): Architect review (2026-12-11), D1. A SecretStore port with four backends; metadata stays in the store, D2. Metadata shape and fingerprint, D4. Connection-test seam (M9-03), D5. Export/import bundle, D6. Leak guard before awaiting-review, Decisions, Design: M9-02 key vault (GitHub #84) (+4 more)

### Community 682 - "2026-12-10-m5-03-tui/proposal.md"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why

### Community 683 - "Command table"
Cohesion: 0.12
Nodes (15): Before any controller (MANUAL §1), Changed statements (old → new), Command table, Controller running (MANUAL §2, README quick start, FIRST-10 §1), Fake-runner flow (FIRST-10 §4 steps 1–3, MANUAL §3), Link check, Method, Not run (quota) — model execution and catalogue refresh (+7 more)

### Community 684 - "playwright"
Cohesion: 0.12
Nodes (19): bin, devweft, dependencies, ink@8.0.0, react@19.3.1, engines, node, exports (+11 more)

### Community 685 - "companions/index.ts"
Cohesion: 0.10
Nodes (30): DesignEvidenceLink, DesignEvidenceLinkResult, DesignEvidenceRefusalCode, LinkDesignFileInput, ADR-0017, ADR-0025, ADR-0026, ADR-0021 (+22 more)

### Community 686 - "ADDED Requirements"
Cohesion: 0.07
Nodes (26): ADDED Requirements, MODIFIED Requirements, Requirement: Brand icon assets from the supplied logo, Requirement: Design-token system with checked contrast, Requirement: Glass chrome with solid fallbacks, Requirement: Motion respects reduced-motion, Requirement: One status-tone authority with guide symbols, Requirement: Premium shell chrome (+18 more)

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

### Community 693 - "createMcpServer"
Cohesion: 0.09
Nodes (21): clock, controller(), admit(), ADR-0027, now(), results, sha(), 0. Approval (+13 more)

### Community 694 - "Requirement: Approval scope gate"
Cohesion: 0.50
Nodes (4): Requirement: Approval scope gate, Scenario: Approval refused by admission, Scenario: Protected merge approval is unavailable in M1, Scenario: Scoped approval succeeds after confirmation prompt

### Community 695 - "professional-skills.ts"
Cohesion: 0.08
Nodes (30): CommandRunResult, ALLOWED_GIT_SUBCOMMANDS, ALLOWED_PROGRAMS, AttemptLog, CreateProfessionalSkillsExerciseInput, DEFAULT_PRO_SKILLS_LIMITS, GIT_FLAG_REFUSALS, GIT_IDENTITY_ARGS (+22 more)

### Community 696 - "Decisions"
Cohesion: 0.05
Nodes (33): Claim 1 — Blocker isolation (independent work proceeds), Claim 2 — Empty queue ⇒ reconciliation verdict, never false completion, Continuous-scheduling runtime evidence (2026-12-13), How the live run was produced, Reproduction, Unit tests covering the same behaviours, Verdict (narrow), What this does not show (+25 more)

### Community 697 - "Proposal"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, Why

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

### Community 708 - "packs/index.ts"
Cohesion: 0.11
Nodes (30): ADR-0028, ALLOWED_FIELDS, checkPackModelUse(), MAX_PACK_MANIFEST_BYTES, METADATA_ONLY_KINDS, PACK_HOOK_FIELDS, PACK_KINDS, PACK_LEVELS (+22 more)

### Community 709 - "Proposal: M10-02 EGM review step for the reviewer role (GitHub #93)"
Cohesion: 0.20
Nodes (9): Alternatives considered, Goal, Open questions, Out of scope, Owner approval required, Proposal: M10-02 EGM review step for the reviewer role (GitHub #93), Risks and mitigations, Traceability (+1 more)

### Community 710 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: Archived work kept out of the active list, Requirement: Focus mode, Requirement: Help lists the actual bindings, Requirement: Mission Control layouts per §08, Requirement: Status glyph, word, colour with ASCII fallback, Scenario: 120-wide shows tree plus inspector, 70-wide shows one tabbed pane, Scenario: Archived group renders last, separately (+7 more)

### Community 711 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.08
Nodes (25): MODIFIED Requirements, Requirement: Allowed state transitions, Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: Cancelled is terminal and never satisfies a dependency, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready (+17 more)

### Community 712 - "Decisions"
Cohesion: 0.09
Nodes (22): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs, Context (+14 more)

### Community 713 - "Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95)"
Cohesion: 0.29
Nodes (6): Out of Scope, Owner approval required, Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95), Traceability, What Changes, Why

### Community 714 - "Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)"
Cohesion: 0.29
Nodes (6): Out of Scope, Owner approval required, Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88), Traceability, What Changes, Why

### Community 715 - "2026-12-12-m12-review-workflow/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

### Community 716 - "evidence/index.ts"
Cohesion: 0.06
Nodes (41): Alternatives considered, D10. Fencing: record is attempt-scoped, verified by a live lease when present, D2. Kinds and textuality: closed union, three textual kinds, D5. Verification: `ok | tampered | missing`, never throws on mismatch, D6. Migrations 7 (placeholder) and 8, D7. Check results: validated constructor, optionally recorded, D9. Failure retention: nothing deletes evidence, Decisions (+33 more)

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
Cohesion: 0.29
Nodes (7): Requirement: Vault mutations never echo a secret, Scenario: Add sends the secret once and shows last-4 only, Scenario: Export requires the passphrase and shows the bundle, Scenario: Provider creation stores a key id, never the secret, Scenario: Remove requires confirmation before DELETE, Scenario: Unscoped session sees the vault read-only, Scenario: Verify sends the key command without a secret

### Community 721 - "Install record: user-local DevWeft review prefix"
Cohesion: 0.07
Nodes (28): 10. R-K04 reinstall (R-C01 + R-M06 fixes), 10. Stop state, 11. R-K05 reinstall (R-L03 toolchain folders, R-L04 worker git identity), 12. R-K06 reinstall (R-C02 task contract in the prompt), 13. R-K07 reinstall (R-H03 Overview on the brand guide, dark by default), 14. R-K08 reinstall (R-H04 architect panel, R-H05 Tasks table), 15. R-K09 reinstall (R-H06 Projects/Agents, R-I02 readable TUI, R-H07 review fixes), 16. R-K10 reinstall (R-I03 TUI live dashboard, R-H08 Overview workstream, R-H09 log paths) (+20 more)

### Community 722 - "Requirement: Approval UX with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approval UX with scope gate, Scenario: Scoped approval confirms then mutates, Scenario: Unscoped approval refused with envelope

### Community 723 - "Requirement: Responsive shell with bottom bar"
Cohesion: 0.33
Nodes (6): Requirement: Responsive shell with bottom bar, Scenario: Bottom-bar padding clears the bar edge at 390 px, Scenario: Bottom bar replaces sidebar on phones, Scenario: Sidebar collapses on desktop, Scenario: State-history timeline is reachable at 390 px, Scenario: State-history timeline is readable at 390 px

### Community 724 - "run-matrix.mjs"
Cohesion: 0.22
Nodes (14): api(), check(), cleanEnv(), cli(), failures, here, main(), mainTs (+6 more)

### Community 725 - "MODIFIED Requirements"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Every section page carries an area eyebrow, Requirement: Grouped navigation keeps every route reachable, Requirement: Responsive shell with bottom bar, Requirement: Shell matches the brand-guide Web UI mock, Scenario: Bottom bar replaces sidebar on phones, Scenario: Collapsed rail still labels sections (+6 more)

### Community 726 - "Requirement: Adaptive multi-pane layout"
Cohesion: 0.29
Nodes (7): Requirement: Adaptive multi-pane layout, Scenario: Exact terminal fit is preserved, Scenario: Medium terminal shows the focused pane, Scenario: Narrow terminal shows one pane, Scenario: Single pane at 100–119 cols, Scenario: T at wide width explains itself, Scenario: Wide terminal shows all panes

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

### Community 731 - "rn12-http-probe.mjs"
Cohesion: 0.08
Nodes (22): bad, BIN, canWrite, choose, home, HOME_SRC, kinput, ktab (+14 more)

### Community 733 - "Decisions"
Cohesion: 0.13
Nodes (14): Context, D1 — Routing without new dependencies, D2 — Design deal (taste software / developer-tool), D3 — Page map (parallelisable), D4 — Asset pipeline for real UI, D5 — Messaging spine (copy source of truth), D6 — Testing, D7 — Branching (+6 more)

### Community 734 - "Requirement: Learning aids appear on the web UI and the TUI"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Learning aids appear on the web UI and the TUI, Scenario: Learning off hides aids on both surfaces, Scenario: Non-model aids appear without a model on both surfaces, Scenario: Same labelled explanation on both surfaces

### Community 735 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: Demo content is fake and self-contained, Requirement: Deterministic offline demo-home seeding, Requirement: Refusal protects non-empty and live homes, Requirement: Seeded live work survives serve reconciliation, Requirement: Seeding writes only through public paths, Scenario: A seed run populates a fresh home, Scenario: Knowledge entries come from the real index (+7 more)

### Community 736 - "Requirement: Stream resume and connection state"
Cohesion: 0.50
Nodes (4): Requirement: Stream resume and connection state, Scenario: Delivered events mark the stream connected, Scenario: Resume after controller restart, Scenario: Unreachable controller is visible

### Community 737 - "Requirement: Count-only board states link to Tasks"
Cohesion: 0.50
Nodes (4): Requirement: Count-only board states link to Tasks, Scenario: Draft count links instead of claiming empty, Scenario: View in Tasks opens the matching state filter, Scenario: Zero count keeps the honest empty text

### Community 738 - "Requirement: Providers hub combines discovery and overlay with health and tests"
Cohesion: 0.40
Nodes (5): Requirement: Providers hub combines discovery and overlay with health and tests, Scenario: Hub empty and error states are contextual, Scenario: Hub rows carry health, needs-key and overlay badges, Scenario: Per-provider Test reports the server outcome, Scenario: Registered records render beside discovered rows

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

### Community 746 - "tui/lifecycle.test.ts"
Cohesion: 0.05
Nodes (34): Context, Decisions, Design: TUI task lifecycle keys (R-N08), Goals / Non-goals, Migration plan, Open questions, Risks / trade-offs, 1. Model: lifecycle matrix and confirmation state (+26 more)

### Community 748 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. First-10-minutes guide, 2. Screenshots and README, 3. Validation, Tasks, Workflow follow-up

### Community 749 - "Requirements"
Cohesion: 0.09
Nodes (22): Requirement: Architect-authored dispatch list, Requirement: Idle sessions release resources, Requirement: Instructions digest command is read-only, Requirement: Lease hold cancels in-flight handback, Requirement: Lease holder integrates through a checked git helper, Requirement: Native Codex allocation stays within the subscription, Requirement: One live session per dispatched task, Requirement: Past reset_ts does not overlay quota alone (+14 more)

### Community 750 - "IMPL-BROWSER-FF-WK — Firefox/WebKit adapter evidence (headless)"
Cohesion: 0.07
Nodes (24): Anti-RE vs reproducibility / debug / Playwright, BLA (qybaihe/bla) assessment for optional DevWeft SEA hardening, Dependencies / engines, Evidence inventory, Formats (26 claimed), Licence, Maintenance, Open-source transparency tradeoffs (+16 more)

### Community 751 - "ADDED Requirements"
Cohesion: 0.08
Nodes (23): ADDED Requirements, Requirement: Local-models route is read-only behind admission, Requirement: Paired devices revoke with confirmation, Requirement: Pairing code has a one-time lifecycle in the UI, Requirement: Settings Device shows sourced readings and worker recommendation, Requirement: Settings Local models recommends only fitting eligible models, Requirement: Settings Security shows remote-access state and policy, Scenario: Code removed on close (+15 more)

### Community 752 - "Tasks"
Cohesion: 0.06
Nodes (20): 1. Specification (this change), 2. Record model and seeds (future implementation change), 3. Estimates and preflight (future implementation change), 4. Refresh (future implementation change), 5. Verification (future implementation change), Blockers / unknowns, Completion note — IMPL c0e361cf (R-P04c, 2026-12-15), Decisions taken (design already settled in design.md D1–D8 — do not re-litigate) (+12 more)

### Community 753 - "Requirement: Command palette"
Cohesion: 0.40
Nodes (5): Requirement: Command palette, Scenario: One project hides switch-project, Scenario: Palette approve calls the approve route, Scenario: Palette refuses without scope, Scenario: Switch project picks a project

### Community 754 - "Requirement: Filter, search and help overlays"
Cohesion: 0.50
Nodes (4): Requirement: Filter, search and help overlays, Scenario: Filter narrows the current list, Scenario: Help overlay lists every binding, Scenario: q closes help instead of quitting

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
Cohesion: 0.50
Nodes (4): Requirement: Command palette, Scenario: Palette opens on shortcut and navigates, Scenario: Palette searches tasks client-side, Scenario: Slash opens the palette in search mode

### Community 765 - "run-clearance.mjs"
Cohesion: 0.09
Nodes (18): 1. Build (Node 26, no installs), 2. Reinstall — binary only, home preserved, 3. Restart serve on 127.0.0.1:44851, 4. Proofs, 4a. Unauthenticated 401, 4b. `devweft ui` bootstrap, 4c. 390px Settings clearance (Playwright headless, real clicks), Baseline (verified) (+10 more)

### Community 766 - "R-F01 — UX research: personas and journeys (MM-13)"
Cohesion: 0.14
Nodes (13): 2. Personas, 3. Primary journeys, 4. Pain → opportunity map (feeds R-G01 / MM-14 / MM-15), 5. What this means for the next specs (short version), 6. Non-claims — read before citing this pack, 7. Traceability, J1 — First 10 minutes (all personas; P1-critical), J2 — Review a worker result (P3-critical, P2-daily) (+5 more)

### Community 767 - "Requirement: Vault mutations never echo a secret"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Management controls are wired, named and confirmed, Requirement: Management views are keyboard operable at WCAG 2.2 AA, Requirement: Provider and agent create and edit happen in a modal dialog, Requirement: Provider and agent lists carry explicit states, Requirement: Provider dialogs never expose a secret, Requirement: Providers hub combines discovery and overlay with health and tests (+23 more)

### Community 769 - "Requirement: Roles and Recipes views are explicit, inert and accessible"
Cohesion: 0.67
Nodes (3): Requirement: Roles and Recipes views are explicit, inert and accessible, Scenario: Failure states are explicit with retry, Scenario: Malicious server text stays inert

### Community 770 - "Publishing the DevWeft website (free static hosts)"
Cohesion: 0.20
Nodes (8): Build locally (Linux, macOS, Windows), Cloudflare Pages (owner-operated), GitHub Pages (owner-operated), Hash routes (no rewrite rules needed), Notes, Publishing the DevWeft website (free static hosts), DevWeft website, Routes (hash)

### Community 771 - "Decisions"
Cohesion: 0.09
Nodes (21): Context, D1. Delta on `learning-paths`, all ADDED, D2. Competency is a record over evidence, capped without explain-back, D3. Explain-back is learner text first, model comment second and labelled, D4. Contribution attribution is per-artefact provenance, kept separate end-to-end, D5. Export is a local, reviewed, redacted bundle — blocked by default, D6. Sign-off is a separate, non-authoritative record, D7. Persistence and tamper handling reuse the evidence contract (+13 more)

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

### Community 781 - "GitRunner"
Cohesion: 0.06
Nodes (33): Context, D11. Events, D3. Store: migration 9 plus placeholders 7–8, D4. Admission: connect and scope changes need `local`, D5. Auth methods recorded by name only, D6. `checkPush` gate (order is normative), D7. Push mechanics and failure behaviour, D8. Repository settings are never changed (+25 more)

### Community 782 - "Requirement: CLI subcommands"
Cohesion: 0.14
Nodes (13): MODIFIED Requirements, Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: Interrupted replay degrades to counts without annotations, Scenario: No completion marker degrades to counts without annotations, Scenario: `providers test` runs the connection test, Scenario: `serve` starts the controller and API (+5 more)

### Community 783 - "probe-lifecycle.mjs"
Cohesion: 0.07
Nodes (24): Method note, R-N10 API-to-UI coverage (2026-12-14), R-N gap list — all now covered, Routes with no web UI caller (deliberate — all channels covered elsewhere), False positives carried over from R-N06 (re-confirmed, do not fix), New defects found in wave-2 screens (R-N10), R-N10 Web UI re-audit after wave 2 — defects (2026-12-14), Sweep totals (raw, before dedupe/disproof) (+16 more)

### Community 784 - "Requirement: Learning labels in existing TUI panes"
Cohesion: 0.50
Nodes (4): Requirement: Learning labels in existing TUI panes, Scenario: Explanation line in task detail, Scenario: Git and checklist aids in context, Scenario: Learning off omits TUI learning lines

### Community 785 - "2026-12-14-webui-guide-pages-a/specs/web-ui/spec.md"
Cohesion: 0.14
Nodes (13): ADDED Requirements, MODIFIED Requirements, REMOVED Requirements, Requirement: Providers and Setup share the control-center components, Requirement: Tasks legend and review-versus-verified honesty, Requirement: Tasks state column and review-versus-verified honesty, Requirement: Work, provider and activity pages use the guide's table language, Scenario: Approvals table (+5 more)

### Community 786 - "DevWeft — project status"
Cohesion: 0.25
Nodes (8): TestExecutionHandle, 2026-12-18 production-pilot checkpoint, DevWeft — project status, Known limitations, Parked for the owner (needs a decision, download, account or settings change), Planning sequence, Point 3 detailed functional specifications (complete), Repository rules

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

### Community 795 - "weak-topics.ts"
Cohesion: 0.08
Nodes (31): BELOW_DEMONSTRATED, CHAPTER_STATE_SET, copyCadence(), copyGlobal(), createJsonFileRevisionScheduleStore(), readAll(), writeAll(), DueRevisionPrompt (+23 more)

### Community 796 - "Requirement: New task flow with templates"
Cohesion: 0.50
Nodes (4): Requirement: New task flow with templates, Scenario: Create refusal keeps the draft edits, Scenario: Successful create closes and lists the draft, Scenario: Template pick pre-fills the form

### Community 797 - "src/companions.ts"
Cohesion: 0.11
Nodes (29): COMPANION_MCP_NOTE, COMPANION_NAMES, companionCapabilities(), CompanionCatalogueRow, companionCostLine(), CompanionDetectionView, companionEvidenceText(), CompanionEvidenceView (+21 more)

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

### Community 809 - "ADDED Requirements"
Cohesion: 0.06
Nodes (30): ADDED Requirements, Requirement: AI claims and AI code verify only on evidence, never on confidence, Requirement: Arena and AI lessons never spend, publish or require accounts, Requirement: Arena reports one sample honestly; unknown metrics stay unknown, Requirement: Delegation is taught as a constrained task, never a bare instruction, Requirement: Learning content and mentor output are data; injection cannot escalate, Requirement: Model Arena runs one pinned bounded task identically on eligible models, Requirement: Model choice explains eligibility from the catalogue, free-only (+22 more)

### Community 810 - "Tasks: M7-02 plugin intake core (part A)"
Cohesion: 0.33
Nodes (5): 1. Specification, 3. Checks, 4. Follow-up (NOT this task), 5. Integration, Tasks: M7-02 plugin intake core (part A)

### Community 811 - "architecture-lab.ts"
Cohesion: 0.06
Nodes (30): ASSUMPTION_KEYS, COMPONENT_KEYS, CONNECTOR_KEYS, CONSTRAINT_KEYS, CONSTRAINT_KIND_SET, COST_CLASS_SET, DECISION_KEYS, DOCUMENT_KEYS (+22 more)

### Community 812 - "rn12-audit-replay2.mjs"
Cohesion: 0.13
Nodes (22): AREA_TABS, auditView(), BIN, clickByIndex(), closeOverlays(), CONFIRMISH, DESTRUCTIVE, dismissDialog() (+14 more)

### Community 813 - "Decisions"
Cohesion: 0.15
Nodes (12): Anti-flap hold time (Config), Context, Decisions, Design, Goals / Non-Goals, Handover sequence, Leadership lease storage and fencing, Open Questions (+4 more)

### Community 815 - "imports.ts"
Cohesion: 0.08
Nodes (20): createLearningImports(), eligibilityContext(), frameImportedNoteForModel(), IMPORT_NOT_INSTRUCTIONS, IMPORT_TRUST_LABEL, LearningImportLabels, LearningImportOutcome, LearningImports (+12 more)

### Community 816 - "R-J01 Website redesign — worker progress"
Cohesion: 0.15
Nodes (12): Architect correction pass (2026-12-13), Files allowed, Implementation plan, NOT to edit, Notes, R-J01 Website redesign — worker progress, Scope (from task), Slice 2 (2026-12-13) (+4 more)

### Community 817 - "Requirement: Premium shell chrome"
Cohesion: 0.50
Nodes (4): Requirement: Premium shell chrome, Scenario: Brand lockup in the top bar, Scenario: Connection pill reflects controller reachability, Scenario: Skeleton keeps the live summary

### Community 818 - "ADDED Requirements"
Cohesion: 0.09
Nodes (21): ADDED Requirements, Requirement: GitHub connect without tokens (DW-014; ADR-028), Requirement: Onboarding choices (DW-015; ADR-017, ADR-018), Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019), Requirement: Push task branches with preview (DW-014; ADR-028), Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028), Requirement: Remove project with typed confirmation (DW-004; ADR-017), Scenario: Analyse reports sync counts (+13 more)

### Community 819 - "Requirement: about licences without Ink"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: about licences without Ink, Scenario: Real package about licences still works, Scenario: Scratch package about licences exits 0, Spec Delta

### Community 820 - "Requirement: Ink loads only for full-screen TUI"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Ink loads only for full-screen TUI, Scenario: Full-screen TUI still loads Ink when available, Scenario: Non-TUI CLI entry does not need react, Spec Delta

### Community 821 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Package scaffold, 2. Brand assets and landing, 3. SEA fence, ADR, docs, 4. Validate, Tasks

### Community 822 - "invalid-host-metadata/pack.json"
Cohesion: 0.06
Nodes (30): compatibility, core, learningRuntime, conflicts, dependencies, digest, entrypoint, estimatedMinutes (+22 more)

### Community 823 - "ADDED Requirements"
Cohesion: 0.07
Nodes (29): ADDED Requirements, Requirement: Bangla and English first, glossary keeps original terms, Requirement: Knowledge exports as local redacted Markdown, Requirement: Knowledge is editable, deletable and retrievable offline, Requirement: Low-bandwidth text path stays complete offline, Requirement: Milestones derive from evidence with labelled origins, Requirement: Personal knowledge entries are learner-owned with provenance, Requirement: Spaced revision is optional, local and coercion-free (+21 more)

### Community 824 - "Proposal: Product continuous scheduling and empty-queue reconciliation"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: Product continuous scheduling and empty-queue reconciliation, Traceability (+2 more)

### Community 825 - "mermaid-rendering-2026-12-15/capture.mjs"
Cohesion: 0.17
Nodes (12): capture(), consoleMsgs, DIAGRAM, env, home, OUT, REPO, repoDir (+4 more)

### Community 826 - "Decisions"
Cohesion: 0.13
Nodes (14): F-10 — **FYI / no defect:** path traversal on project roots and UI serving, D1: One asset key per file, enumerated at build time, D3: Per-request `getAsset`, no eager load, no caching layer, D4: Rejected — `useVfs` virtual filesystem, D5: Rejected — extract embedded assets to a temporary dist at startup, D6: The SEA build produces the web assets itself (transparent build-time step), Decisions, Design: SEA embeds web UI assets so packaged `GET /` serves the SPA (+6 more)

### Community 827 - "MODIFIED Requirements"
Cohesion: 0.15
Nodes (13): MODIFIED Requirements, Requirement: Dashboard feature detection, Requirement: Machine and runs status panels, Requirement: Provider strip and events ticker, Requirement: Task detail view, Requirement: Themes and no-colour rendering, Scenario: Dashboard 404 falls back to fixtures, Scenario: Machine and runs boxes (+5 more)

### Community 828 - "ADDED Requirements"
Cohesion: 0.07
Nodes (29): ADDED Requirements, Requirement: Comprehension follows Predict–Run–Investigate–Modify–Make, Requirement: Comprehension works on a copy of the learner's code, Requirement: CS fundamentals are embedded in project work, Requirement: Every scale activity is checked only at the sandbox floor, Requirement: Evidence, assistance and assessment rules hold at every scale, Requirement: Professional skills use scratch workspaces and validated commands, Requirement: Three scales compose over one primitive set (+21 more)

### Community 829 - "Evidence: SEA reinstall + embedded UI proof on Ubuntu (isolated install)"
Cohesion: 0.18
Nodes (11): 1. Environment and build (Node 26), 2. Isolated install (binary alone), 3. Installed CLI without a controller, 4.1 `setup` (non-interactive, controller running), 4. Controller from the installed binary + client commands, 5. Packaged UI from the binary alone (acceptance core), 6. Stop, restart, persistence; real data untouched; stopped state, 7. Result (+3 more)

### Community 830 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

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

### Community 835 - "runLifecycleCommand"
Cohesion: 0.09
Nodes (27): Context, Goals / Non-Goals, Open Questions, Tests, TUI design, Capabilities, Impact, Out of scope (+19 more)

### Community 836 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.40
Nodes (5): Requirement: Checkout cloning never exposes main, Scenario: Clone commit leaves main untouched, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts, Scenario: Main refs and tree are never mounted

### Community 837 - "createFailureAcademy"
Cohesion: 0.20
Nodes (30): createFailureAcademy(), assess(), claimRecovery(), exportEvidence(), injectFault(), lookup(), missingEvidenceOf(), readLabFile() (+22 more)

### Community 838 - "Requirement: Windows offers L0 only, labelled reduced isolation"
Cohesion: 0.40
Nodes (5): Requirement: Windows offers L0 only, labelled reduced isolation, Scenario: Native Windows reports reduced isolation, Scenario: Unsupported Windows version is refused, Scenario: Windows L2 is unavailable, Scenario: WSL2 opt-in restores L1

### Community 839 - "DevWeft marketing site — design contract"
Cohesion: 0.17
Nodes (11): Anti-slop checklist (gate before finish), Brand and colour, DevWeft marketing site — design contract, Layout deal, Messaging spine (only these claims), Motion, Routes (hash), Shape and controls (+3 more)

### Community 840 - "HowItWorks.tsx"
Cohesion: 0.13
Nodes (18): BOX, edgePath(), FLOW_EDGES, GraphNode, NodeId, NODES, OrchestrationGraph(), handleKeyDown() (+10 more)

### Community 841 - "Shell.tsx"
Cohesion: 0.16
Nodes (19): BrandIcon(), Wordmark(), Footer(), FooterProps, Nav(), NavProps, Shell(), ShellProps (+11 more)

### Community 842 - "tuiActionForKey"
Cohesion: 0.03
Nodes (76): Architect review note (2026-12-13), Artifacts, Installed-SEA acceptance rerun (R-L02) — human-style E2E on the reinstalled review build, Observations (not defects), Reproduce (summary), Stop state, TUI cursor regression — detail (T2), Verdict matrix (+68 more)

### Community 843 - "cli/accounts.test.ts"
Cohesion: 0.07
Nodes (20): body(), fails, projBtns, res, uiUrl, AccountApiClient, Captured, fakeIo() (+12 more)

### Community 844 - "Expected results — pass/fail criteria + #29 attachments (prep template)"
Cohesion: 0.20
Nodes (10): A. Gates (attach all four + licence outputs to #29), Attachment bundle checklist for #29 (copy into the issue comment), B. Scenario 8 — branch fence (OA-11 → #29), C. Scenario 9 — restart reconciliation (OA-11 → #29), D. Scenario 10 — real task, bounded validation (OA-11 → #29), E. First real `checkPush` push (→ #29), Expected results — pass/fail criteria + #29 attachments (prep template), F. Packaged TUI (→ #29) (+2 more)

### Community 845 - "Requirement: doctor reports available levels with reasons"
Cohesion: 0.50
Nodes (4): Requirement: doctor reports available levels with reasons, Scenario: doctor lists levels and reasons, Scenario: doctor reports the tier and level reached, Scenario: Unsupported platform is refused by doctor

### Community 846 - "Requirement: Design-token system with checked contrast"
Cohesion: 0.09
Nodes (21): ADDED Requirements, MODIFIED Requirements, Requirement: Area tabs use the tab pattern, Requirement: Design-token system with checked contrast, Requirement: Focus is retained across dialogs and view switches, Requirement: Responsive shell with bottom bar, Requirement: Stale GETs are aborted and de-duplicated, Scenario: Arrow keys move between area tabs (+13 more)

### Community 847 - "Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only"
Cohesion: 0.40
Nodes (5): Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only, Scenario: Agent installed under home starts at L1, Scenario: Agent writable set is the declared folders only, Scenario: L2 never exposes agent folders, Scenario: MCP binary under /tmp binds read-only after the mask (F1)

### Community 848 - "Requirement: L2 runs on Linux sealed by bubblewrap"
Cohesion: 0.50
Nodes (4): Requirement: L2 runs on Linux sealed by bubblewrap, Scenario: L2 Linux home is hidden, Scenario: L2 Linux loopback is blocked, Scenario: L2 Linux workspace write is refused

### Community 849 - "SEA upgrade + rollback — evidence (isolated install)"
Cohesion: 0.17
Nodes (11): 1. Build A (foundation, pristine) — Node 26, 2. Fresh isolated install of A (bin + home), 3. Phase A serve (port 44861) — seed data, 4. Build B (detectable marker) — then sources restored pristine, 5. Upgrade in place A → B (home preserved) — serve proved, 6. Rollback B → A (home preserved) — version + serve proved again, 7. Artefact inventory (left in place, stopped), 8. Result matrix (+3 more)

### Community 850 - "ServeHandler"
Cohesion: 0.03
Nodes (87): DetailedRange paraphrase, FeatureRange paraphrase (lines 1-33), Findings, Stage 6: Comprehension Test, MCP tool (mcp/index.ts), Ownership: one controller-owned index, 1. Controller ownership (serve), Tasks: M3-05 — Skill registry (#48) (+79 more)

### Community 851 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 852 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 853 - "agent-log.ts"
Cohesion: 0.21
Nodes (9): 1. Live log, 2. Task rows, 3. Guide layout, AgentLogLine, clean(), formatAgentLogLine(), obj(), TARGET_KEYS (+1 more)

### Community 854 - "Requirement: Views cover control surface"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: Views cover control surface, Scenario: Dashboard route fixture is not a section placeholder, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data, Scenario: Placeholder section renders contract fixture, Scenario: Setup wizard and providers hub load their data, Scenario: Tasks for a selected project still loads (+2 more)

### Community 855 - "Proposal: Correct the repository-build install-free test claim"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: Correct the repository-build install-free test claim, Traceability (+2 more)

### Community 856 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 857 - "learn-m9.test.ts"
Cohesion: 0.16
Nodes (26): advanceApartmentStage(), APARTMENT_CHAT, APARTMENT_CHECKS, APARTMENT_DEMO_LABEL, APARTMENT_MVP_OPTIONS, APARTMENT_PROBLEMS, APARTMENT_STAGES, ApartmentCheck (+18 more)

### Community 858 - "Requirement: Navigation, search, palette, help, quit"
Cohesion: 0.06
Nodes (34): Purpose, Requirement: Every footer key has a scenario, Requirement: Filter key f, Requirement: Navigation, search, palette, help, quit, Requirement: One meaning per key per view (new keymap), Requirement: Pane cycling with Tab, Requirement: View switching keys, Requirement: View switching keys 1–7 (+26 more)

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

### Community 868 - "local-models-view.tsx"
Cohesion: 0.16
Nodes (19): finiteNumberOrNull(), fitWord(), formatInt(), isRecommended(), isRecord(), LOCAL_MODELS_INSTALL_HOW, LOCAL_MODELS_INSTALL_NOTE, LOCAL_MODELS_NONE_FOUND (+11 more)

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
Cohesion: 0.13
Nodes (21): checkRegistry, collectWarnings(), defaultNetworkProbe(), destinationCounts, isWsl2MountPath(), mountsTextHasNetworkFs(), NETWORK_FSTYPES, runDoctor() (+13 more)

### Community 875 - "ADDED Requirements"
Cohesion: 0.07
Nodes (28): ADDED Requirements, Requirement: Assessment records survive restart and stay local, Requirement: Contribution attribution separates learner, AI and tool work, Requirement: Explain-back judges understanding in the learner's words, Requirement: Portfolio export is local, selected and redacted, Requirement: Portfolio never uploads and GitHub stays optional, Requirement: Product evidence never proves competency alone, Requirement: Rubric levels are evidence-linked, never numeric (+20 more)

### Community 876 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.20
Nodes (9): MODIFIED Requirements, repository-build Specification Delta, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Scenario: CI smoke-tests the SEA and uploads nothing, Scenario: CI starts the packaged executable and stops only its child, Scenario: Packaged executable starts serve in a disposable home, Scenario: Packaged startup failure fails the smoke, Scenario: SEA builds and its smoke test passes (+1 more)

### Community 877 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of Scope, Owner Approval Required, Proposal, Traceability, What Changes (+1 more)

### Community 878 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 879 - "scanBranchDiff"
Cohesion: 0.05
Nodes (55): Alternatives considered, Context and evidence, Decision: one shared hardened helper in `checkout/`, Design: host-git-hardening (R-M03, #114), Not covered (explicit), Open questions, Platform differences (ADR-023), Wiring (+47 more)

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

### Community 887 - "invalid-hook-field/pack.json"
Cohesion: 0.07
Nodes (28): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+20 more)

### Community 888 - "modules/ProductTour.tsx"
Cohesion: 0.10
Nodes (34): PRODUCT_ASSETS, ProductAssetKey, SeeItWork(), clampTourIndex(), MediaStatus, nextTourChapter(), prevTourChapter(), TOUR_CHAPTERS (+26 more)

### Community 889 - "invalid-unknown-field/pack.json"
Cohesion: 0.07
Nodes (28): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+20 more)

### Community 890 - "IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app"
Cohesion: 0.22
Nodes (9): Commands (exact, reproducible in this worktree), Environment, Evidence artifacts, Files (all under this directory; no product code touched), Honest limitations, IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app, Target (packaged app, pre-existing instance — untouched lifecycle), Verdict (+1 more)

### Community 891 - "invalid-unknown-permission/pack.json"
Cohesion: 0.07
Nodes (28): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+20 more)

### Community 892 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, MODIFIED Requirements, Requirement: Live log lines are readable, Requirement: Mission-control tree and detail semantics, Requirement: Task list rows are one line, Scenario: Error event is toned, Scenario: Long title truncates, Scenario: Needs-you lane floats to the top (+3 more)

### Community 893 - "Requirements"
Cohesion: 0.11
Nodes (18): Purpose, Requirement: Views Agents and Providers, Requirement: Views Overview and Tasks, Requirement: Views Review and Activity, Requirement: Views Setup and Settings, Requirements, Scenario: Activity search, Scenario: Agents list fields (+10 more)

### Community 894 - "R-J01 website-brand-redesign — evidence note"
Cohesion: 0.22
Nodes (8): Architect review corrections (2026-12-13, second pass), Assets needing owner replacement, Checks (exact results, this run), Decisions flagged for architect review, Motion evidence, R-J01 website-brand-redesign — evidence note, Screenshots, What changed (pages + narrative)

### Community 895 - "ADDED Requirements"
Cohesion: 0.07
Nodes (27): ADDED Requirements, Purpose, Requirement: Honest derivative logo assets, Requirement: No font CDN and no new dependency by adoption, Requirement: One canonical shared token source, Requirement: Original logo PNG stays untouched, Requirement: Semantic status colours are one shared mapping, Requirement: Supplied brand palette is adopted verbatim (+19 more)

### Community 896 - "Design"
Cohesion: 0.22
Nodes (8): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Platform differences, Risks / Trade-offs

### Community 897 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.22
Nodes (8): MODIFIED Requirements, Requirement: Landing claims stay accurate and scoped, Scenario: CTA points at in-repo guidance, Scenario: CTAs resolve from a dist-only hosted build, Scenario: Relative or non-repo CTA hrefs are rejected, Scenario: Secondary CTA points at in-repo guidance, Scenario: Vision-aligned supporting copy, Spec Delta

### Community 898 - "ADDED Requirements"
Cohesion: 0.07
Nodes (27): ADDED Requirements, Requirement: Chapters advance only on the learner's evidence, Requirement: Flagship mission is "A Better Place to Live", Requirement: Local completion never needs hosting or accounts, Requirement: Missions are versioned packs with registered checks, Requirement: Missions work offline and under exhausted quota, Requirement: Presets change presentation only, Requirement: Progress is local and private (+19 more)

### Community 899 - "Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump"
Cohesion: 0.22
Nodes (8): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump, Traceability, What Changes, Why

### Community 900 - "MODIFIED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard with fixtures and live detection, Requirement: Motion respects reduced-motion, Requirement: Overview shows the project workstream, Scenario: Fixture banner while the route is absent, Scenario: Live data replaces fixtures without the banner, Scenario: Navigation animation stays within budget (+3 more)

### Community 901 - "appendEvents"
Cohesion: 0.09
Nodes (20): Cleanup, New / residual findings, R-K21: installed E2E re-run of R-K20 findings (F1–F8) — 2026-12-15, Results (per finding), 10. TUI connected state (item 6), Design, Capabilities, Impact (+12 more)

### Community 902 - "Design"
Cohesion: 0.22
Nodes (8): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Platform notes, Risks / Trade-offs

### Community 903 - "Tasks"
Cohesion: 0.22
Nodes (8): 1. Design contract and foundation shell, 2. Home and what-it-is, 3. How it works and audiences (parallel-safe after §1), 4. Architecture, providers, platforms (parallel-safe after §1), 5. Open source and get-started (parallel-safe after §1), 6. Integration tests, build, docs status, Tasks, Workflow follow-up

### Community 904 - "Requirement: Paths never escape the project root"
Cohesion: 0.07
Nodes (27): ADDED Requirements, project-files Specification, Purpose, Requirement: Entries carry git status and touching task links, Requirement: Open in editor goes through the controller, Requirement: Paths never escape the project root, Requirement: Preview is text-only, capped, and never shows a secret, Requirement: Project files are listed read-only and bounded (+19 more)

### Community 905 - "Requirements"
Cohesion: 0.07
Nodes (27): brand-design-system Specification, Purpose, Requirement: Honest derivative logo assets, Requirement: No font CDN and no new dependency by adoption, Requirement: One canonical shared token source, Requirement: Original logo PNG stays untouched, Requirement: Semantic status colours are one shared mapping, Requirement: Supplied brand palette is adopted verbatim (+19 more)

### Community 906 - "website/src/theme.ts"
Cohesion: 0.20
Nodes (13): App(), rootEl, applyTheme(), initialTheme(), nextTheme(), osPrefersLight(), readStored(), resolveInitialTheme() (+5 more)

### Community 907 - "ArchitectureDiagram.tsx"
Cohesion: 0.31
Nodes (7): ArchitectureDiagram(), ArchStep, nodeClass(), StepId, STEPS, Architecture(), ADR-0017

### Community 908 - "3. Findings (severity-ranked)"
Cohesion: 0.13
Nodes (15): 1. Method and sources, 2. Installed prefix — factual state (2026-12-13, sudo-less inspection), 3. Findings (severity-ranked), 4. Trust-boundary map (summary), 5. Remediation roadmap (mapped to MASTER / OWNER-ACTIONS), 6. Gaps, unknowns and honest limits, 7. Verdict, Baseline security review — installed review prefix + source trust boundaries (+7 more)

### Community 909 - "learning/learning.ts"
Cohesion: 0.03
Nodes (60): Context, Decisions, Design, Goals / Non-Goals, Open questions, Risks / Trade-offs, ChecklistStep, DebugChecklist (+52 more)

### Community 910 - "Requirements"
Cohesion: 0.07
Nodes (28): Requirement: Career rehearsal uses the learner's own project evidence, Requirement: Changed criteria re-verify their evidence, Requirement: Educator workspace authors data-only curricula on existing packs, Requirement: Flagship mission is "A Better Place to Live", Requirement: Mentor and personas advise; only the controller acts, Requirement: Missions work offline and under exhausted quota, Requirement: Playground assistance and offline rules compose unchanged, Requirement: Progress is local and private (+20 more)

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

### Community 915 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.11
Nodes (17): MODIFIED Requirements, Requirement: Overlay writes reuse the loader rules atomically, Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Confirmed write stores the entry owner-only and the controller reloads it, Scenario: Entry without review evidence is refused, Scenario: File edit plus restart takes effect without a manual store edit (F2), Scenario: Gateway route needs M2 route evidence, Scenario: Malformed entry is refused without touching the file (+9 more)

### Community 916 - "roots.ts"
Cohesion: 0.48
Nodes (6): envValue(), nonEmpty(), resolvePaths(), SUBDIRS, ADR-0032, underHome()

### Community 917 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Open questions, Platform notes, Risks / Trade-offs

### Community 918 - "Tasks — website-depth-pass (M16 / #110)"
Cohesion: 0.25
Nodes (7): 1. Assets + DESIGN contract, 2. Live fragments + TUI stage (Home / How), 3. Page craft + moments, 4. Tests + validate, Parallelisation, Tasks — website-depth-pass (M16 / #110), Worker skills (every IMPL task)

### Community 919 - "Requirement: Paths never escape the project root"
Cohesion: 0.07
Nodes (27): project-files Specification, Purpose, Requirement: Entries carry git status and touching task links, Requirement: Open in editor goes through the controller, Requirement: Paths never escape the project root, Requirement: Preview is text-only, capped, and never shows a secret, Requirement: Project files are listed read-only and bounded, Requirements (+19 more)

### Community 920 - "probes.ts"
Cohesion: 0.11
Nodes (23): DESIGN_COMPANIONS, DesignCompanion, entryFor(), ADR-0021, ADR-0028, ADR-0035, httpGetLoopback(), isLoopbackUrl() (+15 more)

### Community 921 - "Requirement: Deterministic watchdog suite is a named CI gate"
Cohesion: 0.25
Nodes (7): ci-gates Specification, Purpose, Requirement: Deterministic watchdog suite is a named CI gate, Requirements, Scenario: Suite stays deterministic and token-free, Scenario: Watchdog suite passes in CI, Scenario: Workflow hygiene is preserved

### Community 922 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.25
Nodes (8): Requirement: Landing claims stay accurate and scoped, Scenario: CTA points at in-repo guidance, Scenario: CTAs resolve from a dist-only hosted build, Scenario: Explainer routes stay vision-scoped, Scenario: Product imagery is labelled by capture origin, Scenario: Relative or non-repo CTA hrefs are rejected, Scenario: Secondary CTA points at in-repo guidance, Scenario: Vision-aligned supporting copy

### Community 923 - "ADR-040: Architect lease file with deterministic failover and handback"
Cohesion: 0.29
Nodes (7): ADR-040: Architect lease file with deterministic failover and handback, Consequences, Context, Decision, Native Grok tertiary cutover (2026-12-12), Ordered recovery amendment, Reversal

### Community 924 - "ADDED Requirements"
Cohesion: 0.11
Nodes (17): ADDED Requirements, MODIFIED Requirements, Requirement: Help lists the actual bindings, Requirement: Key strip and help show only valid actions, Requirement: Lifecycle actions confirm before sending, Requirement: Lifecycle command refusals render verbatim, Requirement: TUI lifecycle keys act on the selected task, Scenario: 409 refusal shown (+9 more)

### Community 925 - "Settled decisions"
Cohesion: 0.13
Nodes (14): Agent skill paths (spec: Agent paths unverified until tested), API & CLI (ADR-017/018), Copy rules (pinned storage and activation), Design: M3-05 — Skill registry (#48), Open questions settled, Per-task activation (spec: Per-task activation, Activation refuses…), Platform differences (ADR-023), Promotion (spec: Registry promotes only after approval) (+6 more)

### Community 926 - "invalid-data-pack-shell/pack.json"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 927 - "invalid-dependency-url/pack.json"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 928 - "invalid-escaping-entrypoint/pack.json"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 929 - "Decisions"
Cohesion: 0.05
Nodes (35): D1 — The `overview` view-model rides `GET /v1/dashboard` as one additive field, D3 — Files listing: git-aware, bounded, root-confined, D4 — Preview: membership-checked, open-once, raw-text scanned, D5 — File → task/Change links: branches + integration records, diffs cached by head SHA, D6 — "Open in editor" is a controller endpoint over a configured argv, D7 — Both surfaces render the shared model; derivations retire, Decisions, Design: project files, Overview KPIs and the unified model (+27 more)

### Community 930 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.18
Nodes (11): Requirement: Scheduler tick leasing and expiry, Scenario: Changed reasons and re-blocking emit fresh events, Scenario: Eligible candidate is leased, Scenario: Global cap reached in another project, Scenario: Leased expiry before start returns to ready, Scenario: No eligible candidate leaves the task ready with reasons recorded, Scenario: Per-project cap limits only its project, Scenario: Repeated ticks with unchanged reasons emit one event (+3 more)

### Community 931 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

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

### Community 936 - "invalid-future-schema/pack.json"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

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

### Community 946 - "Design: Provider catalogue, model eligibility and accounts"
Cohesion: 0.14
Nodes (13): Accounts (`provider-accounts`, ADR-021, ADR-015), Catalogue layer (`provider-catalogue`, ADR-021), Data model (columns and keys), Design: Provider catalogue, model eligibility and accounts, Eligibility contract (`provider-eligibility`, ADR-021), Explicit approval before upstream verification (ADR-021), Gateway (`provider-accounts`, ADR-015), Open questions (conflicts / design uncertainties) (+5 more)

### Community 947 - "ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product"
Cohesion: 0.33
Nodes (6): ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product, Alternatives considered, Consequences, Context, Decision, Reversal

### Community 948 - "localmodels/index.ts"
Cohesion: 0.18
Nodes (14): buildLocalCandidate(), entryOf(), finiteNumber(), LocalModelCandidateInput, LocalModelDownloadOffer, nonEmptyString(), baseRow, ToolSupport (+6 more)

### Community 949 - "invalid-host-excluded-core/pack.json"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 950 - "invalid-malformed-core-range/pack.json"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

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

### Community 957 - "invalid-non-semver-version/pack.json"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 958 - "SteeringChat.tsx"
Cohesion: 0.13
Nodes (19): Professionals(), ChatMessage, ChatRole, FULL_LENGTH, MESSAGES, prefersReducedMotion(), SteeringChat(), ADR-0021 (+11 more)

### Community 960 - "OpenDesign proof of concept (OA-28, R-P01 task 1.4)"
Cohesion: 0.33
Nodes (6): Cleanup, Conclusion, Consequences for `design-companions`, OpenDesign proof of concept (OA-28, R-P01 task 1.4), Results, What was tested

### Community 961 - "R-K16 rerun after R-H14 (2026-12-14)"
Cohesion: 0.20
Nodes (9): Environment, Files, Findings, Not covered, Processes, R1 (mid-run note): PASS (second task, r2), r1 side observation (note posted after completion), R2 (late note, deferral path): NOT RUN (+1 more)

### Community 962 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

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
Cohesion: 0.29
Nodes (7): Requirement: Overview metrics come only from real counts, Scenario: Absent state renders unknown, Scenario: KPI tile drills into its list, Scenario: KPI tiles render the shared view-model verbatim, Scenario: Metric drills into Tasks, Scenario: Missing state beside real counts is zero, Scenario: No fabricated trend

### Community 978 - "invalid-unknown-kind/pack.json"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 979 - "Requirement: Unsupported platforms report every level unavailable"
Cohesion: 0.40
Nodes (5): Requirement: Unsupported platforms report every level unavailable, Scenario: Doctor names the tier and level reached, Scenario: Doctor refuses an unsupported platform, Scenario: Unsupported macOS version reports every level unavailable, Scenario: Unsupported Windows version reports every level unavailable

### Community 980 - "rn12-audit-replay.mjs"
Cohesion: 0.15
Nodes (14): AREAS, BIN, closeOverlays(), dismissDialog(), home, HOME_SRC, log, nthVisible() (+6 more)

### Community 981 - "Brand asset integrity (R-G01, OpenSpec `brand-design-system`)"
Cohesion: 0.50
Nodes (3): Brand asset integrity (R-G01, OpenSpec `brand-design-system`), Font decision (Geist) — local check + licence evidence, Original logo PNG — record before any asset work (task 1.1)

### Community 982 - "ADDED Requirements"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Requirement: Checked-out ai/integration refuses integration, Requirement: Conflicting integration changes nothing, Requirement: Integration merges the task branch into ai/integration, Requirement: Integration never touches the user's working tree, Requirement: Integration reads the task tip from its checkout, Requirement: Integration records the merge commit, Scenario: Clean checked-out ai/integration refuses (+8 more)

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

### Community 1001 - "ADDED Requirements"
Cohesion: 0.12
Nodes (16): ADDED Requirements, MODIFIED Requirements, Requirement: Architect-authored dispatch list, Requirement: Idle sessions release resources, Requirement: Resource-gated automatic launch, Requirement: Worker cleanup requires completion evidence, Requirement: Worker continuation without the architect, Scenario: Architect sessions are never stopped (+8 more)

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

### Community 1008 - "markdown-view.ts"
Cohesion: 0.24
Nodes (10): Context, Review corrections (R-N16 opus review, 2026-12-14), MermaidDiagram(), mountDiagramSvg(), ADR-0019, applyDeclarations(), DiagramRenderResult, DiagramSourceView (+2 more)

### Community 1009 - "valid-mission/pack.json"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 1010 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, Why

### Community 1011 - "invalid-missing-schema-version/pack.json"
Cohesion: 0.07
Nodes (26): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+18 more)

### Community 1012 - "Requirements"
Cohesion: 0.20
Nodes (9): controller Specification, Purpose, Requirement: Protected-approval refusal records from/to, Requirement: Retries carry every owner note, Requirement: Worker pulls owner notes through task.notes, Requirements, Scenario: Other task's notes unreachable, Scenario: Protected approval refused with endpoints recorded (+1 more)

### Community 1013 - "valid-course/pack.json"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

### Community 1014 - "valid-path/pack.json"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

### Community 1015 - "ADDED Requirements"
Cohesion: 0.08
Nodes (25): ADDED Requirements, Requirement: Career output never fabricates credentials or guarantees, Requirement: Career paths compose over shared packs without deleting progress, Requirement: Career rehearsal uses the learner's own project evidence, Requirement: Client changes and defects stay inside the simulation, Requirement: Founder path builds an evidence-backed business case, Requirement: Specialist tools follow OA-33 groups, never silently installed, Requirement: Specialist tracks are reviewed reference activities (+17 more)

### Community 1016 - "cli/companions.test.ts"
Cohesion: 0.12
Nodes (18): Resp, SeamOpts, ADR-0017, ADR-0018, ADR-0021, ADR-0028, withServer(), detectionFor() (+10 more)

### Community 1017 - "How tasks, projects and OpenSpec work in DevWeft"
Cohesion: 0.20
Nodes (9): 1. Your project is a folder you already own, 2. An OpenSpec "change" is one planned piece of work, 3. The task lifecycle, 4. Creating a task, 5. Keeping the checklist and the work in sync, 6. One model, two screens, FAQ, Glossary (+1 more)

### Community 1018 - "launch.ts"
Cohesion: 0.14
Nodes (20): 1. Register and licences, 2. Catalogue and probes, 3. Launch, MCP and evidence, companionRouteClassFor(), companionsCheckDispatch(), companionsLaunch(), resolveCompanionRoute(), checkCompanionDispatch() (+12 more)

### Community 1019 - "packs/manifest.test.ts"
Cohesion: 0.11
Nodes (21): 0. Owner decisions before build (OA-29..OA-36 — recorded, not decided here), 1. Pack validator (spec only in this task; build tasks for the apply phase), 2. Resolver and lock record, 3. Boundaries and fixtures, 4. Verification, Progress notes (R-Q01b slice, worker dda32d3c), Progress notes (R-Q01e slice, worker impl-pack-permissions-23), Progress notes (R-Q01f slice, worker impl-pack-fixtures-31) (+13 more)

### Community 1020 - "Requirement: Verified product screenshot gallery"
Cohesion: 0.40
Nodes (5): Requirement: Verified product screenshot gallery, Scenario: Assets module paths resolve in the production build, Scenario: Gallery inventory meets minimum count, Scenario: Missing evidence file fails the test suite, Scenario: Screenshots come from the current build

### Community 1021 - "semver.ts"
Cohesion: 0.17
Nodes (22): Progress notes (R-Q01c slice, worker impl-pack-semver-13), isValidRange(), collectRequirements(), caretUpperBound(), checkCoreCompatibility(), comparePackVersions(), component(), CoreCompatibilityCheck (+14 more)

### Community 1022 - "ADDED Requirements"
Cohesion: 0.08
Nodes (23): ADDED Requirements, Requirement: Assistance defaults and viva reuse settled assessment rules, Requirement: Cohort evidence is local, selected and consent-gated, Requirement: Contribution runs on a local simulated upstream, never a real one, Requirement: Educator workspace authors data-only curricula on existing packs, Requirement: Hidden tests are host-reviewed and never shown to learners, Requirement: Licence and contribution rules gate the pathway before branching, Requirement: Team projects share local Git and OpenSpec with scoped rotating roles (+15 more)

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

### Community 1044 - "steps"
Cohesion: 0.09
Nodes (22): GH_REPO, GH_TOKEN, jobs, release, name, on, push, workflow_dispatch (+14 more)

### Community 1045 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Purpose, Requirement: Views Agents and Providers, Requirement: Views Overview and Tasks, Requirement: Views Review and Activity, Requirement: Views Setup and Settings, Scenario: Activity search, Scenario: Agents list fields (+7 more)

### Community 1046 - "Requirement: No notification to exhausted architects"
Cohesion: 0.67
Nodes (3): Requirement: No notification to exhausted architects, Scenario: Continuation suppressed for quota-classified holder, Scenario: Post-reset probe is the only permitted wake

### Community 1048 - "Requirement: Short continuation messages"
Cohesion: 0.67
Nodes (3): Requirement: Short continuation messages, Scenario: Single bounded continuation line, Scenario: Unchanged condition is not resent

### Community 1049 - "Requirement: Watchdog regressions are gated in CI"
Cohesion: 0.67
Nodes (3): Requirement: Watchdog regressions are gated in CI, Scenario: A failing watchdog test blocks the change, Scenario: The gate adds no cost or nondeterminism

### Community 1050 - "tui/palette.test.ts"
Cohesion: 0.09
Nodes (21): TUI_PALETTE, frame(), aidsOn, detailText(), explanation, NOW, task, ADR-0020 (+13 more)

### Community 1051 - "foundation-v2.test.ts"
Cohesion: 0.11
Nodes (16): durationsFor(), isDocumentHidden(), MOTION_DURATIONS, MotionDurationName, MotionGateInput, prefersReducedMotion(), shouldAnimate(), ADR-0035 (+8 more)

### Community 1052 - "companions/catalogue.ts"
Cohesion: 0.13
Nodes (20): Catalogue ordering and labels (task 2.1), Owner-run install guidance (task 2.3), Probe matrix (task 2.2), R-P01c design companions catalogue + read-only probes (evidence), Verification, What was built, BUILT_IN_MERMAID, companionLabel() (+12 more)

### Community 1053 - "Requirement: Help lists the actual bindings"
Cohesion: 0.67
Nodes (3): Requirement: Help lists the actual bindings, Scenario: Documented bindings are exactly the acted-on bindings, Scenario: Help/keymap consistency is enforced

### Community 1054 - "Requirement: Scrollable-pane keys keep scrolling"
Cohesion: 0.67
Nodes (3): Requirement: Scrollable-pane keys keep scrolling, Scenario: Events arrows scroll, Scenario: Log keys scroll the log

### Community 1055 - "web/src/motion.ts"
Cohesion: 0.12
Nodes (18): 1. Spec and failing tests first, 2. Brand icon assets, 4. Wordmark, icon and welcome, 5. Glass, ambient layer and fallbacks (one appended `.br-` block), 6. Spacing, controls and motion wiring, 7. Validation, Tasks, Workflow follow-up (+10 more)

### Community 1056 - "Requirement: First-run banner points to the wizard when no usable provider exists"
Cohesion: 0.67
Nodes (3): Requirement: First-run banner points to the wizard when no usable provider exists, Scenario: No usable provider shows the banner, Scenario: Usable provider hides the banner

### Community 1057 - "createLabEvidence"
Cohesion: 0.23
Nodes (22): validateTopologyFigure(), architectureEntries(), createLabEvidence(), lookupDebug(), lookupFault(), lookupVariant(), recordArchitectureLabEvidence(), recordDebugLabEvidence() (+14 more)

### Community 1058 - "Home.tsx"
Cohesion: 0.16
Nodes (13): Idea(), Problem(), Students(), Trust(), Why(), Hero(), BEATS, LANES (+5 more)

### Community 1059 - "Requirement: Mermaid diagrams sandboxed"
Cohesion: 0.20
Nodes (9): ADDED Requirements, MODIFIED Requirements, Requirement: Diagram source never reaches the DOM as markup, Requirement: Mermaid diagrams sandboxed, Scenario: Diagram loads only when viewed, Scenario: Diagram renders to sanitised SVG, Scenario: Malicious diagram cannot run script, Scenario: Script payload stays out of the DOM (+1 more)

### Community 1060 - "LearnPaths.tsx"
Cohesion: 0.17
Nodes (17): clampPathIndex(), LEARN_PATHS, LearnPath, LearnPathId, nextLearnPath(), prevLearnPath(), ADR-0028, LearnPaths() (+9 more)

### Community 1061 - "Requirement: Same-origin serving behind admission"
Cohesion: 0.67
Nodes (3): Requirement: Same-origin serving behind admission, Scenario: Admitted browser loads the SPA, Scenario: Unadmitted browser is refused

### Community 1062 - "Requirement: Source mode is unchanged by embedding"
Cohesion: 0.67
Nodes (3): Requirement: Source mode is unchanged by embedding, Scenario: npm mode without a dist still answers the envelope, Scenario: Packaged without assets does not break startup

### Community 1063 - "Design — M5-01 web UI foundation"
Cohesion: 0.13
Nodes (17): Architect review (2026-12-10), Decisions, Dependencies (exact pins, installed only in this worktree), Design — M5-01 web UI foundation, Living-spec scenarios: covered here or deferred, Platform differences (Linux, macOS, Windows), Testing notes, 1. Controller static serving (api module) (+9 more)

### Community 1066 - "quality-5-1/run.mjs"
Cohesion: 0.15
Nodes (20): ENGINES, hasHorizontalOverflow(), here, isLoopbackUrl(), KEYBOARD_WIDTHS, main(), MIME, pageErrors() (+12 more)

### Community 1067 - "createRevisionSchedule"
Cohesion: 0.31
Nodes (20): copyTopic(), createRevisionSchedule(), clearTopicControl(), defaultGlobal(), disable(), disableTopic(), enable(), getGlobal() (+12 more)

### Community 1068 - "Design"
Cohesion: 0.11
Nodes (17): What Changes, Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. Delegation is practised on DevWeft's own artefacts, brief-first, D3. Model choice is the catalogue's eligibility verdict, explained verbatim, D4. Injection stays data; the MCP example is host-scoped, loopback, prompted, D5. The Arena pins one bounded task and runs it identically per eligible model, D6. One sample, labelled; unknown metrics are never fabricated (+9 more)

### Community 1069 - "Requirement: Overview metrics come only from real counts"
Cohesion: 0.11
Nodes (18): ADDED Requirements, MODIFIED Requirements, Requirement: Files view is read-only with explicit states, Requirement: Overview metrics come only from real counts, Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019), Scenario: Absent state renders unknown, Scenario: Empty project directory is explicit, Scenario: File link navigates to its task (+10 more)

### Community 1070 - "Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help"
Cohesion: 0.11
Nodes (13): 2. Connection test (`test-connection.ts`), 4. Config keys (ADR-031), 5. Serve wiring (`cli/serve.ts`), 8. Per-command help fix, 9. Tests (failing-first, `node:test` next to code), Architect review (2026-12-11), Context and constraints, Correction 1 addendum (architect review, 2026-12-11) (+5 more)

### Community 1076 - "Decisions"
Cohesion: 0.12
Nodes (17): Context, D10. Validation reuses the existing pattern, D1. Five visible states, three stored, D2. Layout under the existing data root, D3. Store tables, single writer, journal, D4. Install/import transaction, D5. Sharing and reference counting, D6. Local import sources: folder only; archive import deferred until OA-32 (+9 more)

### Community 1077 - "Decisions"
Cohesion: 0.11
Nodes (17): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. Primitives are data with stable ids; execution stays host-reviewed, D3. Instance lifecycle wraps, never replaces, chapter state, D4. Progress is derived from evidence; storage is learner-owned and separate, D5. Assistance levels are recorded activity policies, not security roles, D6. Mentor and persona reuse the settled contract; personas are not agents, D7. Labs, playgrounds and events are specifications, executed by existing ports (+9 more)

### Community 1078 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Detail shows the task conversation, Requirement: Owner can steer a task from the terminal, Scenario: Entries render safely, Scenario: Load failure, Scenario: Note sent, Scenario: Terminal task, Spec Delta: tui

### Community 1079 - "Decisions"
Cohesion: 0.11
Nodes (17): Context, D10 — Shared model (UF-14), D1 — Button family (UF-01), D2 — Page-header placement (UF-01), D3 — Field pattern (UF-01), D4 — Modal creation (UF-03), D6 — Kebab rows and chevrons (UF-04), D7 — Pagination contract (UF-05) (+9 more)

### Community 1080 - "Decisions"
Cohesion: 0.11
Nodes (17): D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. A lab is one disposable instance with a seeded state and a reset point, D3. Fault injection is a closed, host-reviewed family list; events are labelled simulations, D4. Topology lab edits data; measurements are local or labelled simulated, D5. The sandbox floor is inherited; risky families are blocked below it, data labs are not, D6. Evidence order and labelling feed the settled assessment view, D7. Lab content is data packs of existing kinds; no new dependency, no network, D8. Third-party runtimes follow OA-33 (decided 2026-12-14), exactly as grouped (+9 more)

### Community 1081 - "R-J02 product screens refresh — evidence"
Cohesion: 0.25
Nodes (7): Captions, Checks (this run), Phone gutter (390px), R-J02 product screens refresh — evidence, Screenshots, Stop state, Website evidence

### Community 1082 - "Design"
Cohesion: 0.29
Nodes (6): Context, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 1083 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Tests first, 2. Implementation, 3. Verification, Tasks

### Community 1084 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: TUI reads the live dashboard, Requirement: TUI shows the next action and architect epoch, Scenario: Live dashboard fills the runs block, Scenario: Older controller answers 404, Scenario: Reviews are waiting, Spec Delta: tui

### Community 1085 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Command palette reaches every section, Requirement: Every section page carries an area eyebrow, Scenario: Arrow-key navigation, Scenario: Grouped section, Scenario: Many tasks loaded, Scenario: Ungrouped section

### Community 1086 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Agents page shows worker state history, Requirement: History route lists task transitions, Scenario: Gap shown as unknown, Scenario: No project, Scenario: Project required, Scenario: Transitions listed

### Community 1087 - "Decisions"
Cohesion: 0.11
Nodes (17): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. A playground is a deterministic simulation with a five-action loop over local state, D3. PRIMM composes over playground state; the runtime does not re-decide it, D4. Browser runtimes are Group A optional packs in an opaque-origin sandboxed iframe, no network, D5. The text alternative is an authored part of the exercise, not a generated summary, D6. Evidence authority stays with host-reviewed validators, D7. Accessibility is the exercise surface, not an overlay (+9 more)

### Community 1088 - "R-K12 acceptance run on the installed build (2026-12-14)"
Cohesion: 0.29
Nodes (6): Commands (tokens elided), Environment, Findings, Not covered, R-K12 acceptance run on the installed build (2026-12-14), Results

### Community 1089 - "mcp.ts"
Cohesion: 0.12
Nodes (11): CompanionMcpActivator, CompanionMcpConnectInput, CompanionMcpConnection, CompanionMcpConnectResult, CompanionMcpPort, CompanionMcpPortOptions, CompanionMcpRefusalReason, mcpAlternatives() (+3 more)

### Community 1090 - "Proposal: M2-01 Provider catalogue (#32)"
Cohesion: 0.29
Nodes (6): Owner approval, Proposal: M2-01 Provider catalogue (#32), Scope, Traceability, What changes, Why

### Community 1091 - "Requirement: Knowledge search view (DW-013, ADR-025)"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Agent, knowledge and settings pages use the guide's language, Requirement: Knowledge search view (DW-013, ADR-025), Requirement: New task can be saved as a held draft, Scenario: Leadership history cells never overlap, Scenario: Mark ready releases the held draft, Scenario: Never-synced project is honest (+6 more)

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

### Community 1097 - "quality-5-1.test.ts"
Cohesion: 0.17
Nodes (15): EngineName, ENGINES, hasHorizontalOverflow(), isLoopbackUrl(), isZeroDuration(), KEYBOARD_WIDTHS, REDUCED_MOTION_WIDTHS, RouteDef (+7 more)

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

### Community 1106 - "Requirement: Navigation, search, palette, help, quit"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Navigation, search, palette, help, quit, Requirement: One meaning per key per view, Requirement: Pane cycling with Tab, Scenario: Focus mark visible at 80 cols without colour, Scenario: Help lists real bindings, Scenario: ]/[ move files only in Review (+6 more)

### Community 1107 - "ADDED Requirements"
Cohesion: 0.13
Nodes (14): ADDED Requirements, Purpose, Requirement: Focus mode toggle, Requirement: Navigation, search, palette, help, quit, Requirement: Pane cycling with Tab, Requirement: View switching keys 1–8, Scenario: f in confirmation keeps verdict, Scenario: f toggles focus mode (+6 more)

### Community 1108 - "OA-24 brand derivatives: owner review draft (2026-12-13)"
Cohesion: 0.33
Nodes (5): Assets, Checks (rendered with Chromium via the installed Playwright), Not done / limits, OA-24 brand derivatives: owner review draft (2026-12-13), Provenance

### Community 1109 - "ADR-031 — Configuration: JSON files with schema; repository files may only tighten"
Cohesion: 0.33
Nodes (6): ADR-031 — Configuration: JSON files with schema; repository files may only tighten, Alternatives, Consequences, Context, Decision, Reversal

### Community 1110 - "Decisions"
Cohesion: 0.12
Nodes (16): Context, D1. New capability, not a MODIFIED requirement on existing specs, D2. Cost class is a closed seven-value set, separate from model price classes, D3. Records are non-secret evidence; credentials stay in existing services, D4. Estimates are forecasts with assumptions and confidence, never billing, D5. Preflight is an action gate, not a ranking filter, D6. Refresh reuses the catalogue pattern: opt-in config gate, controller-mediated, D7. Seeds are first-party evidence records, not live-verified claims (+8 more)

### Community 1111 - "Requirement: Paginated list contract"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Purpose, Requirement: Global search endpoint, Requirement: Paginated list contract, Scenario: Empty query is refused, not a full dump, Scenario: Existing filters compose with paging, Scenario: Limit above the maximum clamps, Scenario: Malformed paging is refused (+8 more)

### Community 1112 - "localmodels/recommend.ts"
Cohesion: 0.22
Nodes (12): Decisions, Design: M6-02 local model fit, Open questions settled, Scenario coverage (living spec, 13 scenarios), downloadOffer(), LocalCandidateView, FitEstimate, defaultContext() (+4 more)

### Community 1113 - "Design"
Cohesion: 0.12
Nodes (16): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. The simulated upstream is a local Git remote plus fixture records, never a service, D3. Licence, rules and maintainer AI policy are a recorded gate before branching, D4. Team identity is local profile labels; scope, review and rotation are records, D5. Educator authoring composes by reference and stays inside R-Q01/R-Q03 admission, D6. Hidden tests live host-side as validators; learners see verdicts, not bodies, D7. Consent gates cohort evidence; the settled redacted export is reused verbatim (+8 more)

### Community 1114 - "2026-12-10-m3-08-release-0-3-wiring/tasks.md"
Cohesion: 0.33
Nodes (5): 1. Skill activation at dispatch, 2. Browser check tool, 2b. Owner skill intake surface, 3. Runbook, 4. Review

### Community 1115 - "fixtures.test.ts"
Cohesion: 0.15
Nodes (15): EducatorAuthoredPack, EducatorAuthoringDeps, fixturePath(), fixturesDir, INVALID_FIXTURES, issuePaths(), loadValid(), NETWORK_PATTERNS (+7 more)

### Community 1116 - "Proposal: product-screens-refresh (R-J02)"
Cohesion: 0.33
Nodes (5): Out of scope, Proposal: product-screens-refresh (R-J02), Traceability, What changes, Why

### Community 1117 - "Requirement: Setup discovery and dashboard endpoints"
Cohesion: 0.12
Nodes (15): ADDED Requirements, MODIFIED Requirements, Requirement: Project files endpoints are local-scope and confined, Requirement: Setup discovery and dashboard endpoints, Scenario: Dashboard read returns the summary shape, Scenario: Discovery read returns the cached report, Scenario: Files read is local-scope, Scenario: Open is local-scope too (+7 more)

### Community 1118 - "2026-12-13-webui-projects-agents-pages/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 1119 - "2026-12-14-review-workspace-contract-diff/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 1120 - "Tasks — R-H01 Web UI Control Center (MM-14, workstream H)"
Cohesion: 0.12
Nodes (19): 10. Correction: honest unknown tile, 11. Correction: phone tiles + bottom-bar clearance, 12. Correction: recheck + report, 1. OpenSpec, 2. Navigation grouping, 3. Overview control center, 4. Tasks / review restyle, 6. Styles (tokens only) (+11 more)

### Community 1121 - "MODIFIED Requirements"
Cohesion: 0.14
Nodes (13): MODIFIED Requirements, Requirement: Views Agents and Providers, Requirement: Views Review and Activity, Requirement: Views Setup and Settings, Scenario: Activity search, Scenario: Agents list fields, Scenario: No recorded diff says why, Scenario: Providers reset times (+5 more)

### Community 1122 - "Decisions"
Cohesion: 0.12
Nodes (15): Context, D1. ADDED requirements on three existing capabilities; no new capability, D2. Content classes: text-like indexed, images stored only, PDF/URL deferred, D3. Labels: source, date, confidence, assumptions, closed verification states, D4. Untrusted content: data only, sanitised rendering, reject-before-store, D5. Storage: content-hash artefacts with retained, exactly-addressed versions, D6. Links and export are selection-bound and version-exact, D7. Project isolation reuses existing admission and authorisation (+7 more)

### Community 1123 - "TaskCommandHandler"
Cohesion: 0.25
Nodes (6): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-07 Loopback API module, TaskCommandHandler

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

### Community 1134 - "Design — task ↔ OpenSpec synchronisation (R-U03)"
Cohesion: 0.12
Nodes (15): Archived changes, Conflict rules, Decisions recorded by the architect (2026-12-15), Design — task ↔ OpenSpec synchronisation (R-U03), Hand ticks (owner direction, two-way), Legacy standalone tasks, Platform differences (ADR-023), Project files, bounded (UF-12) (+7 more)

### Community 1135 - "Requirement: Controller transition chokepoint"
Cohesion: 0.40
Nodes (5): Requirement: Controller transition chokepoint, Scenario: Legal transition writes status and event, Scenario: Refusal event names the attempted endpoints, Scenario: Terminal states have no outgoing edges, Scenario: Undeclared transition is refused

### Community 1136 - "Requirement: Fenced worker calls"
Cohesion: 0.40
Nodes (5): Requirement: Fenced worker calls, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Leased to running, Scenario: task_complete with a stale token changes nothing

### Community 1137 - "Requirement: Review queue recording and human approval gate"
Cohesion: 0.40
Nodes (5): Requirement: Review queue recording and human approval gate, Scenario: Agent or architect cannot approve-merge, Scenario: Review fail sets rejected, Scenario: Review pass integrates to ai/integration, Scenario: Running to awaiting-review on completion

### Community 1138 - "Design"
Cohesion: 0.12
Nodes (15): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. The virtual company is an authored persona playbook over the learner's own branch, D3. The founder case separates evidence, assumptions and the local prototype, D4. Specialist tracks are reviewed simulator activities; Group B is detect-only, D5. Rehearsal is bound to recorded evidence; claims are evidence-checked, not generated, D6. Career paths are reference graphs over shared packs; goals never delete history, Decisions (+7 more)

### Community 1139 - "Design"
Cohesion: 0.12
Nodes (15): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. Three scales are compositions, not engines, D3. PRIMM is an exercise protocol on existing primitives, D4. Exercises run on copies; projects change only by explicit apply, D5. Checking inherits the pack-trust floor unchanged, D6. Evidence, assistance and assessment compose at every scale, Decisions (+7 more)

### Community 1140 - "dispatch.ts"
Cohesion: 0.15
Nodes (13): CompanionRouteHint, CompanionCostClass, CompanionDispatchBlockReason, CompanionDispatchRequest, CompanionDispatchResult, CompanionRouteClass, freeAlternatives(), refused() (+5 more)

### Community 1141 - "Requirement: Serve supervises the process adapter"
Cohesion: 0.40
Nodes (5): Requirement: Serve supervises the process adapter, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Project added after startup dispatches without restart, Scenario: Real serve launches work end to end

### Community 1142 - "DevWeft — Interactive Learning, Design & Zero-Cost Product Development"
Cohesion: 0.15
Nodes (13): 0. Instruction to Claude and subsequent architects, 12.1 Architect task contract, 12. Delivery plan and proposed OpenSpec decomposition, 13.1 Verification matrix and definition of done, 13. Cross-cutting acceptance scenarios, 14. Pilot evaluation and measurable outcomes, 15. Open decisions and reserved actions, 16. Research and reference register (+5 more)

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

### Community 1148 - "cli/doctor.ts"
Cohesion: 0.05
Nodes (46): Architect review (2026-12-10), Context, Decisions, Design: M8-02 Windows owner-only ACL for data roots, Doctor — cli/doctor.ts, Goals / Non-Goals, Platform differences, Read-back check — checkOwnerOnlyDir (+38 more)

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

### Community 1157 - "issue"
Cohesion: 0.53
Nodes (16): checkUnknownKeys(), isBoundedText(), isRecordValue(), issue(), joinPath(), parseAssumptions(), parseComponents(), parseConnectors() (+8 more)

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

### Community 1169 - "architecture-lab.test.ts"
Cohesion: 0.13
Nodes (11): MAX_TOPOLOGY_COMPONENTS, MAX_TOPOLOGY_CONNECTORS, ASSUMPTIONS, BaselineDocument, cacheVariant(), DECISION, measuredFigure(), ADR-0026 (+3 more)

### Community 1170 - "mcp/index.ts"
Cohesion: 0.04
Nodes (61): 1. Specification, 2. Implementation (tests first, `node:test`, next to the code), 3. Checks, 4. Integration, Tasks: M7-04b specialist tools on the per-attempt MCP server, Decisions, takePendingNotes(), attemptSocketPath() (+53 more)

### Community 1171 - "Design: Per-task checkout with `git clone --shared` (M1-09)"
Cohesion: 0.20
Nodes (9): Contract implemented, Deferred to later tasks (named in the delta spec, not implemented here), Design: Per-task checkout with `git clone --shared` (M1-09), How `create` works, How `remove` works, Inputs and authority, Open questions from the archived designs, and how this change settles them, Platform differences (+1 more)

### Community 1172 - "run-browser-interact.mjs"
Cohesion: 0.22
Nodes (4): checks, consoleErrs, failed, uiUrl

### Community 1173 - "Decisions"
Cohesion: 0.22
Nodes (8): Context, D1. One row per project; token monotonic per project, D2. Config stored per project; automatic order is an injected seam, D5. Controller wiring: reconcile on restart and tick; vacancy never blocks work, D6. Defaults and settled open questions, Decisions, Design: M2-06 architect leadership lease, Risks

### Community 1174 - "createProfessionalSkillsExercises"
Cohesion: 0.40
Nodes (16): copyRecord(), createProfessionalSkillsExercises(), assess(), createExercise(), getExercise(), loadRecord(), resetExercise(), resolveStep() (+8 more)

### Community 1175 - "weak-topics.test.ts"
Cohesion: 0.13
Nodes (12): createMemoryRevisionScheduleStore(), REVISION_GLOBAL_MODES, REVISION_PROMPT_LABEL, REVISION_TOPIC_CONTROLS, RevisionScheduleOutcome, makeSchedule(), T0, ADR-0022 (+4 more)

### Community 1176 - "api/remote-access.test.ts"
Cohesion: 0.17
Nodes (10): cookieValue(), hashOf(), issuePairing(), OpenStream, pairAndRedeem(), redeem(), request(), Resp (+2 more)

### Community 1177 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 1178 - "ADDED Requirements"
Cohesion: 0.15
Nodes (12): ADDED Requirements, Purpose, Requirement: Layout at narrow width, Requirement: Layout at standard width, Requirement: Layout at wide width, Scenario: Column widths are bounded, Scenario: Focus mode at standard width, Scenario: Narrow single view (+4 more)

### Community 1181 - "ADDED Requirements"
Cohesion: 0.15
Nodes (12): ADDED Requirements, Requirement: Live dispatched workers are re-verified on every check, Requirement: One live session per dispatched task, Requirement: Spawned worker model is verified before work proceeds, Scenario: Correct model verified, Scenario: Correct runtime label is left alone, Scenario: Mid-session switch to another model fails closed, Scenario: Mismatch notifies the architect once and spends recovery (+4 more)

### Community 1182 - "Requirement: Non-TTY degradation"
Cohesion: 0.67
Nodes (3): Requirement: Non-TTY degradation, Scenario: Non-TTY `status` stays one-shot, Scenario: Piping disables the TUI

### Community 1183 - "learn-screenshots-2026-12-15/capture.mjs"
Cohesion: 0.14
Nodes (14): abort, done, failed, HERE, io, notes, packsParent, rec() (+6 more)

### Community 1184 - "quality-5-2.test.ts"
Cohesion: 0.18
Nodes (12): assessBundle(), assessVitals(), BUDGETS, BudgetThresholds, BundleFile, gzipBytes(), isLoopbackUrl(), RouteDef (+4 more)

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
Cohesion: 0.50
Nodes (4): Requirement: Worker cleanup requires completion evidence, Scenario: Finished worker awaiting review is stopped, not archived, Scenario: Finished worker still has pending work, Scenario: Integrated worker remains running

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
Cohesion: 0.50
Nodes (4): Requirement: Owner can steer a task from the terminal, Scenario: Esc steps back from the composer, Scenario: Note sent, Scenario: Terminal task

### Community 1195 - "Requirement: Task list rows are one line"
Cohesion: 0.50
Nodes (4): Requirement: Task list rows are one line, Scenario: Long id stays whole, Scenario: Long title truncates, Scenario: Reason line is selective

### Community 1196 - "Decisions"
Cohesion: 0.13
Nodes (14): Context, D1. Delta on `learning-paths`, all ADDED, D2. Roles enforced server-side; technician recorded, not authenticated, D3. Lifecycle, deadlines and audit are separate concerns, D4. Money as integer minor units, D5. Reference path: local server + SQLite; Drive and Sheets demoted, D6. Backup means a tested restore, D7. Acceptance suite and simulations are chapter checks (+6 more)

### Community 1197 - "Requirement: Agent, knowledge and settings pages use the guide's language"
Cohesion: 0.50
Nodes (4): Requirement: Agent, knowledge and settings pages use the guide's language, Scenario: Leadership history cells never overlap, Scenario: Settings General shows paths home-relative, Scenario: Setup collapses model lists

### Community 1198 - "Requirement: Agents page shows architect, workers and recent incidents"
Cohesion: 0.67
Nodes (3): Requirement: Agents page shows architect, workers and recent incidents, Scenario: Supervision available, Scenario: Supervision seam absent

### Community 1199 - "Requirement: Agents page shows worker state history"
Cohesion: 0.50
Nodes (4): Requirement: Agents page shows worker state history, Scenario: Gap shown as unknown, Scenario: No project, Scenario: Timeline rows are readable targets at 390 px

### Community 1200 - "Requirement: Command palette reaches every section"
Cohesion: 0.67
Nodes (3): Requirement: Command palette reaches every section, Scenario: Arrow-key navigation, Scenario: Many tasks loaded

### Community 1201 - "Requirement: History route lists task transitions"
Cohesion: 0.67
Nodes (3): Requirement: History route lists task transitions, Scenario: Project required, Scenario: Transitions listed

### Community 1202 - "IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter)"
Cohesion: 0.29
Nodes (7): Commands (exact, reproducible in this worktree), Environment, Evidence artifacts, Files (all under this directory; no product code touched), Honest limitations, IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter), Verdict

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

### Community 1207 - "ADDED Requirements"
Cohesion: 0.13
Nodes (14): ADDED Requirements, Requirement: A manual design route always works, Requirement: Companion model use is eligible or refused, Requirement: Companions are detected, never installed, Requirement: Design companion catalogue with honest labels, Requirement: Launch, MCP and evidence go through specialist gates, Scenario: MCP stays off until approved, Scenario: Missing companion (+6 more)

### Community 1208 - "Requirement: Task diff comes from the task branch"
Cohesion: 0.67
Nodes (3): Requirement: Task diff comes from the task branch, Scenario: Branch diff, Scenario: Unavailable checkout

### Community 1209 - "Requirement: Confirmed quota overrides a `working` report"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Active lease hold fences voluntary handback, Requirement: Confirmed quota overrides a `working` report, Requirement: Lease hold cancels in-flight handback, Scenario: Codex quota while Agent Manager reports working, Scenario: Confirmed quota clears only on correlated recovery, Scenario: Hold blocks handback-pending toward a verified primary (+6 more)

### Community 1210 - "Requirement: Tasks table follows the brand guide"
Cohesion: 0.67
Nodes (3): Requirement: Tasks table follows the brand guide, Scenario: One-line row with owner, Scenario: Unowned task

### Community 1211 - "Requirement: Work, provider and activity pages use the guide's table language"
Cohesion: 0.67
Nodes (3): Requirement: Work, provider and activity pages use the guide's table language, Scenario: Approvals table, Scenario: Providers table

### Community 1212 - "Requirements"
Cohesion: 0.15
Nodes (12): Purpose, Requirement: Layout at narrow width, Requirement: Layout at standard width, Requirement: Layout at wide width, Requirements, Scenario: Column widths are bounded, Scenario: Focus mode at standard width, Scenario: Narrow single view (+4 more)

### Community 1213 - "Requirement: Custom endpoints face a strict outbound probe policy"
Cohesion: 0.13
Nodes (14): ADDED Requirements, Requirement: Custom endpoints face a strict outbound probe policy, Requirement: Discovered agents seed manageable records, Requirement: Registered custom endpoints are probed only on explicit test, Scenario: Custom id colliding with a catalogue id is rejected, Scenario: Discovered record refuses deletion, Scenario: Discovery scan never contacts a custom endpoint, Scenario: Explicit test resolves the registered endpoint (+6 more)

### Community 1214 - "serve-seam-bind.test.ts"
Cohesion: 0.16
Nodes (10): DEFAULT_MISSION_PACKS_DIR, ensureBundledMissionPacks(), FLAGSHIP_MISSION_ID, Booted, bootServe(), Resp, SeedOpts, ADR-0017 (+2 more)

### Community 1215 - "quality-5-2/run.mjs"
Cohesion: 0.21
Nodes (13): assessVitals(), BUDGETS, bundleLeg(), here, isLoopbackUrl(), labLeg(), lighthouseLeg(), main() (+5 more)

### Community 1216 - "Proposal: M7-04 specialist integrations"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04 specialist integrations, Traceability, What Changes, Why

### Community 1217 - "Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)"
Cohesion: 0.25
Nodes (7): Open questions, Out of scope, Owner approval required, Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91), Traceability, What Changes, Why

### Community 1218 - "3. Work phases"
Cohesion: 0.14
Nodes (13): 1. Outcomes, 2. Rules and limits, 3. Work phases, 4. Deliverable quality bar, 5. Progress log, Phase 0 — Setup and baseline (parallel), Phase 1 — Install and apply the three skills, Phase 2 — Understand the product and code (parallel) (+5 more)

### Community 1219 - "Tasks: M9-02 key vault (GitHub #84)"
Cohesion: 0.22
Nodes (8): 1. Specification, 2. Vault port and backends (TDD), 3. Metadata migration and vault service (TDD), 4. API routes (TDD), 5. Leak guard (TDD), 6. CLI (TDD), 7. Gates, Tasks: M9-02 key vault (GitHub #84)

### Community 1220 - "catalogue/catalogue.test.ts"
Cohesion: 0.21
Nodes (9): Layers, Tasks: M2-01 Provider catalogue, catalogueCandidates(), catalogueDoctorCheck(), catalogueStatus(), LiveListing, ctx, FIXTURE (+1 more)

### Community 1221 - "ADR-030 — Consuming Ordewell: exact-pinned npm dependency"
Cohesion: 0.25
Nodes (8): ADR-030 — Consuming Ordewell: exact-pinned npm dependency, Alternatives, Consequences, Context, Decision, Evidence (npm registry metadata, read 2026-12-08; nothing installed), Not yet verified (needs a local install, which needs owner approval), Reversal

### Community 1222 - "Requirement: Controller transition chokepoint"
Cohesion: 0.17
Nodes (11): ADDED Requirements, controller delta, MODIFIED Requirements, Requirement: Controller transition chokepoint, Requirement: Owner lifecycle commands, Scenario: Cancel of a running task stops the attempt first, Scenario: Legal transition writes status and event, Scenario: Refusal event names the attempted endpoints (+3 more)

### Community 1235 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: Architect leadership section, Requirement: Choose architects editor, Requirement: Leadership read carries lease times and history, Requirement: Providers Accounts tab over accounts and quota, Scenario: Accounts render with quota, Scenario: Empty, error and denied states, Scenario: Extended read is additive (+3 more)

### Community 1236 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: Knowledge search view (DW-013, ADR-025), Requirement: Model catalogue and overlay (DW-005, DW-021, ADR-021), Requirement: Skill registry lifecycle (DW-012, ADR-024), Scenario: Command matrix by state, Scenario: Confirm before send, Scenario: No index yet state, Scenario: Overlay validation is inline (+3 more)

### Community 1237 - "Decisions"
Cohesion: 0.14
Nodes (13): Context, D1. `pack.json` envelope, one validator per kind, D2. Closed pack-kind enum, D4. Semver, compatibility ranges, bounded resolver, lock record, D5. Declared permissions: request, never grant, D6. Bounds (fail safe on hostile input), D8. Author-declared vs host-measured separation, D9. No new dependency; reuse the hand-written validators (+5 more)

### Community 1238 - "R-N06 Web UI functional audit — evidence (2026-12-14)"
Cohesion: 0.18
Nodes (9): R-N06 Web UI functional audit — defects (2026-12-14), Sweep totals (raw, before dedupe/disproof), Verified non-defects / false positives (do not fix), Baseline, Coverage, Notes on method and limits, R-N06 Web UI functional audit — evidence (2026-12-14), Rerun (+1 more)

### Community 1239 - "ADDED Requirements"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Requirement: Artefacts link by version to tasks, requirements and chapters, Requirement: Export manifest lists only selected artefacts, Requirement: Imported research is untrusted data, sanitised when rendered, Requirement: Research artefacts stay inside their project, Scenario: Chapter lists its relied-on artefacts, Scenario: Cross-project search leaks nothing, Scenario: Empty selection exports nothing (+5 more)

### Community 1240 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+1 more)

### Community 1241 - "plugin.test.ts"
Cohesion: 0.16
Nodes (9): PluginApiClient, Capture, landInspected(), makePluginFolder(), PluginFixtureOpts, setup(), stubHost(), ADR-0017 (+1 more)

### Community 1242 - "LeadershipLease"
Cohesion: 0.12
Nodes (8): D4. Store accessors live in the store; policy lives in `leadership`, 1. Backend, F8 — leadership renewal in place (`leadership/leadership.ts`, controller tick), AcquireLeadershipInput, LeadershipConfig, LeadershipLease, SetLeadershipConfigInput, TransferLeadershipInput

### Community 1243 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Purpose, Requirement: ASCII fallback, Requirement: Colour capability and NO_COLOR, Requirement: State-driven rendering, Scenario: ASCII box drawing, Scenario: Burst is batched, Scenario: Idle terminal is still (+2 more)

### Community 1244 - "StoredEvidence"
Cohesion: 0.18
Nodes (7): D4. Linkage: `evidence` row **and** `events` row, both required, 1. Store: migrations 7 (placeholder) and 8, evidence accessors, 2. Evidence module: record, verify, list, check results, 3. Gates, Tasks: M3-06 test evidence store, InsertEvidenceInput, StoredEvidence

### Community 1245 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1246 - "Tasks"
Cohesion: 0.18
Nodes (10): 0. Owner decisions before implementation (recorded, not decided here), 1. Profile definitions and storage, 2. Resolution, plan and apply (composing R-Q01/R-Q02), 3. Setup wizard integration, 4. Footprint baseline and regression check, 5. Per-profile disk reporting, 6. CLI profile verbs, 7. Verification and docs (+2 more)

### Community 1247 - "Decisions"
Cohesion: 0.15
Nodes (11): Context, D1. Catalogue entries (verify each at implementation; ADR-028), D2. Detection, D3. Launch and install guidance, D4. Evidence, D5. Companion inference and manual route, D6. MCP, Decisions (+3 more)

### Community 1248 - "ADDED Requirements"
Cohesion: 0.15
Nodes (12): ADDED Requirements, Requirement: Every import carries provenance and verification labels, Requirement: Research imports join the indexed content classes, Requirement: Research indexing is local only, Requirement: Unsafe or oversized imports are rejected before indexing, Scenario: Image import is stored without OCR, Scenario: Labels travel with the artefact, Scenario: No remote indexing by default (+4 more)

### Community 1249 - "Requirement: Task views over the existing contract"
Cohesion: 0.15
Nodes (12): ADDED Requirements, MODIFIED Requirements, Requirement: Change picker with New change creates a stub, Requirement: Task views over the existing contract, Scenario: Linked task shows its change link, Scenario: New change in the picker creates a stub and links, Scenario: Picker is keyboard operable, Scenario: Standalone task shows a clearly visible warning (+4 more)

### Community 1250 - "Requirement: CI runs the gates on every change"
Cohesion: 0.15
Nodes (12): ADDED Requirements, MODIFIED Requirements, repository-build delta, Requirement: CI runs the gates on every change, Requirement: Tag releases build unsigned checksummed artefacts, Scenario: A canary secret in a test or evidence file fails the scan, Scenario: A pull request runs the required gates, Scenario: A secret in the delta fails the secret scan without printing it (+4 more)

### Community 1251 - "companions/evidence.test.ts"
Cohesion: 0.17
Nodes (10): destParts(), linkDesignFileAsEvidence(), listDesignEvidenceForTask(), refuse(), fixture(), link(), PNG_BYTES, ADR-0017 (+2 more)

### Community 1252 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1253 - "Tasks"
Cohesion: 0.18
Nodes (10): 0. Owner decisions before implementation (recorded, not decided here), 1. Trust tiers and Store records, 2. Safe admission walk, 3. Integrity, rollback and quarantine, 4. Permission prompts and grants, 6. Untrusted content contract, 7. Negative-test catalogue, 8. Verification and docs (+2 more)

### Community 1254 - "probes.test.ts"
Cohesion: 0.19
Nodes (7): CompanionProbePortOptions, detectCompanion(), OPEN_DESIGN, ADR-0023, ADR-0028, verdictOf(), CompanionProbeSeams

### Community 1255 - "Requirements"
Cohesion: 0.18
Nodes (10): Purpose, Requirement: ASCII fallback, Requirement: Colour capability and NO_COLOR, Requirement: State-driven rendering, Requirements, Scenario: ASCII box drawing, Scenario: Burst is batched, Scenario: Idle terminal is still (+2 more)

### Community 1257 - "crop-icon.py"
Cohesion: 0.29
Nodes (4): check_tolerance(), main(), measure_icon_band(), pad_to_square()

### Community 1258 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability, What Changes (+1 more)

### Community 1259 - "Proposal: R-N13 — Fix R-K20 runtime findings (F1, F2, F7, F8)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal: R-N13 — Fix R-K20 runtime findings (F1, F2, F7, F8), Traceability, What Changes (+1 more)

### Community 1260 - "Proposal: TUI task lifecycle keys (R-N08)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval required, Proposal: TUI task lifecycle keys (R-N08), Traceability, What Changes (+1 more)

### Community 1261 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: Inspector sections, Requirement: Inspector visibility, Scenario: Hidden below 120 cols, Scenario: Hidden in focus mode, Scenario: Inspector renders all sections, Scenario: Unknown temperature (+1 more)

### Community 1262 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 1263 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Leadership history is bounded and newest-first, Requirement: Leadership is configured through the controller by a human, Requirement: Leadership read carries lease times, Scenario: Extended read is additive, Scenario: History is bounded newest-first, Scenario: Human sets named candidates, Scenario: Leader CLI without a controller (+1 more)

### Community 1264 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 1266 - "remote/remote.test.ts"
Cohesion: 0.18
Nodes (6): Live evidence — `run-remote-push.mjs`, GhRunResult, Fixture, git(), gitEnv, makeFixture()

### Community 1267 - "website-v2-story/design.md"
Cohesion: 0.20
Nodes (9): Context, Decisions, Goals / Non-Goals, Interactive modules, Media production plan (after UI acceptance), Narrative (home, one scroll, 8 chapters), Open Questions, Risks / Trade-offs (+1 more)

### Community 1268 - "Requirement: Inspector sections"
Cohesion: 0.20
Nodes (9): Purpose, Requirement: Inspector sections, Requirement: Inspector visibility, Requirements, Scenario: Hidden below 120 cols, Scenario: Hidden in focus mode, Scenario: Inspector renders all sections, Scenario: Unknown temperature (+1 more)

### Community 1269 - "Installed-SEA acceptance (R-L01) - human-style E2E on the review prefix"
Cohesion: 0.22
Nodes (8): ?1 note - task-id shape (first attempt, worker error, recorded honestly), Artifacts, Defect re-checks (D1/D2/D4) in the current tree and binary, Installed-SEA acceptance (R-L01) - human-style E2E on the review prefix, Other observations (not defects), Reproduce (summary), Stop state, Verdict matrix

### Community 1271 - ".sync"
Cohesion: 0.14
Nodes (16): checkPush is a pure pre-flight gate, Decisions, Import-source mapping, Onboarding flow, Platform differences, Push execution and failure behaviour, Remote record and the `remotes` table, Scope-to-operation mapping (+8 more)

### Community 1272 - "Requirement: The process adapter owns per-attempt logs and never kills work"
Cohesion: 0.25
Nodes (8): ADDED Requirements, Requirement: Agent CLI definitions are small and version-gated, Requirement: The process adapter owns per-attempt logs and never kills work, Scenario: Attempt number comes from the lease count, Scenario: OpenCode definition builds the headless run invocation, Scenario: Ordinary account variables are never registered as secrets, Scenario: Secret account variable values are redacted from output, Scenario: Version probe parses the reported version

### Community 1273 - "Proposal: R-M02 private per-attempt agent data dir (GitHub #113)"
Cohesion: 0.25
Nodes (7): Open questions, Out of scope, Owner approval required, Proposal: R-M02 private per-attempt agent data dir (GitHub #113), Traceability, What Changes, Why

### Community 1274 - "Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only"
Cohesion: 0.20
Nodes (9): MODIFIED Requirements, Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only, Requirement: Owner-chosen toolchain folders are visible read-only, Scenario: Agent installed under home starts at L1, Scenario: Agent writable set is the declared folders only, Scenario: Home-installed node runs inside the sandbox, Scenario: L2 never exposes agent folders, Scenario: MCP binary under /tmp binds read-only after the mask (F1) (+1 more)

### Community 1275 - "Requirement: Request-changes note is required and preserved"
Cohesion: 0.22
Nodes (8): ADDED Requirements, client-api delta, Requirement: Request-changes note is required and preserved, Requirement: Task lifecycle commands, Scenario: Inapplicable command is refused 409, Scenario: Lifecycle command succeeds with an audit event, Scenario: Missing note is refused, Scenario: Note lands on the follow-up

### Community 1276 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Approvals request-changes, Requirement: Task lifecycle actions in the UI, Scenario: Actions match the status, Scenario: Confirm sends one command, Scenario: Note is required before confirming, Scenario: Read-only session sees disabled actions, web-ui delta

### Community 1277 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Open questions, Proposal, Traceability, What Changes, Why

### Community 1278 - "Decisions"
Cohesion: 0.22
Nodes (9): D1. Tabs inside the Settings section, no new SectionId, D3. Revoke is confirm-gated, one request, hash-addressed, D4. Policy summary is read-only and assembled from existing seams, D5. `GET /v1/local-models` is a read-scope seam over `recommendLocalModels`, D6. No stated size ⇒ no fit row, never a name-derived estimate, D7. Device ages are per-fetch timestamps, D8. Platform behaviour (ADR-023), Decisions (+1 more)

### Community 1279 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, Why

### Community 1280 - "Owner acceptance checklist — packaged evidence pack (prep only)"
Cohesion: 0.17
Nodes (12): 0. Which steps need the owner vs agents (already done), A. Gate commands + licence view (attach to #29), B. Prerequisite: eligible runner (scenarios 8 & 10) — owner-written overlay, C. Scenario 8 — main/target branch unchanged until human approval (OA-11), D. Scenario 9 — restart reconciliation (OA-11), E. Scenario 10 — real development task with bounded validation (OA-11), F. First real `checkPush` push — git-remote (DW-014), G. Packaged TUI + web interaction pass (installed SEA, hands-on) (+4 more)

### Community 1281 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 1282 - "Requirement: Skill decision subcommands render their own decision results"
Cohesion: 0.17
Nodes (11): ADDED Requirements, cli Specification Delta, Requirement: Skill decision subcommands render their own decision results, Scenario: Admission refusal exits 3 with no state change, Scenario: Approve at review renders the review kind, Scenario: Decision `--json` is the returned result verbatim, Scenario: No rendering path reads summary fields from a decision, Scenario: Ordinary approve renders the decision and exits 0 (+3 more)

### Community 1283 - "Tasks"
Cohesion: 0.22
Nodes (8): 0. Owner decisions before implementation, 1. Store and layout, 2. Lifecycle core, 3. Local import, 4. Surfaces, 5. Verification and docs, Tasks, Workflow follow-up

### Community 1284 - "Design: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.12
Nodes (15): Architect review (2026-12-10), Call path: fenced activator `callTool`, redacted data out, Decisions, Design: M7-04b specialist tools on the per-attempt MCP server, Goals / Non-Goals, Listing is computed live, per attempt, from the activator, Migration Plan, Naming: `specialist.<plugin>.<tool>` (+7 more)

### Community 1285 - "Design: M8-05 runbook path fixes (GitHub #79)"
Cohesion: 0.18
Nodes (10): 0. Which requirement governs item 1, 1. `config set` JSON-array parsing (item 1a), 3. Scheduler event de-duplication (item 2), 3a. Correction 2: worker exits apply their lifecycle transition, 4. `logs` one-shot behaviour (item 3), 5. Tests (failing-first, node:test next to the code), Architect review (2026-12-10), Design: M8-05 runbook path fixes (GitHub #79) (+2 more)

### Community 1286 - "Requirement: Design system contract for the marketing site"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Design system contract for the marketing site, Requirement: Original brand assets ship with the site, Scenario: Brand is visible without relying on navigation alone, Scenario: Built CSS carries the design tokens, Scenario: Contrast holds on the marketing surface, Scenario: DESIGN.md documents the locked tokens, Scenario: Expressive PNG is untouched and light-surface only (+3 more)

### Community 1287 - "Decisions"
Cohesion: 0.17
Nodes (11): Context, D1. A mission is a data pack, not code, D2. Chapter states and progress, D3. Flagship chapters (`apartment-maintenance-001`), D4. Research and imported content, D5. Mentor contract, D6. Presets and assistance levels, D7. Flagship reference path (candidate, verified before teaching) (+3 more)

### Community 1288 - "Requirement: Leadership lease expiry and restart"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Leadership lease expiry and restart, Scenario: Expired token writes are refused, Scenario: Lease expiry transfers leadership, Scenario: Live holder renews in place without churn (F8), Scenario: Renewals at the interval keep one epoch over many TTLs (F8), Scenario: Restart reconciles the leadership lease

### Community 1289 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 1290 - "Requirement: Owner-command transitions"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Owner-command transitions, Scenario: Cancelled is terminal and never satisfies a dependency, Scenario: Held draft is never promoted, Scenario: Hold-draft outside draft is refused, Scenario: Mark ready clears the hold, Scenario: Owner pause checkpoints a running task

### Community 1291 - "Tasks: task-lifecycle-controls (IMPL f7d3b67e)"
Cohesion: 0.25
Nodes (7): 1. Store, 2. Controller, 3. Serve/API/execution, 4. Web, 4b. Architect review round (2026-12-14), 5. Verify, Tasks: task-lifecycle-controls (IMPL f7d3b67e)

### Community 1292 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Purpose, Requirement: Resize preserves state, Requirement: Tree overlay below 80 columns, Scenario: Overlay opens and closes, Scenario: Resize preserves selection, Spec Delta

### Community 1293 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: CLI lists the same records read-only, Requirement: TUI management actions use the shared routes, Requirement: TUI renders the shared provider and agent records, Scenario: Disabled agent reads disabled, Scenario: List matches the hub, Scenario: Palette disable posts once and confirms, Scenario: Panes show the registered records (+3 more)

### Community 1294 - "Requirement: Five profiles are editable lists of packs over one core"
Cohesion: 0.25
Nodes (8): Requirement: Five profiles are editable lists of packs over one core, Scenario: Custom preview shows exact effects, Scenario: Declining a custom edit persists nothing, Scenario: Educator profile names authoring and curriculum tooling, Scenario: Professional profile lists engineering adapters only, Scenario: Profile definitions survive restart, Scenario: Student profile names the learning runtime and starter packs, Scenario: Unknown pack in a profile is reported, never fetched

### Community 1295 - "ADDED Requirements"
Cohesion: 0.17
Nodes (10): ADDED Requirements, cli delta, Requirement: Event prune command, Requirement: Store backup and verify commands, Requirement: Store restore command, Scenario: A tampered backup is refused, Scenario: Backup and restore round-trip through the CLI, Scenario: Prune deletes only old events (+2 more)

### Community 1296 - "dependencies"
Cohesion: 0.17
Nodes (12): dependencies, dompurify@3.5.1, lucide-react@1.89.0, markdown-it@15.0.3, motion@15.0.2, react@19.3.1, react-dom@19.3.1, react (+4 more)

### Community 1297 - "DevWeft product capability reconciliation matrix"
Cohesion: 0.18
Nodes (11): Audit-run evidence (this worktree, 2026-12-12), Classification key, Cross-cutting notes, DevWeft product capability reconciliation matrix, Refresh delta summary (2026-12-13, baseline `1da8b31`; no owner acceptance claimed), Refresh-run evidence (2026-12-13, baseline `1da8b31`), Summary counts, Summary counts — footnote refresh (IMPL-MATRIX-FOOTNOTES, 2026-12-13, baseline `8e56bc5`) (+3 more)

### Community 1298 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 1299 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1300 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 1301 - "Requirements"
Cohesion: 0.25
Nodes (7): Purpose, Requirement: Resize preserves state, Requirement: Tree overlay below 80 columns, Requirements, Scenario: Overlay opens and closes, Scenario: Resize preserves selection, tui-responsive Specification

### Community 1302 - "ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components"
Cohesion: 0.29
Nodes (7): ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 1303 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1304 - "Requirement: Controller candidates are built from stored evidence and ranked"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Live listing comes from the runner and the gateway, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart, Scenario: Limit pause from the accounts store applies, Scenario: Listing source failure lists nothing, Scenario: Missing listing keeps the candidate ineligible (+2 more)

### Community 1305 - "2026-12-10-m5-02-web-ui-views/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, Why

### Community 1306 - "Proposal: M6-02 — Local model fit (#53)"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Out of scope, Proposal: M6-02 — Local model fit (#53), Why

### Community 1307 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1308 - "Requirement: Dashboard feature detection"
Cohesion: 0.18
Nodes (10): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard feature detection, Requirement: TUI files pane is read-only and keyboard-bound, Scenario: Dashboard 404 falls back to fixtures, Scenario: File preview from the keyboard, Scenario: Files pane lists the selected project, Scenario: Open goes through the controller endpoint (+2 more)

### Community 1309 - "sea-smoke.mjs"
Cohesion: 0.29
Nodes (7): binary, child, fail(), home, livedataPath, ADR-0016, waitFor()

### Community 1310 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 1311 - "Design: Tasks no-project empty state"
Cohesion: 0.29
Nodes (6): Alternatives rejected, Approach, Context, Design: Tasks no-project empty state, Platforms, Tests

### Community 1312 - "Requirement: Sync triggers and counts"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Sync triggers and counts, Scenario: Manual sync returns counts, Scenario: Registration indexes the project, Scenario: Sync failure never breaks registration, Scenario: Task completion triggers sync

### Community 1313 - "Proposal: task-lifecycle-controls"
Cohesion: 0.29
Nodes (5): Capabilities, Proposal: task-lifecycle-controls, Traceability, What Changes, Why

### Community 1314 - "Proposal"
Cohesion: 0.29
Nodes (6): Impact, Modified Capabilities, New Capabilities, Proposal, What Changes, Why

### Community 1315 - "2026-12-14-watchdog-auto-dispatch/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 1316 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Models (tests first), 2. Views (render tests), 3. Wiring, 4. Verify, Progress notes, Tasks

### Community 1317 - "Web UI project detail: Git remote & GitHub, push, onboarding, removal"
Cohesion: 0.29
Nodes (6): Out of scope, Owner approval required, Traceability, Web UI project detail: Git remote & GitHub, push, onboarding, removal, What changes, Why

### Community 1318 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. OpenSpec change artifacts, 2. Store migration 7 and accessors, 3. Skills inspector (read-only), 5. Verification, 6. Review, Tasks

### Community 1319 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Install Profiles, Purpose, Requirement: The runtime's packaging form is an open owner decision (OA-30), Scenario: Essential never gains the runtime by update, Scenario: Runtime required but packaging undecided

### Community 1320 - "Requirement: Essential footprint is measured as a baseline and regression-checked"
Cohesion: 0.29
Nodes (7): Requirement: Essential footprint is measured as a baseline and regression-checked, Scenario: Baseline recorded on a clean install, Scenario: Low disk fails before mutation, Scenario: No budget set, no invented limit, Scenario: Owner-set budget is enforced exactly as recorded, Scenario: Regression beyond tolerance is reported, not hidden, Scenario: Unmeasurable platform is labelled unverified

### Community 1321 - "Requirement: Switching profiles is previewed, reference-aware and lossless"
Cohesion: 0.29
Nodes (7): Requirement: Switching profiles is previewed, reference-aware and lossless, Scenario: Interrupted switch reconciles on restart, Scenario: Professional disables learning, work survives, Scenario: Re-applying a profile after removal restores content, not state loss, Scenario: Referenced pack is not removed by a switch, Scenario: Runtime disabled, progress retained, Scenario: Runtime removal is not data deletion

### Community 1322 - "Requirement: Capability fits the role"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Capability fits the role, Scenario: Architect without tool calls is allowed, Scenario: Missing reasoning when required, Scenario: Small context is excluded, Scenario: Worker needs tool calls

### Community 1323 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Pack Trust Boundaries, Purpose, Requirement: Every §6.3 threat is tested here or deferred by name, Scenario: Impersonated publisher id refused, Scenario: Negative catalogue is complete and green

### Community 1324 - "website-v2-story/tasks.md"
Cohesion: 0.29
Nodes (6): 0. Gate, 1. Foundation (one worker), 2. Story home (one worker), 3. Modules (one worker per pair), 4. Media (one worker, after 0.1), 5. Quality

### Community 1326 - "4. Flagship mission — A Better Place to Live"
Cohesion: 0.33
Nodes (6): 4.1 Story, 4.2 Roles and MVP, 4.3 Interactive chapters and evidence, 4.4 Reference technical path (candidate, not mandated), 4.5 Reference acceptance tests for the mission, 4. Flagship mission — A Better Place to Live

### Community 1327 - "R-K20: clean Ubuntu install + end-to-end run (new Web UI + TUI) — 2026-12-15"
Cohesion: 0.33
Nodes (5): Cleanup, Environment and exact commands, Failures / findings (with reproduction), R-K20: clean Ubuntu install + end-to-end run (new Web UI + TUI) — 2026-12-15, Results

### Community 1328 - "Master technology register"
Cohesion: 0.25
Nodes (8): Adoption rule, Earlier candidates and supporting infrastructure, Evaluation checkpoint (2026-12-07), Latest owner-supplied resources (30/30), Master technology register, OA-33 learning tools (verified 2026-12-15), Provider catalogue seed categories, R-P01 design companions (verified 2026-12-15)

### Community 1329 - "Requirement: Deleting an in-use provider is refused or reassigned"
Cohesion: 0.18
Nodes (10): ADDED Requirements, provider-accounts Specification, Requirement: Deleting an in-use provider is refused or reassigned, Requirement: Governor provider records carry no credential, Scenario: Account for a registered provider uses the existing flow, Scenario: Base URL change unbinds the key, Scenario: Config rewrite failure is named, not hidden, Scenario: In-use delete without reassignment is refused (+2 more)

### Community 1330 - "Proposal: Render Mermaid diagrams in the Web UI"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal: Render Mermaid diagrams in the Web UI, What Changes, Why

### Community 1331 - "Design — M5-02 web UI views"
Cohesion: 0.17
Nodes (9): Architect review (2026-12-10), Decisions, Dependencies, Design — M5-02 web UI views, Living-spec scenarios: covered here or deferred, M5-01 coverage inventory (verified against source), Platform differences (Linux, macOS, Windows), SaveCheckpointInput (+1 more)

### Community 1332 - "Requirement: Custom CLI agents start only through the leased sandbox path"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Custom CLI agents start only through the leased sandbox path, Requirement: Disabled agents are never leased or started, Scenario: Disable leaves a running worker alone, Scenario: Disabled agent is refused at start, Scenario: Leased custom agent starts with its argv template, Scenario: Relative or writable executable is refused at save, Scenario: Template with shell syntax is refused at save (+2 more)

### Community 1333 - "Requirement: Navigation, search, palette, help, quit"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Purpose, Requirement: Navigation, search, palette, help, quit, Scenario: f filters the current list, Scenario: Help lists real bindings, Scenario: q exits without stopping workers, Scenario: q inside Help closes Help, never the app, Scenario: q typed in palette is query text (+2 more)

### Community 1334 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1335 - "Requirement: Empty or corrupt index fails safe"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Empty or corrupt index fails safe, Scenario: Search after corruption triggers rebuild, Scenario: Search before first sync, Scenario: Synced-empty is distinguishable

### Community 1336 - "2026-12-14-watchdog-auto-dispatch/tasks.md"
Cohesion: 0.33
Nodes (5): 1. Dispatch list (tests first), 2. Decision (pure, tests first), 3. Actions, 4. Docs, 5. Verify

### Community 1337 - "Design"
Cohesion: 0.33
Nodes (5): Context, Design, Goals / Non-Goals, Migration Plan, Risks / Trade-offs

### Community 1338 - "Web UI functional-audit fixes (R-N07)"
Cohesion: 0.33
Nodes (5): Owner approval, Traceability, Web UI functional-audit fixes (R-N07), What changes, Why

### Community 1339 - "Requirement: Admission refuses hostile entries and writes nothing outside staging"
Cohesion: 0.33
Nodes (6): Requirement: Admission refuses hostile entries and writes nothing outside staging, Scenario: Case-colliding entries refused, Scenario: Deceptive name refused, Scenario: Entry swapped between walk and copy aborts admission, Scenario: Symlink is refused, never followed, Scenario: Traversal entry refused

### Community 1340 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1341 - "Requirement: Setup discovery and dashboard endpoints"
Cohesion: 0.25
Nodes (8): Requirement: Setup discovery and dashboard endpoints, Scenario: Dashboard read returns the summary shape, Scenario: Discovery read returns the cached report, Scenario: Overview KPIs come from stored controller data, Scenario: Provider test delegates and validates its body, Scenario: Refresh is local-only and rescans, Scenario: Unknown KPI stays null, never guessed, Scenario: Unwired seam answers 501

### Community 1342 - "Requirement: Owner-command transitions"
Cohesion: 0.33
Nodes (6): Requirement: Owner-command transitions, Scenario: Cancelled is terminal and never satisfies a dependency, Scenario: Held draft is never promoted, Scenario: Hold-draft outside draft is refused, Scenario: Mark ready clears the hold, Scenario: Owner pause checkpoints a running task

### Community 1343 - "Requirement: Lifecycle actions confirm before sending"
Cohesion: 0.33
Nodes (6): Requirement: Lifecycle actions confirm before sending, Scenario: Armed confirmation lists only its keys, Scenario: Cancel sends nothing and shows the reason, Scenario: Confirm-out sends nothing, Scenario: Empty note refuses locally, Scenario: Other keys during confirmation explain themselves

### Community 1344 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1345 - "recommend.test.ts"
Cohesion: 0.33
Nodes (3): DeviceProfile, recommendLocalCandidate(), ADR-0021

### Community 1346 - "website/test/brand-parity.test.ts"
Cohesion: 0.07
Nodes (20): MODULE_DIR, moduleSources, ADR-0028, tsFiles(), ACCOUNT, LEAD, stubFetch(), StubResponse (+12 more)

### Community 1347 - "11. GitHub README redesign — `docs/foundation`"
Cohesion: 0.40
Nodes (5): 11.1 Content and visual structure, 11.2 GitHub-compatible interactivity, 11.3 Sample README opening (copy direction only), 11.4 README acceptance, 11. GitHub README redesign — `docs/foundation`

### Community 1348 - "6. Research, design and specialist integrations"
Cohesion: 0.40
Nodes (5): 6.1 Functional requirements, 6.2 Integration candidate shortlist, 6.3 Free LLM access and provider governance, 6.4 Broader optional tool register, 6. Research, design and specialist integrations

### Community 1349 - "8. Proposed architecture and implementation contracts"
Cohesion: 0.40
Nodes (5): 8.1 Suggested responsibilities and contracts, 8.2 Mission-as-code format, 8.3 Simulation and assessment, 8.4 Security, accessibility, device and operational constraints, 8. Proposed architecture and implementation contracts

### Community 1350 - "opencode.json"
Cohesion: 0.33
Nodes (5): disabled_providers, enabled_providers, model, $schema, small_model

### Community 1351 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1-5), 3. Integration, Tasks

### Community 1352 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1353 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1354 - "Requirement: Task lifecycle subcommands"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli delta, Requirement: Task lifecycle subcommands, Scenario: cancel posts cancel command and prints status, Scenario: cancel refusal maps to exit 1 naming current state, Scenario: delete posts delete command, Scenario: edit sends patch fields, Scenario: request-changes requires a note (+2 more)

### Community 1355 - "2026-12-10-m2-06-leadership/proposal.md"
Cohesion: 0.40
Nodes (4): Out of scope and approval, Traceability, What changes, Why

### Community 1356 - "cli/remote.test.ts"
Cohesion: 0.20
Nodes (7): RemoteApiClient, RemoteView, Captured, fakeIo(), run(), setupLive(), ADR-0017

### Community 1357 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Owner approval, Proposal, Traceability, What Changes, Why

### Community 1358 - "Worker procedure"
Cohesion: 0.29
Nodes (7): Architect lease (ADR-040), Continuation and the 75% context rule (auto-dispatch), Recovery (architect), Rules, Steps, Task template and worker questions, Worker procedure

### Community 1359 - "cli/roles.test.ts"
Cohesion: 0.20
Nodes (6): RolesApiClient, Captured, fakeIo(), run(), setupLive(), ADR-0041

### Community 1360 - "Requirement: First-run setup offers a profile with a full plan before any mutation"
Cohesion: 0.40
Nodes (5): Requirement: First-run setup offers a profile with a full plan before any mutation, Scenario: Essential setup downloads nothing, Scenario: Paid or unknown-cost pack fails closed at the plan, Scenario: Setup can be skipped and resumed, Scenario: Setup plan for Student is inspected before approval

### Community 1361 - "Requirement: Each declared capability is prompted separately before activation"
Cohesion: 0.40
Nodes (5): Requirement: Each declared capability is prompted separately before activation, Scenario: Changed pack re-prompts, Scenario: Declining everything installs data-only, Scenario: Dependency capabilities are not inherited, Scenario: One capability denied, others unaffected

### Community 1362 - "Requirement: Executables are refused at admission for local packs"
Cohesion: 0.40
Nodes (5): Requirement: Executables are refused at admission for local packs, Scenario: Built-in plugin admission unchanged, Scenario: Disguised binary refused, Scenario: Executable hook still refused, Scenario: Staged copy can never become runnable by copying

### Community 1363 - "Requirement: The sandbox floor is absolute; packs execute no code"
Cohesion: 0.40
Nodes (5): Requirement: The sandbox floor is absolute; packs execute no code, Scenario: Reading a pack needs no sandbox, Scenario: Required level unavailable refuses, never downgrades, Scenario: Validator below L2 is refused, Scenario: Windows L0-only host refuses pack execution honestly

### Community 1364 - "renderDiagram"
Cohesion: 0.22
Nodes (9): Decisions, Evidence notes, Re-review correction: secure-list replaces text stripping (2026-12-14), Tasks: Render Mermaid diagrams in the Web UI, mermaid@12.4.1, diagramRenderOptions(), loadMermaid(), renderDiagram() (+1 more)

### Community 1365 - "Requirement: Knowledge search view (DW-013, ADR-025)"
Cohesion: 0.40
Nodes (5): Requirement: Knowledge search view (DW-013, ADR-025), Scenario: Never-synced project is honest, Scenario: No index yet state, Scenario: Search returns highlighted results, Scenario: Synced empty result reads as no-match

### Community 1366 - "Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028)"
Cohesion: 0.40
Nodes (5): Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028), Scenario: Connect with chosen scopes, Scenario: Disconnect requires confirmation, Scenario: Insufficient scope disables mutation controls, Scenario: No remote configured is a quiet empty state

### Community 1367 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 1368 - "Requirement: Design-token system with checked contrast"
Cohesion: 0.20
Nodes (9): MODIFIED Requirements, Requirement: Design-token system with checked contrast, Scenario: Dark theme is the default, light theme selectable, Scenario: Glass composite still passes, Scenario: Interactive targets meet the size floor, Scenario: Token drift fails the check, Scenario: Token pairs meet AA contrast, Scenario: Wordmark gradient meets AA (+1 more)

### Community 1369 - "10. Public marketing website requirements"
Cohesion: 0.50
Nodes (4): 10.1 Information architecture and copy direction, 10.2 Interactive website experience, 10.3 Website acceptance, 10. Public marketing website requirements

### Community 1370 - "3. Learning product requirements"
Cohesion: 0.50
Nodes (4): 3.1 Learning workflow and state, 3.2 Mentor behaviour contract, 3.3 Bring Your Own Problem, 3. Learning product requirements

### Community 1371 - "R-K20 F4/F5/F6 fixes — evidence (rk20-ui-fixes) — 2026-12-15"
Cohesion: 0.50
Nodes (3): Findings, R-K20 F4/F5/F6 fixes — evidence (rk20-ui-fixes) — 2026-12-15, Shots

### Community 1372 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Artefact versions are retained and addressed exactly, Requirement: Rejected imports store nothing, Requirement: Research artefacts are stored by content hash with licence and provenance, Scenario: Identical content is stored once, Scenario: Import returns its hash, licence and provenance, Scenario: Links stay pinned to the cited version, Scenario: Oversized import is refused whole (+1 more)

### Community 1373 - "Requirement: Provider mutations require a human principal"
Cohesion: 0.20
Nodes (9): ADDED Requirements, client-api Specification, Requirement: Provider and agent management routes, Requirement: Provider mutations require a human principal, Scenario: Bad Origin is refused before any mutation, Scenario: List returns records over the existing contract, Scenario: Local scope may disable a provider, Scenario: Non-human principal cannot enable a provider (+1 more)

### Community 1374 - "Task ↔ OpenSpec synchronisation (R-U03)"
Cohesion: 0.20
Nodes (9): Capabilities, Modified capabilities, New capabilities, Out of scope, Owner approval required, Summary, Task ↔ OpenSpec synchronisation (R-U03), Traceability (+1 more)

### Community 1375 - "Requirement: Change metadata is served from the project tree"
Cohesion: 0.20
Nodes (9): ADDED Requirements, client-api delta — task ↔ OpenSpec synchronisation, Requirement: Change metadata is served from the project tree, Requirement: Spec sync endpoint is explicit, Scenario: Change list reads metadata from the project tree, Scenario: Create without changeName is refused, Scenario: Link accepted on manual create, Scenario: Sync rewrites checkboxes and reports counts (+1 more)

### Community 1376 - "ADDED Requirements"
Cohesion: 0.20
Nodes (10): ADDED Requirements, Requirement: Acceptance screenshots at three sizes, Requirement: KPI strip tiles, Requirement: Mission Control layout at 160×44, Scenario: 160×44 matches the approved mockup regions, Scenario: Empty session still shows the frame, Scenario: Narrow captures degrade, never overflow, Scenario: Three sizes captured side by side (+2 more)

### Community 1377 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Integration activity shows the merge commit, Scenario: Integrated task shows its merge SHA

### Community 1378 - "Requirement: Core and optional components are classified, and Essential is core only"
Cohesion: 0.50
Nodes (4): Requirement: Core and optional components are classified, and Essential is core only, Scenario: Clean Essential install is lean and offline, Scenario: Optional component is never silently core, Scenario: Professional hides learning without losing engineering

### Community 1379 - "Requirement: Per-profile disk use is visible and measured"
Cohesion: 0.50
Nodes (4): Requirement: Per-profile disk use is visible and measured, Scenario: Doctor reports profile and footprint honestly, Scenario: Storage views agree across surfaces, Scenario: Two profiles sharing a pack count it once

### Community 1380 - "Requirement: Admission enforces expansion bounds before activation"
Cohesion: 0.50
Nodes (4): Requirement: Admission enforces expansion bounds before activation, Scenario: Archive bomb refused during expansion, Scenario: Disk exhaustion rolls back cleanly, Scenario: Oversized single file refused

### Community 1381 - "Requirement: Integrity failure discards staging and records quarantine"
Cohesion: 0.50
Nodes (4): Requirement: Integrity failure discards staging and records quarantine, Scenario: Quarantine adds no lifecycle state, Scenario: Quarantined digest stays refused until cleared, Scenario: Substituted bytes detected

### Community 1382 - "Requirement: Pack content is data, never instructions"
Cohesion: 0.50
Nodes (4): Requirement: Pack content is data, never instructions, Scenario: Prompt injection in a mission stays inert, Scenario: Starter code is copied, never run, Scenario: Tracking asset is not fetched

### Community 1383 - "Requirement: Trust tiers are derived by the host, never declared"
Cohesion: 0.50
Nodes (4): Requirement: Trust tiers are derived by the host, never declared, Scenario: Official-looking local pack stays local, Scenario: Tier and lifecycle state are separate facts, Scenario: Tier is shown with provenance facts

### Community 1384 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 1385 - "Tasks"
Cohesion: 0.20
Nodes (9): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 2. Delegation, claims and review exercises (implementation, after `learning-primitives-and-progress`), 3. Safe MCP example and model choice (implementation), 4. Model Arena (implementation), 5. Evidence, assessment labelling and surfaces (implementation), 6. Validation and handover, Tasks (+1 more)

### Community 1386 - "Tasks"
Cohesion: 0.20
Nodes (9): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 2. Virtual company simulation (implementation, after `learning-paths` + primitives), 3. Founder path (implementation), 4. Specialist tracks (implementation), 5. Career rehearsal and paths (implementation), 6. Validation and handover, Tasks (+1 more)

### Community 1387 - "Tasks"
Cohesion: 0.20
Nodes (9): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 2. Contribution pathway (implementation, after `learning-paths` + primitives), 3. Team projects (implementation), 4. Educator workspace (implementation), 5. Consent, assistance and viva (implementation), 6. Validation and handover, Tasks (+1 more)

### Community 1388 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Sequencing and approvals, Traceability, What Changes (+1 more)

### Community 1389 - "createArchitectureLab"
Cohesion: 0.36
Nodes (10): createArchitectureLab(), addVariant(), getDocument(), getVariant(), listVariants(), recordDecision(), recordFigure(), refused() (+2 more)

### Community 1391 - "Requirement: Project registry endpoints"
Cohesion: 0.50
Nodes (4): Requirement: Project registry endpoints, Scenario: Non-git path refused, Scenario: Registered project is listed, Scenario: Removal with live tasks refused

### Community 1392 - "ADR-043: Freeze the `pack.json` envelope (v1) and folder-only import"
Cohesion: 0.22
Nodes (8): ADR-043: Freeze the `pack.json` envelope (v1) and folder-only import, Alternatives considered, Consequences of accepting, Context, Decision needed, Decision proposed, Explicitly not frozen here, Reversal

### Community 1393 - "Requirement: Live dispatched workers are re-verified on every check"
Cohesion: 0.50
Nodes (4): Requirement: Live dispatched workers are re-verified on every check, Scenario: Correct runtime label is left alone, Scenario: Mid-session switch to another model fails closed, Scenario: Unobservable periodic check leaves the session alone

### Community 1394 - "Requirement: Spawned worker model is verified before work proceeds"
Cohesion: 0.50
Nodes (4): Requirement: Spawned worker model is verified before work proceeds, Scenario: Correct model verified, Scenario: Mismatch notifies the architect once and spends recovery, Scenario: Wrong model fails closed

### Community 1395 - "Requirement: Key strip and help show only valid actions"
Cohesion: 0.50
Nodes (4): Requirement: Key strip and help show only valid actions, Scenario: No key letter twice, Scenario: No local scope, Scenario: Ready task strip

### Community 1396 - "playwright-smoke.mjs"
Cohesion: 0.25
Nodes (8): consoleMsgs, failed, failedReqs, pageErrors, rec(), results, strip(), uiUrl

### Community 1397 - "Requirement: Focus is retained across dialogs and view switches"
Cohesion: 0.50
Nodes (4): Requirement: Focus is retained across dialogs and view switches, Scenario: Cancelled dialog returns focus to its trigger, Scenario: Cancelled inline form returns focus to its opener, Scenario: View switch focuses the new heading

### Community 1398 - "Requirement: Local-models route is read-only behind admission"
Cohesion: 0.50
Nodes (4): Requirement: Local-models route is read-only behind admission, Scenario: Gateway routes and non-local candidates are excluded, Scenario: Unadmitted request is refused before the seam, Scenario: Unwired seam answers 501

### Community 1399 - "Requirement: Pairing code has a one-time lifecycle in the UI"
Cohesion: 0.50
Nodes (4): Requirement: Pairing code has a one-time lifecycle in the UI, Scenario: Code removed on close, Scenario: Code shows with countdown, then is removed at expiry, Scenario: Issuance refusal shows the server message

### Community 1400 - "Requirement: Settings Local models recommends only fitting eligible models"
Cohesion: 0.50
Nodes (4): Requirement: Settings Local models recommends only fitting eligible models, Scenario: No local-access model remains, Scenario: No stated sizes is an honest empty recommendation state, Scenario: Recommended row requires fit and eligibility

### Community 1401 - "2026-12-10-m2-09-provider-quota-view/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 1402 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 1403 - "Tasks"
Cohesion: 0.22
Nodes (8): 1. Canonical token source and parity checks, 2. Web UI token re-pointing (packages/web), 3. Website contract reconciliation (packages/website), 4. TUI palette adapter (packages/devweft), 5. Derivative logo assets, 6. Validation and handover, Tasks, Workflow follow-up

### Community 1404 - "2026-12-15-design-companions/proposal.md"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval, Traceability, What Changes, Why

### Community 1405 - "Requirement: L0 is always available with clone, allowlist, group kill and limits"
Cohesion: 0.50
Nodes (4): Requirement: L0 is always available with clone, allowlist, group kill and limits, Scenario: L0 components present on Linux and macOS, Scenario: L0 components present on Windows, Scenario: Resource limits bound a runaway worker (Linux)

### Community 1406 - "1. Vision and outcome"
Cohesion: 0.67
Nodes (3): 1.1 Audiences and experience presets, 1.2 Product success, 1. Vision and outcome

### Community 1407 - "7. Free Resource Catalogue and project cost governance"
Cohesion: 0.67
Nodes (3): 7.1 Requirements, 7.2 Example apartment pilot resource plan, 7. Free Resource Catalogue and project cost governance

### Community 1408 - "9. Product UX — Control Center and Mission Control"
Cohesion: 0.67
Nodes (3): 9.1 Control Center (local web UI), 9.2 Mission Control (TUI) and CLI, 9. Product UX — Control Center and Mission Control

### Community 1409 - "2026-12-15-learning-paths/proposal.md"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, New Capabilities, Out of scope, Sequencing and approvals, Traceability, What Changes, Why

### Community 1410 - "Requirement: Profile state is offline, controller-owned and network-free"
Cohesion: 0.67
Nodes (3): Requirement: Profile state is offline, controller-owned and network-free, Scenario: Profile readable offline after registry loss, Scenario: Read-only profile views mutate nothing

### Community 1411 - "Requirement: Profiles are distinct from config and UX presets"
Cohesion: 0.67
Nodes (3): Requirement: Profiles are distinct from config and UX presets, Scenario: Profile switch leaves presets untouched, Scenario: Student config preset is not the Student profile

### Community 1412 - "Requirement: Profiles never widen spend, permissions or trust"
Cohesion: 0.67
Nodes (3): Requirement: Profiles never widen spend, permissions or trust, Scenario: Profile selection grants no pack permission, Scenario: Student profile does not widen spend

### Community 1413 - "Requirement: Denied and unasked capabilities fail closed"
Cohesion: 0.67
Nodes (3): Requirement: Denied and unasked capabilities fail closed, Scenario: Grant does not buy a paid model, Scenario: Unanswered prompt in a non-interactive run

### Community 1414 - "Requirement: Revoked packs cannot execute; learner work is retained"
Cohesion: 0.67
Nodes (3): Requirement: Revoked packs cannot execute; learner work is retained, Scenario: Revoked pack launch blocked, Scenario: Revoked pack reading preserved

### Community 1415 - "Requirement: Rollback and freeze never resurrect superseded content"
Cohesion: 0.67
Nodes (3): Requirement: Rollback and freeze never resurrect superseded content, Scenario: Downgrade of a pinned instance refused, Scenario: Offline import states its freshness limit

### Community 1416 - "Requirement: Secret-shaped content refuses admission"
Cohesion: 0.67
Nodes (3): Requirement: Secret-shaped content refuses admission, Scenario: Key-shaped text refused, Scenario: Ordinary prose is admitted

### Community 1417 - "Proposal: tui-mission-control-v2"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal: tui-mission-control-v2, Traceability, What Changes, Why

### Community 1418 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Purpose, Requirement: Global search over the shared endpoint, Requirement: TUI lists consume the paginated contract, Scenario: Board page turn fetches the next page, Scenario: Endpoint absent renders the refusal, Scenario: Slash searches across kinds, Spec Delta: tui

### Community 1419 - "Requirement: Owner lifecycle commands"
Cohesion: 0.67
Nodes (3): Requirement: Owner lifecycle commands, Scenario: Cancel of a running task stops the attempt first, Scenario: Retry and request-changes create linked follow-ups

### Community 1420 - "Requirement: Tick result surfaces the reconciliation outcome"
Cohesion: 0.67
Nodes (3): Requirement: Tick result surfaces the reconciliation outcome, Scenario: Existing consumers are unaffected, Scenario: Leased work needs no classification

### Community 1421 - "Tasks"
Cohesion: 0.22
Nodes (8): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 3. Architecture Lab (implementation), 4. Failure Academy (implementation), 5. Evidence, assessment labelling and surfaces (implementation), 6. Validation and handover, Tasks, Workflow follow-up

### Community 1422 - "Requirement: Observable classifications, deadlines, and refusals"
Cohesion: 0.67
Nodes (3): Requirement: Observable classifications, deadlines, and refusals, Scenario: Refusals are logged deterministically, Scenario: Status explains why an architect is ineligible

### Community 1423 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Event history indexes, Requirement: Event retention prune, Scenario: Empty prune adds no audit event, Scenario: Fresh and upgraded stores carry the indexes, Scenario: History and prune queries use the indexes, Scenario: Only old events are deleted, store delta

### Community 1424 - "Requirement: Resource-gated automatic launch"
Cohesion: 0.67
Nodes (3): Requirement: Resource-gated automatic launch, Scenario: Eligible task launches with the fixed route, Scenario: Low memory defers launch

### Community 1425 - "Requirement: Strict quota-evidence architect identity"
Cohesion: 0.67
Nodes (3): Requirement: Strict quota-evidence architect identity, Scenario: Contaminated by-name evidence is reconciled, Scenario: No cross-architect legacy fallback when sid is absent

### Community 1426 - "Requirement: Skill decision subcommands render their own decision results"
Cohesion: 0.22
Nodes (9): Requirement: Skill decision subcommands render their own decision results, Scenario: Admission refusal exits 3 with no state change, Scenario: Approve at review renders the review kind, Scenario: Decision `--json` is the returned result verbatim, Scenario: No rendering path reads summary fields from a decision, Scenario: Ordinary approve renders the decision and exits 0, Scenario: Ordinary refusal prints the envelope and exits 1, Scenario: Override renders the override decision (+1 more)

### Community 1427 - "Requirement: Widening project values are ignored, reported and approval-bound"
Cohesion: 0.22
Nodes (9): Requirement: Widening project values are ignored, reported and approval-bound, Scenario: A fresh clone grants nothing extra, Scenario: Approval does not transfer to another project, Scenario: Changed widening values ask again, Scenario: Local approval bound to the widening hash takes effect, Scenario: Widening a budget is ignored and reported, Scenario: Widening approvals is ignored and reported, Scenario: Widening egress is ignored and reported (+1 more)

### Community 1428 - "Requirement: Checked-out ai/integration refuses integration"
Cohesion: 0.67
Nodes (3): Requirement: Checked-out ai/integration refuses integration, Scenario: Clean checked-out ai/integration refuses, Scenario: Linked worktree on ai/integration refuses

### Community 1429 - "onboard.test.ts"
Cohesion: 0.22
Nodes (4): OnboardApiClient, IoCapture, serverSetup(), ADR-0017

### Community 1430 - "research-links.test.ts"
Cohesion: 0.22
Nodes (5): Fixture, LABELS, makeFixture(), ADR-0025, ADR-0026

### Community 1431 - "Requirement: Task contract"
Cohesion: 0.40
Nodes (5): Requirement: Task contract, Scenario: Architect plans a task in draft state, Scenario: Incomplete draft stays out of the scheduler, Scenario: Manual create with a new change name, Scenario: Task carries its change link

### Community 1432 - "Requirement: Work continues without an architect"
Cohesion: 0.67
Nodes (3): Requirement: Work continues without an architect, Scenario: Ready work continues with no eligible architect, Scenario: Review waits with no eligible reviewer

### Community 1433 - "companions-screenshots-2026-12-15/capture.mjs"
Cohesion: 0.25
Nodes (8): consoleMsgs, failed, failedReqs, pageErrors, rec(), results, strip(), uiUrl

### Community 1434 - "Requirement: Footer hints fit whole at 120 cols"
Cohesion: 0.67
Nodes (3): Requirement: Footer hints fit whole at 120 cols, Scenario: 120-col footer drops whole hints, Scenario: q quit survives at narrow widths

### Community 1435 - "brand-derivatives.test.ts"
Cohesion: 0.25
Nodes (7): ARTWORK, brandDir, ICON_SIZES, pkgDir, readBrand(), VECTOR_ASSETS, viewBox()

### Community 1436 - "Requirement: TUI lifecycle keys act on the selected task"
Cohesion: 0.67
Nodes (3): Requirement: TUI lifecycle keys act on the selected task, Scenario: Cancel a running task, Scenario: Invalid key sends nothing

### Community 1437 - "Requirement: Agent plugin offers disclose changes and install only after consent"
Cohesion: 0.67
Nodes (3): Requirement: Agent plugin offers disclose changes and install only after consent, Scenario: Confirmed install shows the commands that ran, Scenario: Install requires the confirm dialog

### Community 1438 - "Requirement: Approvals request-changes"
Cohesion: 0.67
Nodes (3): Requirement: Approvals request-changes, Scenario: Confirm sends one command, Scenario: Note is required before confirming

### Community 1439 - "ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development"
Cohesion: 0.33
Nodes (6): ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development, Alternatives, Consequences, Context, Decision, Reversal

### Community 1440 - "Requirement: Choose architects editor"
Cohesion: 0.67
Nodes (3): Requirement: Choose architects editor, Scenario: Reorder is keyboard-operable and confirmed, Scenario: Save refusal keeps the draft

### Community 1441 - "Requirement: GitHub connect without tokens (DW-014; ADR-028)"
Cohesion: 0.67
Nodes (3): Requirement: GitHub connect without tokens (DW-014; ADR-028), Scenario: Missing read-issues scope refuses visibly, Scenario: Open PR reports the URL

### Community 1442 - "Learning, design and zero-cost product expansion: reconciliation plan"
Cohesion: 0.25
Nodes (8): 1. Baseline and overlap, 2. Decisions taken under the mandate, 3. OpenSpec change plan and roadmap placement, 3a. Phase Q: modular packs and community ecosystem, 4. Owner actions, 5. Website and README content inventory, 6. Next eligible tasks, Learning, design and zero-cost product expansion: reconciliation plan

### Community 1443 - "review-workflow.test.ts"
Cohesion: 0.40
Nodes (4): stubFetch(), StubResponse, ADR-0019, withFetch()

### Community 1444 - "Requirement: Mermaid diagrams sandboxed"
Cohesion: 0.40
Nodes (5): Requirement: Mermaid diagrams sandboxed, Scenario: Diagram loads only when viewed, Scenario: Diagram renders to sanitised SVG, Scenario: Malicious diagram cannot run script, Scenario: Source stays reachable and editable

### Community 1445 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Open Questions, Platform differences, Risks / Trade-offs

### Community 1446 - "Requirement: New task can be saved as a held draft"
Cohesion: 0.67
Nodes (3): Requirement: New task can be saved as a held draft, Scenario: Mark ready releases the held draft, Scenario: Saved-as-draft task is not leased

### Community 1447 - "Requirement: Overview matches the brand-guide mock"
Cohesion: 0.67
Nodes (3): Requirement: Overview matches the brand-guide mock, Scenario: No decorative panels, Scenario: Recovery from a real pause

### Community 1448 - "Requirement: Paired devices revoke with confirmation"
Cohesion: 0.67
Nodes (3): Requirement: Paired devices revoke with confirmation, Scenario: Revoke confirms then sends one request, Scenario: Unscoped session sees no revoke control

### Community 1449 - "Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019)"
Cohesion: 0.50
Nodes (4): Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019), Scenario: Files tab reachable and keyboard navigable, Scenario: Register project reuses the existing flow, Scenario: Row click opens the detail page

### Community 1450 - "Requirement: Projects page lists registered projects"
Cohesion: 0.67
Nodes (3): Requirement: Projects page lists registered projects, Scenario: No projects registered, Scenario: Switching project from the Projects page

### Community 1451 - "Requirement: Themes and no-colour rendering"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Themes and no-colour rendering, Scenario: NO_COLOR renders without colour, Scenario: PALETTE tones match the shared source, Scenario: Status survives no-colour and quantisation, Scenario: Theme cycles on t, Spec Delta: tui

### Community 1452 - "Requirement: Push task branches with preview (DW-014; ADR-028)"
Cohesion: 0.67
Nodes (3): Requirement: Push task branches with preview (DW-014; ADR-028), Scenario: Confirmed push reports each branch outcome, Scenario: Refusal pushes nothing

### Community 1453 - "Requirement: Remove project with typed confirmation (DW-004; ADR-017)"
Cohesion: 0.67
Nodes (3): Requirement: Remove project with typed confirmation (DW-004; ADR-017), Scenario: Non-empty project removal is refused by the controller, Scenario: Typed name enables removal

### Community 1454 - "Requirement: Roles live preview"
Cohesion: 0.67
Nodes (3): Requirement: Roles live preview, Scenario: Blocked role shows its reasons, Scenario: Preview names the resolved model per role

### Community 1455 - "Proposal"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, What Changes, Why

### Community 1456 - "Requirement: Reasons form a closed set, are all reported, in canonical order"
Cohesion: 0.25
Nodes (7): ADDED Requirements, MODIFIED Requirements, provider-eligibility Specification, Requirement: Reasons form a closed set, are all reported, in canonical order, Scenario: All applicable reasons reported together, Scenario: Disabled provider reports provider-disabled in position, Scenario: Multiple failures reported together in canonical order

### Community 1457 - "Requirement: Skill registry lifecycle (DW-012, ADR-024)"
Cohesion: 0.67
Nodes (3): Requirement: Skill registry lifecycle (DW-012, ADR-024), Scenario: Command matrix by state, Scenario: Confirm before send

### Community 1458 - "Requirement: Spacing and control geometry follow the guide"
Cohesion: 0.50
Nodes (4): Requirement: Spacing and control geometry follow the guide, Scenario: Desktop spacing at 1440px and compact at 390px, Scenario: Loading button announces busy, Scenario: No page-local control families remain

### Community 1459 - "MODIFIED Requirements"
Cohesion: 0.25
Nodes (8): MODIFIED Requirements, Requirement: Help lists the actual bindings, Requirement: Owner can steer a task from the terminal, Scenario: Documented bindings are exactly the acted-on bindings, Scenario: Esc steps back from the composer, Scenario: Help/keymap consistency is enforced, Scenario: Note sent, Scenario: Terminal task

### Community 1460 - "2026-12-10-m6-02-local-models/tasks.md"
Cohesion: 0.40
Nodes (4): 1. OpenSpec change, 2. localmodels module (tests first), 3. Checks, 4. Review

### Community 1461 - "Design: Render Mermaid diagrams in the Web UI"
Cohesion: 0.40
Nodes (4): Design: Render Mermaid diagrams in the Web UI, Goals / Non-Goals, Migration Plan, Risks / Trade-offs

### Community 1462 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Demo seeder (`scripts/demo/seed.ts`), 2. Tests (`scripts/demo/seed.test.ts`), 3. Documentation and validation, Tasks

### Community 1463 - "MODIFIED Requirements"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Purpose, Requirement: Explicit failure and empty states, Scenario: Controller unreachable is shown with retry, Scenario: Empty list never renders blank, Scenario: Not admitted directs to re-bootstrap, Spec Delta: web-ui

### Community 1464 - "2026-12-18-cli-task-lifecycle-subcommands/proposal.md"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Out of scope, Sequencing and approvals, Traceability, What Changes, Why

### Community 1465 - "2026-12-18-gap-analysis-uncommitted/design.md"
Cohesion: 0.25
Nodes (7): 1. Bootstrap TTL (api.ts), 2. Opencode testedRange (execution/index.ts), 3. Motion-gate overlay fix (styles.css), Context, Design, Open Questions, Tests

### Community 1466 - "Requirement: Task lifecycle subcommands"
Cohesion: 0.25
Nodes (8): Requirement: Task lifecycle subcommands, Scenario: cancel posts cancel command and prints status, Scenario: cancel refusal maps to exit 1 naming current state, Scenario: delete posts delete command, Scenario: edit sends patch fields, Scenario: request-changes requires a note, Scenario: request-changes sends note, Scenario: unreachable controller exits 4

### Community 1468 - "Requirement: Views cover control surface"
Cohesion: 0.25
Nodes (8): Requirement: Views cover control surface, Scenario: Dashboard route fixture is not a section placeholder, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data, Scenario: Placeholder section renders contract fixture, Scenario: Setup wizard and providers hub load their data, Scenario: Tasks for a selected project still loads, Scenario: Tasks with no project selected shows guidance

### Community 1469 - "Demo workspace seeder (R-U06 / UF-11)"
Cohesion: 0.40
Nodes (4): Demo workspace seeder (R-U06 / UF-11), Run the UI against the demo home, Seed a demo home, Test

### Community 1470 - "manual.test.ts"
Cohesion: 0.25
Nodes (5): MAX_DESIGN_EXPORT_BYTES, PNG_BYTES, ADR-0017, ADR-0021, ADR-0028

### Community 1471 - "Requirement: M1 key inventory, defaults and widening-hash approval binding"
Cohesion: 0.33
Nodes (6): Requirement: M1 key inventory, defaults and widening-hash approval binding, Scenario: Approval bound to the widening hash takes effect, Scenario: Approval does not transfer to another project, Scenario: Changed widening values lose the approval, Scenario: Every trust setting declares a wider direction, Scenario: Unknown schema identifier is rejected

### Community 1472 - "Requirement: Project files only tighten trust settings"
Cohesion: 0.33
Nodes (6): Requirement: Project files only tighten trust settings, Scenario: Project lowers a budget, Scenario: Project makes approvals stricter, Scenario: Project narrows allowed runners, Scenario: Project shrinks the egress allowlist, Scenario: Schema declares the wider direction per trust setting

### Community 1474 - "2026-12-10-m3-08-release-0-3-wiring/design.md"
Cohesion: 0.50
Nodes (3): Context, Decisions, Risks / Trade-offs

### Community 1476 - "professional-skills.test.ts"
Cohesion: 0.25
Nodes (4): createMemoryProfessionalSkillsStore(), gitConflictLabSteps(), ScratchCommandRunner, ADR-0013

### Community 1478 - "ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation"
Cohesion: 0.29
Nodes (7): ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation, Codex native allocation, Consequences, Decision, Resource-gated dispatch (owner instruction 2026-12-14), Reversal, Verified facts (2026-12-09)

### Community 1479 - "SEA Notices Retest — evidence"
Cohesion: 0.29
Nodes (7): 1. Environment and build (Node 26), 2. Isolated install (binary alone), 3. `about --licences` from the alone-dir, 4. Serve + `/v1/about/licences` on a free loopback port, Baseline (verified), Result, SEA Notices Retest — evidence

### Community 1480 - "IMPL-AUDIT-08 — prechecks (agent-run, 2026-12-13)"
Cohesion: 0.29
Nodes (6): 1. Build + tests (exit codes observed), 2. Dist-only serving + meta audit, 3. "No live URL exists" check, 4. What was NOT done, IMPL-AUDIT-08 — prechecks (agent-run, 2026-12-13), Skills applied

### Community 1481 - "Design"
Cohesion: 0.29
Nodes (6): Context, Design, Goals / Non-Goals, Migration Plan, Open questions, Risks / Trade-offs

### Community 1482 - "Design: M2-01 Provider catalogue"
Cohesion: 0.29
Nodes (6): Design: M2-01 Provider catalogue, Failure states, Open questions settled here, Platform differences (ADR-023), Refresh (opt-in only, ADR-035), Store migration 4

### Community 1483 - "Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit), What Changes

### Community 1484 - "Design"
Cohesion: 0.29
Nodes (6): Context, Decisions, Design, Goals / Non-Goals, Open questions, Risks / Trade-offs

### Community 1485 - "Design"
Cohesion: 0.29
Nodes (6): Context, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 1486 - "Requirement: editor.command names the user's editor, user layer only"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: editor.command names the user's editor, user layer only, Scenario: Defaults keep the editor unset, Scenario: Project file cannot set the editor, Scenario: User value takes effect, Spec Delta: configuration

### Community 1487 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Specification (this change), 3. Artefact storage and links (future implementation change), 4. Isolation and export (future implementation change), 5. Verification (future implementation change), Tasks, Workflow follow-up

### Community 1488 - "Requirement: Secrets are accepted only in POST bodies and never returned"
Cohesion: 0.29
Nodes (6): key-vault Specification, MODIFIED Requirements, Requirement: Secrets are accepted only in POST bodies and never returned, Scenario: No response echoes the secret, Scenario: Provider creation stores a key id, never the secret, Scenario: Rotate replaces the stored secret

### Community 1489 - "Requirement: Adaptive multi-pane layout"
Cohesion: 0.29
Nodes (7): Requirement: Adaptive multi-pane layout, Scenario: Exact terminal fit is preserved, Scenario: Medium terminal shows the focused pane, Scenario: Narrow terminal shows one pane, Scenario: Single pane at 100–119 cols, Scenario: T at wide width explains itself, Scenario: Wide terminal shows all panes

### Community 1490 - "ADDED Requirements"
Cohesion: 0.29
Nodes (7): ADDED Requirements, Requirement: One form field pattern, Requirement: Shared empty state with the logo mark, Scenario: Empty tasks list shows logo, message, one action, Scenario: Error is attached to its field, Scenario: Filtered-to-zero list offers reset, not create, Scenario: Hint and label survive validation

### Community 1491 - "scripts"
Cohesion: 0.50
Nodes (4): scripts, build, test, typecheck

### Community 1492 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Shared client-api contract (server + client), 2. Primitives, 4. Global search UI, 5. TUI, 6. Verification, Tasks

### Community 1493 - "Requirement: Brand icon assets from the supplied logo"
Cohesion: 0.67
Nodes (3): Requirement: Brand icon assets from the supplied logo, Scenario: Icon exports exist and are square, Scenario: Welcome screen shows the icon large

### Community 1494 - "Requirement: Full-network acknowledgement in the UI"
Cohesion: 0.67
Nodes (3): Requirement: Full-network acknowledgement in the UI, Scenario: Acknowledged approval carries the flag, Scenario: No acknowledgement, no approve request

### Community 1495 - "Requirement: Onboarding choices (DW-015; ADR-017, ADR-018)"
Cohesion: 0.67
Nodes (3): Requirement: Onboarding choices (DW-015; ADR-017, ADR-018), Scenario: Analyse reports sync counts, Scenario: Issue import without scope is refused

### Community 1496 - "2026-12-18-cli-task-lifecycle-subcommands/design.md"
Cohesion: 0.29
Nodes (6): CLI design, Exit codes, Goals / Non-Goals, Open Questions, Per-subcommand bodies, Tests

### Community 1497 - "Requirement: Task diff route over checkpoint state"
Cohesion: 0.67
Nodes (3): Requirement: Task diff route over checkpoint state, Scenario: No recorded diff is an explicit empty state, Scenario: Recorded diff is returned verbatim

### Community 1498 - "Requirement: Virtualised logs"
Cohesion: 0.67
Nodes (3): Requirement: Virtualised logs, Scenario: 100k-line log stays responsive, Scenario: Live tail appends without losing position

### Community 1499 - "2026-12-18-gap-analysis-uncommitted/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Out of scope, Sequencing and approvals, Traceability, Why

### Community 1500 - "model.ts"
Cohesion: 0.03
Nodes (151): Lint error breakdown (`npm run lint`, 50 problems), D-10. Palette/filter/steer text sanitisation — checked, clean, 1. Size-aware layouts (§08), 7. Palette switch-project picker (D-9), Context, Why, EXERCISE, ADR-0020 (+143 more)

### Community 1502 - "release-readiness-fixes/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Owner approval required, Traceability, What Changes, Why

### Community 1503 - "2026-12-10-m2-priced-candidate-resolution/proposal.md"
Cohesion: 0.40
Nodes (4): Out of scope and approval, Traceability, What changes, Why

### Community 1504 - "Requirement: Discovered agents seed manageable records"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Discovered agents seed manageable records, Scenario: Discovered record refuses deletion, Scenario: Host without L1 seeds discovered agents at L0, Scenario: Installed agents are seeded once, setup-discovery delta

### Community 1505 - "Requirement: Agent plugin setup subcommands"
Cohesion: 0.40
Nodes (5): Requirement: Agent plugin setup subcommands, Scenario: Confirmed install prints the commands run, Scenario: Install asks before it dials, Scenario: Plugin subcommands with no controller are unreachable, Scenario: Plugins list renders the catalogue

### Community 1506 - "Requirement: Paginated list contract"
Cohesion: 0.29
Nodes (7): Requirement: Paginated list contract, Scenario: Existing filters compose with paging, Scenario: Limit above the maximum clamps, Scenario: Malformed paging is refused, Scenario: No paging params returns the default page, Scenario: Offset past the end returns an empty page, Scenario: Page slice and total agree

### Community 1507 - "runScratchCheck"
Cohesion: 0.38
Nodes (7): runScratchCheck(), statSyncSafe(), subdir(), plantGitConflict(), resolveInside(), runGit(), safeRelPath()

### Community 1508 - "Requirement: Status shows TokenEconomizer measurements when present"
Cohesion: 0.50
Nodes (4): Requirement: Status shows TokenEconomizer measurements when present, Scenario: Status and task detail show the latest EGM review, Scenario: Status prints TokenEconomizer lines, Scenario: Status without rows is unchanged

### Community 1509 - "deriveWeakTopics"
Cohesion: 0.33
Nodes (7): duePrompts(), dayKey(), deriveWeakTopics(), note(), isFiniteMs(), truncate(), validReasonDetail()

### Community 1510 - "Requirement: Multi-route product explainer"
Cohesion: 0.50
Nodes (4): Requirement: Multi-route product explainer, Scenario: Core explainer routes exist in the production build, Scenario: Navigation reaches each explainer without leaving the marketing origin, Scenario: Unverified capability claims are rejected

### Community 1511 - "Website media recording — prep (website-v2-story task 4.1)"
Cohesion: 0.29
Nodes (6): Deferred to task 4.2 (recorded, not faked), Files, Prereqs (existing tooling only, no new dependency), Runbook, Verification evidence (this prep task), Website media recording — prep (website-v2-story task 4.1)

### Community 1512 - "Requirement: Stop and crash kill the whole process tree"
Cohesion: 0.50
Nodes (4): Requirement: Stop and crash kill the whole process tree, Scenario: Crash keeps checkout and checkpoints, Scenario: Stop is idempotent, Scenario: Stop kills children and grandchildren

### Community 1513 - "Requirement: The process adapter owns per-attempt logs and never kills work"
Cohesion: 0.50
Nodes (4): Requirement: The process adapter owns per-attempt logs and never kills work, Scenario: Attempt number comes from the lease count, Scenario: Ordinary account variables are never registered as secrets, Scenario: Secret account variable values are redacted from output

### Community 1514 - "home-terminal.test.ts"
Cohesion: 0.38
Nodes (6): EXPECTED_CTA_HREFS, heroSrc(), pkgDir, read(), seeItSrc(), ADR-0028

### Community 1515 - "Requirement: Version check on connect"
Cohesion: 0.67
Nodes (3): Requirement: Version check on connect, Scenario: Version match proceeds, Scenario: Version mismatch refused

### Community 1516 - "Requirement: Approvals view with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approvals view with scope gate, Scenario: No approve control without scope, Scenario: Scoped approval confirms before mutating

### Community 1517 - "Requirement: One persistent needs-attention entry"
Cohesion: 0.67
Nodes (3): Requirement: One persistent needs-attention entry, Scenario: Escalation appears once with its reason, Scenario: Quota never claims healthy without telemetry

### Community 1518 - "Requirement: One status-tone authority with guide symbols"
Cohesion: 0.67
Nodes (3): Requirement: One status-tone authority with guide symbols, Scenario: Every status maps completely, Scenario: States read without colour

### Community 1519 - "Requirement: Phone bottom-bar content clearance"
Cohesion: 0.67
Nodes (3): Requirement: Phone bottom-bar content clearance, Scenario: Focus-scrolled control is not obscured, Scenario: Last Settings content clears the bottom bar at 390 px

### Community 1520 - "Requirement: Providers and Setup share the control-center components"
Cohesion: 0.67
Nodes (3): Requirement: Providers and Setup share the control-center components, Scenario: Unknown quota is labelled, not percentaged, Scenario: Wizard glosses first-use terms

### Community 1521 - "landing.test.ts"
Cohesion: 0.33
Nodes (5): HOME_FILES, homeComposed(), pkgDir, read(), ADR-0019

### Community 1522 - "DevWeft brand derivatives — provenance and verification (R-J12)"
Cohesion: 0.33
Nodes (5): Assets (packages/website/public/brand/), DevWeft brand derivatives — provenance and verification (R-J12), Limits, Provenance, Verification (headless Chromium via installed Playwright, 2026-12-15)

### Community 1523 - "ADR-041: Guided setup, key vault, roles designer and premium web and terminal UX"
Cohesion: 0.33
Nodes (6): ADR-041: Guided setup, key vault, roles designer and premium web and terminal UX, Amendment 1 (2026-12-14): Learn area, Consequences, Context, Decision, Reversal

### Community 1524 - "OA-33 learning tools: licence, version and default network/telemetry verification"
Cohesion: 0.33
Nodes (5): Gate exceptions the owner would need, Group A transitive licence risks (ADR-028), Limitations, OA-33 learning tools: licence, version and default network/telemetry verification, Results

### Community 1525 - "TUI Mission Control v2 — acceptance evidence (R-U05b, task 945dfbdb; R-U04b wiring follow-up; round-2 fixes; R-U01b integration; round-3 close; round-4 polish)"
Cohesion: 0.33
Nodes (5): Captures, Comparison against the mockup, How to reproduce, Pending wiring (honest, not fabricated), TUI Mission Control v2 — acceptance evidence (R-U05b, task 945dfbdb; R-U04b wiring follow-up; round-2 fixes; R-U01b integration; round-3 close; round-4 polish)

### Community 1526 - "2026-12-09-m1-11-cli/tasks.md"
Cohesion: 0.33
Nodes (5): 1. Tests first, 2. Implementation, 3. Verification, Out of scope (later tasks), CliResult

### Community 1527 - "2026-12-10-m1-14-reviewed-overlay/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Out of scope, Traceability, What changes, Why

### Community 1528 - "Proposal: M9-01 Premium web foundation (#83)"
Cohesion: 0.33
Nodes (5): Out of Scope, Proposal: M9-01 Premium web foundation (#83), Traceability, What Changes, Why

### Community 1529 - "Requirement: Registered providers and agents are metadata-only store rows"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Registered providers and agents are metadata-only store rows, Scenario: Migration adds tables without touching existing rows, Scenario: Record round-trips through the store, store Specification

### Community 1530 - "Requirement: Project files and specs live in the project repository"
Cohesion: 0.33
Nodes (5): ADDED Requirements, project-onboarding delta — where a project's files and specs live, Requirement: Project files and specs live in the project repository, Scenario: Changes live under the project openspec tree, Scenario: Many untracked files prompt the user

### Community 1531 - "Tasks — task-openspec-sync (implementation, later IMPL tasks)"
Cohesion: 0.33
Nodes (5): 1. Store link columns and migration, 3. Controller + API link plumbing, 4. Surfaces, 5. Validation and handover, Tasks — task-openspec-sync (implementation, later IMPL tasks)

### Community 1532 - "REMOVED Requirements"
Cohesion: 0.33
Nodes (5): REMOVED Requirements, Requirement: Filter and help overlay, Requirement: Focus mode, Requirement: Mission Control layouts per §08, tui

### Community 1533 - "Requirement: Bootstrap token TTL is 1 hour"
Cohesion: 0.33
Nodes (5): ADDED Requirements, client-api delta, Requirement: Bootstrap token TTL is 1 hour, Scenario: Fresh bootstrap token still answers the UI, Scenario: Stale bootstrap token serves expiry page

### Community 1534 - "Requirement: Motion-gate forces entering content visible"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Motion-gate forces entering content visible, Scenario: Paused motion shows all content, Scenario: Reduced motion shows all content, website delta

### Community 1535 - "production-pilot-readiness/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Traceability, What Changes, Why

### Community 1536 - "production-pilot-readiness/tasks.md"
Cohesion: 0.33
Nodes (5): 1. F2 worker network policy (owner decision), 3. F10 secret scan, 4. F11 event history indexes and retention, 5. F9 release path and F12 platform claims, 6. Validation

### Community 1537 - "Requirement: Global search endpoint"
Cohesion: 0.33
Nodes (6): Requirement: Global search endpoint, Scenario: Empty query is refused, not a full dump, Scenario: Markup in snippets stays data, Scenario: One query returns every kind, Scenario: Search limit defaults and clamps, Scenario: Search never crosses projects

### Community 1538 - "Requirement: Browser runtimes run only as Group A optional packs in a sandboxed iframe"
Cohesion: 0.33
Nodes (6): Requirement: Browser runtimes run only as Group A optional packs in a sandboxed iframe, Scenario: Digest-verified bytes, self-hosted, no network, Scenario: Group A fetched only on profile need, after the licence gate, Scenario: Iframe is opaque-origin, never same-origin, never srcdoc, Scenario: Main Web UI CSP is unchanged, Scenario: Refused group reference is refused here too

### Community 1539 - "Requirement: Model Arena runs one pinned bounded task identically on eligible models"
Cohesion: 0.33
Nodes (6): Requirement: Model Arena runs one pinned bounded task identically on eligible models, Scenario: Fewer than two eligible models refuses honestly, Scenario: Forcing an ineligible model is refused, Scenario: One model's workspace cannot affect another's run, Scenario: Request over the session cap refuses with zero calls, Scenario: Two fake fixtures compared on the same task (AC-28)

### Community 1540 - "Requirement: Secret leaks stay synthetic; recovery is verified, never claimed"
Cohesion: 0.33
Nodes (6): Requirement: Secret leaks stay synthetic; recovery is verified, never claimed, Scenario: A real-format secret in a pack is still refused, Scenario: Claimed recovery without verification does not complete, Scenario: Leak redacted and rotated on evidence, Scenario: The fake never reaches exports or shared evidence, Scenario: The guard fires on the fake in the lab

### Community 1541 - "Requirement: Conflict rules — git for text, store for status"
Cohesion: 0.33
Nodes (6): Requirement: Conflict rules — git for text, store for status, Scenario: Concurrent writes are serialised, Scenario: Dirty tree is refused, Scenario: Git conflict never changes a status, Scenario: Store cannot accept a hand tick, Scenario: Write commits on the integration branch

### Community 1542 - "Requirement: Manual creation appends to tasks.md or creates the change"
Cohesion: 0.33
Nodes (6): Requirement: Manual creation appends to tasks.md or creates the change, Scenario: changeName escaping the project root is refused, Scenario: Explicit change name beats a guessed one, Scenario: Invalid changeName is refused, Scenario: Manual create appends to an existing change, Scenario: Manual create creates a missing change

### Community 1543 - "validateScratchCommand"
Cohesion: 0.47
Nodes (6): nonEmpty(), programBasename(), validateCheck(), validateScratchCommand(), validateSteps(), validateVariant()

### Community 1545 - "TuiSearchGroup"
Cohesion: 0.40
Nodes (3): TuiSearchSource, TuiSearchSourceLegacy, TuiSearchGroup

### Community 1546 - "provider-agent-api.test.ts"
Cohesion: 0.40
Nodes (5): AGENT, PROVIDER, stubFetch(), StubResponse, withFetch()

### Community 1547 - "Quality 5.1 — Playwright viewport/theme matrix (website-v2-story task 5.1)"
Cohesion: 0.33
Nodes (5): axe leg — unavailable, recorded honestly, Evidence of a real run (2026-12-15, this host), Matrix, Quality 5.1 — Playwright viewport/theme matrix (website-v2-story task 5.1), Run

### Community 1548 - "Quality 5.2 — Lighthouse budgets and bundle budget (website-v2-story task 5.2)"
Cohesion: 0.33
Nodes (5): Evidence of real runs (2026-12-15, this host), Legs, Quality 5.2 — Lighthouse budgets and bundle budget (website-v2-story task 5.2), Run, Thresholds

### Community 1549 - "R-P01 design companions: licence, version and terms verification"
Cohesion: 0.40
Nodes (5): Detection and launch guidance (task 1.5), Limitations, R-P01 design companions: licence, version and terms verification, Results — evaluation candidates (task 1.3), Results — owner-selected companions (task 1.1)

### Community 1550 - "2026-12-10-m5-02-web-ui-views/tasks.md"
Cohesion: 0.40
Nodes (4): 2. Web package (`packages/web`), 3. Root wiring and checks, 4. Deferred follow-ups (not in this change), 5. Review

### Community 1551 - "Requirement: Enter focus and step-back"
Cohesion: 0.40
Nodes (5): Requirement: Enter focus and step-back, Scenario: Enter again on a focused task opens the steer composer, Scenario: Enter focuses the selected pane or item, Scenario: Esc steps back, Scenario: Focus expansion preserves state and exact fit

### Community 1552 - "Requirement: No visible control is dead"
Cohesion: 0.40
Nodes (5): Requirement: No visible control is dead, Scenario: Absent handler omits the control, Scenario: Audit table is satisfied, Scenario: Disabled always explains itself, Scenario: Populated-state audit passes (R-U06 seed)

### Community 1553 - "ADDED Requirements"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Opencode testedRange extended to <2.6.0, Scenario: testedRange accepts 2.5.x, worker-execution delta

### Community 1554 - "Tasks: gap-analysis-uncommitted"
Cohesion: 0.40
Nodes (4): 2. Opencode testedRange (one worker), 3. Motion-gate overlay fix (one worker), 4. Verify (architect), Tasks: gap-analysis-uncommitted

### Community 1555 - "Requirement: Sync triggers and counts"
Cohesion: 0.40
Nodes (5): Requirement: Sync triggers and counts, Scenario: Manual sync returns counts, Scenario: Registration indexes the project, Scenario: Sync failure never breaks registration, Scenario: Task completion triggers sync

### Community 1556 - "Requirement: Complaint lifecycle has explicit transitions"
Cohesion: 0.40
Nodes (5): Requirement: Complaint lifecycle has explicit transitions, Scenario: Happy-path lifecycle, Scenario: Illegal transition is refused (AM-09), Scenario: Reopening keeps its reason (AM-04), Scenario: Valid submission is recorded (AM-01)

### Community 1557 - "Requirement: Failure Academy injects only labelled, reversible faults"
Cohesion: 0.40
Nodes (5): Requirement: Failure Academy injects only labelled, reversible faults, Scenario: Simulated outage contacts no provider, Scenario: Simulated outage touches no real routing or quota, Scenario: Synthetic restore leaves real data untouched (AC-26), Scenario: Unknown fault family is refused

### Community 1558 - "Requirement: Labs run disposable, fenced, and resettable"
Cohesion: 0.40
Nodes (5): Requirement: Labs run disposable, fenced, and resettable, Scenario: Fault target outside the workspace is refused, Scenario: Reset touches only the lab copy, Scenario: Risky lab refused below its floor, Scenario: Windows L0-only host refuses risky labs honestly

### Community 1559 - "Requirement: Playground state can never reach the learner's real project or credentials"
Cohesion: 0.40
Nodes (5): Requirement: Playground state can never reach the learner's real project or credentials, Scenario: Forged or foreign message is dropped, Scenario: Modification stays in the disposable state, Scenario: Playground cannot reach credentials, the API, or the network, Scenario: Well-formed frame message is still untrusted data

### Community 1560 - "Requirement: Portfolio export is local, selected and redacted"
Cohesion: 0.40
Nodes (5): Requirement: Portfolio export is local, selected and redacted, Scenario: Detected secret cannot be overridden, Scenario: Export writes selected artefacts only, Scenario: Learner overrides one blocked item, Scenario: Secret fixture blocks the export (QA-16)

### Community 1561 - "Requirement: Third-party runtimes follow OA-33 groups, never silently fetched"
Cohesion: 0.40
Nodes (5): Requirement: Third-party runtimes follow OA-33 groups, never silently fetched, Scenario: Group A fetched only on profile need, after the licence gate, Scenario: Group B is detect-only: install X to unlock, Scenario: Group C runs sandbox-only and local, Scenario: Group D hosted service is refused, nothing sent

### Community 1562 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.40
Nodes (5): Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Missing catalogue CLI failure explains how to obtain one, Scenario: Refresh failure keeps serving the previous snapshot

### Community 1563 - "Requirement: Every task belongs to a change; standalone is warned"
Cohesion: 0.40
Nodes (5): Requirement: Every task belongs to a change; standalone is warned, Scenario: Create without changeName is refused, Scenario: devweft spec link migrates legacy tasks, Scenario: Legacy standalone task shows one clearly visible warning, Scenario: Linked task names its change and line

### Community 1564 - "Requirement: Enter focus and step-back"
Cohesion: 0.40
Nodes (5): Requirement: Enter focus and step-back, Scenario: Enter again on a focused task opens the steer composer, Scenario: Enter focuses the selected pane or item, Scenario: Esc steps back, Scenario: Focus expansion preserves state and exact fit

### Community 1565 - "Requirement: No visible control is dead"
Cohesion: 0.40
Nodes (5): Requirement: No visible control is dead, Scenario: Absent handler omits the control, Scenario: Audit table is satisfied, Scenario: Disabled always explains itself, Scenario: Populated-state audit passes (R-U06 seed)

### Community 1566 - "Requirement: Real product and terminal visuals"
Cohesion: 0.40
Nodes (5): Requirement: Real product and terminal visuals, Scenario: App frames may show developer chrome without fake metrics, Scenario: At least one verified product screenshot ships, Scenario: Invented social proof is absent, Scenario: Terminal or live-work visual is present

### Community 1567 - "Requirement: Custom CLI agents start only through the leased sandbox path"
Cohesion: 0.40
Nodes (5): Requirement: Custom CLI agents start only through the leased sandbox path, Scenario: Leased custom agent starts with its argv template, Scenario: Relative or writable executable is refused at save, Scenario: Template with shell syntax is refused at save, Scenario: Weaker-than-floor level is refused

### Community 1568 - "Requirement: Environment is cleared to an allowlist plus selected-account variables"
Cohesion: 0.40
Nodes (5): Requirement: Environment is cleared to an allowlist plus selected-account variables, Scenario: Account variables present only for the selected account, Scenario: agent-manager worker environment is reported, Scenario: Stale account variables are not carried across tasks, Scenario: Unlisted variable is absent

### Community 1569 - "Requirement: L1 confines the whole worker process where available"
Cohesion: 0.40
Nodes (5): Requirement: L1 confines the whole worker process where available, Scenario: L1 Linux worker is confined, Scenario: L1 macOS worker is confined, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker reaches the network

### Community 1570 - "profileFromProbe"
Cohesion: 0.50
Nodes (3): DeviceProbe, profileFromProbe(), RecommendLocalModelsOptions

### Community 1571 - "Proposed architecture"
Cohesion: 0.50
Nodes (4): Continuity and failure, Proposed architecture, Selection principles, Subsystems

### Community 1572 - "Approval and dependencies"
Cohesion: 0.50
Nodes (3): Approval and dependencies, Implementation and evidence, Tasks: Provider accounts (M2-03)

### Community 1573 - "Tasks: M2-04 merit ranking"
Cohesion: 0.50
Nodes (3): Approval and dependencies, Implementation and evidence, Tasks: M2-04 merit ranking

### Community 1574 - "Requirement: Colour depth fallbacks and no-colour mode"
Cohesion: 0.50
Nodes (4): Requirement: Colour depth fallbacks and no-colour mode, Scenario: 16-colour and NO_COLOR keep labels, Scenario: 256-colour terminal degrades hues, Scenario: Footer mode line reflects the actual session

### Community 1575 - "Requirement: Filter, search and help overlays"
Cohesion: 0.50
Nodes (4): Requirement: Filter, search and help overlays, Scenario: Filter narrows the current list, Scenario: Help overlay lists every binding, Scenario: q closes help instead of quitting

### Community 1576 - "Requirement: Motion tokens and event-driven redraw"
Cohesion: 0.50
Nodes (4): Requirement: Motion tokens and event-driven redraw, Scenario: Flood stays bounded, Scenario: Reduced motion is instant, Scenario: Tab switch animates once, then rests

### Community 1577 - "Requirement: Shared view-model data binding"
Cohesion: 0.50
Nodes (4): Requirement: Shared view-model data binding, Scenario: Live overview fills header, tabs and KPIs, Scenario: Older controller uses labelled fixtures, Scenario: Search groups come from the server

### Community 1578 - "Requirement: Worker state history timeline"
Cohesion: 0.50
Nodes (4): Requirement: Worker state history timeline, Scenario: Drill-down reaches source events, Scenario: Gap renders as idle, never invented work, Scenario: Segments match stored events

### Community 1579 - "Requirement: Command palette"
Cohesion: 0.50
Nodes (4): Requirement: Command palette, Scenario: Palette opens on shortcut and navigates, Scenario: Palette searches tasks client-side, Scenario: Slash opens the palette in search mode

### Community 1580 - "Requirement: Every list is server-paginated with a keyboard pager"
Cohesion: 0.50
Nodes (4): Requirement: Every list is server-paginated with a keyboard pager, Scenario: Filter change resets to first page, Scenario: Pager works by keyboard alone, Scenario: Second page loads from the server

### Community 1581 - "Requirement: Focus is retained across dialogs and view switches"
Cohesion: 0.50
Nodes (4): Requirement: Focus is retained across dialogs and view switches, Scenario: Cancelled dialog returns focus to its trigger, Scenario: Cancelled inline form returns focus to its opener, Scenario: View switch focuses the new heading

### Community 1582 - "Requirement: Global search dialog"
Cohesion: 0.50
Nodes (4): Requirement: Global search dialog, Scenario: No results state, Scenario: Search is inert and project-scoped, Scenario: Slash search finds a task and a provider

### Community 1583 - "Requirement: One button family and page-header placement"
Cohesion: 0.50
Nodes (4): Requirement: One button family and page-header placement, Scenario: Destructive is not primary-styled, Scenario: Primary action sits top-right, Scenario: Two primaries never coexist on one page

### Community 1584 - "Requirement: Record creation happens in a modal dialog"
Cohesion: 0.50
Nodes (4): Requirement: Record creation happens in a modal dialog, Scenario: Esc closes without creating, Scenario: No inline creation form remains, Scenario: Refusal keeps the dialog and its values

### Community 1585 - "Requirement: Row actions in a trailing kebab; no meaningless chevrons"
Cohesion: 0.50
Nodes (4): Requirement: Row actions in a trailing kebab; no meaningless chevrons, Scenario: Kebab holds only valid actions, Scenario: Row activation opens detail, chevron absent, Scenario: Seeded lists carry no decorative arrows

### Community 1586 - "Requirement: Spacing and control geometry follow the guide"
Cohesion: 0.50
Nodes (4): Requirement: Spacing and control geometry follow the guide, Scenario: Desktop spacing at 1440px and compact at 390px, Scenario: Loading button announces busy, Scenario: No page-local control families remain

### Community 1587 - "Tasks: cli-task-lifecycle-subcommands"
Cohesion: 0.50
Nodes (3): 1. CLI dispatch (one worker), 2. Verify (architect), Tasks: cli-task-lifecycle-subcommands

### Community 1588 - "1. TUI lifecycle (one worker)"
Cohesion: 0.50
Nodes (3): 1. TUI lifecycle (one worker), 2. Verify (architect), Tasks: tui-lifecycle-commands

### Community 1589 - "Requirement: Leadership is configured through the controller by a human"
Cohesion: 0.50
Nodes (4): Requirement: Leadership is configured through the controller by a human, Scenario: Human sets named candidates, Scenario: Leader CLI without a controller, Scenario: Non-human principal cannot change leadership

### Community 1590 - "Requirement: Project files endpoints are local-scope and confined"
Cohesion: 0.50
Nodes (4): Requirement: Project files endpoints are local-scope and confined, Scenario: Files read is local-scope, Scenario: Open is local-scope too, Scenario: Remote principal never receives file content

### Community 1591 - "Requirement: Provider mutations require a human principal"
Cohesion: 0.50
Nodes (4): Requirement: Provider mutations require a human principal, Scenario: Bad Origin is refused before any mutation, Scenario: Local scope may disable a provider, Scenario: Non-human principal cannot enable a provider

### Community 1592 - "Requirement: No resend or dialog action while held"
Cohesion: 0.50
Nodes (4): Requirement: No resend or dialog action while held, Scenario: Held activation is never resent, Scenario: Held continuation is never duplicated, Scenario: Held finding is not posted to the blocked session

### Community 1593 - "Requirement: Incremental sync by content hash"
Cohesion: 0.50
Nodes (4): Requirement: Incremental sync by content hash, Scenario: New file is added, Scenario: One edit re-indexes one file, Scenario: Unchanged files are skipped

### Community 1594 - "Requirement: Research imports join the indexed content classes"
Cohesion: 0.50
Nodes (4): Requirement: Research imports join the indexed content classes, Scenario: Image import is stored without OCR, Scenario: PDF and URL imports wait for a supported parser, Scenario: Text and CSV imports are searchable

### Community 1595 - "Requirement: A learning instance pins its pack and survives lifecycle events"
Cohesion: 0.50
Nodes (4): Requirement: A learning instance pins its pack and survives lifecycle events, Scenario: New version does not mutate a pinned instance (AC-11), Scenario: Pack reinstall keeps progress (AC-13), Scenario: Resume after restart and relocation

### Community 1596 - "Requirement: Arena and AI lessons never spend, publish or require accounts"
Cohesion: 0.50
Nodes (4): Requirement: Arena and AI lessons never spend, publish or require accounts, Scenario: Insufficient or unknown quota estimate refuses before any call, Scenario: Offline fake-model Arena path completes, Scenario: Quota exhaustion pauses only the AI step (AC-20)

### Community 1597 - "Requirement: Arena reports one sample honestly; unknown metrics stay unknown"
Cohesion: 0.50
Nodes (4): Requirement: Arena reports one sample honestly; unknown metrics stay unknown, Scenario: Inconclusive run is not ranked, Scenario: Report labels one sample and shows actuals, Scenario: Secrets in output are redacted by the shared redactor

### Community 1598 - "Requirement: Chapters advance only on the learner's evidence"
Cohesion: 0.50
Nodes (4): Requirement: Chapters advance only on the learner's evidence, Scenario: Resume after restart, Scenario: Revising an earlier decision, Scenario: Specification chapter checks OpenSpec

### Community 1599 - "Requirement: Comprehension follows Predict–Run–Investigate–Modify–Make"
Cohesion: 0.50
Nodes (4): Requirement: Comprehension follows Predict–Run–Investigate–Modify–Make, Scenario: A missing step cannot complete comprehension, Scenario: Explain, modify, then make, Scenario: Prediction precedes the run (AC-22)

### Community 1600 - "Requirement: Comprehension works on a copy of the learner's code"
Cohesion: 0.50
Nodes (4): Requirement: Comprehension works on a copy of the learner's code, Scenario: Context comes from real project code, Scenario: Exercise never touches the project, Scenario: Exercise workspace is disposable

### Community 1601 - "Requirement: CS fundamentals are embedded in project work"
Cohesion: 0.50
Nodes (4): Requirement: CS fundamentals are embedded in project work, Scenario: Deeper study stays optional, Scenario: Detached theory does not satisfy the requirement, Scenario: Project-linked fundamentals exercise

### Community 1602 - "Requirement: Debug Lab proves failure before and pass after the fix"
Cohesion: 0.50
Nodes (4): Requirement: Debug Lab proves failure before and pass after the fix, Scenario: Challenge level withholds the root cause, Scenario: Duplicate-submit defect fixed and regressed (AC-24), Scenario: Fix without a prior failing run does not complete

### Community 1603 - "Requirement: Every scale activity is checked only at the sandbox floor"
Cohesion: 0.50
Nodes (4): Requirement: Every scale activity is checked only at the sandbox floor, Scenario: Missing interpreter is not assumed, Scenario: Pack code never runs, Scenario: Required level unavailable refuses honestly (AC-19)

### Community 1604 - "Requirement: Evidence, assistance and assessment rules hold at every scale"
Cohesion: 0.50
Nodes (4): Requirement: Evidence, assistance and assessment rules hold at every scale, Scenario: Assistance is recorded per attempt at every scale, Scenario: Offline deterministic run at every scale (AC-15), Scenario: Product pass alone caps competency

### Community 1605 - "Requirement: Explain-back judges understanding in the learner's words"
Cohesion: 0.50
Nodes (4): Requirement: Explain-back judges understanding in the learner's words, Scenario: Empty explanation cannot pass, Scenario: Explain-back recorded without a model, Scenario: Model comment is labelled and optional

### Community 1606 - "Requirement: Fault simulations run only in disposable fixtures"
Cohesion: 0.50
Nodes (4): Requirement: Fault simulations run only in disposable fixtures, Scenario: Deletion simulation restores, Scenario: Duplicate submission is safe (AM-06), Scenario: Role-bypass simulation is contained (QA-17)

### Community 1607 - "Requirement: Flagship roles are enforced on the server"
Cohesion: 0.50
Nodes (4): Requirement: Flagship roles are enforced on the server, Scenario: Manager records the technician, Scenario: Other resident is denied (AM-02), Scenario: Resident cannot approve expenses

### Community 1608 - "Requirement: Instance lifecycle derives from primitive evidence"
Cohesion: 0.50
Nodes (4): Requirement: Instance lifecycle derives from primitive evidence, Scenario: Checkpoint completes on evidence, Scenario: Failed attempt keeps the path open, Scenario: Undermined completion needs reassessment

### Community 1609 - "Requirement: Packs compose from shared learning primitives"
Cohesion: 0.50
Nodes (4): Requirement: Packs compose from shared learning primitives, Scenario: Mission, course and lab share one vocabulary, Scenario: Prediction is recorded before the fixture runs (AC-22), Scenario: Unknown primitive reference is refused

### Community 1610 - "Requirement: Personal knowledge entries are learner-owned with provenance"
Cohesion: 0.50
Nodes (4): Requirement: Personal knowledge entries are learner-owned with provenance, Scenario: Knowledge survives pack reinstall, Scenario: Lesson saved from an actual error (AC-31), Scenario: Project B never sees project A's entries

### Community 1611 - "Requirement: Playground comprehension records prediction before any run"
Cohesion: 0.50
Nodes (4): Requirement: Playground comprehension records prediction before any run, Scenario: Missing comprehension step stays open, Scenario: Prediction precedes the run (AC-22), Scenario: Starter cell never auto-runs

### Community 1612 - "Requirement: Playground evidence is checked only by host-reviewed validators"
Cohesion: 0.50
Nodes (4): Requirement: Playground evidence is checked only by host-reviewed validators, Scenario: Browser result alone does not verify, Scenario: Forged browser output cannot complete the exercise, Scenario: Pack script in a playground is refused

### Community 1613 - "Requirement: Playgrounds run a deterministic step, predict, modify, reset loop"
Cohesion: 0.50
Nodes (4): Requirement: Playgrounds run a deterministic step, predict, modify, reset loop, Scenario: API request flow stepped and observed, Scenario: Reset restores only the playground, Scenario: Viewing advances nothing

### Community 1614 - "Requirement: Professional skills use scratch workspaces and validated commands"
Cohesion: 0.50
Nodes (4): Requirement: Professional skills use scratch workspaces and validated commands, Scenario: Git conflict lab in a scratch repository (EDU-13), Scenario: Platform alternatives are offered, Scenario: Terminal challenge validates commands, not keystrokes

### Community 1615 - "Requirement: Progress is computed from evidence, never activity counts"
Cohesion: 0.50
Nodes (4): Requirement: Progress is computed from evidence, never activity counts, Scenario: Editing a lesson creates a learner draft, Scenario: Reset removes only learner state, Scenario: Watching content does not advance progress

### Community 1616 - "Requirement: Reference path is local-first with tested restore"
Cohesion: 0.50
Nodes (4): Requirement: Reference path is local-first with tested restore, Scenario: Drive is never the live store, Scenario: Local route completes without accounts, Scenario: Sheets is export only

### Community 1617 - "Requirement: Safety notice and MVP exclusions are explicit"
Cohesion: 0.50
Nodes (4): Requirement: Safety notice and MVP exclusions are explicit, Scenario: Invalid upload rejected (AM-09), Scenario: Service outage leaves local work intact (AM-10), Scenario: Urgent hazard notice

### Community 1618 - "Requirement: Spaced revision is optional, local and coercion-free"
Cohesion: 0.50
Nodes (4): Requirement: Spaced revision is optional, local and coercion-free, Scenario: Disabled means no prompts (AC-32), Scenario: Postponing changes nothing else, Scenario: Variation cannot replay the old answer

### Community 1619 - "Requirement: Team projects share local Git and OpenSpec with scoped rotating roles"
Cohesion: 0.50
Nodes (4): Requirement: Team projects share local Git and OpenSpec with scoped rotating roles, Scenario: Rotation is an explicit handover, Scenario: Two profiles, scoped tasks, recorded review (AC-36), Scenario: Unreviewed merge and cross-scope write are refused

### Community 1620 - "Requirement: Three scales compose over one primitive set"
Cohesion: 0.50
Nodes (4): Requirement: Three scales compose over one primitive set, Scenario: Estimates never move progress, Scenario: One of each scale runs on the shared runtime (EDU-02, AC-42), Scenario: Scale changes composition, not the rules

### Community 1621 - "Requirement: Checkbox follows the task's completed states"
Cohesion: 0.50
Nodes (4): Requirement: Checkbox follows the task's completed states, Scenario: Failed stays unticked with an annotation, Scenario: Hand tick becomes owner-confirmed completion, Scenario: Only integrated and approved-merge tick

### Community 1622 - "Requirement: Checkpoints"
Cohesion: 0.50
Nodes (4): Requirement: Checkpoints, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Resume from latest checkpoint

### Community 1623 - "Requirement: Colour depth fallbacks and no-colour mode"
Cohesion: 0.50
Nodes (4): Requirement: Colour depth fallbacks and no-colour mode, Scenario: 16-colour and NO_COLOR keep labels, Scenario: 256-colour terminal degrades hues, Scenario: Footer mode line reflects the actual session

### Community 1624 - "Requirement: Dashboard feature detection"
Cohesion: 0.50
Nodes (4): Requirement: Dashboard feature detection, Scenario: Dashboard 404 falls back to fixtures, Scenario: Files pane lists the selected project, Scenario: Shared overview renders verbatim

### Community 1625 - "Requirement: Motion tokens and event-driven redraw"
Cohesion: 0.50
Nodes (4): Requirement: Motion tokens and event-driven redraw, Scenario: Flood stays bounded, Scenario: Reduced motion is instant, Scenario: Tab switch animates once, then rests

### Community 1626 - "Requirement: Shared view-model data binding"
Cohesion: 0.50
Nodes (4): Requirement: Shared view-model data binding, Scenario: Live overview fills header, tabs and KPIs, Scenario: Older controller uses labelled fixtures, Scenario: Search groups come from the server

### Community 1627 - "Requirement: TUI renders the shared provider and agent records"
Cohesion: 0.50
Nodes (4): Requirement: TUI renders the shared provider and agent records, Scenario: Disabled agent reads disabled, Scenario: Panes show the registered records, Scenario: Running-on-disabled count is visible

### Community 1628 - "Requirement: Worker state history timeline"
Cohesion: 0.50
Nodes (4): Requirement: Worker state history timeline, Scenario: Drill-down reaches source events, Scenario: Gap renders as idle, never invented work, Scenario: Segments match stored events

### Community 1629 - "Requirement: Change picker with New change creates a stub"
Cohesion: 0.50
Nodes (4): Requirement: Change picker with New change creates a stub, Scenario: New change in the picker creates a stub and links, Scenario: Picker is keyboard operable, Scenario: TUI picker matches the Web UI

### Community 1630 - "Requirement: Every list is server-paginated with a keyboard pager"
Cohesion: 0.50
Nodes (4): Requirement: Every list is server-paginated with a keyboard pager, Scenario: Filter change resets to first page, Scenario: Pager works by keyboard alone, Scenario: Second page loads from the server

### Community 1631 - "Requirement: Files view is read-only with explicit states"
Cohesion: 0.50
Nodes (4): Requirement: Files view is read-only with explicit states, Scenario: Empty project directory is explicit, Scenario: File link navigates to its task, Scenario: Secret preview refused in the UI

### Community 1632 - "Requirement: Global search dialog"
Cohesion: 0.50
Nodes (4): Requirement: Global search dialog, Scenario: No results state, Scenario: Search is inert and project-scoped, Scenario: Slash search finds a task and a provider

### Community 1633 - "Requirement: Management views are keyboard operable at WCAG 2.2 AA"
Cohesion: 0.50
Nodes (4): Requirement: Management views are keyboard operable at WCAG 2.2 AA, Scenario: Keyboard-only management path, Scenario: Running-on-disabled count is visible, Scenario: State is never colour alone

### Community 1634 - "Requirement: One button family and page-header placement"
Cohesion: 0.50
Nodes (4): Requirement: One button family and page-header placement, Scenario: Destructive is not primary-styled, Scenario: Primary action sits top-right, Scenario: Two primaries never coexist on one page

### Community 1635 - "Requirement: Record creation happens in a modal dialog"
Cohesion: 0.50
Nodes (4): Requirement: Record creation happens in a modal dialog, Scenario: Esc closes without creating, Scenario: No inline creation form remains, Scenario: Refusal keeps the dialog and its values

### Community 1636 - "Requirement: Row actions in a trailing kebab; no meaningless chevrons"
Cohesion: 0.50
Nodes (4): Requirement: Row actions in a trailing kebab; no meaningless chevrons, Scenario: Kebab holds only valid actions, Scenario: Row activation opens detail, chevron absent, Scenario: Seeded lists carry no decorative arrows

### Community 1637 - "Requirement: CI gates marketing package test and production build"
Cohesion: 0.50
Nodes (4): Requirement: CI gates marketing package test and production build, Scenario: CI does not publish the marketing site, Scenario: Website production build runs in CI, Scenario: Website test runs in CI

### Community 1638 - "Requirement: Interactive architecture and provider education"
Cohesion: 0.50
Nodes (4): Requirement: Interactive architecture and provider education, Scenario: Architecture explainer is interactive or animated, Scenario: Platforms section names Linux, macOS, and Windows, Scenario: Provider section names neutrality without free-forever promises

### Community 1639 - "Requirement: Live HTML app-frame fragments"
Cohesion: 0.50
Nodes (4): Requirement: Live HTML app-frame fragments, Scenario: Fragment stays readable under reduced motion, Scenario: Live fragment marker present, Scenario: No invented dashboard metrics

### Community 1640 - "Requirement: Social preview metadata matches accurate landing claims"
Cohesion: 0.50
Nodes (4): Requirement: Social preview metadata matches accurate landing claims, Scenario: Open Graph title and description are present, Scenario: Social tags stay aligned with the page description, Scenario: Twitter Card tags are present without external scripts

### Community 1641 - "Requirement: The dispatcher chooses the worker model from the coder role chain"
Cohesion: 0.50
Nodes (4): Requirement: The dispatcher chooses the worker model from the coder role chain, Scenario: Blocked coder chain refuses the launch, Scenario: Coder chain primary is launched, Scenario: Empty coder chain keeps today's resolution

### Community 1642 - "Requirement: Worker output goes to the per-attempt log through the redactor"
Cohesion: 0.50
Nodes (4): Requirement: Worker output goes to the per-attempt log through the redactor, Scenario: Log write failure does not kill the task, Scenario: Output lines are captured per attempt, Scenario: Secret-shaped output is redacted before it leaves

### Community 1643 - "Requirement: L0 runs on Linux with cleared env, group kill and reported limits"
Cohesion: 0.50
Nodes (4): Requirement: L0 runs on Linux with cleared env, group kill and reported limits, Scenario: L0 environment is cleared to the spec map, Scenario: Stop kills children and grandchildren at L0, Scenario: Unenforced limits are reported, never silent

### Community 1644 - "Requirement: L2 runs on macOS sealed by Seatbelt"
Cohesion: 0.50
Nodes (4): Requirement: L2 runs on macOS sealed by Seatbelt, Scenario: L2 macOS home is not readable, Scenario: L2 macOS network is blocked, Scenario: L2 macOS workspace write is refused

### Community 1649 - "Requirement: Untrusted output rendered as data"
Cohesion: 0.67
Nodes (3): Requirement: Untrusted output rendered as data, Scenario: Control sequences in log content are inert, Scenario: Flood of output does not stall the CLI

### Community 1650 - "Requirement: Bootstrap token TTL is 1 hour"
Cohesion: 0.67
Nodes (3): Requirement: Bootstrap token TTL is 1 hour, Scenario: Fresh bootstrap token still answers the UI, Scenario: Stale bootstrap token serves expiry page

### Community 1651 - "Requirement: Host must be DevWeft's loopback authority"
Cohesion: 0.67
Nodes (3): Requirement: Host must be DevWeft's loopback authority, Scenario: Foreign Host refused, Scenario: Own loopback Host admitted

### Community 1652 - "Requirement: Loopback-only versioned contract"
Cohesion: 0.67
Nodes (3): Requirement: Loopback-only versioned contract, Scenario: Major mismatch refused, Scenario: Version match connects

### Community 1653 - "Requirement: Provider and agent management routes"
Cohesion: 0.67
Nodes (3): Requirement: Provider and agent management routes, Scenario: List returns records over the existing contract, Scenario: Unknown record is a not-found envelope

### Community 1654 - "Requirement: Single error envelope"
Cohesion: 0.67
Nodes (3): Requirement: Single error envelope, Scenario: Error message is redacted, Scenario: Error uses the envelope

### Community 1655 - "Requirement: Active lease hold fences voluntary handback"
Cohesion: 0.67
Nodes (3): Requirement: Active lease hold fences voluntary handback, Scenario: Hold blocks handback-pending toward a verified primary, Scenario: Hold blocks involuntary failover

### Community 1656 - "Requirement: Lease ack records acknowledged instructions"
Cohesion: 0.67
Nodes (3): Requirement: Lease ack records acknowledged instructions, Scenario: Ack with instructions records the digest, Scenario: Legacy ack without instructions still works

### Community 1657 - "Requirement: Worker continuation without the architect"
Cohesion: 0.67
Nodes (3): Requirement: Worker continuation without the architect, Scenario: Recovery limit escalates, Scenario: Released task continues

### Community 1659 - "Requirement: BM25 word index always on, trigram opt-in"
Cohesion: 0.67
Nodes (3): Requirement: BM25 word index always on, trigram opt-in, Scenario: Trigram finds a substring fragment, Scenario: Word search without trigram

### Community 1660 - "Requirement: Deletions leave the index"
Cohesion: 0.67
Nodes (3): Requirement: Deletions leave the index, Scenario: Deleted file leaves the index, Scenario: Newly excluded file leaves the index

### Community 1661 - "Requirement: Every import carries provenance and verification labels"
Cohesion: 0.67
Nodes (3): Requirement: Every import carries provenance and verification labels, Scenario: Labels travel with the artefact, Scenario: Verification state changes only on verification

### Community 1662 - "Requirement: Indexed content classes"
Cohesion: 0.67
Nodes (3): Requirement: Indexed content classes, Scenario: Indexed classes are searchable, Scenario: Unknown content is not indexed

### Community 1663 - "Requirement: One rebuildable index file per project"
Cohesion: 0.67
Nodes (3): Requirement: One rebuildable index file per project, Scenario: Corrupt index file is detected, Scenario: Index lives apart from the store

### Community 1664 - "Requirement: Oversize files are skipped"
Cohesion: 0.67
Nodes (3): Requirement: Oversize files are skipped, Scenario: File at the cap is indexed, Scenario: File over the cap is skipped

### Community 1665 - "Requirement: Rebuild from scratch is equivalent"
Cohesion: 0.67
Nodes (3): Requirement: Rebuild from scratch is equivalent, Scenario: Rebuild after corruption recovers search, Scenario: Rebuild matches incremental result

### Community 1666 - "Requirement: Repository-noise exclusions"
Cohesion: 0.67
Nodes (3): Requirement: Repository-noise exclusions, Scenario: .git and dependency folders are excluded, Scenario: Gitignored files are excluded

### Community 1668 - "Requirement: Acceptance suite AM-01..AM-10 runs deterministically"
Cohesion: 0.67
Nodes (3): Requirement: Acceptance suite AM-01..AM-10 runs deterministically, Scenario: Failed check stays failed (QA-13), Scenario: Suite runs offline

### Community 1669 - "Requirement: AI claims and AI code verify only on evidence, never on confidence"
Cohesion: 0.67
Nodes (3): Requirement: AI claims and AI code verify only on evidence, never on confidence, Scenario: Confident AI code with failing checks does not verify, Scenario: Fabricated claim is refuted from evidence (EDU-09)

### Community 1670 - "Requirement: Architecture Lab records assumptions and labels every figure"
Cohesion: 0.67
Nodes (3): Requirement: Architecture Lab records assumptions and labels every figure, Scenario: Unlabelled capacity claim is refused, Scenario: Variant compared under stated workload (AC-27)

### Community 1671 - "Requirement: Artefacts link by version to tasks, requirements and chapters"
Cohesion: 0.67
Nodes (3): Requirement: Artefacts link by version to tasks, requirements and chapters, Scenario: Chapter lists its relied-on artefacts, Scenario: Unlinked artefact is not claimed

### Community 1672 - "Requirement: Assessment records survive restart and stay local"
Cohesion: 0.67
Nodes (3): Requirement: Assessment records survive restart and stay local, Scenario: Resume after restart, Scenario: Tampered evidence is flagged

### Community 1673 - "Requirement: Assistance defaults and viva reuse settled assessment rules"
Cohesion: 0.67
Nodes (3): Requirement: Assistance defaults and viva reuse settled assessment rules, Scenario: Assignment default does not widen fences, Scenario: Viva without an eligible model

### Community 1674 - "Requirement: Assistance levels govern guidance, never permissions"
Cohesion: 0.67
Nodes (3): Requirement: Assistance levels govern guidance, never permissions, Scenario: Level is recorded per attempt, Scenario: Switching level keeps progress and fences

### Community 1675 - "Requirement: Backup and restore are proven, not copied"
Cohesion: 0.67
Nodes (3): Requirement: Backup and restore are proven, not copied, Scenario: Corrupt export is refused, Scenario: Restore into a fresh environment (AM-07)

### Community 1676 - "Requirement: Bangla and English first, glossary keeps original terms"
Cohesion: 0.67
Nodes (3): Requirement: Bangla and English first, glossary keeps original terms, Scenario: Original term stays visible, Scenario: Same challenge, localized explanation (AC-30)

### Community 1677 - "Requirement: Career output never fabricates credentials or guarantees"
Cohesion: 0.67
Nodes (3): Requirement: Career output never fabricates credentials or guarantees, Scenario: Fabricated credential request is refused, Scenario: Unavailable model falls back labelled

### Community 1678 - "Requirement: Career paths compose over shared packs without deleting progress"
Cohesion: 0.67
Nodes (3): Requirement: Career paths compose over shared packs without deleting progress, Scenario: Single topic without enrolment, Scenario: Two paths share one pack version (AC-21)

### Community 1679 - "Requirement: Client changes and defects stay inside the simulation"
Cohesion: 0.67
Nodes (3): Requirement: Client changes and defects stay inside the simulation, Scenario: Change request lands as a persona event, Scenario: Defect handling produces review evidence

### Community 1680 - "Requirement: Cohort evidence is local, selected and consent-gated"
Cohesion: 0.67
Nodes (3): Requirement: Cohort evidence is local, selected and consent-gated, Scenario: Consented export stays local and redacted, Scenario: Denied consent exports nothing (AC-37)

### Community 1681 - "Requirement: Contribution attribution separates learner, AI and tool work"
Cohesion: 0.67
Nodes (3): Requirement: Contribution attribution separates learner, AI and tool work, Scenario: AI work is not claimed as the learner's, Scenario: Attribution shown per artefact

### Community 1682 - "Requirement: Contribution runs on a local simulated upstream, never a real one"
Cohesion: 0.67
Nodes (3): Requirement: Contribution runs on a local simulated upstream, never a real one, Scenario: Real upstream stays outside DevWeft (AC-36 base), Scenario: Simulated contribution completes offline (EDU-14)

### Community 1683 - "Requirement: Deadlines stay separate from status"
Cohesion: 0.67
Nodes (3): Requirement: Deadlines stay separate from status, Scenario: Deadline passes without attendance (AM-03), Scenario: Follow-up is recorded

### Community 1684 - "Requirement: Delegation is taught as a constrained task, never a bare instruction"
Cohesion: 0.67
Nodes (3): Requirement: Delegation is taught as a constrained task, never a bare instruction, Scenario: Bare instruction is not dispatched, Scenario: Constrained brief is dispatchable

### Community 1685 - "Requirement: Every change leaves an audit record"
Cohesion: 0.67
Nodes (3): Requirement: Every change leaves an audit record, Scenario: Audit trail for a reopen, Scenario: Denied access is audited (AM-02)

### Community 1686 - "Requirement: Every visual step has keyboard and screen-reader equivalents"
Cohesion: 0.67
Nodes (3): Requirement: Every visual step has keyboard and screen-reader equivalents, Scenario: Colour-only state is never the only signal, Scenario: Keyboard-only API playground completes (AC-23)

### Community 1687 - "Requirement: Export manifest lists only selected artefacts"
Cohesion: 0.67
Nodes (3): Requirement: Export manifest lists only selected artefacts, Scenario: Empty selection exports nothing, Scenario: Manifest matches the selection exactly

### Community 1688 - "Requirement: Founder path builds an evidence-backed business case"
Cohesion: 0.67
Nodes (3): Requirement: Founder path builds an evidence-backed business case, Scenario: Claim without evidence is labelled an assumption, Scenario: Local prototype is not a launch

### Community 1689 - "Requirement: Hidden tests are host-reviewed and never shown to learners"
Cohesion: 0.67
Nodes (3): Requirement: Hidden tests are host-reviewed and never shown to learners, Scenario: Hidden test result without disclosure, Scenario: Pack-shipped hidden test is refused

### Community 1690 - "Requirement: Imported research is untrusted data, sanitised when rendered"
Cohesion: 0.67
Nodes (3): Requirement: Imported research is untrusted data, sanitised when rendered, Scenario: Import containing an instruction is inert, Scenario: Markup in an import cannot execute

### Community 1691 - "Requirement: Independent mode disables in-app generative assistance honestly"
Cohesion: 0.67
Nodes (3): Requirement: Independent mode disables in-app generative assistance honestly, Scenario: Deterministic path still completes, Scenario: Independent attempt makes no provider call (AC-29)

### Community 1692 - "Requirement: Knowledge exports as local redacted Markdown"
Cohesion: 0.67
Nodes (3): Requirement: Knowledge exports as local redacted Markdown, Scenario: Detected secret blocks its entry, Scenario: Selected entries only, provenance kept

### Community 1693 - "Requirement: Lab outcomes stay instance evidence, honestly labelled"
Cohesion: 0.67
Nodes (3): Requirement: Lab outcomes stay instance evidence, honestly labelled, Scenario: Seeded evidence is labelled in assessment, Scenario: Viewing a lab advances nothing

### Community 1694 - "Requirement: Learning content and mentor output are data; injection cannot escalate"
Cohesion: 0.67
Nodes (3): Requirement: Learning content and mentor output are data; injection cannot escalate, Scenario: Injected instruction in a pack body is ignored (AC-17), Scenario: Mentor output grants no capability

### Community 1695 - "Requirement: Licence and contribution rules gate the pathway before branching"
Cohesion: 0.67
Nodes (3): Requirement: Licence and contribution rules gate the pathway before branching, Scenario: AI-forbidden policy is honoured, Scenario: Unknown licence refuses before branching

### Community 1696 - "Requirement: Local completion never needs hosting or accounts"
Cohesion: 0.67
Nodes (3): Requirement: Local completion never needs hosting or accounts, Scenario: Learner declines GitHub and hosting, Scenario: No deployment without approval

### Community 1697 - "Requirement: Locales map onto stable ids without resetting progress"
Cohesion: 0.67
Nodes (3): Requirement: Locales map onto stable ids without resetting progress, Scenario: Deterministic offline activity survives registry loss (AC-15), Scenario: Locale switch keeps identity and progress (AC-30)

### Community 1698 - "Requirement: Low-bandwidth text path stays complete offline"
Cohesion: 0.67
Nodes (3): Requirement: Low-bandwidth text path stays complete offline, Scenario: Heavy asset is labelled before fetch, Scenario: Offline revision and knowledge flow

### Community 1699 - "Requirement: Milestones derive from evidence with labelled origins"
Cohesion: 0.67
Nodes (3): Requirement: Milestones derive from evidence with labelled origins, Scenario: Accessibility of retention flows, Scenario: Milestone names its evidence and origin

### Community 1700 - "Requirement: Missing runtime falls back to the deterministic text alternative"
Cohesion: 0.67
Nodes (3): Requirement: Missing runtime falls back to the deterministic text alternative, Scenario: Installed deterministic playground works offline (AC-15), Scenario: Offline fallback keeps the exercise completable

### Community 1701 - "Requirement: Missions are versioned packs with registered checks"
Cohesion: 0.67
Nodes (3): Requirement: Missions are versioned packs with registered checks, Scenario: Unsafe pack is refused, Scenario: Valid pack loads

### Community 1702 - "Requirement: Model choice explains eligibility from the catalogue, free-only"
Cohesion: 0.67
Nodes (3): Requirement: Model choice explains eligibility from the catalogue, free-only, Scenario: Eligible free candidate is choosable with reasons shown, Scenario: Unknown-price model fails closed (AC-40)

### Community 1703 - "Requirement: Money is stored as integer minor units"
Cohesion: 0.67
Nodes (3): Requirement: Money is stored as integer minor units, Scenario: Expense totals agree (AM-05), Scenario: Floating amount rejected

### Community 1704 - "Requirement: Only host-reviewed validators and actions execute"
Cohesion: 0.67
Nodes (3): Requirement: Only host-reviewed validators and actions execute, Scenario: Arbitrary script in a playground is refused, Scenario: Risky lab is not run on reduced isolation

### Community 1705 - "Requirement: Optional external actions stay approval-gated"
Cohesion: 0.67
Nodes (3): Requirement: Optional external actions stay approval-gated, Scenario: Approved push stays in scope (QA-10), Scenario: Learner declines external services (QA-09)

### Community 1706 - "Requirement: Portfolio never uploads and GitHub stays optional"
Cohesion: 0.67
Nodes (3): Requirement: Portfolio never uploads and GitHub stays optional, Scenario: Export makes no external call, Scenario: Learner declines GitHub entirely

### Community 1707 - "Requirement: Presets change presentation only"
Cohesion: 0.67
Nodes (3): Requirement: Presets change presentation only, Scenario: Existing project after upgrade, Scenario: Switching Learn to Engineer

### Community 1708 - "Requirement: Product evidence never proves competency alone"
Cohesion: 0.67
Nodes (3): Requirement: Product evidence never proves competency alone, Scenario: AI-built product, unexplained learner (QA-14), Scenario: Failing product check caps the level

### Community 1709 - "Requirement: Research uses eligible models or labelled scripts, and imports are untrusted"
Cohesion: 0.67
Nodes (3): Requirement: Research uses eligible models or labelled scripts, and imports are untrusted, Scenario: Import contains an instruction, Scenario: No eligible model

### Community 1710 - "Requirement: Rubric levels are evidence-linked, never numeric"
Cohesion: 0.67
Nodes (3): Requirement: Rubric levels are evidence-linked, never numeric, Scenario: Level shows its evidence, Scenario: Level without evidence is refused

### Community 1711 - "Requirement: Sign-off is optional and separate from checks"
Cohesion: 0.67
Nodes (3): Requirement: Sign-off is optional and separate from checks, Scenario: Sign-off cannot override a failure (QA-13), Scenario: Sign-off shown apart from checks

### Community 1712 - "Requirement: Specialist tools follow OA-33 groups, never silently installed"
Cohesion: 0.67
Nodes (3): Requirement: Specialist tools follow OA-33 groups, never silently installed, Scenario: Installed Group B tool runs only on learner action, Scenario: Missing Group B tool unlocks nothing automatically

### Community 1713 - "Requirement: Specialist tracks are reviewed reference activities"
Cohesion: 0.67
Nodes (3): Requirement: Specialist tracks are reviewed reference activities, Scenario: Specialty activity runs without paid hardware, Scenario: Unreviewed specialty content stays unactivated

### Community 1714 - "Requirement: Synthetic fixtures tell the flagship story"
Cohesion: 0.67
Nodes (3): Requirement: Synthetic fixtures tell the flagship story, Scenario: Discovery shows the fixture story, Scenario: Fixtures load offline

### Community 1715 - "Requirement: The mentor guides but never takes over"
Cohesion: 0.67
Nodes (3): Requirement: The mentor guides but never takes over, Scenario: Direct help on request, Scenario: Learner keeps their own wording

### Community 1716 - "Requirement: The safe MCP example is loopback, scoped and permission-prompted"
Cohesion: 0.67
Nodes (3): Requirement: The safe MCP example is loopback, scoped and permission-prompted, Scenario: Pack-declared MCP tool is refused, Scenario: Scoped read-first call runs with its prompt shown

### Community 1717 - "Requirement: Virtual company runs a labelled simulated sprint cycle"
Cohesion: 0.67
Nodes (3): Requirement: Virtual company runs a labelled simulated sprint cycle, Scenario: Simulated label cannot be dropped, Scenario: Ticket travels discovery to reviewed delivery (AC-25)

### Community 1718 - "Requirement: Checkpoints save without changing status"
Cohesion: 0.67
Nodes (3): Requirement: Checkpoints save without changing status, Scenario: Checkpoint during work keeps the task status, Scenario: Latest checkpoint is returned for resume

### Community 1719 - "Requirement: Archived changes keep their links"
Cohesion: 0.67
Nodes (3): Requirement: Archived changes keep their links, Scenario: Archived task keeps its link and one-line record, Scenario: No new progress while archived

### Community 1720 - "Requirement: Integration reads the task tip from its checkout"
Cohesion: 0.67
Nodes (3): Requirement: Integration reads the task tip from its checkout, Scenario: Missing checkout refuses, Scenario: Stale source ref still integrates the checkout work

### Community 1721 - "Requirement: Sync is explicit; watcher is optional and off by default"
Cohesion: 0.67
Nodes (3): Requirement: Sync is explicit; watcher is optional and off by default, Scenario: Explicit sync rewrites checkboxes from the store, Scenario: No watcher runs by default

### Community 1722 - "Requirement: Acceptance screenshots at three sizes"
Cohesion: 0.67
Nodes (3): Requirement: Acceptance screenshots at three sizes, Scenario: Narrow captures degrade, never overflow, Scenario: Three sizes captured side by side

### Community 1723 - "Requirement: Agents panel fields"
Cohesion: 0.67
Nodes (3): Requirement: Agents panel fields, Scenario: Agents render their fields, Scenario: Unknown quota stays neutral

### Community 1724 - "Requirement: Global search over the shared endpoint"
Cohesion: 0.67
Nodes (3): Requirement: Global search over the shared endpoint, Scenario: Endpoint absent renders the refusal, Scenario: Slash searches across kinds

### Community 1725 - "Requirement: Mission Control layout at 160×44"
Cohesion: 0.67
Nodes (3): Requirement: Mission Control layout at 160×44, Scenario: 160×44 matches the approved mockup regions, Scenario: Empty session still shows the frame

### Community 1726 - "Requirement: TUI files pane is read-only and keyboard-bound"
Cohesion: 0.67
Nodes (3): Requirement: TUI files pane is read-only and keyboard-bound, Scenario: File preview from the keyboard, Scenario: Open goes through the controller endpoint

### Community 1727 - "Requirement: TUI management actions use the shared routes"
Cohesion: 0.67
Nodes (3): Requirement: TUI management actions use the shared routes, Scenario: Palette disable posts once and confirms, Scenario: Refused action shows the server detail

### Community 1728 - "Requirement: TUI palettes derive from the canonical brand token source"
Cohesion: 0.67
Nodes (3): Requirement: TUI palettes derive from the canonical brand token source, Scenario: PALETTE tones match the shared source, Scenario: Status survives no-colour and quantisation

### Community 1729 - "Requirement: Area tabs use the tab pattern"
Cohesion: 0.67
Nodes (3): Requirement: Area tabs use the tab pattern, Scenario: Arrow keys move between area tabs, Scenario: Tab activation keeps routing

### Community 1730 - "Requirement: Grouped navigation keeps every route reachable"
Cohesion: 0.67
Nodes (3): Requirement: Grouped navigation keeps every route reachable, Scenario: Collapsed rail still labels sections, Scenario: Grouped sidebar reaches every section

### Community 1731 - "Requirement: Management controls are wired, named and confirmed"
Cohesion: 0.67
Nodes (3): Requirement: Management controls are wired, named and confirmed, Scenario: Disable names the new state, Scenario: In-use delete offers reassignment

### Community 1732 - "Requirement: Motion respects reduced-motion"
Cohesion: 0.67
Nodes (3): Requirement: Motion respects reduced-motion, Scenario: Navigation animation stays within budget, Scenario: Reduced motion disables animation

### Community 1733 - "Requirement: One form field pattern"
Cohesion: 0.67
Nodes (3): Requirement: One form field pattern, Scenario: Error is attached to its field, Scenario: Hint and label survive validation

### Community 1734 - "Requirement: Plugin text rendered inert"
Cohesion: 0.67
Nodes (3): Requirement: Plugin text rendered inert, Scenario: Malicious plugin text stays inert, Scenario: Plugin list failure is explicit, not blank

### Community 1735 - "Requirement: Provider and agent create and edit happen in a modal dialog"
Cohesion: 0.67
Nodes (3): Requirement: Provider and agent create and edit happen in a modal dialog, Scenario: Cancel leaves nothing behind, Scenario: Validation mirrors the server rule

### Community 1736 - "Requirement: Provider and agent lists carry explicit states"
Cohesion: 0.67
Nodes (3): Requirement: Provider and agent lists carry explicit states, Scenario: Empty registry is contextual, Scenario: Failed list shows the server message with retry

### Community 1737 - "Requirement: Provider dialogs never expose a secret"
Cohesion: 0.67
Nodes (3): Requirement: Provider dialogs never expose a secret, Scenario: Key field clears and only the fingerprint renders, Scenario: No secret reaches storage or the DOM

### Community 1738 - "Requirement: Settings Device shows sourced readings and worker recommendation"
Cohesion: 0.67
Nodes (3): Requirement: Settings Device shows sourced readings and worker recommendation, Scenario: Device failure is explicit, not blank, Scenario: Readings render with unknowns as --

### Community 1739 - "Requirement: Shared empty state with the logo mark"
Cohesion: 0.67
Nodes (3): Requirement: Shared empty state with the logo mark, Scenario: Empty tasks list shows logo, message, one action, Scenario: Filtered-to-zero list offers reset, not create

### Community 1740 - "Requirement: Skill approvals in the UI"
Cohesion: 0.67
Nodes (3): Requirement: Skill approvals in the UI, Scenario: Scoped skill approval confirms before mutating, Scenario: Unscoped skill approval sends nothing

### Community 1741 - "Requirement: Tasks state column and review-versus-verified honesty"
Cohesion: 0.67
Nodes (3): Requirement: Tasks state column and review-versus-verified honesty, Scenario: Awaiting-review sheet distinguishes implemented from verified, Scenario: State column labels every row

### Community 1742 - "Requirement: Controller owns worker task-tool mutations"
Cohesion: 0.67
Nodes (3): Requirement: Controller owns worker task-tool mutations, Scenario: Authorized worker checkpoint stays behind the controller, Scenario: Tool authority cannot be reused by a later attempt

### Community 1744 - "Requirement: A tampered .git pointer fails closed before host git runs"
Cohesion: 0.67
Nodes (3): Requirement: A tampered .git pointer fails closed before host git runs, Scenario: Genuine shared-clone directory is accepted, Scenario: Redirected .git pointer is refused

### Community 1745 - "Requirement: Host git on agent checkouts ignores host git configuration"
Cohesion: 0.67
Nodes (3): Requirement: Host git on agent checkouts ignores host git configuration, Scenario: Global config cannot smuggle a program into host git, Scenario: Normal checkout operations still work

### Community 1746 - "Requirement: L0 runs on macOS with cleared env and group kill"
Cohesion: 0.67
Nodes (3): Requirement: L0 runs on macOS with cleared env and group kill, Scenario: macOS L0 environment is cleared to the spec map, Scenario: Stop kills children at macOS L0

### Community 1747 - "Requirement: L0 runs on Windows labelled reduced isolation"
Cohesion: 0.67
Nodes (3): Requirement: L0 runs on Windows labelled reduced isolation, Scenario: Stop kills the tree at Windows L0, Scenario: Windows L0 environment is cleared to the spec map

### Community 1748 - "Requirement: L1 runs on macOS confined by Seatbelt"
Cohesion: 0.67
Nodes (3): Requirement: L1 runs on macOS confined by Seatbelt, Scenario: L1 macOS network follows the spec, Scenario: L1 macOS worker is confined to listed writable paths

### Community 1749 - "Requirement: Owner-chosen toolchain folders are visible read-only"
Cohesion: 0.67
Nodes (3): Requirement: Owner-chosen toolchain folders are visible read-only, Scenario: Home-installed node runs inside the sandbox, Scenario: npm runs inside L1 (F7)

## Knowledge Gaps
- **1045 isolated node(s):** `ADR-0026`, `ADR-0010`, `ADR-0025`, `ADR-0014`, `ADR-0027` (+1040 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 16203 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **86 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `eligible()` connect `eligible` to `ADDED Requirements`, `Requirement: Model Arena runs one pinned bounded task identically on eligible models`, `src/api.ts`, `Requirement: Preview resolves each role through eligibility plus role rules`, `ADDED Requirements`, `loadConfig`, `Requirement: Failure Academy injects only labelled, reversible faults`, `Requirements`, `createController`, `Proposal: task-lifecycle-controller`, `Requirements`, `ADDED Requirements`, `Approval and dependencies`, `Tasks: M2-04 merit ranking`, `Design`, `Requirement: Preview resolves each role through eligibility plus role rules`, `Decisions`, `Requirements`, `Decisions`, `execution/index.ts`, `Decisions`, `Requirements`, `Requirement: Interruption and recovery transitions`, `controller/index.ts`, `outbound-probe.ts`, `learning/index.ts`, `serve.ts`, `Decisions`, `Config`, `localmodels/recommend.ts`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Design`, `ai-engineering-evidence.test.ts`, `Design`, `cli/doctor.ts`, `models/index.ts`, `Proposal: M9-04 Roles designer backend (GitHub #86)`, `Requirement: Automatic succession uses merit ranking over eligible architects`, `ADDED Requirements`, `Decisions`, `Requirement: Model choice explains eligibility from the catalogue, free-only`, `plugins/index.ts`, `ADDED Requirements`, `Requirements`, `Decisions`, `Proposal: M7-04 specialist integrations`, `ADDED Requirements`, `Requirements`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `catalogue/catalogue.test.ts`, `fit.ts`, `assistance.ts`, `Proposal`, `Proposal`, `SandboxBackend`, `Proposal`, `MODIFIED Requirements`, `leadership.ts`, `Proposal`, `Decisions`, `Design: M8-05 runbook path fixes (GitHub #79)`, `cohort-consent.ts`, `Requirement: Scheduler tick leasing and expiry`, `Requirement: Scheduler tick leasing and expiry`, `DevWeft product capability reconciliation matrix`, `DevWeft — project status`, `Proposal`, `.start`, `Proposal`, `Decisions`, `Proposal`, `Proposal`, `ADDED Requirements`, `Requirement: Capability fits the role`, `Decisions`, `Lease`, `Proposal`, `imports.ts`, `Requirement: Preview resolves each role through eligibility plus role rules`, `Proposal`, `MODIFIED Requirements`, `Design`, `Proposal`, `Proposal`, `Tasks`, `Proposal`, `Proposal`, `2026-12-10-m2-06-leadership/proposal.md`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `ServeHandler`, `career-rehearsal.test.ts`, `Tasks`, `Proposal`, `KnowledgeIndex`, `instances.ts`, `Tasks`, `learning/learning.ts`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Requirement: Scheduler tick leasing and expiry`, `Design: Provider catalogue, model eligibility and accounts`, `2026-12-10-m6-02-local-models/tasks.md`, `Requirement: Automatic succession uses merit ranking over eligible architects`, `variation-serving.test.ts`, `Proposal`, `Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)`, `Proposal: M6-04 learning support (student preset)`, `roles/index.ts`, `Gateway`, `2026-12-10-m2-priced-candidate-resolution/proposal.md`, `Requirement: Scheduler tick leasing and expiry`, `Design: M6-04 learning support (student preset)`, `2026-12-10-m1-14-reviewed-overlay/proposal.md`, `packs/manifest.test.ts`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **What connects `ADR-0026`, `ADR-0010`, `ADR-0025` to the rest of the system?**
  _1045 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PROJECT-STATUS.md` be split into smaller, more focused modules?**
  _Cohesion score 0.1409090909090909 - nodes in this community are weakly interconnected._
- **Why does `Table B — Living specs (all 44 at baseline; 46 at refresh, `openspec/specs/*/spec.md`)` connect `DevWeft product capability reconciliation matrix` to `eligible`, `KnowledgeIndex`, `sess`, `execution/index.ts`, `SandboxBackend`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `os` be split into smaller, more focused modules?**
  _Cohesion score 0.12395929694727105 - nodes in this community are weakly interconnected._
- **Why does `classify()` connect `sess` to `check`, `plan_lease`, `DevWeft product capability reconciliation matrix`, `Proposal: ops-watchdog-quota-hardening`, `parse_quota_reset`, `devweft_watchdog.py`, `_record_classifications`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `tui.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11076923076923077 - nodes in this community are weakly interconnected._