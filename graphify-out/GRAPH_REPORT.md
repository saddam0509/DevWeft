# Graph Report - DevWeft  (2026-12-25)

## Corpus Check
- 3114 files · ~3,347,116 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 70 file(s) not represented in the graph (top: .log 37, (none) 7, .toml 6)

## Summary
- 38107 nodes · 70943 edges · 2282 communities (2078 shown, 204 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 4668 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `30cfe87c`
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
- learn-mission.ts
- models/index.ts
- omniroute.ts
- Requirement: Interruption and recovery transitions
- Requirement: Interruption and recovery transitions
- ADDED Requirements
- website-guided-walkthroughs/design.md
- ADDED Requirements
- store/types.ts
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
- tui/conversation.test.ts
- ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands
- ADR-021 — Provider catalogue, model eligibility and account policy
- plan_lease
- ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities
- ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port
- session-terminal.tsx
- BrowserEngine
- ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions
- ADR-036 — OpenSpec is the mandatory specification-driven workflow
- src/api.ts
- Requirements
- ADR-013 — Modular open-source component reuse
- ADR-032 — Per-OS data roots with a single-folder override
- platform/doctor.ts
- sess
- M10-06 reconcile findings — idle worker, REVIEW claim, PR #97
- agentmanager/index.ts
- ADR-035 — No telemetry; no automatic network calls the user did not configure
- Research and component selection
- playwright.ts
- apartment-acceptance.ts
- Requirements
- ServeHandler
- Requirements
- Requirement: Redactor matches registered secrets and built-in token shapes
- injection-containment.ts
- MODIFIED Requirements
- Requirement: Interruption and recovery transitions
- ref_node_assert
- ADDED Requirements
- Requirements
- ADDED Requirements
- Design: M8-04 end-to-end fixes (GitHub #76)
- Requirement: Doctor command reports paths, warnings and checks
- Requirement: Exit reasons map to task-lifecycle events
- createController
- assessment.ts
- apartment-fixtures.ts
- Tasks
- store.ts
- Store
- ADDED Requirements
- MODIFIED Requirements
- MODIFIED Requirements
- Technical architecture (Point 2)
- Requirement: Global and per-project concurrency limits
- Requirement: Permissions
- mergeOverlayCandidates
- Requirement: Task CLI commands
- Requirements
- ADDED Requirements
- run-browser-ff-wk-evidence.ts
- sanitize
- serve.ts
- Requirement: Leases with fencing tokens
- projects-agents-pages.tsx
- createLabEvidence
- Requirement: Per-task checkout
- Requirement: Store schema
- CLAUDE.md
- ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation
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
- Tasks: M8-06 L1 agent paths (GitHub #80)
- security-view.tsx
- Decisions
- ADDED Requirements
- Tasks
- tui/index.ts
- FailureState
- onboarding.ts
- Requirements
- ADDED Requirements
- Requirement: Fallback after error is DOM-only and logged
- ADDED Requirements
- Requirement: Inspection never executes skill code
- web-tui-sync.test.ts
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
- resolveGatewayRoute
- learning/index.ts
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
- task-dialog.tsx
- Requirement: Level detection is probed with reasons, never a false L1
- Decisions
- assistance.ts
- Proposal
- checks.ts
- cli/tui.ts
- Proposal
- Proposal
- parse_quota_reset
- founder-case.ts
- missions.ts
- Proposal
- Proposal
- Proposal
- ordewell-standalone.test.ts
- ref_react
- transparency.ts
- workspace/client.ts
- Product vision
- Tasks
- Tasks
- assistance.ts
- Tasks: presentation-surfaces
- Tasks
- Skills, capabilities and security
- MODIFIED Requirements
- Tasks
- exercise-workspace.ts
- Tasks
- Tasks
- skills/index.ts
- Product requirements (initial baseline)
- DevWeft
- release.ts
- compilerOptions
- sandbox_gate.mjs
- package.json
- Requirements
- Requirement: Level detection is probed with reasons, never a false L1
- weak-topics.ts
- Requirement: Modules import each other only through their port file
- MODIFIED Requirements
- .explain
- controller/index.ts
- Requirement: MCP task tools
- Work on a branch
- ADDED Requirements
- 2026-12-09-integration-first-alignment/design.md
- ADDED Requirements
- 2026-12-09-m1-01-repository-scaffold/proposal.md
- primitives.ts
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
- Decisions
- Gateway
- Check data quality
- playgrounds.ts
- Design: Configuration module (M1-03b)
- Requirement: Scheduler tick leasing and expiry
- ADDED Requirements
- Requirement: Doctor command reports paths, warnings and checks
- MODIFIED Requirements
- Requirements
- StoreError
- Requirement: Leases with fencing tokens
- .start
- ingest_events
- ADDED Requirements
- ADDED Requirements
- 2026-12-09-m1-13-release-gate/proposal.md
- failure-academy.ts
- CliIo
- secret-scan.ts
- openspec-explore/SKILL.md
- Requirement: One redactor runs before every sink
- plugins/intake.ts
- Requirement: Release artefacts are deterministic and checksummed
- Proposal
- Proposal
- Tasks: M1-07 Loopback API module
- activate.test.ts
- Requirement: Logs command reads local logs
- omniroute.ts
- Requirement: Doctor command reports paths, warnings and checks
- Proposal
- Requirement: Checkout cloning never exposes main
- runLifecycleCommand
- service.ts
- MODIFIED Requirements
- with
- Requirement: M1 key inventory, defaults and widening-hash approval binding
- Proposal: Logging module (M1-03c)
- Decisions
- Store passwords and check logins
- Requirement: Per-task checkout
- Requirement: doctor reports available levels with reasons
- Requirement: Controller crash restart reconciliation
- Proposal
- LEARNING-EXPANSION-PLAN.md
- Requirement: Preview resolves each role through eligibility plus role rules
- btnClass
- MODIFIED Requirements
- Requirements
- playground-runtime.ts
- Requirement: Config commands validate before writing
- ADDED Requirements
- Requirement: Interruption and recovery transitions
- failure-academy.ts
- Requirement: Stale-writer refusal
- Requirement: Store schema
- createTmuxSessionHost
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Requirement: Fenced leadership lease accessors
- Requirement: Training on prompts requires per-project consent, asked once at setup
- Requirement: Task CLI commands
- 2026-12-09-m1-12-restart-reconciliation/proposal.md
- skill-registry-view.ts
- MODIFIED Requirements
- Tasks: M1-04 Store module
- Requirement: UI session bootstrap
- ADDED Requirements
- playwright.test.ts
- Requirement: Loopback HTTP/JSON and SSE task endpoints
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- remote/remote.ts
- btnClass
- Remote access (owner)
- ADDED Requirements
- plan
- Requirement: Loopback-only versioned contract
- contribution.ts
- src/dashboard.ts
- resources/index.ts
- Requirement: Landing claims stay accurate and scoped
- Tasks
- StoredProviderRecord
- 2026-12-09-m1-12-restart-reconciliation/tasks.md
- learning/learning.ts
- Requirement: Automatic local discovery report
- 2026-12-09-m1-03b-configuration/README.md
- 2026-12-09-m1-04-store/README.md
- 2026-12-09-m1-06-task-state-machine/README.md
- sbom.test.ts
- src/main.tsx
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
- probe.mjs
- 2026-12-09-m1-13-release-gate/design.md
- Third-party notices
- Design: Lint gate with oxlint (M1-16)
- acl.ts
- Requirement: Stale-writer refusal
- Config
- load_dispatch
- KnowledgeIndex
- Back up, then prove you can restore
- runner.ts
- .get
- ADDED Requirements
- Requirement: Account state gates eligibility
- discovery/detect.ts
- ADR-029 — Source layout: two-package npm workspace
- knowledge/index.ts
- Requirement: Cooperative handover writes a real holder ID
- Settled implementation decisions
- Proposal
- Requirement: Eligibility candidates are backed by provider evidence
- Requirement: CLI subcommands
- Requirements
- ADDED Requirements
- compilerOptions
- frameLines
- Proposal
- apartment-reference.ts
- Tasks
- apartment-simulations.ts
- ADDED Requirements
- M10-06 reconcile findings — idle worker, REVIEW claim, PR #97
- Check accessibility
- user.ts
- sqlite_gate.mjs
- Proposal: M6-05 macOS and Windows sandbox backends and OS CI
- ADDED Requirements
- T
- Requirement: Plugin approvals in the UI
- Design a narrow tool (MCP)
- QuotaResetEpisode
- apartment-export.ts
- WorkspaceApp
- 2026-12-10-m2-priced-candidate-resolution/tasks.md
- run-browser-evidence.ts
- keymap.ts
- Requirement: UI session bootstrap
- Requirement: Persisted task attempt counter
- RemoteService
- MODIFIED Requirements
- Requirement: Recipe apply requires a live plan and confirms overlay separately
- model.test.ts
- createTeamProjects
- Release 0.3 runbook (owner)
- Typecheck verify — serve.test.ts ExecutionHandle (2026-12-13)
- career-rehearsal.ts
- Tasks: M9-07 load cap hysteresis; never starve dispatch (#89)
- ADDED Requirements
- Proposal
- ADDED Requirements
- ADDED Requirements
- pack.ai-engineering/pack.json
- Proposal
- createApartmentReferenceService
- ADDED Requirements
- landSkill
- knowledge_gate.mjs
- Requirement: CI runs the gates on every change
- web/vite.config.ts
- 2026-12-10-m3-08-release-0-3-wiring/proposal.md
- webui-functional-audit-2026-12-14/audit.mjs
- Requirement: Dispatch activates selected skills or refuses the attempt
- ADDED Requirements
- Proposal
- Requirement: `--json` machine output
- Requirement: M2 key inventory for catalogue refresh and gateway
- Requirement: Catalogue snapshot refresh is opt-in only
- Requirement: Exit reasons map to task-lifecycle events
- ADDED Requirements
- pack.data-sql/pack.json
- Requirement: Tasks run browser checks through the controller with evidence
- OpenCode compatibility probe — OpenSpec + Graphify (2026-12-11)
- Requirement: Owner adds a skill through the controller
- Proposal
- Requirement: Presets set ordinary, overridable defaults only
- Design
- Requirement: Quarantine landing
- Requirement: Cooperative handover writes a real holder ID
- Proposal: M6-06 SEA single-executable packaging
- router/types.ts
- ADDED Requirements
- checkpoint-race-e2e.test.ts
- 2026-12-10-m1-02-ci-typecheck/proposal.md
- TuiTaskCommands
- ADDED Requirements
- playgrounds.ts
- ADDED Requirements
- 2026-12-10-m5-01-web-ui-foundation/proposal.md
- check-boundaries.ts
- Requirement: CI refuses a disallowed or undetectable licence
- ADDED Requirements
- Requirement: Quota view shows only known quota with its source
- Decisions
- pack.local-projects/pack.json
- frameRows
- ADDED Requirements
- 3. Data
- workspace/app.ts
- workspace/client.ts
- PageResult
- 2026-12-10-m3-09-worker-supervision/proposal.md
- 2026-12-10-m6-01-adaptive-concurrency/proposal.md
- Requirement: Scheduler adapts live worker concurrency to the device
- Requirement: Scheduler tick leasing and expiry
- src/companions.ts
- ADDED Requirements
- Proposal
- agentplugins/index.ts
- Proposal: M1-15 TypeScript typecheck to zero
- Proposal: M6-03 third-party transparency completion
- Requirement: maxWorkers caps parallel workers
- specsync/index.ts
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
- api/router.ts
- tui.ts
- render-tui-replay.py
- Requirement: Accessibility baseline
- Requirement: CI refuses a disallowed or undetectable licence
- Design: M1-15 TypeScript typecheck to zero
- Proposal: M6-04 learning support (student preset)
- 🟡 Major
- Proposal: M7-03 remote access (opt-in, paired, scoped)
- ADDED Requirements
- Requirement: Views cover control surface
- fixture-plugin.ts
- Requirement: Lint runs as a CI gate
- 2026-12-10-m2-09-provider-quota-view/design.md
- 2026-12-10-m3-09-worker-supervision/design.md
- 2026-12-10-m3-09-worker-supervision/tasks.md
- Requirement: Plugin install requires consent and a human principal
- pack.security-foundations/pack.json
- pack.testing-release/pack.json
- Proposal
- Requirement: Overview metrics come only from real counts
- Proposal
- release.test.ts
- candidates.ts
- plan_notifications
- Requirement: Preview resolves each role through eligibility plus role rules
- workspace/store.ts
- webui-functional-audit-2026-12-14b/audit.mjs
- Proposal
- Requirement: Static serving behind admission
- Proposal
- architect/index.ts
- Requirement: Task views over the existing contract
- Requirement: Plugin install requires consent and a human principal
- Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases
- inspect.ts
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
- recipe.ts
- Requirement: Landing claims stay accurate and scoped
- run-remote-push.mjs
- Proposal: M8-03 plugin approvals in the web UI (#75)
- Proposal
- Requirement: Three-layer catalogue
- Requirement: CI gates marketing package test and production build
- pack.web-foundations/pack.json
- Decisions
- ADDED Requirements
- Requirement: Preview resolves each role through eligibility plus role rules
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox)
- ADDED Requirements
- test/api.test.ts
- ADDED Requirements
- 2026-12-12-m12-web-project-registration/proposal.md
- Requirement: Project registry rows are stored
- Design: M1-07 Loopback API module
- DataRoots
- skill-registry-view.ts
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
- tui.test.ts
- ADDED Requirements
- Requirements
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- ADDED Requirements
- Requirement: Ordered architect recovery and safe automatic handback
- Part A: Zoom Out (egm-zoom-out)
- listing/index.ts
- outbound-probe.ts
- Requirement: Plugin approvals in the UI
- Coverage table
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
- workspace/render.ts
- MODIFIED Requirements
- Requirement: Accessibility baseline
- DevWeft agent instructions
- ADDED Requirements
- DevWeft — session handover
- Installed-SEA acceptance rerun (R-L02) — human-style E2E on the reinstalled review build
- mcp-exercise.ts
- Tasks
- MODIFIED Requirements
- Decisions
- controller/classify.ts
- Branch / worktree inventory — 2026-12-13 (R-D06, MM-09)
- ADDED Requirements
- ADDED Requirements
- magpie_gate.py
- Decisions
- ADDED Requirements
- Requirement: Licence detection and unknown licence
- Requirement: Owner adds a skill through the controller
- seam.ts
- Proposal
- devweft_lease_git.py
- EGM + TokenEconomizer compatibility probe (2026-12-11)
- model.ts
- Design
- App E2E — installed SEA as a new user (2026-12-13)
- Tasks: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)
- HeldDeliverySurface
- run-provider-badcred.mjs
- ADDED Requirements
- Requirement: Agent plugin setup subcommands
- leadership-handback-e2e.test.ts
- Requirement: Status shows TokenEconomizer measurements when present
- Tasks: M10-02 EGM review step for the reviewer role (GitHub #93)
- LeadershipLease
- Requirement: New task flow with templates
- ADDED Requirements
- 3. Findings (severity-ranked)
- Requirement: CLI subcommands
- Requirement: Empty-runnable-queue reconciliation classification
- Proposal
- loadConfig
- Requirement: A single executable is built where Node supports it, with the npm package as fallback
- UX API contracts (ADR-041)
- Decisions
- Proposal: M9-04 Roles designer backend (GitHub #86)
- createDiscoveryService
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
- Expected results — pass/fail criteria + #29 attachments (prep template)
- createApiServer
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
- Design: Provider catalogue, model eligibility and accounts
- ADDED Requirements
- Requirement: Overlay and recipe subcommands run through the loopback API
- Design
- 2026-12-12-ops-priority-architect-recovery/design.md
- Design — M5-03 terminal interface
- 2026-12-11-m12-01-setup-deeplink-skiplink/tasks.md
- Requirement: Grouped navigation keeps every route reachable
- workspace/store.ts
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
- Proposal: M9-06 terminal mission control
- discovery/detect.ts
- ADDED Requirements
- Requirement: Interruption and recovery transitions
- Decisions
- Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95)
- Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)
- 2026-12-12-m12-review-workflow/proposal.md
- leaseTask
- Requirement: Doctor report read endpoint
- Tasks
- ADDED Requirements
- Requirement: Vault mutations never echo a secret
- Install record: user-local DevWeft review prefix
- createRouterService
- Requirement: Responsive shell with bottom bar
- run-matrix.mjs
- MODIFIED Requirements
- ensureRoots
- Requirement: Guided setup wizard walks a new user to a working setup
- Requirement: Live dashboard refresh and honest absence
- M10-05 live dashboard + vault page — screenshot evidence
- 2026-12-12-ops-nonblocking-development/proposal.md
- rn12-http-probe.mjs
- manual.ts
- Decisions
- Requirement: Learning aids appear on the web UI and the TUI
- .sync
- Release-gate refresh — evidence (2026-12-13)
- Design
- Requirement: Providers hub combines discovery and overlay with health and tests
- Requirement: Recipe plan diff then confirmed apply
- Requirement: Recipes gallery and detail
- Requirement: Roles designer in the UI
- Requirement: Setup surfaces render explicit states at every width and theme
- Requirement: Vault page over the vault routes
- localmodels/index.ts
- Requirement: Learning labels in existing TUI panes
- fixtures.test.ts
- M10-04 roles designer + recipes gallery — screenshot evidence
- Tasks
- Requirements
- StoredKnowledgeEntry
- ADDED Requirements
- Model list with no catalogue (deferred: not implemented in this change)
- Requirement: Command palette
- Decisions
- ideation/index.ts
- Design
- VaultError
- app.test.ts
- Design: M1-04 Store module
- ADDED Requirements
- 2026-12-12-m12-web-project-registration/design.md
- ui-gate/main.tsx
- Requirement: Command palette
- 2026-12-12-m12-web-project-registration/tasks.md
- IMPL-SEA-MOBILE-REBUILD — SEA rebuilt from foundation + reinstalled with phone bottom-bar clearance
- R-F01 — UX research: personas and journeys (MM-13)
- cli/doctor.ts
- 2026-12-12-ops-codex-native-model-allocation/design.md
- Requirement: Roles and Recipes views are explicit, inert and accessible
- createBrowserManager
- Decisions
- Requirement: The owner can keep their own task templates (DW-009, DW-021, DW-024; ADR-018)
- Requirement: Landing claims stay accurate and scoped
- 2026-12-12-ops-codex-native-model-allocation/tasks.md
- 2026-12-12-ops-priority-architect-recovery/tasks.md
- Requirement: Learning panels in task and failure views
- Tasks
- 2026-12-15 (afternoon) — OpenCode architect seat (epoch 18); R-J05a/R-J05d/e/f + R-P01c + R-P04b integrated
- egm-proof/README.md
- ui-m9-01/README.md
- RemoteService
- Requirement: CLI subcommands
- R-N10 Web UI re-audit after wave 2 — defects (2026-12-14)
- EligibilityContext
- 2026-12-14-webui-guide-pages-a/specs/web-ui/spec.md
- playground-checker.ts
- Requirement: Dashboard with fixtures and live detection
- Requirement: Review controls reflect supported actions
- 2. Findings
- createSessionService
- m10-06-pre-review/README.md
- 2026-12-11-m11-01-learning-panels/tasks.md
- Requirement: Controller transition chokepoint
- Requirement: Setup flag and palette walk live routes
- DispatchDecision
- 3. Per-capability classification
- src/companions.ts
- Requirement: Settings section is live with doctor
- 2026-12-12-ops-nonblocking-development/design.md
- Design
- Requirement: Built assets served only when present
- Requirement: Failure states are explicit
- Requirement: Recipe import preview before importing
- profileFromProbe
- 2026-12-12-m12-review-workflow/design.md
- 2026-12-12-m12-review-workflow/tasks.md
- Tasks: M1-06 Controller — task state machine and scheduler
- ADDED Requirements
- ServeDispatcher
- ideation-panel.tsx
- architecture-lab.ts
- rn12-audit-replay2.mjs
- launch.ts
- Proposal
- index.astro
- R-J01 Website redesign — worker progress
- Requirement: Premium shell chrome
- ADDED Requirements
- Requirement: about licences without Ink
- Requirement: Ink loads only for full-screen TUI
- Tasks
- Design: M9-02 key vault (GitHub #84)
- AgentCliDefinition
- TickResult
- Stage 6: Comprehension Test
- classifyEmptyQueue
- MODIFIED Requirements
- Decisions
- Evidence: SEA reinstall + embedded UI proof on Ubuntu (isolated install)
- 2026-12-10-m3-08-release-0-3-wiring/tasks.md
- ADDED Requirements
- Requirement: A secret in the branch diff refuses completion with secret-detected
- Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox
- Requirement: Worker start is adapter-owned and leased-only
- ADDED Requirements
- Requirement: Checkout cloning never exposes main
- Website publish checklist — DevWeft marketing site (owner-operated)
- cli/index.ts
- ADDED Requirements
- Proposal
- makeFixture
- tuiActionForKey
- 2. Modules and ports
- createIdeationSeam
- ADDED Requirements
- Requirement: Design-token system with checked contrast
- Requirement: Controller candidates are built from stored evidence and ranked
- task-lifecycle-e2e.test.ts
- router/service.ts
- Controller
- Proposal
- Proposal
- agent-log.ts
- Requirement: Views cover control surface
- Proposal: Correct the repository-build install-free test claim
- Proposal
- Decisions
- Requirements
- Requirement: Strict CSP
- ai-engineering-evidence.test.ts
- Requirement: Recovery leasing uses different-provider candidates
- Requirement: Blocked and draft tasks never delay independent work
- Proposal
- Requirement: Sandboxed agent never receives the host agent data folder writable
- Proposal
- Proposal
- Proposal
- local-models-view.tsx
- Requirement: Ordered architect recovery and safe automatic handback
- playwright
- IdeationSeam
- Release readiness reconciliation (docs task `dedd8d81`)
- createSocketForwarder
- ADDED Requirements
- Decisions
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
- Proposal
- companions/catalogue.ts
- Design: M8-06 L1 agent paths (GitHub #80)
- ref_node_crypto
- run-browser-interact.mjs
- ADDED Requirements
- Requirements
- R-J01 website-brand-redesign — evidence note
- Lease
- Design
- Requirement: Landing claims stay accurate and scoped
- Proposal: Tasks view shows guidance (not a raw 400) when no project is selected
- Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump
- MODIFIED Requirements
- layoutColumnsFor
- Design
- Tasks
- learning/learning.ts
- Tasks
- cli/companions.test.ts
- _quota_exempt_names
- 3. Findings (severity-ranked)
- Decisions
- Requirements
- Landing.astro
- Requirement: Licence view on CLI and web UI
- Design: Correct the repository-build install-free test claim
- Proposal: M10-06 protected executable paths inside writable agent folders (GitHub #92)
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- progress.test.ts
- Design
- Tasks — website-depth-pass (M16 / #110)
- Requirement: Themes and no-colour rendering
- probes.ts
- Requirement: Deterministic watchdog suite is a named CI gate
- Requirement: Landing claims stay accurate and scoped
- R-N09 — TUI functional audit (report only, 2026-12-14)
- ADDED Requirements
- Settled decisions
- Decisions
- Learning
- Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B)
- Decisions
- Requirement: Scheduler tick leasing and expiry
- cli/setup.ts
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
- Design
- Decisions
- Design: Provider catalogue, model eligibility and accounts
- ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product
- server.ts
- M11-02 web accessibility audit — WCAG 2.2 AA checklist
- recommendWorkers
- Requirement: Native Grok tertiary architect
- Design: non-TTY tui one-shot
- Requirement: Phone bottom-bar content clearance
- Design
- Requirement: Correlated probe acknowledgement
- Decisions
- noticesPathFor
- knowledge-search.ts
- routerPort
- Proposal
- R-K16 rerun after R-H14 (2026-12-14)
- Proposal
- semver.ts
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
- Design: M6-04 learning support (student preset)
- Requirement: Real product and terminal visuals
- missions-install.ts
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
- router/index.ts
- Design: M8-04 end-to-end fixes (GitHub #76)
- Requirement: CI gates marketing package test and production build
- TmuxTui
- Requirement: Dealt moments on explainer pages
- Requirements
- Requirement: Interactive provider and platform explainers
- Requirement: Live HTML app-frame fragments
- Requirement: Original brand assets ship with the site
- tokens-contrast.ts
- Requirement: Social preview metadata matches accurate landing claims
- companions/index.ts
- plugins/intake.test.ts
- roots.ts
- site/package.json
- logs.ts
- recommend.test.ts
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
- Decisions
- ADDED Requirements
- Requirement: No notification to exhausted architects
- Screen
- Requirement: Short continuation messages
- Requirement: Watchdog regressions are gated in CI
- initBoard
- ADDED Requirements
- Solution audit, 2026-12-21
- Requirement: Help lists the actual bindings
- Proposal
- createRevisionSchedule
- providers.test.ts
- tui-after/pty_harness.py
- BrowserManager
- Requirement: Phone bottom-bar content clearance
- home.ts
- 2026-12-18 — Phase Q packs (storage lifecycle, trust boundaries, install profiles)
- R-N06 Web UI functional audit — evidence (2026-12-14)
- PacksSeam
- Screen
- Screen
- Decisions
- steps
- indexfile.ts
- Proposal
- SessionService
- branch-cleanup-2026-12-13/README.md
- 2026-12-12-ops-am-grok-status-delivery/tasks.md
- 2026-12-13-log-files-owner-only/tasks.md
- 2026-12-13-mobile-settings-bottom-clearance/tasks.md
- 2026-12-13-ops-continuous-scheduler-reliability/README.md
- Decisions
- Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)
- ADDED Requirements
- TuiLearnSource
- Decisions
- R-J02 product screens refresh — evidence
- Decisions
- Proposal
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- Evidence: packaged DevWeft install on Ubuntu (isolated paths)
- R-K12 acceptance run on the installed build (2026-12-14)
- Design: M9-07 load cap hysteresis; never starve dispatch
- .discoveryService
- Requirement: Knowledge search view (DW-013, ADR-025)
- Requirement: Empty-runnable-queue reconciliation classification
- Requirement: Verified product screenshot gallery
- Decisions
- Proposal
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- ADDED Requirements
- Proposal
- 2026-12-14-webui-acceptance-polish/proposal.md
- 2026-12-14-webui-guide-overview/proposal.md
- Proposal
- Proposal
- ADDED Requirements
- Requirement: Navigation, search, palette, help, quit
- ADDED Requirements
- OA-24 brand derivatives: owner review draft (2026-12-13)
- ADR-031 — Configuration: JSON files with schema; repository files may only tighten
- Worker procedure
- ADDED Requirements
- buildCandidates
- requireHumanPrincipal
- Installed-SEA acceptance (R-L01) - human-style E2E on the review prefix
- Tasks: M9-04 Roles designer backend (GitHub #86)
- Proposal: product-screens-refresh (R-J02)
- Tasks
- 2026-12-13-webui-projects-agents-pages/proposal.md
- 2026-12-14-review-workspace-contract-diff/proposal.md
- Tasks — R-H01 Web UI Control Center (MM-14, workstream H)
- MODIFIED Requirements
- ADDED Requirements
- Tasks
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
- leadership/leadership.test.ts
- Requirement: Controller transition chokepoint
- Requirement: Fenced worker calls
- Requirement: Review queue recording and human approval gate
- Design: M1-06 Controller — task state machine and scheduler
- Requirement: Environment is cleared to an allowlist plus selected-account variables
- Owner acceptance checklist — packaged evidence pack (prep only)
- Requirement: Serve supervises the process adapter
- DevWeft — Interactive Learning, Design & Zero-Cost Product Development
- ADDED Requirements
- 2026-12-13-opencode-sandbox-standalone/proposal.md
- ADDED Requirements
- 2026-12-13-ops-lease-holder-git/proposal.md
- ADDED Requirements
- markdown-view.ts
- ADDED Requirements
- 2026-12-13-sandbox-toolchain-paths/proposal.md
- ADDED Requirements
- 2026-12-13-tui-mission-control-guide/proposal.md
- 2026-12-13-webui-architect-panel/proposal.md
- 2026-12-13-webui-tasks-table/proposal.md
- 2026-12-13-webui-tasks-table/tasks.md
- ADDED Requirements
- Decisions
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
- 1. API read routes (`packages/devweft`)
- mcp/index.ts
- Decisions
- Requirements
- Decisions
- Proposal: M9-02 key vault (GitHub #84)
- Requirement: Worker output goes to the per-attempt log through the redactor
- StoredEvidence
- Tasks
- ADDED Requirements
- Tasks
- Tasks
- ADDED Requirements
- ADDED Requirements
- RemoteService
- motion.ts
- Requirement: Completion waits for undelivered owner notes
- Requirement: Persisted attempt accounting
- Requirement: Renderers never fabricate unknown states
- Requirement: Failover preserves a dirty integration worktree
- Requirement: Stale REVIEW does not block unrelated work
- Requirement: Worker cleanup requires completion evidence
- Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help
- openStore
- Evidence: packaged DevWeft install on Ubuntu (isolated paths)
- ADDED Requirements
- sessions/index.ts
- Requirement: TUI reads the live dashboard
- Requirement: Agent, knowledge and settings pages use the guide's language
- Requirement: Agents page shows architect, workers and recent incidents
- Requirement: Agents page shows worker state history
- jobs
- Decisions
- IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter)
- Proposal
- createEncryptedFileStore
- SEA upgrade + rollback — evidence (isolated install)
- Requirement: Owner can steer a task with a note
- Change: M1-05 SandboxBackend on Linux
- config.ts
- Requirement: Scheduler tick leasing and expiry
- cli/router.ts
- .sync
- Requirements
- worker-execution Specification
- ADDED Requirements
- Requirement: Agent definitions declare home sign-in folders, resolved at launch
- Proposal: M7-04 specialist integrations
- Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)
- Requirement: Execution backend is selected by config with process as default
- ADDED Requirements
- 9. Continuity procedure
- Design: M10-06 protected executable paths (GitHub #92)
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
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- Requirement: A project can be started from scratch on request (DW-003, DW-009, DW-015; ADR-018, ADR-020)
- Proposal
- ADDED Requirements
- Orchestration review: backend and CLI (2026-12-23)
- research-hashstore.test.ts
- ADDED Requirements
- fakeBackend
- Decisions
- Tasks
- copyTopic
- Proposal
- Proposal
- Change: M1-05 SandboxBackend on Linux
- models.ts
- Decisions
- DispatchRuntimeModelVerify
- sse.ts
- Requirements
- Evidence: packaged DevWeft install on Ubuntu (isolated paths)
- crop-icon.py
- Proposal
- Proposal: R-N13 — Fix R-K20 runtime findings (F1, F2, F7, F8)
- Proposal: TUI task lifecycle keys (R-N08)
- ADDED Requirements
- Proposal
- ADDED Requirements
- Proposal
- Tasks
- index.md
- website-v2-story/design.md
- Requirement: Inspector sections
- humanEventText
- Screen
- Proposal
- Proposal: M7-01 plugin host core
- Proposal: R-M02 private per-attempt agent data dir (GitHub #113)
- Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
- Requirement: Request-changes note is required and preserved
- ADDED Requirements
- Proposal
- Requirement: Every list is server-paginated with a keyboard pager
- Proposal
- MATRIX.md
- Settled implementation decisions
- ApprovalResult
- ADDED Requirements
- .search
- Design: M9-04 Roles designer backend (GitHub #86)
- Tasks
- Design: R-M02 private per-attempt agent data dir (GitHub #113)
- Requirement: Leadership lease expiry and restart
- ADDED Requirements
- Requirement: Owner-command transitions
- Tasks: task-lifecycle-controls (IMPL f7d3b67e)
- ADDED Requirements
- Tasks
- Requirement: Scheduler tick leasing and expiry
- learning-paths/tasks.md
- Tasks
- DevWeft product capability reconciliation matrix
- Tasks
- Proposal
- Tasks
- Requirements
- ideation.test.ts
- Design
- Design: integrate merges into ai/integration
- mermaid.test.ts
- Proposal: M6-02 — Local model fit (#53)
- Requirement: Live listing comes from the runner and the gateway
- Requirement: Roles configuration assigns each role a chain and rules
- Design
- Design: ops-lease-handover-holder-id
- Proposal
- Requirement: Sync triggers and counts
- Decisions
- Proposal
- 2026-12-14-watchdog-auto-dispatch/proposal.md
- Tasks
- Web UI project detail: Git remote & GitHub, push, onboarding, removal
- ArchitectActivationProtocol
- router-page.tsx
- Web UI hostile UX review — 2026-12-23
- playwright-website.mjs
- Tasks
- packs-panel.tsx
- website-v2-story/tasks.md
- architect.ts
- 4. Flagship mission — A Better Place to Live
- R-K20: clean Ubuntu install + end-to-end run (new Web UI + TUI) — 2026-12-15
- Decisions
- oauth.ts
- Requirement: Spend policy gates price classes; unknown under budget needs approval
- about.ts
- Requirement: Controller candidates are built from stored evidence and ranked
- ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform
- Requirement: Automatic succession uses merit ranking over eligible architects
- Requirement: Empty or corrupt index fails safe
- 2026-12-14-watchdog-auto-dispatch/tasks.md
- Design
- Web UI functional-audit fixes (R-N07)
- FakeHost
- Requirement: Leadership lease expiry and restart
- taskCounts
- Requirement: Owner-command transitions
- Requirement: Lifecycle actions confirm before sending
- device/device.test.ts
- Proposal
- capacity
- 11. GitHub README redesign — `docs/foundation`
- 6. Research, design and specialist integrations
- 8. Proposed architecture and implementation contracts
- opencode.json
- Tasks
- ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters
- Requirement: Capability fits the role
- ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist
- 2026-12-10-m2-06-leadership/proposal.md
- R-K15: real OpenCode steering end-to-end (2026-12-14)
- DevWeft master programme (owner mandate, 2026-12-13)
- Worker procedure
- .renewLease
- Requirement: Goal selection writes only the learner goal record
- Design
- Proposal
- cli/client.ts
- createServeDispatcher
- Requirement: Knowledge search view (DW-013, ADR-025)
- Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028)
- Baseline security review — installed review prefix + source trust boundaries
- Tasks
- 10. Public marketing website requirements
- 3. Learning product requirements
- R-K20 F4/F5/F6 fixes — evidence (rk20-ui-fixes) — 2026-12-15
- 2026-12-09-m1-09-checkout/tasks.md
- Requirement: Account state gates eligibility
- Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B)
- Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free
- ADDED Requirements
- ADDED Requirements
- Design: M7-04b specialist tools on the per-attempt MCP server
- setup
- SessionHost
- Parity review: DevWeft vs Agent Manager (2026-12-23)
- Screen
- playwright-rl01.mjs
- Requirement: Anti-flap minimum hold time
- ci.yml
- Requirement: Leadership events are recorded
- Requirement: Leadership events never stall the scheduler tick
- Requirement: Leadership is configured per project
- remote_gate.mjs
- ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform
- hardenedGitArgs
- Requirement: SSE streams resume by event id
- Requirement: Live dispatched workers are re-verified on every check
- Requirement: Spawned worker model is verified before work proceeds
- Requirement: Key strip and help show only valid actions
- Requirement: Mission Control layouts per §08
- Requirement: Focus is retained across dialogs and view switches
- Requirement: Local-models route is read-only behind admission
- Requirement: Pairing code has a one-time lifecycle in the UI
- Requirement: Settings Local models recommends only fitting eligible models
- Tasks: M7-02 plugin intake core (part A)
- ADDED Requirements
- Requirement: Sandbox-unavailable releases the lease and offers L0
- Design
- playwright-pass1.mjs
- 1. Vision and outcome
- 7. Free Resource Catalogue and project cost governance
- 9. Product UX — Control Center and Mission Control
- Requirement: Import reads GitHub issues only with read-issues scope
- ADDED Requirements
- learn.test.ts
- ADDED Requirements
- tui-lazygit-redesign/proposal.md
- Proposal: web-premium-shell
- Requirements
- detect.test.ts
- Requirement: Exactly one fenced leader per project
- Requirement: Leadership configuration is validated and durable
- Requirement: Owner lifecycle commands
- issue
- .appendEvent
- Tasks
- Requirement: One live session per dispatched task
- Requirement: Resource-gated automatic launch
- Requirement: Strict quota-evidence architect identity
- architecture-lab.test.ts
- faq.md
- Requirement: Checked-out ai/integration refuses integration
- Requirement: Integration merges the task branch into ai/integration
- Decisions
- Requirement: Task contract
- Proposal: draft-from-conversation
- Requirement: Failed count stays visible in the header
- Proposal: M3-05 — Skill registry (#48)
- Requirement: Project picker lists projects
- Requirement: Views cover control surface
- Proposal: free-recipe-runner
- Requirement: Approvals request-changes
- ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development
- Screen
- LearningImports
- Requirement: Glass chrome with solid fallbacks
- ADDED Requirements
- Requirement: Mermaid diagrams sandboxed
- memoryBacking
- Design: DevWeft free-model router
- Requirement: Bootstrap token TTL is 1 hour
- Requirement: Paired devices revoke with confirmation
- Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019)
- Tasks
- Requirement: Providers Accounts tab over accounts and quota
- sea-smoke.mjs
- Proposal
- Requirement: Learn verify sends the inputs in the request body
- M9-06 TUI evidence: real tmux captures (CORRECTION 1 + addendum, CORRECTION 2, CORRECTION 3)
- serve-device.test.ts
- IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app
- Requirement: Spacing and control geometry follow the guide
- Requirement: Adaptive multi-pane layout
- Tasks: R-M02 private per-attempt agent data dir (GitHub #113)
- scanners.ts
- Requirement: Home hero follows the brand guide
- Requirement: Open-source and get-started CTAs stay on GitHub docs
- Requirement: One-click merge into the target branch
- Requirement: Provider capacity errors are transient for workers
- Tasks
- 2026-12-14-web-accounts-leadership/tasks.md
- Proposal
- Demo workspace seeder (R-U06 / UF-11)
- Requirement: Recovery leasing uses different-provider candidates
- sandbox-os
- Requirement: Web session terminal
- Proposal
- 2026-12-10-m3-08-release-0-3-wiring/design.md
- Stage 6: Comprehension Test
- ADDED Requirements
- 2026-12-24-web-ui-consistency/tasks.md
- Proposal
- DevWeft acceptance scenario catalogue
- createProfessionalSkillsExercises
- Requirement: Shared view-model data binding
- Proposal: task-lifecycle-controls
- Decisions
- .run
- Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap)
- Requirement: Global search dialog
- Design: Fix Branch Detection in `devweft project add`
- Requirement: Record creation happens in a modal dialog
- Requirement: Widening project values are ignored, reported and approval-bound
- Requirement: Spacing and control geometry follow the guide
- scripts
- 1. Implementation
- VaultSeam
- setup
- roles-and-fallback.md
- .dashboardView
- Requirement: Views cover control surface
- safety.md
- Requirement: Worker prompts include the default quality stack across providers (DW-008, DW-012, DW-013, DW-022; ADR-036, ADR-037)
- 2026-12-22-runtime-limit-pause-respected/proposal.md
- Requirement: Environment is cleared to an allowlist plus selected-account variables
- 2026-12-10-m2-priced-candidate-resolution/proposal.md
- Tasks: M7-01 plugin host core
- Requirement: Agent plugin setup subcommands
- Requirement: MCP task tools are DevWeft-hosted and fencing-checked
- StoredSkillAgentPath
- Requirement: Status shows TokenEconomizer measurements when present
- Requirement: Design system contract for the marketing site
- Requirement: Multi-route product explainer
- Proposal
- Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help
- Proposal
- cli Specification
- Requirement: Streamed reply storage and policy
- Requirement: The CLI registers and removes providers and agents (DW-003, DW-005; ADR-020, ADR-021)
- Requirement: Drafted OpenSpec content comes from the conversation
- Requirement: TUI Learn verify asks for the check inputs
- Requirement: Five profiles are editable lists of packs over one core
- Decisions
- Requirement: Web project registration uses the controller
- Requirement: Agent CLI definitions are small and version-gated
- Requirement: Execution backend is selected by config with process as default
- Decisions
- Proposal
- Requirement: Leadership handback is proven end-to-end
- 2026-12-10-m1-14-reviewed-overlay/proposal.md
- companionInstallGuidance
- Requirement: Registered providers and agents are metadata-only store rows
- Requirement: Project files and specs live in the project repository
- appendOverlayEntry
- ADDED Requirements
- 2026-12-18-gap-analysis-uncommitted/design.md
- Requirement: Motion-gate forces entering content visible
- Screen
- accounts-leadership-api.test.ts
- PwPage
- Requirement: Browser runtimes run only as Group A optional packs in a sandboxed iframe
- failover-continuation-e2e.test.ts
- Requirement: Secret leaks stay synthetic; recovery is verified, never claimed
- Requirement: Conflict rules — git for text, store for status
- Requirement: Manual creation appends to tasks.md or creates the change
- Requirement: Setup discovery and dashboard endpoints
- filesSourceFrom
- Requirement: Five profiles are editable lists of packs over one core
- provider-agent-api.test.ts
- 2026-12-10-m2-09-provider-quota-view/proposal.md
- Known limitations
- research-admission.test.ts
- router/service.test.ts
- LeadershipLease
- Requirement: No visible control is dead
- ADDED Requirements
- LogFileSystem
- Requirement: Sync triggers and counts
- Requirement: Complaint lifecycle has explicit transitions
- Requirement: Failure Academy injects only labelled, reversible faults
- Requirement: Labs run disposable, fenced, and resettable
- Requirement: Playground state can never reach the learner's real project or credentials
- Requirement: Portfolio export is local, selected and redacted
- Requirement: Third-party runtimes follow OA-33 groups, never silently fetched
- Tasks: M7-04b specialist tools on the per-attempt MCP server
- Requirement: Every task belongs to a change; standalone is warned
- props
- Requirement: No visible control is dead
- Requirement: Recovery leasing uses different-provider candidates
- 2026-12-09-m1-12-restart-reconciliation/design.md
- DevWeft — project status
- 2026-12-21-cli-register-provider-agent/proposal.md
- 2026-12-21-custom-task-templates/proposal.md
- 2026-12-10-m6-02-local-models/tasks.md
- One-click merge into main
- 2026-12-18-production-pilot-readiness/tasks.md
- Requirement: Recipe apply updates user allowedRunners through validated setter
- scripts
- Web chat management
- DevWeft website
- commands.md
- Requirement: Command palette
- Requirement: Every list is server-paginated with a keyboard pager
- Requirement: Focus is retained across dialogs and view switches
- Requirement: Global search dialog
- Requirement: One button family and page-header placement
- Requirement: Record creation happens in a modal dialog
- Requirement: Row actions in a trailing kebab; no meaningless chevrons
- Requirement: Spacing and control geometry follow the guide
- Tasks: cli-task-lifecycle-subcommands
- snippets.ts
- 2026-12-21-project-start-from-scratch/proposal.md
- pack.ts
- Web-only journey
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
- Tasks
- Requirement: Checkpoints
- Requirement: Colour depth fallbacks and no-colour mode
- Web session terminal
- Requirement: Motion tokens and event-driven redraw
- plugin.ts
- Requirement: Recipes pick a discovered, evidence-bound runner
- Requirement: Worker state history timeline
- Requirement: Change picker with New change creates a stub
- Requirement: Every list is server-paginated with a keyboard pager
- Requirement: Files view is read-only with explicit states
- Requirement: Global search endpoint
- Requirement: Management views are keyboard operable at WCAG 2.2 AA
- Requirement: One button family and page-header placement
- website-guided-walkthroughs/proposal.md
- Requirement: Row actions in a trailing kebab; no meaningless chevrons
- website-visual-review/proposal.md
- Requirement: A conflicting import row is refused, not silently replaced
- Requirement: Task egm-review subcommand runs through the loopback API
- Web UI consistency
- Web visual polish
- Web app UI/UX audit — 2026-12-22
- Proposal: integration-conflict-redo
- Master technology register
- Proposal: overview-kpis-per-project
- Requirement: Roles endpoints expose and validate the roles configuration
- Proposal: redo-with-note
- Proposal: sequential-drafted-tasks
- Proposal: task-base-integration
- Requirement: A worker question is recorded; a limit is not a question
- createCountingNetworkSeam
- Requirement: Read-only recovery report route
- Proposal: M2-01 Provider catalogue (#32)
- manual.test.ts
- store/recovery.ts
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
- Requirement: UI session bootstrap
- Requirement: Bangla and English first, glossary keeps original terms
- RevisionSchedule
- localmodels/catalogue.ts
- Requirement: Client changes and defects stay inside the simulation
- Requirement: Cohort evidence is local, selected and consent-gated
- eligible.test.ts
- brand-parity.test.ts
- Requirement: Deadlines stay separate from status
- Requirement: Delegation is taught as a constrained task, never a bare instruction
- Requirement: Every change leaves an audit record
- Requirement: Every visual step has keyboard and screen-reader equivalents
- Requirement: Export manifest lists only selected artefacts
- Proposal
- review-workflow.test.ts
- Requirement: Focus Chat Mode center pane
- Requirement: Independent mode disables in-app generative assistance honestly
- Design
- Requirement: Lab outcomes stay instance evidence, honestly labelled
- Requirement: Learning content and mentor output are data; injection cannot escalate
- ADR-040: Architect lease file with deterministic failover and handback
- Requirement: Local completion never needs hosting or accounts
- Requirement: Locales map onto stable ids without resetting progress
- Requirement: Low-bandwidth text path stays complete offline
- ADDED Requirements
- Requirement: Missing runtime falls back to the deterministic text alternative
- Tasks
- Requirement: Model choice explains eligibility from the catalogue, free-only
- ADDED Requirements
- Requirement: Only host-reviewed validators and actions execute
- Agent progress board and design pass
- Proposal: M6-02 — Local model fit (#53)
- logs.ts
- Requirement: Essential footprint is measured as a baseline and regression-checked
- brand-polish.test.ts
- Requirement: Rubric levels are evidence-linked, never numeric
- Requirement: Sign-off is optional and separate from checks
- Requirement: Specialist tools follow OA-33 groups, never silently installed
- Redesign proposal
- Requirement: Exit reasons map to task-lifecycle events
- Requirement: The mentor guides but never takes over
- Requirement: Switching profiles is previewed, reference-aware and lossless
- Requirement: Virtual company runs a labelled simulated sprint cycle
- Requirement: Filter, search and help overlays
- Proposal: learning-path-catalogue
- ADDED Requirements
- Requirement: Sync is explicit; watcher is optional and off by default
- Tasks
- checkout/index.ts
- Requirement: The architect plan is readable over the loopback API
- Tasks
- 2026-12-22-r-v09b-stopped-routes-e2e/proposal.md
- Requirement: The TUI shows the architect plan
- 2026-12-22-r-v10b-checkpoint-race-e2e/proposal.md
- ADR-038 — Integration-first architecture: DevWeft as the governance layer over Agent Manager, OpenCode, OmniRoute, OpenSpec and Graphify
- Requirement: Capability fits the role
- Proposal
- Requirement: Providers Accounts tab over accounts and quota
- Decisions
- Requirement: Owner can steer a task from the terminal
- Requirement: Chat rename and delete
- ADDED Requirements
- Proposal
- Requirement: Spawned worker model is verified before work proceeds
- Requirement: The Web UI shows the architect plan
- Proposal
- Requirement: Roles save refusal and unsaved guard
- Requirement: One-click merge into the target branch
- 2026-12-18-gap-analysis-uncommitted/proposal.md
- ADDED Requirements
- web-tui-ux-polish/design.md
- Requirement: Web session terminal
- Tasks
- Proposal: Fix Branch Detection in `devweft project add`
- ADDED Requirements
- 2026-12-15-tui-mission-control-v2/tasks.md
- ADDED Requirements
- Proposal: ai-requirements-chat-and-spec-pipeline
- Proposal: default-quality-stack-and-deploy-lifecycle
- Proposal: guided-onboarding-and-plain-ux
- Proposal: project-open-and-workspace-resume
- Proposal: tui-mouse-support
- ADDED Requirements
- Requirements
- Requirement: Essential footprint is measured as a baseline and regression-checked
- Requirement: Switching profiles is previewed, reference-aware and lossless
- ADDED Requirements
- website-guided-walkthroughs/tasks.md
- Student Workflow and Installation Guide
- Requirement: The dispatcher chooses the worker model from the coder role chain
- website-visual-review/tasks.md
- Design
- Requirement: The architect plan accepts a task weight
- Requirement: OpenCode listing works on Windows
- Design
- 2026-12-20-website-responsive-design/design.md
- Requirements
- Proposal: ideation-sync-linked-result
- ADDED Requirements
- profile.ts
- Requirement: Fenced leases and stale-writer refusal
- StoredPackInstallation
- check-links.mjs
- scripts/site.ts
- Requirement: Drafted OpenSpec change is validated strictly before syncing tasks (DW-022; ADR-036)
- cohort-consent.test.ts
- Requirement: The CLI registers and removes providers and agents (DW-003, DW-005; ADR-020, ADR-021)
- StoredVaultKey
- playwright-d1.mjs
- Design: Per-task checkout with `git clone --shared` (M1-09)
- audit2.mjs
- localmodels/recommend.ts
- Hardware Fallback Guide for Students
- createArchitectureLab
- 2026-12-21-cli-register-provider-agent/tasks.md
- 2026-12-21-custom-task-templates/tasks.md
- ADDED Requirements
- ADDED Requirements
- Design: ai-requirements-chat-and-spec-pipeline
- Design: default-quality-stack-and-deploy-lifecycle
- Design: project-open-and-workspace-resume
- Requirement: Automatic succession uses merit ranking over eligible architects
- CountingNetworkSeam
- Design: Offline and Free Cloud Model Integration
- Proposal: Offline and Hybrid Model Integration for Students
- Design: ideation-sync-linked-result
- OpenDesign proof of concept (OA-28, R-P01 task 1.4)
- Requirement: Opencode testedRange extended to <2.7.0
- runScratchCheck
- Requirement: Admission refuses hostile entries and writes nothing outside staging
- Proposal: r-v02-tui-learn-pty
- Requirement: Architect command warns on missing ladder models
- ratelimit.ts
- Decisions
- Requirement: Recipe-applied candidates are picked up without restart
- website-visual-review/design.md
- ADDED Requirements
- ADDED Requirements
- Requirement: Store backup and verify commands
- Requirement: A reviewed overlay entry rescues a gateway route the gateway cannot evaluate
- Requirement: Career output never fabricates credentials or guarantees
- Requirement: Career paths compose over shared packs without deleting progress
- Proposal
- Design: guided-onboarding-and-plain-ux
- 2026-12-22-wave6-continuous-drain-e2e/proposal.md
- Requirement: Optional external actions stay approval-gated
- ADDED Requirements
- Requirement: Registration detects the repository's branch
- Requirement: Focus Chat Mode center pane
- ADDED Requirements
- ADDED Requirements
- Requirement: Research uses eligible models or labelled scripts, and imports are untrusted
- 2026-12-24-web-chat-manage/tasks.md
- TuiLearnSource
- architect/architect.test.ts
- Design
- Proposal: M7-04 specialist integrations
- Tasks
- Requirement: Admission refuses hostile entries and writes nothing outside staging
- Proposal: TUI Focus Chat Mode (R-I05 chat surface)
- Proposal
- ADDED Requirements
- Design
- Requirement: Protected-approval refusal records from/to
- renderDiagram
- Requirement: Status glyph, word, colour with ASCII fallback
- dispatch.test.ts
- Requirement: Motion respects reduced-motion
- Requirement: Native CLI chat replies stream
- upgrade.ts
- ArchitectureLab
- FounderCase
- ProfessionalSkillsExercises
- ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters
- Requirement: Tasks state column and review-versus-verified honesty
- ADR-045: DevWeft owns a local free-model router
- Requirement: Idle plain shells stop by themselves
- Requirement: Dashboard overview can be scoped to one project
- 2026-12-20-architect-plan-per-task-weight/tasks.md
- 2026-12-20-tui-windows-opencode-listing-fix/tasks.md
- 2026-12-20-web-app-responsive-overflow-fix/tasks.md
- 2026-12-20-website-responsive-design/README.md
- 2026-12-20-website-responsive-design/tasks.md
- 2026-12-21-ai-requirements-chat-and-spec-pipeline/tasks.md
- 2026-12-21-guided-onboarding-and-plain-ux/tasks.md
- 2026-12-21-project-open-and-workspace-resume/tasks.md
- scripts
- credits.md
- offline-model-integration/tasks.md
- env.d.ts
- Requirement: Task branch starts from the integration branch
- web-bundle-size.ts
- Worker procedure
- Workspace TUI acceptance (change tui-lazygit-redesign, task 4.2)
- serve.ts
- createHealthTracker
- ref
- Website review — 2026-12-22 (lead architect)
- IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter)
- SEA Notices Retest — evidence
- Design
- createRedactor
- Requirement: Untrusted content rule
- Requirement: Task review needs an explicit verdict
- Requirement: First-run setup offers a profile with a full plan before any mutation
- Tasks
- 2026-12-22-module-boundary-and-paging-labels/proposal.md
- Requirement: Chat brand and design tokens
- Requirement: Each declared capability is prompted separately before activation
- Requirement: Executables are refused at admission for local packs
- Requirement: The sandbox floor is absolute; packs execute no code
- Requirement: Parallel workers are proven from scheduler events
- Requirement: Palette opens on `:` under a real terminal
- 2026-12-21-ideation-sync-linked-result/tasks.md
- Requirement: Provider stop detection is proven end-to-end
- 2026-12-22-r-v09b-stopped-routes-e2e/design.md
- Requirement: Idle TUI performs no repaint
- 2026-12-22-tui-ux-pass-1/tasks.md
- Requirement: A worker holding several claims is reported
- 2026-12-22-web-ux-pass-1/tasks.md
- Design
- Tasks
- Requirement: Code, long values and tables never widen the page
- Requirement: First-run setup offers a profile with a full plan before any mutation
- 2026-12-13-worker-git-identity/proposal.md
- Requirement: Each declared capability is prompted separately before activation
- Requirement: Executables are refused at admission for local packs
- Requirement: The sandbox floor is absolute; packs execute no code
- Tasks
- Design: Tasks no-project empty state
- gatedSandbox
- Design
- R-P01 design companions: licence, version and terms verification
- orchestration-hardening
- ADDED Requirements
- Proposal: DevWeft free-model router
- Requirement: Router management routes
- Design
- contribute.md
- first-real-agent.mdx
- install.mdx
- Proposed architecture
- Owner-action register
- Chrome + TUI end-to-end run (2026-12-23)
- agent-progress-board/tasks.md
- Requirement: GitHub connect without tokens (DW-014; ADR-028)
- 2026-12-22-architect-fixes-2026-12-22/proposal.md
- ADDED Requirements
- 2026-12-22-architect-note-paused-backup/proposal.md
- ADDED Requirements
- 2026-12-22-cli-review-explicit-verdict/proposal.md
- ADDED Requirements
- Requirement: Core and optional components are classified, and Essential is core only
- Requirement: Per-profile disk use is visible and measured
- Design: M6 Student Workflow and Packaging
- Proposal: M6 Student Workflow and Packaging
- Requirement: Automatic local discovery report
- 2026-12-22-opencode-tested-range-2-6/proposal.md
- Requirement: Admission enforces expansion bounds before activation
- Requirement: Integrity failure discards staging and records quarantine
- Requirement: Pack content is data, never instructions
- Requirement: Trust tiers are derived by the host, never declared
- 2026-12-22-r-v01-journey-parallel-proof/proposal.md
- Tasks
- 2026-12-22-r-v10b-checkpoint-race-e2e/design.md
- 2026-12-22-recipe-overlay-attestation-stamp/proposal.md
- ADDED Requirements
- 2026-12-22-task-edit-depends-on-array/proposal.md
- ADDED Requirements
- 2026-12-22-tui-ux-pass-1/proposal.md
- 2026-12-22-watchdog-multi-claim-finding/proposal.md
- 2026-12-22-watchdog-provider-error-wait/proposal.md
- 2026-12-22-wave3-task-lifecycle-e2e/design.md
- 2026-12-22-wave3-task-lifecycle-e2e/proposal.md
- 2026-12-22-wave6-continuous-drain-e2e/design.md
- 2026-12-22-web-ux-pass-1/proposal.md
- 2026-12-22-web-ux-pass-2/proposal.md
- Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox
- ServeDispatcher
- ADDED Requirements
- validateScratchCommand
- Requirement: Glass chrome with solid fallbacks
- Requirement: Provider capacity errors are transient for workers
- Requirement: Core and optional components are classified, and Essential is core only
- Requirement: Per-profile disk use is visible and measured
- Requirement: Goal selection writes only the learner goal record
- Requirement: Named learning paths compose over shared packs and skills
- Requirement: Admission enforces expansion bounds before activation
- Requirement: Integrity failure discards staging and records quarantine
- Requirement: Pack content is data, never instructions
- Requirement: Trust tiers are derived by the host, never declared
- Tasks
- Tasks — task-openspec-sync (implementation, later IMPL tasks)
- ADDED Requirements
- Requirement: Inert Markdown rendering
- Requirement: Review queue and ai/integration integration
- Requirement: Record creation happens in a modal dialog
- Requirement: Wizard key step never exposes a secret
- Requirement: Integrated tasks show the merge step
- Requirement: Move keys preserve modal behaviour
- Requirement: Global search dialog
- Requirement: Licence (About) view
- Requirement: L2 runs on macOS sealed by Seatbelt
- Requirement: Model catalogue and overlay (DW-005, DW-021, ADR-021)
- Requirement: Backup and restore are proven, not copied
- 2026-12-09-m1-08-eligible/tasks.md
- Requirement: Contribution attribution separates learner, AI and tool work
- Requirement: Projects page lists registered projects
- Integration-first decision matrix
- Requirements traceability
- Terminal UI audit — 2026-12-22
- Requirement: Profile state is offline, controller-owned and network-free
- Requirement: Profiles are distinct from config and UX presets
- Requirement: Profiles never widen spend, permissions or trust
- Apply: M6 Student Workflow and Packaging
- Requirement: Denied and unasked capabilities fail closed
- Requirement: Revoked packs cannot execute; learner work is retained
- Requirement: Rollback and freeze never resurrect superseded content
- Requirement: Secret-shaped content refuses admission
- 2026-12-22-wave3-task-lifecycle-e2e/tasks.md
- 2026-12-22-wave6-continuous-drain-e2e/tasks.md
- 2026-12-22-web-ux-pass-2/tasks.md
- ADDED Requirements
- 2026-12-24-tui-agents-command-center/tasks.md
- Requirement: `providers add` validates `--kind`
- Requirement: Task review needs an explicit verdict
- Tasks: M7-02b plugin intake API routes, serve handlers, and CLI (part B)
- Requirement: Knowledge exports as local redacted Markdown
- Requirement: One live session per dispatched task
- Requirement: Working candidate is probed via queued delivery
- Requirement: Profile state is offline, controller-owned and network-free
- Requirement: Profiles never widen spend, permissions or trust
- Requirement: The runtime's packaging form is an open owner decision (OA-30)
- Requirement: Career rehearsal uses the learner's own project evidence
- Requirement: Milestones derive from evidence with labelled origins
- Design
- Requirement: Playground assistance and offline rules compose unchanged
- tui-lazygit-redesign/design.md
- Design: web-premium-shell
- Requirement: Denied and unasked capabilities fail closed
- Requirement: Revoked packs cannot execute; learner work is retained
- Requirement: Rollback and freeze never resurrect superseded content
- Requirement: Secret-shaped content refuses admission
- Requirement: Settings Security shows remote-access state and policy
- Requirement: Config commands validate before writing
- RevisionScheduleStore
- task-lifecycle Specification
- Requirement: Integration merges the task branch into ai/integration
- Requirement: Loopback HTTP/JSON and SSE task endpoints
- Requirement: Shared empty state with the logo mark
- Chat streaming
- Requirement: Task diff comes from the task branch
- Requirement: Task overview presents a status banner and a structured contract
- Stream CLI chat replies
- Requirement: Approval UX with scope gate
- Requirement: Approvals view with scope gate
- Requirement: Area tabs use the tab pattern
- Requirement: Choose architects editor
- Requirement: Full-network acknowledgement in the UI
- Default quality stack: OpenSpec, Graphify and Ponytail installed with DevWeft
- Requirement: Live logs virtualised over SSE
- Requirement: Onboarding choices (DW-015; ADR-017, ADR-018)
- Requirement: One form field pattern
- Requirement: Overview matches the brand-guide mock
- Requirement: Overview shows the project workstream
- Requirement: Provider dialogs never expose a secret
- StoredMissionEnrolment
- Requirement: Review controls reflect supported actions
- Requirement: Settings Device shows sourced readings and worker recommendation
- Requirement: Source mode is unchanged by embedding
- Requirement: Strict CSP on static responses
- OpenStream
- Requirement: Virtualised logs
- makeFakeEmbeddedSource
- Requirement: TokenEconomizer panel
- Idle shell auto-stop
- first-10-minutes.mdx
- followups/README.md
- 2026-12-22-architect-fixes-2026-12-22/design.md
- 2026-12-22-architect-fixes-2026-12-22/tasks.md
- 2026-12-22-architect-note-paused-backup/design.md
- 2026-12-22-architect-note-paused-backup/tasks.md
- 2026-12-22-cli-review-explicit-verdict/design.md
- 2026-12-22-cli-review-explicit-verdict/tasks.md
- 2026-12-22-follow-up-keeps-spec-link/design.md
- 2026-12-22-follow-up-keeps-spec-link/tasks.md
- 2026-12-22-learning-path-catalogue/design.md
- 2026-12-22-m6-student-workflow-packaging/tasks.md
- 2026-12-22-opencode-tested-range-2-6/design.md
- 2026-12-22-opencode-tested-range-2-6/tasks.md
- 2026-12-22-r-v01-journey-parallel-proof/design.md
- 2026-12-22-r-v01-journey-parallel-proof/tasks.md
- 2026-12-22-r-v09b-stopped-routes-e2e/tasks.md
- 2026-12-22-r-v10b-checkpoint-race-e2e/tasks.md
- 2026-12-22-r-v11-overlay-eligible/tasks.md
- 2026-12-22-recipe-overlay-attestation-stamp/design.md
- 2026-12-22-recipe-overlay-attestation-stamp/tasks.md
- 2026-12-22-task-edit-depends-on-array/design.md
- 2026-12-22-task-edit-depends-on-array/tasks.md
- 2026-12-22-tui-ux-pass-1/design.md
- 2026-12-22-watchdog-multi-claim-finding/design.md
- 2026-12-22-watchdog-multi-claim-finding/tasks.md
- 2026-12-22-watchdog-provider-error-wait/design.md
- 2026-12-22-watchdog-spawn-mismatch-retry/design.md
- 2026-12-22-web-ux-pass-1/design.md
- 2026-12-22-web-ux-pass-2/design.md
- TuiSearchGroup
- Learn: show chapter lessons, briefs and glossary; wire interviews and mentor hints
- 2026-12-24-learn-chapter-content/tasks.md
- Learn: choose any installed mission in the TUI, remember it on the web, ship packs in the single binary
- Requirement: Command palette reaches every section
- Requirement: Any installed mission is usable everywhere
- Requirement: Grouped navigation keeps every route reachable
- Requirement: History route lists task transitions
- Learning path packs: write and bundle the six packs
- Requirement: Markdown rendered with HTML disabled
- fitGroups
- Requirement: Bundled learning path packs
- 2026-12-24-one-click-merge/tasks.md
- approvalsProps
- LeaseHooks
- Requirement: Keyboard-only operation
- 2026-12-24-web-only-journey/tasks.md
- 2026-12-24-web-session-terminal/tasks.md
- Requirement: A reviewer can redo a task on the latest integration branch with a note
- Requirement: A new project starts with a starter .gitignore
- Web chat workspace
- 2026-12-24-web-visual-polish/tasks.md
- Requirement: Brand icon assets from the supplied logo
- Requirement: Overview shows the current architect lease
- Requirement: Ideation chat route switch
- Requirement: Providers and Setup share the control-center components
- Requirement: Push task branches with preview (DW-014; ADR-028)
- Requirement: Roles live preview
- Requirement: Same-origin serving behind admission
- how-it-works.md
- Requirement: Knowledge is editable, deletable and retrievable offline
- OA-33 learning tools: licence, version and default network/telemetry verification
- fakeClock
- Requirement: Forward-only numbered migrations
- Requirement: Open a WAL single-writer store
- walk
- Requirement: Learn verify sends the inputs in the request body
- Tasks: M7-01 plugin host core
- Design: M7-02 plugin intake core (part A)
- Requirement: Unsupported platforms report every level unavailable
- Design
- TuiIdeationSource
- Tasks
- Design
- 2026-12-13-worker-task-prompt/proposal.md
- 2026-12-24-default-quality-stack/tasks.md
- ADDED Requirements
- 2026-12-24-learning-path-packs/tasks.md
- Requirement: CLI bearer token
- Requirement: Dashboard overview can be scoped to one project
- TUI: Agents screen and Command Center (prototype-exact)
- Requirement: Idle plain shells stop by themselves
- Requirement: Native CLI chat replies stream
- Requirement: Streamed reply storage and policy
- Proposal
- Requirement: Hashed UI sessions in the store
- Requirement: Project registry rows are stored
- tui-lazygit-redesign/tasks.md
- Requirement: M2 key inventory for catalogue refresh and gateway
- Requirement: Task branch starts from the integration branch
- Requirement: Dashboard feature detection
- Requirement: Stream resume and connection state
- Requirement: A project can be started from scratch on request (DW-003, DW-009, DW-015; ADR-018, ADR-020)
- Requirement: Chat composer and model picker
- Requirement: Accessible document structure
- Requirement: Enter focus and step-back
- Requirement: Verified product screenshot gallery
- Requirement: L1 confines the whole worker process where available
- blendOver
- board.ts
- 2026-12-24-web-chat-workspace/tasks.md
- Requirement: Non-TTY degradation
- Requirement: Version check on connect
- createMemoryFounderCaseStore
- StoredLearningAttempt
- StoredLearningHintEvent
- Requirement: Bundled learning path packs
- createMemoryProfessionalSkillsStore
- Requirement: Flagship mission is "A Better Place to Live"
- InstallProfileRecord
- Requirement: Mentor and personas advise; only the controller acts
- StoredMissionChapter
- Requirement: Specialist tracks are reviewed reference activities
- Requirement: The safe MCP example is loopback, scoped and permission-prompted
- StoredPackQuarantine
- Requirement: Project files and specs live in the project repository
- StoredSkillAgentPath
- StoredPackOperation
- Web UX re-check, 2026-12-24
- Tasks: Provider accounts (M2-03)
- Design: M6-02 local model fit
- Tasks: tui-focus-chat-mode
- 2026-12-24-chat-streaming/tasks.md
- Requirement: A conflicted task can be redone on the latest integration branch
- Requirement: A reviewer can redo a task on the latest integration branch with a note
- Requirement: Archived changes keep their links
- Requirement: Integration reads the task tip from its checkout
- Requirement: MCP task tools
- Requirement: Admission and approval scope
- Requirement: Detail shows the task conversation
- Requirement: Global search over the shared endpoint
- Requirement: KPI strip tiles
- Requirement: Live log lines are readable
- Requirement: Mission Control layout at 160×44
- Requirement: OpenCode listing works on Windows
- Requirement: Palette opens on `:` under a real terminal
- Requirement: Provider strip and events ticker
- Requirement: Scrollable-pane keys keep scrolling
- Requirement: Themes and no-colour rendering
- ADDED Requirements
- Requirement: Chat workspace
- Requirement: Dashboard with fixtures and live detection
- Requirement: Learn chapter verify collects the check inputs
- Requirement: Overview follows the brand guide layout
- Requirement: Provider and agent create and edit happen in a modal dialog
- Requirement: Provider and agent lists carry explicit states
- Requirement: Safe chat Markdown
- Requirement: Stopping and falling back
- Requirement: Task diff route over checkpoint state
- Requirement: Tasks table follows the brand guide
- ADDED Requirements
- createKnowledgeIndex
- 2026-12-24-cli-chat-streaming/tasks.md
- 2026-12-24-draft-from-conversation/design.md
- 2026-12-24-draft-from-conversation/tasks.md
- 2026-12-24-free-recipe-runner/tasks.md
- 2026-12-24-idle-shell-stop/tasks.md
- 2026-12-24-integration-conflict-redo/design.md
- 2026-12-24-integration-conflict-redo/tasks.md
- 2026-12-24-overview-kpis-per-project/design.md
- 2026-12-24-overview-kpis-per-project/tasks.md
- 2026-12-24-redo-with-note/design.md
- 2026-12-24-redo-with-note/tasks.md
- 2026-12-24-sequential-drafted-tasks/design.md
- 2026-12-24-sequential-drafted-tasks/tasks.md
- 2026-12-24-task-base-integration/tasks.md
- pack.ai-engineering/mission/glossary.md
- pack.data-sql/mission/glossary.md
- pack.local-projects/mission/glossary.md
- pack.security-foundations/mission/glossary.md
- pack.testing-release/mission/glossary.md
- pack.web-foundations/mission/glossary.md
- Tasks
- Requirement: Project commands
- Requirement: Provider mutations require a human principal
- Requirement: Learning labels in existing TUI panes
- Requirement: New task flow with templates
- Requirement: Paginated vault and task API consumers unwrap rows safely (DW-003, DW-024; ADR-019)
- Requirement: CI gates marketing package test and production build
- Requirement: Dark-surface text wordmark and light logo inset
- Requirement: Interactive provider and platform explainers
- Requirement: Stop and crash kill the whole process tree
- Requirement: The process adapter owns per-attempt logs and never kills work
- Requirement: Worker output goes to the per-attempt log through the redactor
- Requirement: doctor reports available levels with reasons
- .method
- ProfessionalSkillsStore
- TuiFilesSource
- 1. Implementation
- cli Specification
- Requirement: Untrusted output rendered as data
- Requirement: `version` prints the SEA build commit
- controller Specification
- Requirement: Contribution runs on a local simulated upstream, never a real one
- Requirement: Licence and contribution rules gate the pathway before branching
- Requirement: Missions are versioned packs with registered checks
- Requirement: Money is stored as integer minor units
- Requirement: Portfolio never uploads and GitHub stays optional
- Requirement: Presets change presentation only
- Requirement: Product evidence never proves competency alone
- Requirement: Acceptance screenshots at three sizes
- Requirement: Click and wheel interactions map to real TUI actions (DW-003, DW-021; ADR-020)
- Requirement: Ink loads only for full-screen TUI
- Requirement: Mission-control tree and detail semantics
- Requirement: Non-TTY and degradation fallback
- Requirement: Project picker lists projects
- Requirement: Terminal setup wizard
- Requirement: TUI files pane is read-only and keyboard-bound
- Requirement: TUI Learn verb keys
- Requirement: TUI palettes derive from the canonical brand token source
- web-ui Specification
- Requirement: Approvals request-changes
- Requirement: Design-token system with checked contrast
- Requirement: Every page uses one page-title style
- Requirement: First-run banner points to the wizard when no usable provider exists
- Requirement: One status-tone authority with guide symbols
- Requirement: Skill approvals in the UI
- Requirement: Skill registry lifecycle (DW-012, ADR-024)
- Requirement: Task lifecycle actions in the UI
- Requirement: Web project registration uses the controller
- Requirement: Work, provider and activity pages use the guide's table language
- repo
- bootCliServe
- world
- SessionServiceOptions
- TuiOpenProjectSource
- 2026-12-24-orchestration-hardening/tasks.md
- 2026-12-25-ci-workflow-audit/design.md
- gitConflictLabSteps
- listScratchFiles

## God Nodes (most connected - your core abstractions)
1. `openStore()` - 355 edges
2. `eligible()` - 306 edges
3. `ServeHandler` - 266 edges
4. `Store` - 255 edges
5. `Store` - 214 edges
6. `createApiServer()` - 208 edges
7. `DataRoots` - 186 edges
8. `TuiApp()` - 175 edges
9. `runServe()` - 158 edges
10. `createController()` - 150 edges

## Surprising Connections (you probably didn't know these)
- `Open Questions` --references--> `T`  [INFERRED]
  openspec/changes/archive/2026-12-14-tui-mission-control-guide/design.md → docs/research/evidence/critical-review-2026-12-23/tui/tools/drv.py
- `1. Pure layout functions` --references--> `T`  [INFERRED]
  openspec/changes/archive/2026-12-14-tui-mission-control-guide/tasks.md → docs/research/evidence/critical-review-2026-12-23/tui/tools/drv.py
- `Requirement: Mission Control layouts per §08` --references--> `T`  [INFERRED]
  openspec/changes/archive/2026-12-15-tui-mission-control-v2/specs/tui/spec.md → docs/research/evidence/critical-review-2026-12-23/tui/tools/drv.py
- `Scenario: T at wide width explains itself` --references--> `T`  [INFERRED]
  openspec/changes/archive/2026-12-15-tui-mission-control-v2/specs/tui/spec.md → docs/research/evidence/critical-review-2026-12-23/tui/tools/drv.py
- `D3. Accounts module (`src/accounts/`)` --references--> `AccountsError`  [INFERRED]
  openspec/changes/archive/2026-12-10-m2-03-accounts/design.md → packages/devweft/src/accounts/accounts.ts

## Import Cycles
- 2-file cycle: `packages/devweft/src/models/index.ts -> packages/devweft/src/models/resolve.ts -> packages/devweft/src/models/index.ts`
- 2-file cycle: `packages/devweft/src/api/api.ts -> packages/devweft/src/api/provider-agents.ts -> packages/devweft/src/api/api.ts`
- 2-file cycle: `packages/devweft/src/resources/index.ts -> packages/devweft/src/resources/package.ts -> packages/devweft/src/resources/index.ts`
- 2-file cycle: `packages/devweft/src/ideation/index.ts -> packages/devweft/src/ideation/seam.ts -> packages/devweft/src/ideation/index.ts`
- 2-file cycle: `packages/devweft/src/learning/index.ts -> packages/devweft/src/learning/missions-api.ts -> packages/devweft/src/learning/index.ts`
- 2-file cycle: `packages/devweft/src/checkout/index.ts -> packages/devweft/src/checkout/merge.ts -> packages/devweft/src/checkout/index.ts`
- 2-file cycle: `packages/devweft/src/checkout/index.ts -> packages/devweft/src/checkout/merge-integration.ts -> packages/devweft/src/checkout/index.ts`
- 2-file cycle: `packages/devweft/src/checkout/index.ts -> packages/devweft/src/checkout/prune.ts -> packages/devweft/src/checkout/index.ts`
- 2-file cycle: `packages/devweft/src/checkout/diff.ts -> packages/devweft/src/checkout/index.ts -> packages/devweft/src/checkout/diff.ts`
- 2-file cycle: `packages/devweft/src/execution/agentmanager/index.ts -> packages/devweft/src/execution/index.ts -> packages/devweft/src/execution/agentmanager/index.ts`
- 2-file cycle: `packages/devweft/src/execution/cli-adapters.ts -> packages/devweft/src/execution/index.ts -> packages/devweft/src/execution/cli-adapters.ts`
- 2-file cycle: `packages/devweft/src/learning/learning.ts -> packages/devweft/src/learning/present.ts -> packages/devweft/src/learning/learning.ts`
- 3-file cycle: `packages/devweft/src/checkout/diff.ts -> packages/devweft/src/checkout/index.ts -> packages/devweft/src/checkout/prune.ts -> packages/devweft/src/checkout/diff.ts`
- 3-file cycle: `packages/devweft/src/checkout/index.ts -> packages/devweft/src/checkout/prune.ts -> packages/devweft/src/checkout/merge.ts -> packages/devweft/src/checkout/index.ts`
- 3-file cycle: `packages/devweft/src/resources/index.ts -> packages/devweft/src/resources/package.ts -> packages/devweft/src/resources/seeds.ts -> packages/devweft/src/resources/index.ts`

## Communities (2282 total, 204 thin omitted)

### Community 0 - "ADDED Requirements"
Cohesion: 0.18
Nodes (11): ADDED Requirements, Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: Task contract, Requirement: Work continues without an architect, Scenario: Architect plans a task in draft state, Scenario: Eligible candidate is leased, Scenario: Incomplete draft stays out of the scheduler (+3 more)

### Community 1 - "SESSION-HANDOVER.md"
Cohesion: 0.11
Nodes (7): Code layout and checks, Contributing, Decisions, Full journey check, 2026-12-21, Completion matrix, Roadmap, Security

### Community 2 - "harness.py"
Cohesion: 0.10
Nodes (24): main(), pump(), winsize(), main(), pump(), winsize(), main(), pump() (+16 more)

### Community 3 - "tui.tsx"
Cohesion: 0.11
Nodes (18): m, target, follow(), metricsWriter(), ADR-0018, App(), App(), count0() (+10 more)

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
Nodes (42): provider-accounts Specification, Purpose, Requirement: Account mutations require a human principal at the CLI boundary, Requirement: Accounts store identity reference and sign-in state only, never credentials, Requirement: Configured gateway feeds route evidence to the controller, Requirement: Deleting an in-use provider is refused or reassigned, Requirement: Gateway route evidence is read-only and fails closed on unknown topology, Requirement: Gateway token is read only from an owner-only file (+34 more)

### Community 11 - "Requirements"
Cohesion: 0.07
Nodes (28): provider-catalogue Specification, Purpose, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Requirement: Catalogue reads and refresh go through the running controller, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue (+20 more)

### Community 12 - "learn-mission.ts"
Cohesion: 0.02
Nodes (172): GlobalSearchKind, GlobalSearchResult, ACTION_LABELS, actionItems(), BuildPaletteInput, buildPaletteResults(), filterPaletteItems(), groupedSectionItems() (+164 more)

### Community 13 - "models/index.ts"
Cohesion: 0.02
Nodes (145): API / CLI (read-only, with the opt-in refresh exception), Context and ports relied on, Design: M2-01 Provider catalogue, Failure states, Layers, Open questions settled here, Platform differences (ADR-023), Refresh (opt-in only, ADR-035) (+137 more)

### Community 14 - "omniroute.ts"
Cohesion: 0.14
Nodes (19): Why, OmniRouteGatewayOptions, ADR-0015, ADR-0038, AUTHORED_STRATEGIES, comboToRoute(), createOmniRouteGateway(), resolveRoute() (+11 more)

### Community 15 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (18): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running, Scenario: ready to blocked when a decision is needed (+10 more)

### Community 16 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (19): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running (+11 more)

### Community 17 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, Requirement: Config commands validate before writing, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings, Requirement: Schema rejects secrets, remote-access and runtime state, Requirement: Schema validation reports file and key path, Requirement: Widening project values are ignored, reported and approval-bound (+27 more)

### Community 18 - "website-guided-walkthroughs/design.md"
Cohesion: 0.50
Nodes (3): Context, Decisions, Risks

### Community 19 - "ADDED Requirements"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Purpose, REMOVED Requirements, Requirement: Controller crash restart reconciliation, Requirement: Limit-pause recovery, Requirement: No eligible model, Requirement: Stale-writer refusal, Scenario: Account limit pause recovery (+5 more)

### Community 20 - "store/types.ts"
Cohesion: 0.02
Nodes (51): 5. Runtime wiring, Context, AddRemoteSessionInput, AgentRecordKind, CatalogueSnapshotInput, ExpiredLeasesFilter, InsertLearningAssessmentInput, InsertPackInstallationInput (+43 more)

### Community 21 - "config.yaml"
Cohesion: 0.15
Nodes (12): guidance, guidance, context, operations, apply, archive, rules, design (+4 more)

### Community 22 - "Requirements"
Cohesion: 0.05
Nodes (42): controller-recovery Specification, Purpose, Requirement: A limit pause recorded at run time is respected, Requirement: A provider stop pauses the route that ran, Requirement: Controller crash restart reconciliation, Requirement: Exhausted tasks are escalated for review, Requirement: Leadership stale refusal, Requirement: Limit-pause recovery (+34 more)

### Community 23 - "ADDED Requirements"
Cohesion: 0.04
Nodes (45): ADDED Requirements, Purpose, Requirement: A logging failure never stops a task, Requirement: JSON-lines log format, Requirement: Log files for controller and workers, Requirement: Logs command reads local logs, Requirement: One redactor runs before every sink, Requirement: Redactor matches registered secrets and built-in token shapes (+37 more)

### Community 24 - "devweft_watchdog.py"
Cohesion: 0.02
Nodes (128): 2026-12-11 — epoch 5: Cursor activation delivery fix, Approach, Context, Design: ops-lease-handover-holder-id, Goals / Non-Goals, Open questions, Platform, Risks (+120 more)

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
Cohesion: 0.05
Nodes (37): Requirement: A conflicted reviewed task can be rejected, Requirement: A new task branch includes its reviewed dependencies, Requirement: Allowed state transitions, Requirement: Checkbox follows the task's completed states, Requirement: Conflicting integration changes nothing, Requirement: Dependent tasks launch only after review of their dependency, Requirement: Drafted tasks run in build order, Requirement: Duplicate-safe specItemId reuse (+29 more)

### Community 29 - "ADR-028 — Release milestones, validation gates and branch policy"
Cohesion: 0.17
Nodes (12): ADR-028 — Release milestones, validation gates and branch policy, Alternatives, Amendment 2026-12-10: licence expressions, Amendment 2026-12-23: one-click merge of ai/integration (owner decision), Branch policy, Consequences, Context, Decision (+4 more)

### Community 30 - "src/api.ts"
Cohesion: 0.02
Nodes (184): M10-03 setup wizard + providers hub — screenshot evidence, 1. Sources cited, Decisions, 1. OpenSpec, 2. Pure models (tests first), 3. API client (additive), 4. Views (JSX-free, server-render tested), 5. Containers (+176 more)

### Community 31 - "ADDED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+29 more)

### Community 32 - "eligible"
Cohesion: 0.02
Nodes (128): 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1-5), 3. Integration, Tasks, Context, Decisions, Design, Explanation flow (+120 more)

### Community 33 - "ADR-015 — Provider gateway: optional, replaceable, API-key/local only"
Cohesion: 0.25
Nodes (8): ADR-015 — Provider gateway: optional, replaceable, API-key/local only, Alternatives, Consequences, Context, Decision, Gate result, Open conditions (before Magpie is enabled by default anywhere), Reversal

### Community 34 - "sea.ts"
Cohesion: 0.06
Nodes (52): 6. SEA notices embed — still present, unchanged, Impact, Out of scope, Owner approval required, What Changes, Why, D7: CI and smoke assert the embedded leg as required, Impact (+44 more)

### Community 35 - "home"
Cohesion: 0.04
Nodes (38): Review correction 2 (2026-12-12, last pre-drill blocker): gated roadmap evidence, Task 1.4 evidence (2026-12-12, same claim), _architect_roster_view(), check(), cmd_dispatch(), cmd_hook(), cmd_logs(), cmd_mode() (+30 more)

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

### Community 42 - "tui/conversation.test.ts"
Cohesion: 0.04
Nodes (81): Blockers, After, Architect follow-up (load average to one decimal), Method, Results (160×44, 20 s idle, back to back on the same host), Root cause (traced, with temporary instrumentation since removed), TUI idle CPU: evidence (2026-12-22, change `tui-idle-no-repaint`), Context (+73 more)

### Community 43 - "ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands"
Cohesion: 0.29
Nodes (7): ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 44 - "ADR-021 — Provider catalogue, model eligibility and account policy"
Cohesion: 0.29
Nodes (7): ADR-021 — Provider catalogue, model eligibility and account policy, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 45 - "plan_lease"
Cohesion: 0.02
Nodes (138): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs, State and Verification Notes (+130 more)

### Community 46 - "ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities"
Cohesion: 0.29
Nodes (7): ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 47 - "ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port"
Cohesion: 0.29
Nodes (7): ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 48 - "session-terminal.tsx"
Cohesion: 0.03
Nodes (123): Context, Decisions, Design, Open questions settled, Context, Decisions, Design, Open questions (+115 more)

### Community 49 - "BrowserEngine"
Cohesion: 0.08
Nodes (25): ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist, Alternatives, Consequences, Context, Decision, Evidence, Reversal, 1. Browser module: port, registry, selection (+17 more)

### Community 50 - "ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions"
Cohesion: 0.29
Nodes (7): ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 51 - "ADR-036 — OpenSpec is the mandatory specification-driven workflow"
Cohesion: 0.29
Nodes (7): ADR-036 — OpenSpec is the mandatory specification-driven workflow, Alternatives, Consequences, Context, Decision, Enforcement, Reversal

### Community 52 - "src/api.ts"
Cohesion: 0.03
Nodes (138): 2. Web package (`packages/web`), API client (`src/api.ts`), 1. Tests first (`packages/web/test/`), Out of Scope, Proposal: M10-03 Guided setup wizard and providers hub (web) (#94), Traceability, What Changes, Why (+130 more)

### Community 53 - "Requirements"
Cohesion: 0.04
Nodes (46): learning-support Specification, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Any installed mission is usable everywhere, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled (+38 more)

### Community 54 - "ADR-013 — Modular open-source component reuse"
Cohesion: 0.33
Nodes (6): ADR-013 — Modular open-source component reuse, Alternatives, Consequences, Context, Decision, Reversal

### Community 55 - "ADR-032 — Per-OS data roots with a single-folder override"
Cohesion: 0.33
Nodes (6): ADR-032 — Per-OS data roots with a single-folder override, Alternatives, Consequences, Context, Decision, Reversal

### Community 56 - "platform/doctor.ts"
Cohesion: 0.12
Nodes (22): Decisions, checkRegistry, collectWarnings(), defaultNetworkProbe(), destinationCounts, isWsl2MountPath(), mountsTextHasNetworkFs(), NETWORK_FSTYPES (+14 more)

### Community 57 - "sess"
Cohesion: 0.06
Nodes (16): 1. Implementation, classify(), provider_error_waits(), Architect, assess(), CleanupCandidate, DispatchDecision, kinds() (+8 more)

### Community 58 - "M10-06 reconcile findings — idle worker, REVIEW claim, PR #97"
Cohesion: 0.06
Nodes (30): 10. Preservation statement (what was NOT done), 1. Executive summary, 2. Sessions and claims (Agent Manager, observed 2026-12-12), 3.1 Worker worktree (`m10-06-protected-exec-paths`), 3.2 Integration branch (`docs/foundation`), 3.3 Reconcile worktree (this investigation), 3. Git state — exact, 4. PR #97 (+22 more)

### Community 59 - "agentmanager/index.ts"
Cohesion: 0.05
Nodes (52): BrowseEntry, BrowseOptions, BrowseResult, BrowseRootShortcut, inspectDirMarkers(), listWindowsDrives(), readDefaultBranch(), SKIP_DIRS (+44 more)

### Community 60 - "ADR-035 — No telemetry; no automatic network calls the user did not configure"
Cohesion: 0.33
Nodes (6): ADR-035 — No telemetry; no automatic network calls the user did not configure, Alternatives, Consequences, Context, Decision, Reversal

### Community 61 - "Research and component selection"
Cohesion: 0.33
Nodes (6): Current research checkpoint, Known failure pattern motivating design, Method, Priority questions, Priority research groups, Research and component selection

### Community 62 - "playwright.ts"
Cohesion: 0.05
Nodes (44): What ran, What ran, Context, Why, defaultPlaywrightImporter(), PwBrowser, PwChromium, PwContext (+36 more)

### Community 63 - "apartment-acceptance.ts"
Cohesion: 0.11
Nodes (39): ACCEPTANCE_TITLES, APARTMENT_ACCEPTANCE_IDS, apartmentAcceptanceChapterGate(), ApartmentAcceptanceId, ApartmentAcceptanceResult, ApartmentAcceptanceStatus, ApartmentAcceptanceSuiteOptions, ApartmentAcceptanceSuiteResult (+31 more)

### Community 64 - "Requirements"
Cohesion: 0.02
Nodes (81): provider-eligibility Specification, Purpose, Requirement: A reviewed overlay entry rescues a gateway route the gateway cannot evaluate, Requirement: Account state gates eligibility, Requirement: API keys are accessed only through the settling keychain method, Requirement: Capability fits the role, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Eligibility candidates are backed by provider evidence (+73 more)

### Community 65 - "ServeHandler"
Cohesion: 0.10
Nodes (34): Existing code reused, not duplicated, Why, ADR-0042, ConsolidatedCounts, parseConsolidatedReport(), sectionKind(), sectionLabel(), ADR-0042 (+26 more)

### Community 66 - "Requirements"
Cohesion: 0.04
Nodes (44): configuration Specification, Purpose, Requirement: editor.command names the user's editor, user layer only, Requirement: M1 key inventory, defaults and widening-hash approval binding, Requirement: maxWorkers caps parallel workers, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings, Requirement: Recipe apply updates user allowedRunners through validated setter (+36 more)

### Community 67 - "Requirement: Redactor matches registered secrets and built-in token shapes"
Cohesion: 0.04
Nodes (47): logging Specification, Purpose, Requirement: A logging failure never stops a task, Requirement: JSON-lines log format, Requirement: Log files are owner-only, Requirement: Log files for controller and workers, Requirement: Logs command reads local logs, Requirement: One redactor runs before every sink (+39 more)

### Community 68 - "injection-containment.ts"
Cohesion: 0.04
Nodes (60): AdvisoryPresentation, capabilityFromUntrustedContent(), ContainedUntrustedContent, ContainmentOutcome, createInjectionContainment(), authorityRefused(), contain(), record() (+52 more)

### Community 69 - "MODIFIED Requirements"
Cohesion: 0.05
Nodes (43): MODIFIED Requirements, Requirement: Account state gates eligibility, Requirement: Capability fits the role, Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry, Requirement: Only listed models are eligible, Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free, Requirement: Project allow and deny lists filter eligibility, deny wins, Requirement: Reasons form a closed set, are all reported, in canonical order (+35 more)

### Community 70 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.05
Nodes (41): MODIFIED Requirements, Requirement: Allowed state transitions, Requirement: Checkpoints, Requirement: Eligibility-gated leasing, Requirement: Global and per-project concurrency limits, Requirement: Interruption and recovery transitions, Requirement: Review queue and ai/integration integration, Requirement: Task contract (+33 more)

### Community 71 - "ref_node_assert"
Cohesion: 0.01
Nodes (265): setup(), ADR-0017, VIEW, Resp, withServer(), enc, request(), requestJson() (+257 more)

### Community 72 - "ADDED Requirements"
Cohesion: 0.05
Nodes (41): ADDED Requirements, Purpose, Requirement: Activation refuses unapproved or mismatched skills, Requirement: Agent paths unverified until tested, Requirement: Approved-skill record, Requirement: Local-only registry writes, Requirement: Per-task activation copies selected skills only, Requirement: Pinned storage path (+33 more)

### Community 73 - "Requirements"
Cohesion: 0.04
Nodes (45): Purpose, Requirement: Activation refuses unapproved or mismatched skills, Requirement: Agent paths unverified until tested, Requirement: Approved-skill record, Requirement: Dispatch activates selected skills or refuses the attempt, Requirement: Local-only registry writes, Requirement: Per-task activation copies selected skills only, Requirement: Pinned storage path (+37 more)

### Community 74 - "ADDED Requirements"
Cohesion: 0.05
Nodes (36): ADDED Requirements, client-api Specification, Purpose, Requirement: Admission before every route, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Local scope is local-only (+28 more)

### Community 75 - "Design: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.12
Nodes (16): Context, D1. Redaction kind labels (settles archived open question 3), D2. One redactor, applied at the sink boundary (ADR-033, DW-023), D3. Writer and files; paths passed in (ADR-033, ADR-032), D4. Rotation and retention from options (ADR-033, ADR-031), D5. Best-effort writes and failure reporting (settles archived open question 8), D6. Registered-secret source (settles archived open question 4), D7. Level filtering (+8 more)

### Community 76 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.05
Nodes (38): MODIFIED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Doctor lists configured outbound destinations, Requirement: Folders are created user-only and cache is deletable, Requirement: Per-OS data roots, Requirement: Single-folder override and absolute-only XDG, Scenario: A configured provider destination is listed (+30 more)

### Community 77 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Agent CLI definitions are small and version-gated, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Requirement: Sandbox-unavailable releases the lease and offers L0, Requirement: Stop and crash kill the whole process tree, Requirement: The process adapter owns per-attempt logs and never kills work (+23 more)

### Community 78 - "createController"
Cohesion: 0.06
Nodes (75): Shared contracts (owned here), 1. State machine (`controller/controller.ts`, `controller/types.ts`), 3. Controller commands (`controller/controller.ts`, port in `types.ts`), 5. API (`cli/serve.ts` `handleCommand`, `api/types.ts`), cancel, delete, Design: task-lifecycle-controls, edit (+67 more)

### Community 79 - "assessment.ts"
Cohesion: 0.04
Nodes (64): AssessmentEvidenceLink, AssessmentEvidenceLinkStatus, AssessmentOutcome, AssessmentProductCheckStatus, AssessmentRefusalReason, createLearningAssessments(), get(), getVerified() (+56 more)

### Community 80 - "apartment-fixtures.ts"
Cohesion: 0.06
Nodes (46): 2. Reference solution and fixtures (implementation, after `learning-paths`), apartmentGlossaryMarkdown(), stakeholderBriefMarkdown(), addExpense(), buildCommitteeMonthSummary(), CommitteeMonthSummary, csvField(), expenseMonth() (+38 more)

### Community 81 - "Tasks"
Cohesion: 0.50
Nodes (3): 1. Documentation completeness, 2. Validation, Tasks

### Community 82 - "store.ts"
Cohesion: 0.02
Nodes (58): ADR-0046, AccountDbRow, AgentDbRow, AgentSessionStatus, AttemptDbRow, CatalogueSnapshotDbRow, CheckpointDbRow, EventDbRow (+50 more)

### Community 83 - "Store"
Cohesion: 0.01
Nodes (239): 1. Quota view, 2. Review, Context, AccountsError, AccountState, accountStateFor(), AccountStatus, accountStatus() (+231 more)

### Community 84 - "ADDED Requirements"
Cohesion: 0.06
Nodes (33): ADDED Requirements, Purpose, Requirement: Append-only events with never-reused ids, Requirement: Checkpoints save without changing status, Requirement: Crash safety under SIGKILL, Requirement: Fenced leases and stale-writer refusal, Requirement: Forward-only numbered migrations, Requirement: Open a WAL single-writer store (+25 more)

### Community 85 - "MODIFIED Requirements"
Cohesion: 0.06
Nodes (35): MODIFIED Requirements, Requirement: Admission before every route, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Local scope is local-only, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin (+27 more)

### Community 86 - "MODIFIED Requirements"
Cohesion: 0.06
Nodes (32): MODIFIED Requirements, Requirement: Approval scope gate, Requirement: CLI exit codes, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history, Requirement: Non-TTY degradation, Requirement: Untrusted output rendered as data (+24 more)

### Community 87 - "Technical architecture (Point 2)"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 88 - "Requirement: Global and per-project concurrency limits"
Cohesion: 0.50
Nodes (4): Requirement: Global and per-project concurrency limits, Scenario: Global cap reached in another project, Scenario: No cross-project reads, Scenario: Per-project cap limits only its project

### Community 89 - "Requirement: Permissions"
Cohesion: 0.50
Nodes (4): Requirement: Permissions, Scenario: Agent confined to its checkout, Scenario: Architect integrates, human approves, Scenario: Scheduler assigns leases, not the architect

### Community 90 - "mergeOverlayCandidates"
Cohesion: 0.05
Nodes (44): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit), What Changes, Why, 1. Recipe Apply: Populating `allowedRunners` (+36 more)

### Community 91 - "Requirement: Task CLI commands"
Cohesion: 0.40
Nodes (5): Requirement: Task CLI commands, Scenario: Agent or architect cannot approve-merge, Scenario: Checkout command renders branch and path as data, Scenario: Human approves a protected-branch merge, Scenario: Task list shows per-project status

### Community 92 - "Requirements"
Cohesion: 0.02
Nodes (111): client-api Specification, Purpose, Requirement: Admission before every route, Requirement: Bootstrap token TTL is 1 hour, Requirement: Change metadata is served from the project tree, Requirement: Config writes over the API are allowlisted, Requirement: Contract version endpoint, Requirement: Doctor report read endpoint (+103 more)

### Community 93 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, remote-access Specification, Requirement: Allowed hosts are exact and changes need https Origin, Requirement: Bearer token never accepted remotely, Requirement: Default remote scopes are read and approve, Requirement: No remote settings in files, Requirement: Pairing codes are local, single-use, 5-minute (+27 more)

### Community 94 - "run-browser-ff-wk-evidence.ts"
Cohesion: 0.09
Nodes (24): Commands (exact, reproducible in this worktree), Environment, Evidence artifacts, Files (all under this directory; no product code touched), Honest limitations, IMPL-BROWSER-FF-WK — Firefox/WebKit adapter evidence (headless), Install (no sudo; user-local cache only), Verdict (+16 more)

### Community 95 - "sanitize"
Cohesion: 0.07
Nodes (108): Approach (client-side only), 3. Implementation (client-side rendering only), fail(), printStatus(), runAccountCommand(), runAgentsCommand(), pageQuery(), parsePageArgs() (+100 more)

### Community 96 - "serve.ts"
Cohesion: 0.01
Nodes (360): ADR-0037, Agent Manager versus Ordewell for execution, 1. Runtime topology, 2. Modules and ports, 4. Main flows, 5. Trust zones, 6. Packaging and platforms, 7. Architecture questions closed for Point 2 (+352 more)

### Community 97 - "Requirement: Leases with fencing tokens"
Cohesion: 0.40
Nodes (5): Requirement: Leases with fencing tokens, Scenario: Acquire while leased is refused, Scenario: Lease renewal extends expiry, Scenario: Renew with a stale token is refused, Scenario: Tokens increase across a task's leases

### Community 98 - "projects-agents-pages.tsx"
Cohesion: 0.03
Nodes (129): Danger zone, Design: web-project-git-onboarding, Navigation state, Onboarding progress, Open questions settled, Platform differences, Push preview, Scope gating (presentation only) (+121 more)

### Community 99 - "createLabEvidence"
Cohesion: 0.29
Nodes (19): validateTopologyFigure(), createLabEvidence(), lookupDebug(), lookupFault(), lookupVariant(), recordArchitectureLabEvidence(), recordDebugLabEvidence(), recordFailureLabEvidence() (+11 more)

### Community 100 - "Requirement: Per-task checkout"
Cohesion: 0.25
Nodes (8): Requirement: Per-task checkout, Scenario: A commit in the clone does not move main, Scenario: Checkout created on lease, Scenario: Cleanup leaves main untouched, Scenario: Existing task branch and checkout are reused on resume, Scenario: Invalid task id, project id or slug is refused before git runs, Scenario: Provider returns the sandbox mount paths, Scenario: Removal is idempotent and touches only the clone

### Community 101 - "Requirement: Store schema"
Cohesion: 0.40
Nodes (5): Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 103 - "ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation"
Cohesion: 0.29
Nodes (7): ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation, Codex native allocation, Consequences, Decision, Resource-gated dispatch (owner instruction 2026-12-14), Reversal, Verified facts (2026-12-09)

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
Nodes (31): ADDED Requirements, Purpose, Requirement: Checkout cloning never exposes main, Requirement: doctor reports available levels with reasons, Requirement: L0 is always available with clone, allowlist, group kill and limits, Requirement: L1 confines the whole worker process where available, Requirement: L2 sealed runs are offline and read-only, Requirement: Unavailable L1 is reported, L0 offered under its label, never silent (+23 more)

### Community 120 - "Requirements"
Cohesion: 0.02
Nodes (83): Purpose, Requirement: A worker that reported is stopped and ends normally, Requirement: Agent CLI definitions are small and version-gated, Requirement: Agent definitions declare home sign-in folders, resolved at launch, Requirement: Agent-manager adapter refuses L1 and missing CLI starts, Requirement: Agent-manager exit reasons map session state to lifecycle reasons, Requirement: Agent-manager stop kills and archives only its own session, Requirement: Agent-manager worker environment is reported uncleared (+75 more)

### Community 121 - "Requirements"
Cohesion: 0.02
Nodes (82): Purpose, Requirement: A tampered .git pointer fails closed before host git runs, Requirement: Checkout cloning never exposes main, Requirement: doctor reports protected executable paths, Requirement: .git validation never follows symlinks, Requirement: Host git on agent checkouts ignores external diff drivers, Requirement: Host git on agent checkouts ignores host git configuration, Requirement: Host git on agent checkouts neutralizes agent programs (+74 more)

### Community 122 - "Tasks: M8-06 L1 agent paths (GitHub #80)"
Cohesion: 0.25
Nodes (7): 1. Specification, 2. Execution: agent folders + launch paths (TDD), 3. Sandbox: L1 exposure, L2/L0 unchanged (TDD), 4. Doctor: report agent paths L1 will expose, 5. Gates, 6. Review, Tasks: M8-06 L1 agent paths (GitHub #80)

### Community 123 - "security-view.tsx"
Cohesion: 0.04
Nodes (72): D2. Pairing-code lifecycle lives in a pure model + a countdown tick, 2. Web models: pairing lifecycle, device and local-models parsers, 3. Web views: Security, Device, Local models + Settings tabs, 4. Validation and live verification, Notes, Tasks, getDeviceSnapshot(), getLocalModels() (+64 more)

### Community 124 - "Decisions"
Cohesion: 0.12
Nodes (15): Context, Credential handling, Decisions, Design, Goals / Non-Goals, Migration Plan, One admission function before every route, Open Questions (+7 more)

### Community 125 - "ADDED Requirements"
Cohesion: 0.05
Nodes (39): ADDED Requirements, Purpose, Requirement: BM25 word index always on, trigram opt-in, Requirement: Deletions leave the index, Requirement: Incremental sync by content hash, Requirement: Indexed content classes, Requirement: No embeddings or model calls in the default path, Requirement: One rebuildable index file per project (+31 more)

### Community 126 - "Tasks"
Cohesion: 0.05
Nodes (39): Concurrency recommendation rule, Context, Decisions, Design: Device profile and local model fit, Detection sources per OS (proposal for M1 verification), Fit formula, Goals / Non-Goals, Install consent (+31 more)

### Community 127 - "tui/index.ts"
Cohesion: 0.02
Nodes (172): Context, 1. Restore lazy Ink imports, 2. Regression and validation, TuiChangesSource, TuiCompanionsSource, TuiDashboardSource, TuiEventSource, TuiProjectSource (+164 more)

### Community 128 - "FailureState"
Cohesion: 0.06
Nodes (40): D3. Single reconcile path: acquire, transfer, vacate, reclaim, Tasks, 1. F2 first (cheapest, independent), 2. F8 — leadership renewal in place, 3. F1/F7 — L1 binds after the `/tmp` mask, 4. Verification, Tasks: R-N13 — Fix R-K20 runtime findings (F1, F2, F7, F8), Design (+32 more)

### Community 129 - "onboarding.ts"
Cohesion: 0.06
Nodes (49): D6. Manual definition, skip, defer, 4. Review runner (`egmreview/`), ADR-0017, ADR-0018, ADR-0021, ADR-0025, ADR-0028, ADR-0029 (+41 more)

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

### Community 135 - "web-tui-sync.test.ts"
Cohesion: 0.09
Nodes (12): Notes / honest limits, R-U07 — Web UI ⇄ TUI sync evidence (2026-12-15), Test, Visual evidence, dashboardSourceFrom(), withRegisteredProviders(), Harness, here (+4 more)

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
Cohesion: 0.05
Nodes (39): Also seen (outside the cases), Fixes and re-verification (2026-12-24, after the run), TUI acceptance results, 2026-12, Backup, Backup, restore and event retention, Drill, Event retention, One controller per home (+31 more)

### Community 140 - "Requirement: Agent Skills validation"
Cohesion: 0.33
Nodes (6): Requirement: Agent Skills validation, Scenario: Invalid name format is high, Scenario: Missing description is high, Scenario: Missing SKILL.md is high, Scenario: Name not matching parent folder is high, Scenario: Oversize description is high

### Community 141 - "Requirement: Tree digest"
Cohesion: 0.33
Nodes (6): Requirement: Tree digest, Scenario: Added file changes digest, Scenario: Content edit changes digest, Scenario: Digest is stable across copies, Scenario: Executable-bit change changes digest, Scenario: Symlink retarget changes digest

### Community 142 - "browser.ts"
Cohesion: 0.06
Nodes (44): D1. Port shape: capability declaration, cost class, fidelity, binding, D5. Fallback is DOM-only, logged, and never crosses fidelity, D6. Loopback-only binding, AcquiredEngine, bindingHost(), bindingPort(), BrowserCapability, BrowserManagerOptions (+36 more)

### Community 143 - "ranking/index.ts"
Cohesion: 0.10
Nodes (23): Contract implemented, BuildCandidatesOptions, candidateId(), capabilityValue(), catalogueValue(), clamp01(), Contributions, decidingStep() (+15 more)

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
Cohesion: 0.04
Nodes (73): F-01 — **Critical:** sandbox host-exec path hole (OA-20 / M10-06, #92) is still open on foundation, Port shape (settles archived open question 6), Specialist manifest block (manifest.ts), D3. Schema-major refusal before anything else, D7. Validation-error shape, LiveHandle, createPluginHost(), markFailed() (+65 more)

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
Cohesion: 0.02
Nodes (120): Requirement: Accessibility baseline in initial views, Requirement: Agent plugin offers disclose changes and install only after consent, Requirement: An integration conflict is shown where the person acts, Requirement: Architect leadership section, Requirement: Badges are readable in both themes, Requirement: Buttons use one button family, Requirement: Diagram source never reaches the DOM as markup, Requirement: Diffs shown in a viewer (+112 more)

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
Cohesion: 0.03
Nodes (72): architect-leadership Specification, Purpose, Requirement: Anti-flap minimum hold time, Requirement: Architect command warns on missing ladder models, Requirement: Automatic succession uses merit ranking over eligible architects, Requirement: Committed work survives a provider stop, Requirement: Concurrent leader writes keep one fenced holder, Requirement: Exactly one fenced leader per project (+64 more)

### Community 180 - "Requirements"
Cohesion: 0.09
Nodes (22): Requirement: about licences without Ink, Requirement: `devweft stop` halts a running controller from live data, Requirement: First run names a missing runner, Requirement: Honest draft label in human task output, Requirement: Review and integration from the terminal, Requirement: setup detect reports grok, Requirement: Store restore command, Requirement: Task edit sends dependencies as a list (+14 more)

### Community 181 - "Requirements"
Cohesion: 0.05
Nodes (41): device-profile Specification, Purpose, Requirement: A missing tool is reported absent and offered only later, Requirement: Concurrency recommendation never exceeds the configured caps, Requirement: Detection is read-only with no network call and no install, Requirement: Device profile detects the documented fields, Requirement: Every install is offered with size, source and licence, and runs only on agreement, Requirement: Every reading carries a source and a confidence (+33 more)

### Community 182 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush (+23 more)

### Community 183 - "Requirements"
Cohesion: 0.06
Nodes (31): git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush, Requirement: GitHub operations require their scope (+23 more)

### Community 184 - "resolveGatewayRoute"
Cohesion: 0.10
Nodes (20): ADDED Requirements, MODIFIED Requirements, Requirement: Eligibility candidates are backed by provider evidence, Requirement: Gateway adapter evidence feeds the resolver without guessing topology, Scenario: Adapter empty combo blocks as empty route, Scenario: Adapter members resolve through the existing policy, Scenario: Adapter unknown topology blocks the route, Scenario: Configured model has missing evidence (+12 more)

### Community 185 - "learning/index.ts"
Cohesion: 0.01
Nodes (317): Worker note (IMPL 5c7a6dd6, knowledge retrieval 2.2), Worker note (IMPL cbb5ea1d, milestone derivation + flow seam 3.4 CORE), EvaluatedCandidate, AiEngineeringEvidenceAssessmentInput, WiredAiEngineeringEvidence, APARTMENT_BRIEF_FILES, APARTMENT_CHAPTER_HINTS, APARTMENT_GLOSSARY (+309 more)

### Community 186 - "ADDED Requirements"
Cohesion: 0.08
Nodes (23): ADDED Requirements, project-onboarding Specification, Purpose, Requirement: Import creates draft tasks from existing specs, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning (+15 more)

### Community 187 - "Requirements"
Cohesion: 0.05
Nodes (38): project-onboarding Specification, Purpose, Requirement: A new project starts with a starter .gitignore, Requirement: Import creates draft tasks from existing specs, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Local-scope directory browser discovers existing repos safely (DW-004, DW-015; ADR-018, ADR-023), Requirement: Manual definition creates draft tasks only (+30 more)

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
Cohesion: 0.03
Nodes (79): Purpose, Requirement: Agents panel fields, Requirement: Archived work kept out of the active list, Requirement: Bounded live panes, Requirement: Bracketed paste handling, Requirement: CLI lists the same records read-only, Requirement: Failed count stays visible in the header, Requirement: Footer hints fit whole at 120 cols (+71 more)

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
Nodes (25): CODE_EXTENSIONS, DOC_EXTENSIONS, EXCLUDED_DIR_NAMES, isExcludedDirName(), isSecretPath(), ADR-0025, escapeRegExpChar(), GitignoreMatcher (+17 more)

### Community 201 - "vault/index.ts"
Cohesion: 0.07
Nodes (42): Skills applied, What already existed (baseline, `3313248`), D4 — Preview: membership-checked, open-once, raw-text scanned, createKeychainStore(), run(), createUnavailableStore(), refuse(), defaultVaultRunner() (+34 more)

### Community 202 - "task-dialog.tsx"
Cohesion: 0.08
Nodes (42): createTask(), listSpecChanges(), listTaskTemplates(), NewTaskDialogContainer(), NewTaskDialogContainerProps, ADR-0041, NewTaskDialog(), field() (+34 more)

### Community 203 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.08
Nodes (24): ADDED Requirements, MODIFIED Requirements, REMOVED Requirements, Requirement: L0 runs on macOS with cleared env and group kill, Requirement: L0 runs on Windows labelled reduced isolation, Requirement: L1 runs on macOS confined by Seatbelt, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Unsupported platforms report every level unavailable (+16 more)

### Community 204 - "Decisions"
Cohesion: 0.14
Nodes (13): CI licence gate (ADR-028), Context, Decisions, Design: third-party transparency, Goals / Non-Goals, Install-time terms acceptance, Lightpanda, Notices file and licence view (+5 more)

### Community 205 - "assistance.ts"
Cohesion: 0.02
Nodes (151): 2. Debug Lab (implementation, after `learning-primitives-and-progress`), TopologyVariant, AssistanceRequestHintInput, canOfferWalkthrough(), INDEPENDENT_ASSISTANCE_LABEL, policyFor(), ClaimReviewDeps, createDebugHints() (+143 more)

### Community 206 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 207 - "checks.ts"
Cohesion: 0.03
Nodes (115): 0. Traceability (brief §7 / AC ids → requirements), 1. Specification (this change), 2. Primitive loader and instance store (implementation, after `learning-paths`), 4. Validation and handover, Tasks, Workflow follow-up, 0. Traceability (brief §8 EDU ids + §7 → requirements), 1. Specification (this change) (+107 more)

### Community 208 - "cli/tui.ts"
Cohesion: 0.03
Nodes (76): Major, Minor, Nits, Severity-ranked findings, Context, Decisions, Risks, ADDED Requirements (+68 more)

### Community 209 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 210 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 211 - "parse_quota_reset"
Cohesion: 0.08
Nodes (18): D2. Reset parsing: extend the existing parser, don't replace it, Requirement: Codex and Claude reset-time parsing, Scenario: Claude calendar reset with explicit timezone, Scenario: Codex absolute reset with ordinal date, Scenario: Invalid reset never overwrites a valid anchor, Scenario: Unparsable reset yields no deadline, 1. Reset parsing (Codex absolute + Claude calendar), Requirement: Codex and Claude reset-time parsing (+10 more)

### Community 212 - "founder-case.ts"
Cohesion: 0.10
Nodes (32): createFounderCase(), completeLocalPrototype(), getClaim(), linkEvidence(), listClaims(), presentClaim(), recordClaim(), recordPitch() (+24 more)

### Community 213 - "missions.ts"
Cohesion: 0.02
Nodes (105): CORRECTION 2 captures (2026-12-11), CORRECTION 3 captures (2026-12-11, 160x42), M9-06 TUI evidence: real tmux captures (CORRECTION 1 + addendum, CORRECTION 2, CORRECTION 3), Notes, What the captures prove, 0. Owner decisions before implementation, 3. Presets, 4. Flagship pack content (+97 more)

### Community 214 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 215 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 216 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 218 - "ref_react"
Cohesion: 0.03
Nodes (152): 2. Store (`store/store.ts`, `store/types.ts`), 6. Web UI (`packages/web/src/*`), Decisions, 3. Task page, QuotaCell, ACTIVITY_FAMILIES, ActivityFamily, ActivityTimeline() (+144 more)

### Community 219 - "transparency.ts"
Cohesion: 0.10
Nodes (31): Optional-install terms module (`packages/devweft/src/transparency/`), Scenario coverage, Tasks: M6-03 third-party transparency completion, ADR-0017, ADR-0018, ADR-0026, ADR-0028, ADR-0029 (+23 more)

### Community 220 - "workspace/client.ts"
Cohesion: 0.11
Nodes (43): LEVEL_SET, QUALITY_LOCAL, Req, Result, SESSIONS_UNAVAILABLE, TRANSCRIPT_UNAVAILABLE, ADR-0018, ADR-0044 (+35 more)

### Community 221 - "Product vision"
Cohesion: 0.40
Nodes (5): Audiences, Mission, Product principles, Product vision, Success

### Community 222 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability and contract checks, 2. Acceptance criteria 1-4 coverage, 3. Validation, 4. Integration, Tasks

### Community 223 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1–4), 3. Validation, 4. Integration, Tasks

### Community 224 - "assistance.ts"
Cohesion: 0.02
Nodes (94): Assistance, ASSISTANCE_LEVELS, ASSISTANCE_SET, AssistanceCheckpointWriter, AssistanceDeps, AssistanceGuidanceOutcome, AssistanceGuidanceRefusalReason, AssistanceRequestPrimitiveInput (+86 more)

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
Nodes (73): ApplyVariationResult, copyRecord(), createExerciseWorkspaces(), applyVariation(), createWorkspace(), diffOf(), walk(), emit() (+65 more)

### Community 231 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability and contract fidelity, 2. Acceptance criteria 1-5 (proposal), 3. Validation and integration, Tasks

### Community 232 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability, 2. Acceptance criteria 1-5 (proposal.md), 3. Validation and handover, Tasks

### Community 233 - "skills/index.ts"
Cohesion: 0.06
Nodes (69): Acceptance criteria, 3. Risk classification and decision policy, approveSkill(), ApproveSkillInput, ClassifiableFinding, classifyRisk(), DecideIntakeOptions, IntakeDecision (+61 more)

### Community 234 - "Product requirements (initial baseline)"
Cohesion: 0.50
Nodes (4): Explicit constraints, Open decisions, Personas and onboarding, Product requirements (initial baseline)

### Community 235 - "DevWeft"
Cohesion: 0.12
Nodes (16): Architecture, Build — planned, Contributing, DevWeft, Documentation map, Engineer — available today, Features and integrations, Known limits (+8 more)

### Community 236 - "release.ts"
Cohesion: 0.09
Nodes (33): ALLOWED_LICENCES, arenaSnapshotComponent(), assertInstalled(), buildRelease(), BundledPackageEntry, collect(), collectFromLockfile(), defaultNoticeReader() (+25 more)

### Community 237 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+6 more)

### Community 238 - "sandbox_gate.mjs"
Cohesion: 0.09
Nodes (16): ADR-0011, ACCT, AGENTS, CLONE, ENV_ALLOW, FAKE_HOME, MAIN, MAIN_OBJECTS (+8 more)

### Community 239 - "package.json"
Cohesion: 0.07
Nodes (29): devDependencies, oxlint@1.97.0, @types/node@24.19.4, typescript@7.0.2, engines, node, typescript, license (+21 more)

### Community 240 - "Requirements"
Cohesion: 0.05
Nodes (42): Purpose, repository-build Specification, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Requirement: CI runs the gates on every change, Requirement: Core tests run on Node 24 with no installed packages, Requirement: Lint runs as a CI gate, Requirement: Modules import each other only through their port file, Requirement: SEA build embeds the built web UI assets (+34 more)

### Community 241 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.06
Nodes (30): ADDED Requirements, MODIFIED Requirements, Requirement: L2 runs on Linux sealed by bubblewrap, Requirement: L2 runs on macOS sealed by Seatbelt, Requirement: L2 sealed runs are offline and read-only, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Windows offers L0 only, labelled reduced isolation, Scenario: Blocked user namespaces are reported with their reason (+22 more)

### Community 242 - "weak-topics.ts"
Cohesion: 0.06
Nodes (39): BELOW_DEMONSTRATED, CHAPTER_STATE_SET, copyCadence(), dayKey(), deriveWeakTopics(), note(), DueRevisionPrompt, GLOBAL_MODE_SET (+31 more)

### Community 243 - "Requirement: Modules import each other only through their port file"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Modules import each other only through their port file, Requirement: Tests run on Node 24 with no installed packages, Scenario: Deep import across modules is rejected, Scenario: Fresh clone runs the tests, Scenario: Port import is accepted, Scenario: Undeclared package import is rejected

### Community 244 - "MODIFIED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, MODIFIED Requirements, Requirement: Anti-flap minimum hold time, Requirement: Exactly one fenced leader per project, Requirement: Handover when the leader becomes ineligible, Requirement: Leadership configuration is validated and durable, Requirement: Leadership events are recorded, Requirement: Leadership is configured per project (+29 more)

### Community 245 - ".explain"
Cohesion: 0.05
Nodes (52): Requirement: Config files and locations, Requirement: Precedence and one-invocation flags, Scenario: Absent project file is not an error, Scenario: Built-in default applies when no file sets a key, Scenario: Flag applies to one invocation only, Scenario: Project file loads as the project layer, Scenario: Project file overrides the user file, Scenario: Project settings do not leak across projects (+44 more)

### Community 246 - "controller/index.ts"
Cohesion: 0.05
Nodes (64): D3. `serve` wiring, D2. Classification is a store event + additive `TickResult` field, deduplicated like `no-eligible-candidate`, Risks / Trade-offs, 1. Types and pure classification, Hand ticks (owner direction, two-way), Legacy standalone tasks, Status → checkbox mapping, The link: fields and migration (+56 more)

### Community 247 - "Requirement: MCP task tools"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: MCP task tools, Scenario: checkpoint during work saves a row and keeps running, Scenario: task_complete with valid token

### Community 248 - "Work on a branch"
Cohesion: 0.05
Nodes (34): Common mistakes, Evidence, Recap, Steps, The idea, Try a conflict (optional), Work on a branch, Common mistakes (+26 more)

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

### Community 253 - "primitives.ts"
Cohesion: 0.03
Nodes (117): GLOSSARY_ORIGINAL_ONLY_LABEL, GlossaryEntry, glossaryForLocaleView(), GlossaryPack, GlossaryPackValidation, GlossaryTermSource, GlossaryTermView, LocaleViewWithGlossary (+109 more)

### Community 257 - "shell.tsx"
Cohesion: 0.03
Nodes (102): Verified defects (fix wave), Context, Design: M10-03 Guided setup wizard and providers hub (web) (#94), Open questions settled, Context, Decisions, Design, Migration (+94 more)

### Community 258 - "Store"
Cohesion: 0.02
Nodes (18): D2. Fenced worker calls fence first, then transition, Store, InsertLearningInstanceInput, InsertReviewInput, ProfileStateRecord, ResourceRecordUpdate, StoredAccount, StoredAttempt (+10 more)

### Community 259 - "Requirement: Empty-runnable-queue reconciliation classification"
Cohesion: 0.17
Nodes (12): Requirement: Empty-runnable-queue reconciliation classification, Scenario: Classification dedupes unchanged conditions, Scenario: Classification is per project, Scenario: Config-related no-eligible reasons classify as owner-only, not quota, Scenario: Empty queue with outstanding work is not completion, Scenario: Genuine completion requires all-terminal state, Scenario: Owner-only waits classify distinctly, Scenario: Quota wait is distinguished from missing work (+4 more)

### Community 260 - "DevWeft — Modular Learning & Community Ecosystem"
Cohesion: 0.04
Nodes (47): 0. Mandate and instructions to Claude, 10.1 Local Community Hub and storage manager, 10.2 Public Community Hub and website, 10.3 README and public documentation, 10.4 Illustrative CLI contract, 10. Website, local UI, terminal and README, 11. Integration research and technology reuse, 12.1 Task delegation and evidence (+39 more)

### Community 261 - "MODIFIED Requirements"
Cohesion: 0.09
Nodes (22): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard with fixtures and live detection, Requirement: One persistent needs-attention entry, Requirement: Overview follows the brand guide layout, Requirement: Overview matches the brand-guide mock, Requirement: Overview shows the current architect lease, Requirement: Overview shows the project workstream (+14 more)

### Community 262 - "cohort-consent.ts"
Cohesion: 0.03
Nodes (68): CohortConsent, CohortConsentDeps, CohortFileState, CohortOutcome, CohortRefusalReason, CohortStore, CohortSummary, ConsentDecision (+60 more)

### Community 263 - "web/package.json"
Cohesion: 0.07
Nodes (36): dependencies, @dnd-kit/core@6.3.1, @dnd-kit/sortable@10.0.0, @dnd-kit/utilities@3.2.2, dompurify@3.5.1, @fontsource-variable/geist@5.3.1, @fontsource-variable/geist-mono@5.3.1, @fontsource-variable/inter@5.3.2 (+28 more)

### Community 264 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review (2026-12-10), Context, Decisions, Design: M8-01 L2 sealed sandbox runs, Goals / Non-Goals, macOS L2 — sealed Seatbelt profile, Open questions settled by this change, Platform matrix (+5 more)

### Community 265 - "Gateway"
Cohesion: 0.04
Nodes (55): ADR-034 — Plugin interface: declarative manifests and out-of-process plugins; no third-party code in the controller, Alternatives, Consequences, Context, Decision, Reversal, MODIFIED Requirements, Requirement: Gateway is optional and behind its contract (+47 more)

### Community 266 - "Check data quality"
Cohesion: 0.05
Nodes (32): Check data quality, Common mistakes, Evidence, Recap, Steps, The idea, Common mistakes, Design the tables (+24 more)

### Community 267 - "playgrounds.ts"
Cohesion: 0.04
Nodes (71): SubmitExplainBackInput, PlaygroundEvidenceRecord, PlaygroundObservation, PlaygroundRefusalReason, PlaygroundSnapshot, buildRefused(), createPlaygroundPrimm(), editStarterCell() (+63 more)

### Community 268 - "Design: Configuration module (M1-03b)"
Cohesion: 0.29
Nodes (6): Context, Design: Configuration module (M1-03b), Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 269 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.10
Nodes (19): ADDED Requirements, MODIFIED Requirements, Requirement: Persisted attempt accounting, Requirement: Review queue recording and human approval gate, Requirement: Scheduler tick leasing and expiry, Scenario: Agent or architect cannot approve-merge, Scenario: Attempt advances on lease acquisition, Scenario: Eligible candidate is leased (+11 more)

### Community 270 - "ADDED Requirements"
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
Nodes (76): Requirement: Architecture hub remains keyboard-complete, Requirement: Built marketing CSS carries the canonical tokens, Requirement: Dealt moments on explainer pages, Requirement: Design system contract for the marketing site, Requirement: Free-host instructions without publication, Requirement: Home hero follows the brand guide, Requirement: Interactive architecture and provider education, Requirement: Live HTML app-frame fragments (+68 more)

### Community 274 - "StoreError"
Cohesion: 0.10
Nodes (21): D2. Forward-only numbered migrations in `schema_version` (task body; ADR-017), Shared contracts (owned here), Migration Plan, Requirement: Pre-migration snapshot before a forward upgrade, Scenario: Failed snapshot refuses the upgrade, Scenario: Snapshot restores the pre-upgrade data, Scenario: Upgrade writes a snapshot before migrating, 2. Open path (+13 more)

### Community 275 - "Requirement: Leases with fencing tokens"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: Checkpoints, Requirement: Leases with fencing tokens, Requirement: Store schema, Scenario: Acquire while leased is refused, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Events ids are append-only and never reused (+8 more)

### Community 276 - ".start"
Cohesion: 0.04
Nodes (46): Requirement: Worker start is adapter-owned and leased-only, Scenario: Agent CLI version outside the tested range, Scenario: agent-manager adapter is labelled and refused where L1 is required, Scenario: Leased task starts with the shared inputs, Scenario: No lease, no worker, Scenario: Process adapter refuses an out-of-range agent CLI before starting, Scenario: Start with a stale fencing token starts nothing, Scenario: Version is exact-pinned behind the port (+38 more)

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

### Community 281 - "failure-academy.ts"
Cohesion: 0.05
Nodes (70): admitFaultFamily(), CATALOGUE, createFailureAcademy(), assess(), claimRecovery(), exportEvidence(), injectFault(), lookup() (+62 more)

### Community 282 - "CliIo"
Cohesion: 0.04
Nodes (52): AccountApiClient, AccountCommandOptions, parseUntil(), SUBCOMMANDS, Captured, ADR-0017, ADR-0018, ADR-0020 (+44 more)

### Community 283 - "secret-scan.ts"
Cohesion: 0.10
Nodes (29): AllowEntry, allowKey(), allowSetAllow(), BINARY_EXT, Finding, hasPlaceholderValue(), isEnvFile(), loadAllowlist() (+21 more)

### Community 284 - "openspec-explore/SKILL.md"
Cohesion: 0.17
Nodes (11): Check for context, Ending Discovery, Guardrails, Handling Different Entry Points, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+3 more)

### Community 285 - "Requirement: One redactor runs before every sink"
Cohesion: 0.17
Nodes (11): logging Specification, MODIFIED Requirements, Requirement: A logging failure never stops a task, Requirement: One redactor runs before every sink, Scenario: Clean text passes through unchanged, Scenario: Failure is reported once in doctor, Scenario: Redaction applies to client streams, Scenario: Redaction applies to evidence (+3 more)

### Community 286 - "plugins/intake.ts"
Cohesion: 0.10
Nodes (42): Decisions, What Changes, 2. Implementation (tests first, `node:test`, next to the code), Architect review (2026-12-10), Decisions, Design: M7-02b plugin intake API routes, serve handlers, and CLI (part B), Platforms, Scenario → test map (living spec + task acceptance) (+34 more)

### Community 287 - "Requirement: Release artefacts are deterministic and checksummed"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Release artefacts are deterministic and checksummed, Scenario: Checksums cover every artefact, Scenario: Same tree gives identical artefacts, Scenario: Undetectable tree fails the gate

### Community 288 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 289 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 290 - "Tasks: M1-07 Loopback API module"
Cohesion: 0.40
Nodes (4): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 4. Checks, Tasks: M1-07 Loopback API module

### Community 291 - "activate.test.ts"
Cohesion: 0.04
Nodes (51): Activation scope and deactivation (lease-tied), 1. Specification, 2. Implementation (tests first, `node:test`, next to the code), 3. Checks, 4. Follow-up (NOT this task), 5. Integration, Tasks: M7-04 specialist integrations, Context (+43 more)

### Community 292 - "Requirement: Logs command reads local logs"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Logs command reads local logs, Requirement: Support bundle is on request, listed first and redacted, Scenario: Bundle content is redacted, Scenario: Bundle lists contents before writing, Scenario: Follow streams new lines, Scenario: Logs without flags prints the controller log, Scenario: Missing task log is a clear error (+3 more)

### Community 293 - "omniroute.ts"
Cohesion: 0.07
Nodes (30): CareerPathGoalRecord, CareerPaths, CareerPathsOptions, CareerPathsOutcome, CareerPathsRefusalReason, createCareerPaths(), definePath(), getGoal() (+22 more)

### Community 294 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.08
Nodes (24): MODIFIED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Folders are created user-only and cache is deletable, Scenario: A throwing check is reported as failed, Scenario: Cache content is rebuilt on demand, Scenario: Creating existing roots leaves their content untouched, Scenario: Deleting cache loses no irreplaceable data (+16 more)

### Community 295 - "Proposal"
Cohesion: 0.11
Nodes (16): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+8 more)

### Community 296 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: All processes start only through SandboxBackend, Requirement: Checkout cloning never exposes main, Scenario: Checkout git calls are host operations, Scenario: Clone commit leaves main untouched, Scenario: Direct spawn outside the backend is refused by the design, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts (+2 more)

### Community 297 - "runLifecycleCommand"
Cohesion: 0.05
Nodes (46): CLI design, Context, Exit codes, Goals / Non-Goals, Open Questions, Per-subcommand bodies, Tests, Capabilities (+38 more)

### Community 298 - "service.ts"
Cohesion: 0.10
Nodes (23): What Changes, decryptWithPassphrase(), deriveKey(), encryptWithPassphrase(), fingerprintOf(), ADR-0041, AddVaultKeyInput, createVaultService() (+15 more)

### Community 299 - "MODIFIED Requirements"
Cohesion: 0.09
Nodes (21): MODIFIED Requirements, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue, Scenario: Bundled snapshot always present in a release, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists (+13 more)

### Community 300 - "with"
Cohesion: 0.13
Nodes (25): steps, GH_TOKEN, name, runs-on, steps, isolation, sea, watchdog (+17 more)

### Community 301 - "Requirement: M1 key inventory, defaults and widening-hash approval binding"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: M1 key inventory, defaults and widening-hash approval binding, Scenario: Approval bound to the widening hash takes effect, Scenario: Approval does not transfer to another project, Scenario: Changed widening values lose the approval, Scenario: Every trust setting declares a wider direction, Scenario: Unknown schema identifier is rejected (+1 more)

### Community 302 - "Proposal: Logging module (M1-03c)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval required, Proposal: Logging module (M1-03c), Traceability, What Changes (+1 more)

### Community 303 - "Decisions"
Cohesion: 0.10
Nodes (17): D3. Attempts: persisted counter advanced on lease acquisition only (DW-010), D4. Scheduler tick order (deterministic), D7. Nothing becomes ready without planning, D1. Public paths only; the controller owns every status change, D2. One mutable clock, advanced between lifecycle steps, D3. Real git repos, real merges, real SHAs, D4. Seeded running/leased tasks carry pid-less attempts and far-future leases, D5. Refusal and idempotence: empty-or-absent home, `--force` to redo (+9 more)

### Community 304 - "Store passwords and check logins"
Cohesion: 0.05
Nodes (32): Common mistakes, Evidence, Recap, Steps, Store passwords and check logins, The idea, Common mistakes, Evidence (+24 more)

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

### Community 309 - "LEARNING-EXPANSION-PLAN.md"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Out of scope, Sequencing and approvals, Traceability, What Changes, Why

### Community 310 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.12
Nodes (15): MODIFIED Requirements, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, roles Specification, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling, Scenario: Default config reproduces today's behaviour, Scenario: Disabled role reports no active model, Scenario: Eligible primary wins (+7 more)

### Community 311 - "btnClass"
Cohesion: 0.03
Nodes (103): Before/after rows per defect, Gates, RD-06 note, Screenshots, WD-19 root cause (found by `rn12-audit-replay2.mjs`), Web UI re-audit fixes (R-N12 / IMPL b342cbb7) — re-probe evidence, D1 — File plan, and the one additive `main.tsx` hunk, D2 — `loadDashboard()` failure semantics (+95 more)

### Community 312 - "MODIFIED Requirements"
Cohesion: 0.11
Nodes (18): merit-ranking Specification, MODIFIED Requirements, Requirement: Free-only single-model mode ranks one model sequentially, Requirement: Ranking inputs are declared and inspectable, Requirement: Ranking is explainable, Requirement: Ranking order is deterministic with stable ties, Requirement: Ranking runs only on the eligible set, Scenario: Account headroom contributes (+10 more)

### Community 313 - "Requirements"
Cohesion: 0.06
Nodes (33): key-vault Specification, Purpose, Requirement: Encrypted export and import move keys between machines, Requirement: Secrets are accepted only in POST bodies and never returned, Requirement: Secrets are stored through the operating system's own tools, or an encrypted fallback, Requirement: The CLI manages keys through the loopback API only, Requirement: The encrypted fallback can be unlocked over the API, Requirement: Vault metadata is stored without the secret (+25 more)

### Community 314 - "playground-runtime.ts"
Cohesion: 0.05
Nodes (69): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 2. Playground loop (implementation, after `learning-primitives-and-progress`), 3. Browser runtimes (implementation, OA-33 Group A only), 4. Checking, fence and evidence (implementation), 5. Accessibility and surfaces (implementation), 6. Validation and handover, Tasks (+61 more)

### Community 315 - "Requirement: Config commands validate before writing"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Config commands validate before writing, Scenario: Explain reports value, source and widening, Scenario: Invalid set is refused and the file is unchanged, Scenario: Setting a valid user value, Scenario: Setting with --project targets the project file, Scenario: Unset falls back to the next layer

### Community 316 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Controller owns worker task-tool mutations, Requirement: Serve supervises the process adapter, Scenario: Authorized worker checkpoint stays behind the controller, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Tool authority cannot be reused by a later attempt

### Community 317 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.09
Nodes (21): MODIFIED Requirements, Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready (+13 more)

### Community 318 - "failure-academy.ts"
Cohesion: 0.03
Nodes (83): GROUP_A_PLAYGROUND_RUNTIMES, admitOa33Runtime(), isRecord(), levelInfoText(), levelRank(), licenceGateAllows(), nonEmptyString(), OA33_GROUP_A_RUNTIMES (+75 more)

### Community 319 - "Requirement: Stale-writer refusal"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Stale-writer refusal, Scenario: Current token passes the guard, Scenario: Refusal is counted, Scenario: Stale token write refusal, Spec Delta

### Community 320 - "Requirement: Store schema"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 321 - "createTmuxSessionHost"
Cohesion: 0.28
Nodes (7): createTmuxSessionHost(), check(), ensureConf(), envArgs(), run(), target(), SessionHostError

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

### Community 327 - "skill-registry-view.ts"
Cohesion: 0.03
Nodes (108): Architect review (2026-12-10), Decisions, Design: M8-03 plugin approvals in the web UI (#75), Open questions settled, Platform notes, Risks and mitigations, 2. Implementation (`packages/web`), 2b. Addition (architect): remove the always-on evidence demo panel (+100 more)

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
Cohesion: 0.07
Nodes (64): AgentRecordView, createProviderRecord(), deleteAgentRecord(), deleteProviderRecord(), parseProviderRecord(), ProviderRecordView, updateProviderRecord(), FailureState (+56 more)

### Community 333 - "Requirement: Loopback HTTP/JSON and SSE task endpoints"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Loopback HTTP/JSON and SSE task endpoints, Scenario: SSE resume replays only missing events, Scenario: Task status via GET, Spec Delta

### Community 334 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.10
Nodes (20): MODIFIED Requirements, provider-eligibility Specification, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Live listing comes from the runner and the gateway, Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Entry without review evidence is refused, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart (+12 more)

### Community 335 - "remote/remote.ts"
Cohesion: 0.08
Nodes (49): IMPL-GIT-REMOTE-PUSH — disposable real `checkPush` evidence, Limits, Live evidence — `run-remote-push.mjs`, Reproduce, Safety boundary (honoured throughout), Skills applied, The real product path (verified in source), Verdict (+41 more)

### Community 336 - "btnClass"
Cohesion: 0.03
Nodes (122): ApiResult, AI_ENGINEERING_ARENA_LABEL, AI_ENGINEERING_BRIEF_ELEMENTS, AI_ENGINEERING_FIXTURE_LABEL, AIENG_ASSISTANCE_LEVELS, AIENG_BRIEF_LABELS, AIENG_REGISTERED_CHECKS, AiEngineeringBriefViewModel (+114 more)

### Community 337 - "Remote access (owner)"
Cohesion: 0.33
Nodes (6): 1. SSH same-port forward (no DevWeft configuration), 2. Private mesh VPN + restricted HTTPS proxy (remote mode), Pairing a remote device, Remote access (owner), Status and revocation, What a remote session can and cannot do

### Community 338 - "ADDED Requirements"
Cohesion: 0.10
Nodes (20): ADDED Requirements, Requirement: Agent-manager adapter refuses L1 and missing CLI starts, Requirement: Agent-manager adapter starts visible sessions through the CLI, Requirement: Agent-manager exit reasons map session state to lifecycle reasons, Requirement: Agent-manager stop kills and archives only its own session, Requirement: Agent-manager worker environment is reported uncleared, Requirement: Execution backend is selected by config with process as default, Scenario: Absent CLI is unavailable, never a crash (+12 more)

### Community 339 - "plan"
Cohesion: 0.06
Nodes (27): iso_ts(), ActivationDeliveryStates, arch_lease(), cfg(), classes(), Correction4PlannerLiveness, DirtyTreeHardeningFixtures, HandbackCheckpointFence (+19 more)

### Community 340 - "Requirement: Loopback-only versioned contract"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: Loopback-only versioned contract, Scenario: Major mismatch refused, Scenario: Version match connects

### Community 341 - "contribution.ts"
Cohesion: 0.04
Nodes (50): ContributionBranch, ContributionDeps, ContributionFileState, ContributionGate, ContributionOutcome, ContributionPathway, ContributionRefusalReason, ContributionStore (+42 more)

### Community 342 - "src/dashboard.ts"
Cohesion: 0.02
Nodes (121): Changed statements (old → new), Link check, Method, R-H02 docs accuracy evidence (2026-12-13), Out of Scope, Proposal: M10-05 Live dashboard, TokenEconomizer panel and vault page (web) (#96), Traceability, What Changes (+113 more)

### Community 343 - "resources/index.ts"
Cohesion: 0.06
Nodes (52): Completion note — IMPL 92986850 relaunch worker (2026-12-15), Partial file on disk — `packages/devweft/src/resources/index.ts`, Progress note — IMPL ae6b65d9 (R-P04d foreground first-run seeding, 2026-12-15), ResourcePageBody, NOW, alternativesFor(), COST_CLASSES, CostClass (+44 more)

### Community 344 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.06
Nodes (33): ADDED Requirements, MODIFIED Requirements, Requirement: Accessible document structure, Requirement: Design system contract for the marketing site, Requirement: Interactive architecture and provider education, Requirement: Landing claims stay accurate and scoped, Requirement: Multi-route product explainer, Requirement: Open-source and get-started CTAs stay on GitHub docs (+25 more)

### Community 345 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Shared client-api contract (server + client), 2. Primitives, 4. Global search UI, 5. TUI, 6. Verification, Tasks

### Community 346 - "StoredProviderRecord"
Cohesion: 0.11
Nodes (7): AgentRecordUpdate, InsertAgentInput, InsertProviderInput, ProviderRecordUpdate, RegistryEnabledFilter, StoredAgentRecord, StoredProviderRecord

### Community 348 - "learning/learning.ts"
Cohesion: 0.04
Nodes (59): 2. Research and mentor, ChecklistStep, DebugChecklist, debugChecklistFor(), GENERIC_STEPS, GIT_AIDS, GitAction, GitAid (+51 more)

### Community 349 - "Requirement: Automatic local discovery report"
Cohesion: 0.05
Nodes (39): Purpose, Requirement: Custom endpoints face a strict outbound probe policy, Requirement: Dashboard summary never guesses, Requirement: Discovered agents seed manageable records, Requirement: Discovery caching and explicit refresh, Requirement: Discovery probe ports are user-configurable loopback ports, Requirement: Per-agent plugin detection in discovery, Requirement: Provider connection test makes one minimal call (+31 more)

### Community 357 - "sbom.test.ts"
Cohesion: 0.33
Nodes (8): SBOM module (`scripts/sbom.ts`), parseSbom(), purlName(), renderSbom(), SbomComponentInput, SbomRootComponent, ADR-0028, writeSbomFile()

### Community 358 - "src/main.tsx"
Cohesion: 0.02
Nodes (203): Automated checks run (task 1.2), Deviation note, Findings and fixes (task 2.1), M11-02 web accessibility audit — WCAG 2.2 AA checklist, Per-surface results, Residuals recorded (non-material per design.md fix bar), Decisions, 3. Per-page migration (audit-table order) (+195 more)

### Community 359 - "MODIFIED Requirements"
Cohesion: 0.08
Nodes (26): MODIFIED Requirements, Requirement: Command palette, Requirement: Failed count stays visible in the header, Requirement: Filter and help overlay, Requirement: Focus mode, Requirement: Lifecycle actions confirm before sending, Requirement: Task list rows are one line, Scenario: 100 columns (+18 more)

### Community 360 - "ADDED Requirements"
Cohesion: 0.05
Nodes (41): ADDED Requirements, MODIFIED Requirements, Requirement: Adaptive multi-pane layout, Requirement: Agents panel fields, Requirement: Command palette, Requirement: Dashboard feature detection, Requirement: Filter and help overlay, Requirement: Keyboard-only operation (+33 more)

### Community 361 - "loadPlaywrightEngine"
Cohesion: 0.07
Nodes (32): 3. Dependency and registration, D1: Extend the absence classifier with the exact SEA shape (chosen), D2: Rejected — swallow all importer errors as `not-installed`, D3: Rejected — packaging-mode flag adapter that skips the import, D4: Rejected — lazy browser load (defer import past listener bind), D5: Startup diagnostic names availability (chosen, minimal), D6: CI `sea` smoke starts the real executable (chosen), Decisions (+24 more)

### Community 362 - "ADDED Requirements"
Cohesion: 0.06
Nodes (32): ADDED Requirements, Continuous Scheduling Specification, Purpose, Requirement: Automatic continuation without an architect, Requirement: Bounded worker recovery with different-provider fallback, Requirement: Dependency-aware blocker isolation, Requirement: Durable progress and restart-safe scheduling, Requirement: Per-task dispatch isolation (+24 more)

### Community 363 - "agent_alive_fn"
Cohesion: 0.05
Nodes (41): pack-storage-lifecycle Specification, Purpose, Requirement: Clean is dry-run by default and reference-aware, Requirement: CLI verbs are explicit and read-only verbs never mutate, Requirement: Five controller-owned lifecycle states, Requirement: Identical packs are shared once, by reference, Requirement: Install is staged, verified and atomic, Requirement: Local import is folder-based, JSON only and contained (+33 more)

### Community 364 - "Requirements"
Cohesion: 0.04
Nodes (48): continuous-scheduling Specification, Purpose, Requirement: Automatic continuation without an architect, Requirement: Bounded worker recovery with different-provider fallback, Requirement: Dependency-aware blocker isolation, Requirement: Dependency queue drains without nudges, Requirement: Durable progress and restart-safe scheduling, Requirement: Held task blocks only its dependants (+40 more)

### Community 365 - "Decisions"
Cohesion: 0.08
Nodes (40): PackInstallPlan, PackRemovePlan, PackStorageTotals, appliedProfileId(), assertPackNotCore(), buildProfilePlan(), BUILTIN_PROFILE_IDS, BUILTIN_PROFILES (+32 more)

### Community 367 - "Tasks: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.07
Nodes (26): 10. TUI connected state (item 6), 11. Runbook + checks, 12. Integration, 1. Specification, 2. Store: projects table (item 1), 3. API + handler: project routes (item 1), 4. CLI: `project` subcommand (item 1), 5. Serve: always dispatch (item 1) (+18 more)

### Community 368 - "Requirement: Automatic local discovery report"
Cohesion: 0.07
Nodes (26): ADDED Requirements, Requirement: Automatic local discovery report, Requirement: Dashboard summary never guesses, Requirement: Discovery caching and explicit refresh, Requirement: Discovery probe ports are user-configurable loopback ports, Requirement: Provider connection test makes one minimal call, Scenario: Absent agent and unreachable server are honest unknowns, Scenario: Answering gateway without a key is reachable (+18 more)

### Community 369 - "probe.mjs"
Cohesion: 0.12
Nodes (7): home, results, scratch, SELFTEST, shots, srv, VPS

### Community 371 - "Third-party notices"
Cohesion: 0.33
Nodes (5): es-toolkit, playwright, playwright-core, ponytail, Third-party notices

### Community 372 - "Design: Lint gate with oxlint (M1-16)"
Cohesion: 0.15
Nodes (12): Architect review (2026-12-10), CI placement, Design: Lint gate with oxlint (M1-16), Fix policy, Install-free tests stay install-free, Licence record, Open questions settled, Platform differences (ADR-023) (+4 more)

### Community 373 - "acl.ts"
Cohesion: 0.14
Nodes (25): Mechanism — acl.ts in the platform module, Results, Scenario coverage (living `platform` spec), Tasks: M8-02 Windows owner-only ACL for data roots, DoctorAclOptions, Ace, applyOwnerOnlyAcl(), checkOwnerOnlyDir() (+17 more)

### Community 374 - "Requirement: Stale-writer refusal"
Cohesion: 0.20
Nodes (9): ADDED Requirements, MODIFIED Requirements, Requirement: Leadership stale refusal, Requirement: Stale-writer refusal, Scenario: Current leader token passes, Scenario: Current token passes the guard, Scenario: Former leader write is refused, Scenario: Refusal is counted (+1 more)

### Community 375 - "Config"
Cohesion: 0.11
Nodes (18): Context, D10. Platform differences that change behaviour (ADR-023), D1. Resolution order and layering (ADR-031), D2. Tighten-only is schema-driven and mechanical (ADR-031), D3. Secrets never enter config; validation fails closed (ADR-031, ADR-027), D4. One `Platform.paths()` resolution, per-OS defaults, one-folder override (ADR-032, ADR-023), D5. User-only folders; cache is disposable; the token stays tighter (ADR-032, ADR-018), D6. `doctor` is a registry, not a hard-coded list (ADR-023, ADR-032, ADR-035) (+10 more)

### Community 376 - "load_dispatch"
Cohesion: 0.20
Nodes (3): load_dispatch(), DispatchCheckIntegration, DispatchCli

### Community 377 - "KnowledgeIndex"
Cohesion: 0.04
Nodes (37): M3 and M4 tasks (release 0.3), 2. Import and indexing (future implementation change), Fixture, Resp, setup(), teardown(), ADR-0025, writeProject() (+29 more)

### Community 378 - "Back up, then prove you can restore"
Cohesion: 0.05
Nodes (32): Back up, then prove you can restore, Common mistakes, Evidence, Recap, Steps, The idea, Common mistakes, Evidence (+24 more)

### Community 379 - "runner.ts"
Cohesion: 0.04
Nodes (80): 3. Assistance, mentor boundaries and locales (implementation), 2. Scale metadata and PRIMM protocol (implementation, after `learning-primitives-and-progress`), LabInternal, buildReport(), checkOutcome(), DISRUPTION_SET, DURABILITY_DISRUPTIONS, DurabilityCaseResult (+72 more)

### Community 380 - ".get"
Cohesion: 0.05
Nodes (53): admitEducatorPack(), authorEducatorPack(), copyRegistration(), createFolderPackWriter(), createHiddenValidators(), learnerView(), register(), runHiddenValidator() (+45 more)

### Community 381 - "ADDED Requirements"
Cohesion: 0.06
Nodes (46): APARTMENT_GATING_CHECK_IDS, APARTMENT_GATING_STATES, ApartmentGatingCheckId, ApartmentGatingCheckResult, ApartmentGatingState, ApartmentGatingSuiteResult, bareRefVia(), bareTreeTextVia() (+38 more)

### Community 382 - "Requirement: Account state gates eligibility"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Account state gates eligibility, Scenario: Absent account produces no account reason, Scenario: Expired pause is eligible, Scenario: Limit-paused account is excluded, Scenario: Signed-out account is excluded, Scenario: Stored pause joins into the candidate unchanged

### Community 383 - "discovery/detect.ts"
Cohesion: 0.05
Nodes (70): Skills applied, 1. Discovery module (`src/discovery/`), Agents, Environment keys, Gateways and local servers (loopback only), 8. Correction 1 (architect review), AGENT_PLUGIN_IDS, AGENTS (+62 more)

### Community 384 - "ADR-029 — Source layout: two-package npm workspace"
Cohesion: 0.33
Nodes (6): ADR-029 — Source layout: two-package npm workspace, Alternatives, Consequences, Context, Decision, Reversal

### Community 385 - "knowledge/index.ts"
Cohesion: 0.08
Nodes (41): classifyPath(), ADR-0017, ADR-0025, ADR-0029, EXECUTABLE_EXTENSIONS, IMAGE_EXTENSIONS, importResearch(), ImportResearchInput (+33 more)

### Community 386 - "Requirement: Cooperative handover writes a real holder ID"
Cohesion: 0.29
Nodes (7): Requirement: Cooperative handover writes a real holder ID, Scenario: Invalid roster target is refused without write, Scenario: Missing or ambiguous target session is refused without write, Scenario: Non-holder cannot handover, Scenario: Successful handover to a live backup, Scenario: Unacked handover remains pending acknowledgement, Scenario: Unsafe checkpoint blocks handover

### Community 387 - "Settled implementation decisions"
Cohesion: 0.08
Nodes (24): Alternatives considered, Corruption handling, Deferred, with reasons, Design: M3-01 KnowledgeIndex module, File location and layout, `.gitignore` subset (`gitignore.ts`), Kind classification (pure, `classify.ts`), Migration Plan (+16 more)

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
Cohesion: 0.04
Nodes (46): Purpose, Requirement: Append-only events with never-reused ids, Requirement: Checkpoints save without changing status, Requirement: Crash safety under SIGKILL, Requirement: Event history indexes, Requirement: Event retention prune, Requirement: Expired leases are readable from the store, Requirement: Fenced leadership lease accessors (+38 more)

### Community 392 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Recipe import preview before importing, Requirement: Recipe plan diff then confirmed apply, Requirement: Recipes gallery and detail, Requirement: Roles and Recipes views are explicit, inert and accessible, Requirement: Roles designer in the UI, Requirement: Roles live preview (+23 more)

### Community 393 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, jsx, lib, module (+6 more)

### Community 394 - "frameLines"
Cohesion: 0.10
Nodes (18): Checks (R-I01 worker run), R-I01 TUI Mission Control — PTY evidence (2026-12-13), Results, Setup, Architect review (2026-12-11), Architectural deltas, Architectural seam, Data contracts (+10 more)

### Community 395 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 396 - "apartment-reference.ts"
Cohesion: 0.04
Nodes (41): RestoreApartmentExportInput, FixtureActor, Fixture, ALLOWED_ATTACHMENT_CONTENT_TYPES, ALLOWED_ATTACHMENT_EXTENSIONS, ALLOWED_TRANSITIONS, AllowedAttachmentContentType, ApartmentReferenceOptions (+33 more)

### Community 397 - "Tasks"
Cohesion: 0.22
Nodes (8): 0. Traceability (brief §8 EDU ids / AC ids → requirements), 1. Specification (this change), 2. Knowledge base store and retrieval (implementation, after the three siblings), 3. Spaced revision, locales and milestones (implementation), 4. Validation and handover, Tasks, Worker note (IMPL 5fda78c0, weakness derivation + cadence schedule 3.1), Workflow follow-up

### Community 398 - "apartment-simulations.ts"
Cohesion: 0.09
Nodes (35): cleanup(), apartmentFixtureActors(), APARTMENT_SIMULATION_IDS, ApartmentSimulationId, ApartmentSimulationOptions, ApartmentSimulationResult, ApartmentSimulationsSuiteResult, ApartmentSimulationStatus (+27 more)

### Community 399 - "ADDED Requirements"
Cohesion: 0.07
Nodes (28): ADDED Requirements, Requirement: Encrypted export and import move keys between machines, Requirement: Secrets are accepted only in POST bodies and never returned, Requirement: Secrets are stored through the operating system's own tools, or an encrypted fallback, Requirement: The CLI manages keys through the loopback API only, Requirement: Vault metadata is stored without the secret, Requirement: Vault mutations require local admission and a human principal, Requirement: Vault status reports the detected backend (+20 more)

### Community 400 - "M10-06 reconcile findings — idle worker, REVIEW claim, PR #97"
Cohesion: 0.05
Nodes (40): ADDED Requirements, Purpose, Requirement: Clean is dry-run by default and reference-aware, Requirement: CLI verbs are explicit and read-only verbs never mutate, Requirement: Five controller-owned lifecycle states, Requirement: Identical packs are shared once, by reference, Requirement: Install is staged, verified and atomic, Requirement: Local import is folder-based, JSON only and contained (+32 more)

### Community 401 - "Check accessibility"
Cohesion: 0.05
Nodes (32): Check accessibility, Common mistakes, Evidence, Recap, Steps, The idea, Add behaviour with JavaScript, Common mistakes (+24 more)

### Community 402 - "user.ts"
Cohesion: 0.09
Nodes (28): BUNDLED_TEMPLATES, BUNDLED_TEMPLATE_IDS, FilledTemplate, fillTemplate(), getTemplate(), isNonEmptyString(), isPlainObject(), listTemplates() (+20 more)

### Community 403 - "sqlite_gate.mjs"
Cohesion: 0.12
Nodes (14): a, a2, acquire, b, blocked, child, db, db2 (+6 more)

### Community 404 - "Proposal: M6-05 macOS and Windows sandbox backends and OS CI"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-05 macOS and Windows sandbox backends and OS CI, Traceability (+2 more)

### Community 405 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Count-only board states link to Tasks, Requirement: Dashboard with fixtures and live detection, Requirement: Live dashboard refresh and honest absence, Requirement: TokenEconomizer panel, Requirement: Vault mutations never echo a secret, Requirement: Vault page over the vault routes (+23 more)

### Community 406 - "T"
Cohesion: 0.06
Nodes (32): T, Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes (+24 more)

### Community 407 - "Requirement: Plugin approvals in the UI"
Cohesion: 0.12
Nodes (15): ADDED Requirements, REMOVED Requirements, Requirement: Full-network acknowledgement in the UI, Requirement: Plugin approvals deferred to M7-02, Requirement: Plugin approvals in the UI, Requirement: Plugin text rendered inert, Scenario: Acknowledged approval carries the flag, Scenario: Approve-only session sees plugins read-only (+7 more)

### Community 408 - "Design a narrow tool (MCP)"
Cohesion: 0.05
Nodes (31): Common mistakes, Design a narrow tool (MCP), Evidence, Recap, Steps, The idea, Common mistakes, Evidence (+23 more)

### Community 410 - "apartment-export.ts"
Cohesion: 0.12
Nodes (21): APARTMENT_EXPORT_KIND, APARTMENT_EXPORT_VERSION, ApartmentExportCounts, ApartmentExportEnvelope, ApartmentExportOutcome, ApartmentRestoreResult, asSnapshot(), checksumOf() (+13 more)

### Community 411 - "WorkspaceApp"
Cohesion: 0.11
Nodes (39): clockNow(), renderWorkspace(), same(), WorkspaceApp(), approveConfirm(), confirm(), dispatch(), goScreen() (+31 more)

### Community 413 - "run-browser-evidence.ts"
Cohesion: 0.07
Nodes (24): acquired, engine, evidence, here, isoA, isoAval, isoB, isoBval (+16 more)

### Community 414 - "keymap.ts"
Cohesion: 0.05
Nodes (49): installFnKeyFilter(), mouseOn(), chatRoutes(), orderedIds(), PONYTAIL_PROMPTS, unknownChatCommand(), tokens(), conflicted (+41 more)

### Community 415 - "Requirement: UI session bootstrap"
Cohesion: 0.12
Nodes (15): ADDED Requirements, client-api Specification, MODIFIED Requirements, Requirement: Contract version endpoint, Requirement: Project registry endpoints, Requirement: UI session bootstrap, Scenario: Bootstrap mint requires local admission, Scenario: Non-git path refused (+7 more)

### Community 416 - "Requirement: Persisted task attempt counter"
Cohesion: 0.15
Nodes (35): assertNoExecutables(), classifyPackFolder(), copyAdmittedTree(), PackAdmissionError, scanPackSecrets(), applyPackClean(), applyPackInstall(), applyPackRemove() (+27 more)

### Community 417 - "RemoteService"
Cohesion: 0.10
Nodes (13): Context, 0. Traceability (AM-01..AM-10 and QA ids → requirements), 1. Specification (this change), 3. Acceptance suite and simulations (implementation), 4. Validation and handover, Tasks, Workflow follow-up, apartmentGatingChapterGate() (+5 more)

### Community 418 - "MODIFIED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, client-api Specification, MODIFIED Requirements, Requirement: CLI bearer token, Requirement: Host must be DevWeft's loopback authority, Requirement: Local scope is local-only, Requirement: Origin must be DevWeft's own origin, Requirement: Remote session cookie admission (+11 more)

### Community 419 - "Requirement: Recipe apply requires a live plan and confirms overlay separately"
Cohesion: 0.05
Nodes (37): Purpose, recipes Specification, Requirement: Free claims in recipes are evidence-bound, Requirement: Recipe apply reads the current config file, Requirement: Recipe apply requires a live plan and confirms overlay separately, Requirement: Recipe overlay entries carry the attestation stamp, Requirement: Recipe plan is a pure dry run against this machine, Requirement: Recipes import and export without secrets (+29 more)

### Community 420 - "model.test.ts"
Cohesion: 0.02
Nodes (135): TUI (MANUAL §5), Design, §08 target vs gaps, Decisions, Design — TUI Mission Control (R-I01, MM-15), Inventory (before), Keys (before, actual), Layouts (before) (+127 more)

### Community 421 - "createTeamProjects"
Cohesion: 0.08
Nodes (33): copyChange(), copyHandover(), copyProject(), copyReview(), createJsonFileTeamStore(), flush(), createMemoryTeamStore(), key() (+25 more)

### Community 422 - "Release 0.3 runbook (owner)"
Cohesion: 0.29
Nodes (6): Common setup, Gate commands (run from the repository root), Publishing (owner only), Release 0.3 runbook (owner), Scenario 6 — a newly discovered skill is scanned, pinned, approved or quarantined; unsafe skills are never activated, Scenario 7 — browser fallback is capability-aware; targeted real tests produce evidence; unsupported tests are explicitly marked

### Community 423 - "Typecheck verify — serve.test.ts ExecutionHandle (2026-12-13)"
Cohesion: 0.11
Nodes (15): 3.9 Watchdog / lease (dev infrastructure + product leadership — do not conflate), F5 — CI: green now, with one honest scar and two coverage holes, 1. Environment, 2. Install — `npm ci`, 3. Typecheck — `npm run typecheck` (must NOT skip), 4. Serve tests — `node --test packages/devweft/src/cli/serve.test.ts`, 5. Verdict, Baseline (verified) (+7 more)

### Community 424 - "career-rehearsal.ts"
Cohesion: 0.07
Nodes (41): CHECKPOINT_FENCED_EVENT_KINDS, createVirtualCompany(), exportSimulatedRecord(), getRecordedEvents(), landEvent(), mapInstanceRefusal(), recordedEventIds(), replayRecorded() (+33 more)

### Community 425 - "Tasks: M9-07 load cap hysteresis; never starve dispatch (#89)"
Cohesion: 0.11
Nodes (21): adoptCapturedStyle(), applyDeclarations(), CspSafeStylePrototypes, DiagramTheme, MermaidModule, prepareDiagramSvg(), realmPrototypes(), relocateInlineStyles() (+13 more)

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

### Community 430 - "pack.ai-engineering/pack.json"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

### Community 431 - "Proposal"
Cohesion: 0.11
Nodes (33): ASSISTANCE_SET, createLearningKnowledgeEntries(), deleteEntry(), get(), indexRowsForEntry(), listForProject(), listRevisions(), revise() (+25 more)

### Community 432 - "createApartmentReferenceService"
Cohesion: 0.31
Nodes (20): createApartmentReferenceService(), addAttachment(), audit(), canReadComplaint(), committeeMonthSummary(), denyAccess(), getAttachment(), getComplaint() (+12 more)

### Community 433 - "ADDED Requirements"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Requirement: Accessible document structure, Requirement: Free-host instructions without publication, Requirement: Landing claims stay accurate and scoped, Requirement: Original brand assets ship with the site, Requirement: Private marketing package builds a static site, Scenario: Brand image alternative text, Scenario: Brand is visible without relying on navigation alone (+8 more)

### Community 434 - "landSkill"
Cohesion: 0.06
Nodes (52): Context, Decisions, Design: M3-03 skill intake core, Goals / Non-Goals, Migration Plan, Risks / Trade-offs, Scenario coverage, Out of scope (+44 more)

### Community 435 - "knowledge_gate.mjs"
Cohesion: 0.12
Nodes (10): A, B, dbA, dbB, lat, ADR-0025, n0, nNoop (+2 more)

### Community 436 - "Requirement: CI runs the gates on every change"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: CI runs the gates on every change, Requirement: Typecheck runs without breaking install-free tests, Scenario: A pull request runs the required gates, Scenario: A secret in the delta fails the secret scan without printing it, Scenario: Spec validation uses the pinned OpenSpec version, Scenario: Tests still run with no installed packages, Scenario: Typecheck is reported while the baseline is non-zero (+2 more)

### Community 437 - "web/vite.config.ts"
Cohesion: 0.11
Nodes (16): shim, devDependencies, @types/react@19.3.1, @types/react-dom@19.3.0, typescript@5.9.3, vite@8.4.2, @vitejs/plugin-react@6.3.1, typescript (+8 more)

### Community 438 - "2026-12-10-m3-08-release-0-3-wiring/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 439 - "webui-functional-audit-2026-12-14/audit.mjs"
Cohesion: 0.08
Nodes (31): AREA_TABS, auditView(), clickByIndex(), closeOverlays(), CONFIRMISH, contrastScan(), DESTRUCTIVE, dismissDialog() (+23 more)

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

### Community 448 - "pack.data-sql/pack.json"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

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

### Community 458 - "router/types.ts"
Cohesion: 0.06
Nodes (37): classifyUpstream(), expectOutcome(), CandidateState, HealthTracker, c(), clockAt(), clamp01(), contextPart() (+29 more)

### Community 459 - "ADDED Requirements"
Cohesion: 0.07
Nodes (28): ADDED Requirements, MODIFIED Requirements, Requirement: Accessibility baseline, Requirement: Command palette, Requirement: Dashboard with fixtures and live detection, Requirement: Design-token system with checked contrast, Requirement: Motion respects reduced-motion, Requirement: Premium shell chrome (+20 more)

### Community 460 - "checkpoint-race-e2e.test.ts"
Cohesion: 0.18
Nodes (18): bootstrap(), cli(), Ev, events(), MAIN, nextReset(), parseJsonLines(), planTask() (+10 more)

### Community 461 - "2026-12-10-m1-02-ci-typecheck/proposal.md"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Traceability, What Changes, Why

### Community 462 - "TuiTaskCommands"
Cohesion: 0.07
Nodes (14): Context, Decisions, Design: TUI task lifecycle keys (R-N08), Goals / Non-goals, Migration plan, Open questions, Risks / trade-offs, 2. Model: key mapping, strip and help (+6 more)

### Community 463 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Exhausted tasks are escalated for review, Requirement: Stalled workers are stopped and retried within the budget, Requirement: Supervision view is read-only, Scenario: Active worker is left alone, Scenario: Repeated crashes escalate once, Scenario: Silent worker is stopped, Scenario: View lists a stalled attempt

### Community 464 - "playgrounds.ts"
Cohesion: 0.03
Nodes (93): AcceptedPlaygroundFrameMessage, acceptPlaygroundFrameMessage(), ACTION_FIELDS, ACTION_SET, applyAcceptedPlaygroundMessage(), BASE_FIELDS, browserOutputFromAcceptedMessage(), byteLength() (+85 more)

### Community 465 - "ADDED Requirements"
Cohesion: 0.11
Nodes (18): ADDED Requirements, MODIFIED Requirements, Requirement: Integrated tasks show the merge step, Requirement: Requirements chat uses connected providers, Requirement: Run settings editable on the web, Requirement: Vault page over the vault routes, Requirement: Vault unlock from the Keys page, Requirement: Web-first empty states (+10 more)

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
Cohesion: 0.08
Nodes (24): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard with fixtures and live detection, Requirement: Design-token system with checked contrast, Requirement: Grouped navigation keeps every route reachable, Requirement: One persistent needs-attention entry, Requirement: Providers and Setup share the control-center components, Requirement: Responsive shell with bottom bar (+16 more)

### Community 470 - "Requirement: Quota view shows only known quota with its source"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Quota view shows only known quota with its source, Scenario: Limit-paused account shows its reset, Scenario: No reader means unknown, not a guess, Scenario: Quota view is read-only, Scenario: Reader figure is shown with source and time

### Community 471 - "Decisions"
Cohesion: 0.14
Nodes (13): Architect review (2026-12-10), Context, D1. TypeScript 7.0.2 exact, plus `@types/node` 24.19.4, D2. `typecheck` is a thin, install-tolerant script — and not part of `check`, D3. Baseline recorded, not fixed, D4. CI shape (`.github/workflows/ci.yml`), D5. Secret scan (`scripts/secret-scan.ts`, zero dependencies), D6. Licence gate wiring and deferral (+5 more)

### Community 472 - "pack.local-projects/pack.json"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

### Community 473 - "frameRows"
Cohesion: 0.04
Nodes (81): EXERCISE, ADR-0020, learnChat(), loadLearnContent(), readLearnChapter(), runLearnVerb(), sendLearnChapterVerb(), switchLearnMission() (+73 more)

### Community 474 - "ADDED Requirements"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Requirement: Code, long values and tables never widen the page, Requirement: Event payloads render as readable details, Requirement: One tab style across the web UI, Requirement: Setup renders in the app shell with working step navigation, Requirement: Task activity is a filterable, coloured timeline, Requirement: Task overview presents a status banner and a structured contract, Scenario: A failed transition stands out (+8 more)

### Community 475 - "3. Data"
Cohesion: 0.50
Nodes (4): 3. Data, Data folder layout (roots: [ADR-032](../decisions/ADR-032-DATA-ROOTS.md)), Main store (one SQLite file, every project-scoped row carries `project_id`), Separate files

### Community 476 - "workspace/app.ts"
Cohesion: 0.06
Nodes (63): POLL, PROMPT_ARGS, ADR-0020, WorkspaceProps, WorkspaceClient, diffAnchors(), DiffLine, diffSummaryLines() (+55 more)

### Community 477 - "workspace/client.ts"
Cohesion: 0.09
Nodes (20): call(), createWorkspaceClient(), paged(), draftSourceText(), isUnavailable(), lineCount(), notNull(), num() (+12 more)

### Community 478 - "PageResult"
Cohesion: 0.17
Nodes (10): Live Defects Found, Not yet tested in this audit, What worked live on Windows, Windows live UX & runtime audit — 2026-12-21, Out of scope, Owner approval required, Problem, Proposal: webui-live-bugfixes-and-dev-proxy (+2 more)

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

### Community 483 - "src/companions.ts"
Cohesion: 0.06
Nodes (57): COMPANION_MCP_NOTE, COMPANION_NAMES, companionCapabilities(), CompanionCatalogueRow, companionCostLine(), CompanionDetectionView, companionEvidenceText(), CompanionEvidenceView (+49 more)

### Community 484 - "ADDED Requirements"
Cohesion: 0.04
Nodes (45): ADDED Requirements, Requirement: Acceptance suite AM-01..AM-10 runs deterministically, Requirement: Backup and restore are proven, not copied, Requirement: Changed criteria re-verify their evidence, Requirement: Complaint lifecycle has explicit transitions, Requirement: Deadlines stay separate from status, Requirement: Every change leaves an audit record, Requirement: Fault simulations run only in disposable fixtures (+37 more)

### Community 485 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 486 - "agentplugins/index.ts"
Cohesion: 0.05
Nodes (65): 3. Concurrent `te status` report (`agentplugins/report.ts`), CLONE_DIR, EGM_CLONE_DIR, fakeFs(), human, ok(), run(), scriptedRunner() (+57 more)

### Community 487 - "Proposal: M1-15 TypeScript typecheck to zero"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M1-15 TypeScript typecheck to zero (+3 more)

### Community 488 - "Proposal: M6-03 third-party transparency completion"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: M6-03 third-party transparency completion (+3 more)

### Community 489 - "Requirement: maxWorkers caps parallel workers"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: maxWorkers caps parallel workers, Scenario: Default cap, Scenario: Repository file cannot raise the cap

### Community 490 - "specsync/index.ts"
Cohesion: 0.09
Nodes (53): The new module: packages/devweft/src/specsync/, 2. specsync module (shared by API, TUI, CLI — UF-14), acquireLock(), allocateSpecItemId(), appendTaskLine(), appendTaskLineAndCommit(), applyHandTicks(), CHANGE_NAME_RE (+45 more)

### Community 491 - "eligible.test.ts"
Cohesion: 0.04
Nodes (45): ADDED Requirements, Pack Manifest and Compatibility, Purpose, Requirement: Author facts are separated from host-measured metadata, Requirement: Dependencies resolve to one pinned version per id, or fail reported, Requirement: Every pack ships a validated JSON envelope, Requirement: Oversized or hostile manifests fail safely within bounds, Requirement: Pack kinds are a closed, versioned enum (+37 more)

### Community 492 - "Proposal: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04b specialist tools on the per-attempt MCP server, Traceability, What Changes, Why

### Community 493 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.29
Nodes (6): ADDED Requirements, repository-build Specification, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Scenario: CI smoke-tests the SEA and uploads nothing, Scenario: SEA builds and its smoke test passes, Scenario: Unsupported platform falls back to npm

### Community 494 - "Proposal"
Cohesion: 0.04
Nodes (45): pack-manifest Specification, Purpose, Requirement: Author facts are separated from host-measured metadata, Requirement: Dependencies resolve to one pinned version per id, or fail reported, Requirement: Every pack ships a validated JSON envelope, Requirement: Oversized or hostile manifests fail safely within bounds, Requirement: Pack kinds are a closed, versioned enum, Requirement: Permissions are requested, never granted by the pack (+37 more)

### Community 495 - "DevWeft — Brand & Experience Design System"
Cohesion: 0.08
Nodes (25): 01. Brand strategy, 02. Logo and brand assets, 03. Color architecture, 04. Typography, layout and component system, 05. Website — narrative and motion, 06. Web UI — the control center, 07. Graphs, charts and AI conversations, 08. Terminal UI — DevWeft Mission Control (+17 more)

### Community 496 - "Design: M6-04 learning support (student preset)"
Cohesion: 0.11
Nodes (18): Architect review (2026-12-10), CI job `sandbox-os`, Context, Decisions, Design: M6-05 macOS and Windows sandbox backends and OS CI, Doctor lines (sandbox lines only), Goals / Non-Goals, macOS L0 (+10 more)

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

### Community 501 - "api/router.ts"
Cohesion: 0.05
Nodes (33): bad(), createRouterApi(), endpoint(), needId(), patchSource(), setOrder(), sources(), forbidden() (+25 more)

### Community 502 - "tui.ts"
Cohesion: 0.07
Nodes (26): createJsonFilePresetPersistence(), readAll(), createLearningPresets(), createMemoryPresetPersistence(), DEFAULT_ASSISTANCE, isAssistanceLevel(), isPreset(), LEARNING_ASSISTANCE_LEVELS (+18 more)

### Community 503 - "render-tui-replay.py"
Cohesion: 0.11
Nodes (22): render(), add(), base_files(), base_overview(), base_shell(), caption(), cell(), chrome() (+14 more)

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

### Community 510 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: Demo content is fake and self-contained, Requirement: Deterministic offline demo-home seeding, Requirement: Refusal protects non-empty and live homes, Requirement: Seeded live work survives serve reconciliation, Requirement: Seeding writes only through public paths, Scenario: A seed run populates a fresh home, Scenario: Knowledge entries come from the real index (+7 more)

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

### Community 518 - "pack.security-foundations/pack.json"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

### Community 519 - "pack.testing-release/pack.json"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

### Community 520 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 521 - "Requirement: Overview metrics come only from real counts"
Cohesion: 0.09
Nodes (21): ADDED Requirements, MODIFIED Requirements, Requirement: Agent progress board, Requirement: Overview follows the brand guide layout, Requirement: Overview matches the brand-guide mock, Requirement: Overview metrics come only from real counts, Scenario: A live session waits for input, Scenario: A worker is running (+13 more)

### Community 522 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 523 - "release.test.ts"
Cohesion: 0.11
Nodes (16): Checks, Implementation, NOTICE carrying (ADR-030; ADR-019), checkRelease(), checksums(), compare(), LicenceException, loadExceptions() (+8 more)

### Community 524 - "candidates.ts"
Cohesion: 0.07
Nodes (42): Port and module, Evidence boundary, Gateway, Settled implementation decisions (M2-02), Validation, BuildCandidatesResult, CandidateBuildEvent, GATEWAY_PROVIDER_NAME (+34 more)

### Community 525 - "plan_notifications"
Cohesion: 0.05
Nodes (42): 1. Existing watchdog, 2. Review and records, Evidence (2026-12-12, baseline 568e91c), Review corrections (2026-12-12, independent review of the first pass), Context, D1 — Refresh the tracked set every pass, before assessment, D2 — Findings are synthesised in `assess()` from durable state, D3 — Never post to the blocked pane (+34 more)

### Community 526 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.10
Nodes (19): Purpose, Requirement: A blocked role chain emits one no-eligible-candidate event naming the role, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, Requirements, roles Specification, Scenario: Blocked coder chain emits once, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling (+11 more)

### Community 527 - "workspace/store.ts"
Cohesion: 0.07
Nodes (53): Binding, footerBindings(), footerKey(), SCREEN_BADGE, AgentsGeo, agentsGeo(), body(), CenterGeo (+45 more)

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

### Community 532 - "architect/index.ts"
Cohesion: 0.17
Nodes (26): 3. Architecture tiers (`src/architect/tiers.ts`), ArchitectChoice, ArchitectureInput, ArchitecturePlan, pauseUntil(), tierStatus(), sameProvider(), statusFor() (+18 more)

### Community 533 - "Requirement: Task views over the existing contract"
Cohesion: 0.40
Nodes (5): Requirement: Task views over the existing contract, Scenario: Linked task shows its change link, Scenario: Standalone task shows a clearly visible warning, Scenario: Task detail shows status and events, Scenario: Task list renders endpoint data

### Community 534 - "Requirement: Plugin install requires consent and a human principal"
Cohesion: 0.10
Nodes (20): ADDED Requirements, agent-plugins Specification, Purpose, Requirement: Agent plugin catalogue lists exact install effects, Requirement: Plugin install requires consent and a human principal, Requirement: Sandbox binds TokenEconomizer paths only when present, Requirement: TokenEconomizer report reads the plugin's own measurements, Scenario: A failing install step stops and reports (+12 more)

### Community 535 - "Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases"
Cohesion: 0.13
Nodes (14): Context, D1. Migration 2 adds only `ui_sessions`; reviews needs no schema change (ADR-017), D2. Review queue: one row per completion, verdict stamped on the same row (DW-009), D5. Checkpointed release reads task status, not memory (M1-06 D6 note), D7. No other port changes (ADR-017, ADR-023), Decisions, Deferred to later tasks, Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases (+6 more)

### Community 536 - "inspect.ts"
Cohesion: 0.07
Nodes (36): builtinFinding(), collectEntries(), walk(), detectLicence(), digestEntries(), EntryKind, findRootEntry(), inspectSkill() (+28 more)

### Community 537 - "Requirements"
Cohesion: 0.08
Nodes (24): Purpose, Requirement: Bundled task template catalogue, Requirement: Read API for task templates, Requirement: Template fill into draft fields, Requirement: Template writes need local scope and leave an audit trail (DW-021, DW-022; ADR-018), Requirement: The CLI and web UI manage the owner's templates (DW-009, DW-021; ADR-019, ADR-020), Requirement: The owner can keep their own task templates (DW-009, DW-021, DW-024; ADR-018), Requirements (+16 more)

### Community 538 - "Findings (ranked)"
Cohesion: 0.05
Nodes (36): 1. Tool and skill setup, 2. Verification gates, 3. Main test run (`npm run check`) — partial and blocked, 4. Focused reruns and isolated failures, 5. Source, docs and spec observations, 6. Limits and unverified items, Production-Readiness Review — Evidence, Findings fixed (+28 more)

### Community 539 - "Design: M6-03 third-party transparency completion"
Cohesion: 0.15
Nodes (12): Allowlist and undetectable licences (ADR-028), Architect review (2026-12-10), Context, Decisions, Design: M6-03 third-party transparency completion, Licence view, Open questions, Owner exceptions (`docs/licensing/EXCEPTIONS.json`) (+4 more)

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
Nodes (14): Licence exceptions (ADR-028), Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why, 1. Gate (+6 more)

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

### Community 550 - "recipe.ts"
Cohesion: 0.07
Nodes (29): EXIT_FAILURE, OverlayListResponse, OverlayRowView, RecipeApiClient, RecipeApplyResponse, RecipeCommandOptions, RecipeImportResponse, RecipeListResponse (+21 more)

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
Cohesion: 0.07
Nodes (42): 6. Close, Context, D1. The claim lives in the existing in-scope text, D2. The claim is advisory and one-sided, D3. The guard reads live rows, D4. One event per wait, with the holder, D5. A question and a limit are different states, D6. The architect plans; the controller launches and stops (+34 more)

### Community 556 - "Requirement: CI gates marketing package test and production build"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: CI gates marketing package test and production build, Requirement: Social preview metadata matches accurate landing claims, Scenario: CI does not publish the marketing site, Scenario: Open Graph title and description are present, Scenario: Social tags stay aligned with the page description, Scenario: Twitter Card tags are present without external scripts, Scenario: Website production build runs in CI (+2 more)

### Community 557 - "pack.web-foundations/pack.json"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

### Community 558 - "Decisions"
Cohesion: 0.05
Nodes (38): ADDED Requirements, Purpose, Requirement: Apartment-plan seed entries carry sources and review dates, never invented limits, Requirement: Cost estimates show assumptions and confidence, distinct from billing, Requirement: Every resource has exactly one cost class; trials and unknown prices are never free, Requirement: External creation or publication needs explicit approval, Requirement: Manual and local alternatives are always shown; exhaustion pauses only affected work, Requirement: Preflight blocks DevWeft-initiated provisioning or use under uncertainty (+30 more)

### Community 559 - "ADDED Requirements"
Cohesion: 0.05
Nodes (38): free-resource-catalogue Specification, Purpose, Requirement: Apartment-plan seed entries carry sources and review dates, never invented limits, Requirement: Cost estimates show assumptions and confidence, distinct from billing, Requirement: Every resource has exactly one cost class; trials and unknown prices are never free, Requirement: External creation or publication needs explicit approval, Requirement: Manual and local alternatives are always shown; exhaustion pauses only affected work, Requirement: Preflight blocks DevWeft-initiated provisioning or use under uncertainty (+30 more)

### Community 560 - "Requirement: Preview resolves each role through eligibility plus role rules"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: A blocked role chain emits one no-eligible-candidate event naming the role, Requirement: Preview resolves each role through eligibility plus role rules, Requirement: Roles configuration assigns each role a chain and rules, Scenario: Blocked coder chain emits once, Scenario: Budget-ceiling rule excludes priced candidates above the ceiling, Scenario: Changed chain reasons emit a fresh event, Scenario: Default config reproduces today's behaviour (+7 more)

### Community 561 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, provider-catalogue Specification, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Missing catalogue CLI failure explains how to obtain one, Scenario: Refresh failure keeps serving the previous snapshot

### Community 562 - "Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox)"
Cohesion: 0.05
Nodes (37): ADDED Requirements, MODIFIED Requirements, Requirement: Archived changes keep their links, Requirement: Checkbox follows the task's completed states, Requirement: Conflict rules — git for text, store for status, Requirement: Duplicate-safe specItemId reuse, Requirement: Every task belongs to a change; standalone is warned, Requirement: Manual creation appends to tasks.md or creates the change (+29 more)

### Community 563 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Bundled task template catalogue, Requirement: Read API for task templates, Requirement: Template fill into draft fields, Scenario: Admitted read lists templates, Scenario: Catalogue lists the four starter templates, Scenario: CLI override wins over scaffold, Scenario: Fill then create writes one draft (+2 more)

### Community 564 - "test/api.test.ts"
Cohesion: 0.40
Nodes (5): stubFetch(), StubResponse, ADR-0019, ADR-0041, withFetch()

### Community 565 - "ADDED Requirements"
Cohesion: 0.10
Nodes (8): _apply_dispatch_decision(), _dispatch_continue_prompt(), _dispatch_worker_prompt(), extract_footer_model_label(), _is_transient_footer_label(), verify_worker_model(), DispatchExecutor, DispatchModelVerify

### Community 566 - "2026-12-12-m12-web-project-registration/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

### Community 567 - "Requirement: Project registry rows are stored"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Project registry rows are stored, Scenario: Duplicate project id is refused, Scenario: Project row is added and read back, Scenario: Removed project is gone, store Specification

### Community 568 - "Design: M1-07 Loopback API module"
Cohesion: 0.11
Nodes (17): Context, D1. One admission gate before every route (ADR-018), D2. Token file: create-if-absent, 0600, constant-time compare (ADR-018), D3. UI sessions hashed in the store (ADR-018), D4. Routes (task-lifecycle + client-api table), D5. SSE: durable id resume, flushed headers, redacted payloads (ADR-017, ADR-018, ADR-033), D6. Error envelope everywhere (ADR-018), D7. Loopback-only bind (ADR-018, ADR-027 local mode) (+9 more)

### Community 569 - "DataRoots"
Cohesion: 0.02
Nodes (120): 4. CLI command (cli), D10. CLI (`devweft onboard`), Tasks: M5-03 terminal interface, D5. API and CLI, AgentListRecord, AGENTS_USAGE, AgentsApiClient, AgentsCommandOptions (+112 more)

### Community 570 - "skill-registry-view.ts"
Cohesion: 0.08
Nodes (31): Progress notes (R-Q01d slice, worker impl-pack-resolver-lock), canonicalLock(), CatalogOutcome, clampBound(), detectCycles(), visit(), digestLength(), exportPackLock() (+23 more)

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
Nodes (33): 2026-12-10 — core rule, failover live, waves 4–5 integrated, 2026-12-10 — wave 8 and the end-to-end test, 2026-12-11 — Codex takes epoch 6, 2026-12-11 — Continuous mandate + skill enforcement (epoch 5), 2026-12-11 — epoch 4 review claim, 2026-12-11 — M10-02/03/04 integrated (epoch 5), 2026-12-11 — M10-05 integrated (epoch 5), 2026-12-11 — M11-02 a11y merged (#99) (+25 more)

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

### Community 583 - "tui.test.ts"
Cohesion: 0.05
Nodes (35): createRefreshCoalescer(), eventProjectId(), formatPlainLine(), listProjectIds(), loadAllProjectTasks(), loadProjectTasks(), loadProjectTasksPage(), parseIdeationMessages() (+27 more)

### Community 584 - "ADDED Requirements"
Cohesion: 0.11
Nodes (17): ADDED Requirements, egm-review Specification, Purpose, Requirement: Consolidated report counts are parsed tolerantly, Requirement: EGM review runs headless in a fresh folder through the sandbox, Requirement: Review lifecycle is visible through events and status surfaces, Requirement: Review triggering is human-gated or role-configured, blockers hold for acknowledgement, Scenario: Blockers hold the task until resume (+9 more)

### Community 585 - "Requirements"
Cohesion: 0.11
Nodes (17): egm-review Specification, Purpose, Requirement: Consolidated report counts are parsed tolerantly, Requirement: EGM review runs headless in a fresh folder through the sandbox, Requirement: Review lifecycle is visible through events and status surfaces, Requirement: Review triggering is human-gated or role-configured, blockers hold for acknowledgement, Requirements, Scenario: Blockers hold the task until resume (+9 more)

### Community 586 - "Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only, Scenario: Agent installed under home starts at L1, Scenario: Agent writable set is the declared folders only, Scenario: L2 never exposes agent folders

### Community 587 - "ADDED Requirements"
Cohesion: 0.15
Nodes (12): ADDED Requirements, Requirement: Buttons use one button family, Requirement: Every page uses one page-title style, Requirement: Page headers follow one structure, Requirement: Sections share the Settings card language, Requirement: Task conversation has room to read, Scenario: A long conversation scrolls inside its card, Scenario: Agents sections are cards (+4 more)

### Community 588 - "Requirement: Ordered architect recovery and safe automatic handback"
Cohesion: 0.09
Nodes (21): ADDED Requirements, MODIFIED Requirements, Requirement: No probe before reset, Requirement: Ordered architect recovery and safe automatic handback, Requirement: Strict quota-evidence architect identity, Scenario: Activation is undelivered, Scenario: All architects were unavailable, Scenario: Claude recovers while a backup holds leadership (+13 more)

### Community 589 - "Part A: Zoom Out (egm-zoom-out)"
Cohesion: 0.12
Nodes (16): IC-F1. Major: a writable state bind exposes a binary that runs on the host, IC-F2. Major: sealed L2 silently disables TE, IC-F3. Major: a non-atomic install can leave TE running without propose-only, IC-F4. Nit: on failure the report disappears and looks like "not installed", Part A: Zoom Out (egm-zoom-out), Part B: Inventive Catalyst (egm-inventive-catalyst, Mode: REVIEW), Stage 5: Initial Zoom Out Review, ZO-F1. Major: the design cannot be judged on its own text (+8 more)

### Community 590 - "listing/index.ts"
Cohesion: 0.11
Nodes (22): ADR references, Approach, Design, Platform differences, Requirement: Windows discovery resolves runnable shims without DEP0190 (DW-002; ADR-023), Scenario: OpenCode listing emits no DEP0190 warning, Requirement: Live listing comes from the runner and the gateway, Scenario: Listing source failure lists nothing (+14 more)

### Community 591 - "outbound-probe.ts"
Cohesion: 0.07
Nodes (23): RFC-6890, 8. Platform notes, BLOCKED, blockedClass(), customModelEntries(), CustomModelEvidence, DnsResolveFn, ipv6Groups() (+15 more)

### Community 592 - "Requirement: Plugin approvals in the UI"
Cohesion: 0.33
Nodes (6): Requirement: Plugin approvals in the UI, Scenario: Approve-only session sees plugins read-only, Scenario: Plugin detail shows declared capabilities and findings, Scenario: Rapid repeated confirmation sends one request, Scenario: Scoped plugin approval confirms before mutating, Scenario: Unscoped plugin approval sends nothing

### Community 593 - "Coverage table"
Cohesion: 0.07
Nodes (29): A. Installation and lifecycle, B. Providers, accounts and keys, C. Projects, Coverage table, D. Tasks and specs, DevWeft acceptance scenario coverage map, E. Workers and parallelism, F. Architect, leadership, failover and quota continuation (+21 more)

### Community 594 - "parseGlobal"
Cohesion: 0.09
Nodes (20): Alternatives considered, Context, Decisions, Design: packaged-install CLI bare `help` / `--version` forms, Platforms, Risks, Capabilities, Impact (+12 more)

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
Cohesion: 0.22
Nodes (10): allConsole, allFailed, allPageErrors, mint(), newAppPage(), rec(), redact(), results (+2 more)

### Community 605 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, What Changes (+1 more)

### Community 606 - "Requirement: Ordered architect recovery and safe automatic handback"
Cohesion: 0.10
Nodes (20): ADDED Requirements, MODIFIED Requirements, Requirement: Correlated probe acknowledgement, Requirement: Durable quota-reset deadline, Requirement: Ordered architect recovery and safe automatic handback, Scenario: Activation is undelivered, Scenario: All architects were unavailable, Scenario: Claude recovers while a backup holds leadership (+12 more)

### Community 607 - "workspace/render.ts"
Cohesion: 0.05
Nodes (99): colour(), NAMES, parseAnsiLines(), Styled, ASCII, ASCII_FOLD, Borders, Canvas (+91 more)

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
Cohesion: 0.06
Nodes (32): 1. Project identity and authority, 2026-12-18 — sandbox verification, Web packs panel, website sync, 2026-12-19 — learning-path-catalogue implemented, 2026-12-19 — pack-trust-boundaries 5.2/8.x, 2026-12-19 — parallel worker guard, 2026-12-19 — profile plan summary + apply error handling, 2026-12-19 — real-PTY TUI Learn check + regression test, 2026-12-21 — CLI test for `architect status` (+24 more)

### Community 613 - "Installed-SEA acceptance rerun (R-L02) — human-style E2E on the reinstalled review build"
Cohesion: 0.06
Nodes (27): Architect review note (2026-12-13), Artifacts, Explicit verdicts (acceptance questions), Installed-SEA acceptance rerun (R-L02) — human-style E2E on the reinstalled review build, Observations (not defects), Reproduce (summary), Stop state, TUI cursor regression — detail (T2) (+19 more)

### Community 614 - "mcp-exercise.ts"
Cohesion: 0.07
Nodes (31): admitExercisePackBody(), createMcpExercise(), record(), refused(), EXERCISE_TOOL_SET, exerciseGrantFor(), ExercisePackAdmission, ExercisePackRefusalReason (+23 more)

### Community 615 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Audit, 2. Fixes, 3. Validation, Tasks, Workflow follow-up

### Community 616 - "MODIFIED Requirements"
Cohesion: 0.07
Nodes (27): MODIFIED Requirements, Requirement: Agents page shows worker state history, Requirement: Design-token system with checked contrast, Requirement: Focus is retained across dialogs and view switches, Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028), Requirement: Responsive shell with bottom bar, Requirement: Stale GETs are aborted and de-duplicated, Scenario: Bottom-bar padding clears the bar edge at 390 px (+19 more)

### Community 617 - "Decisions"
Cohesion: 0.20
Nodes (9): 1. Pinned EGM clone mirrors the TE pin (`agentplugins/install.ts`), 2. Look-alike-safe detection (`discovery/detect.ts`, D-N3), 7. Events and surfaces, 8. Tests (install-free), Context and constraints, Decisions, Design: M10-02 EGM review step (ADR-042, ADR-036; GitHub #93), Platform notes (+1 more)

### Community 618 - "controller/classify.ts"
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
Cohesion: 0.18
Nodes (4): free_port(), main(), post(), Upstream

### Community 623 - "Decisions"
Cohesion: 0.25
Nodes (7): Architect review (2026-12-10), Decisions, Design: M8-02 Windows owner-only ACL for data roots, Goals / Non-Goals, Platform differences, Read-back check — checkOwnerOnlyDir, Risks / Trade-offs

### Community 624 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Skip link to main content, Requirement: TokenEconomizer empty state opens Setup Agent plugins, Scenario: Empty-state control opens the plugins step, Scenario: Skip link targets main

### Community 625 - "Requirement: Licence detection and unknown licence"
Cohesion: 0.67
Nodes (3): Requirement: Licence detection and unknown licence, Scenario: Known licence is recorded, Scenario: Unknown licence goes to human review

### Community 626 - "Requirement: Owner adds a skill through the controller"
Cohesion: 0.67
Nodes (3): Requirement: Owner adds a skill through the controller, Scenario: Non-human principal cannot add a skill, Scenario: Owner adds a local skill folder

### Community 627 - "seam.ts"
Cohesion: 0.12
Nodes (16): SeamOutcome, ConversationDraft, DraftTask, draftTasksFromText(), IdeationConfig, IdeationDeps, IdeationTurn, OpenSpecValidationResult (+8 more)

### Community 628 - "Proposal"
Cohesion: 0.11
Nodes (18): demo-workspace Specification, Purpose, Requirement: Demo content is fake and self-contained, Requirement: Demo tasks have one real branch and checkout, Requirement: Deterministic offline demo-home seeding, Requirement: Refusal protects non-empty and live homes, Requirement: Seeded live work survives serve reconciliation, Requirement: Seeding writes only through public paths (+10 more)

### Community 629 - "devweft_lease_git.py"
Cohesion: 0.14
Nodes (12): check_branch(), check_dir(), check_message(), clean_env(), current_branch(), git(), lease_ok(), main() (+4 more)

### Community 630 - "EGM + TokenEconomizer compatibility probe (2026-12-11)"
Cohesion: 0.22
Nodes (8): Compatibility verdict, Disable mechanisms checked, EGM has no hooks (confirmed), EGM + TokenEconomizer compatibility probe (2026-12-11), Enable recommendation summary, Hook overlap analysis (event names only), TokenEconomizer install state (confirmed), Why they appear disabled in Unified CLI (`grok inspect`)

### Community 631 - "model.ts"
Cohesion: 0.03
Nodes (195): Lint error breakdown (`npm run lint`, 50 problems), D-10. Palette/filter/steer text sanitisation — checked, clean, 1. Model: lifecycle matrix and confirmation state, Context, Goals / Non-Goals, Key handling (`app.ts`), Open Questions, Tests (+187 more)

### Community 632 - "Design"
Cohesion: 0.10
Nodes (14): Check results after the fixes, MAIN, REPO_ROOT, RunResult, seedTestProject(), ServeFixture, startServe(), statusIo() (+6 more)

### Community 633 - "App E2E — installed SEA as a new user (2026-12-13)"
Cohesion: 0.18
Nodes (10): App E2E — installed SEA as a new user (2026-12-13), Artifacts, Confirmed product defects (OpenSpec drafts opened, not archived), D1 — Tasks view crashes with a raw 400 when no project is selected, D2 — About/licences unusable in the packaged SEA (501 + CLI exit 1), D3 — `task status --project <id>` is a usage error (minor CLI papercut), D4 — Non-TTY `tui` never exits (minor), Notes / non-defects observed (+2 more)

### Community 634 - "Tasks: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)"
Cohesion: 0.20
Nodes (9): 1. Specification, 2. Discovery module (failing-first), 3. Connection test (failing-first), 4. Config discovery ports, 5. API routes and dashboard, 6. CLI: setup detect, providers test, help fix, 7. Gates, 9. Correction 2 (architect review) (+1 more)

### Community 636 - "run-provider-badcred.mjs"
Cohesion: 0.19
Nodes (17): api(), check(), cleanEnv(), cli(), containsSecret(), failures, here, main() (+9 more)

### Community 637 - "ADDED Requirements"
Cohesion: 0.11
Nodes (17): ADDED Requirements, Requirement: A tampered .git pointer fails closed before host git runs, Requirement: .git validation never follows symlinks, Requirement: Host git on agent checkouts ignores external diff drivers, Requirement: Host git on agent checkouts ignores host git configuration, Requirement: Host git on agent checkouts neutralizes agent programs, Requirement: The trusted project repository keeps its own configuration, Scenario: External diff script is bypassed, diff still produced (+9 more)

### Community 638 - "Requirement: Agent plugin setup subcommands"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli Specification, Requirement: Agent plugin setup subcommands, Requirement: Status shows TokenEconomizer measurements when present, Scenario: Confirmed install prints the commands run, Scenario: Install asks before it dials, Scenario: Plugin subcommands with no controller are unreachable, Scenario: Plugins list renders the catalogue (+2 more)

### Community 639 - "leadership-handback-e2e.test.ts"
Cohesion: 0.11
Nodes (23): D2. Hand-written validator over a declared key inventory (ADR-031), accountStatus(), configureLeadership(), Env, Ev, Home, Journey, JourneyOptions (+15 more)

### Community 640 - "Requirement: Status shows TokenEconomizer measurements when present"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli Specification, MODIFIED Requirements, Requirement: Status shows TokenEconomizer measurements when present, Requirement: Task egm-review subcommand runs through the loopback API, Scenario: EGM review prints the outcome, Scenario: EGM review subcommand with no controller is unreachable, Scenario: Status and task detail show the latest EGM review (+2 more)

### Community 641 - "Tasks: M10-02 EGM review step for the reviewer role (GitHub #93)"
Cohesion: 0.17
Nodes (11): 10. Correction 1: startup reconciliation of interrupted automatic review holds (wave 10), 1. Specification, 2. Pinned EGM clone and install (failing-first), 3. Look-alike-safe detection (failing-first), 4. Concurrent TE report (failing-first), 5. Reviewer role rule (failing-first), 6. EGM review runner (failing-first), 7. API + serve wiring: command, trigger, events, surfaces (failing-first) (+3 more)

### Community 642 - "LeadershipLease"
Cohesion: 0.24
Nodes (4): _backup_spawn_tool(), gemini_available(), FailoverOrderFour, SpawnTool

### Community 643 - "Requirement: New task flow with templates"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: New task dialog accessibility, Requirement: New task flow with templates, Scenario: Create refusal keeps the draft edits, Scenario: Escape closes without creating, Scenario: Successful create closes and lists the draft, Scenario: Template pick pre-fills the form

### Community 644 - "ADDED Requirements"
Cohesion: 0.06
Nodes (32): ADDED Requirements, Requirement: A learning instance pins its pack and survives lifecycle events, Requirement: Assistance levels govern guidance, never permissions, Requirement: Independent mode disables in-app generative assistance honestly, Requirement: Instance lifecycle derives from primitive evidence, Requirement: Locales map onto stable ids without resetting progress, Requirement: Mentor and personas advise; only the controller acts, Requirement: Only host-reviewed validators and actions execute (+24 more)

### Community 645 - "3. Findings (severity-ranked)"
Cohesion: 0.13
Nodes (15): 1. Method and sources, 2. Installed prefix — factual state (2026-12-13, sudo-less inspection), 3. Findings (severity-ranked), 4. Trust-boundary map (summary), 5. Remediation roadmap (mapped to MASTER / OWNER-ACTIONS), 6. Gaps, unknowns and honest limits, 7. Verdict, Baseline security review — installed review prefix + source trust boundaries (+7 more)

### Community 646 - "Requirement: CLI subcommands"
Cohesion: 0.12
Nodes (16): cli Specification Delta, MODIFIED Requirements, Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: Interrupted replay degrades to counts without annotations, Scenario: No completion marker degrades to counts without annotations, Scenario: Non-TTY tui is a one-shot (+8 more)

### Community 647 - "Requirement: Empty-runnable-queue reconciliation classification"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Requirement: Empty-runnable-queue reconciliation classification, Requirement: Tick result surfaces the reconciliation outcome, Scenario: Classification dedupes unchanged conditions, Scenario: Classification is per project, Scenario: Empty queue with outstanding work is not completion, Scenario: Existing consumers are unaffected, Scenario: Genuine completion requires all-terminal state (+8 more)

### Community 648 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 649 - "loadConfig"
Cohesion: 0.01
Nodes (228): D1. Published schema identifier (settles archived OQ11), D3. Trust-setting inventory and wider directions (settles archived OQ2), D4. Resolution and the tighten-only rule (ADR-031), D5. Widening approval binding (settles archived OQ1, config side), D6. Presets do not expand in v1, D7. Validate-before-write writers (ADR-031), D8. Public port shape, Decisions (+220 more)

### Community 650 - "Requirement: A single executable is built where Node supports it, with the npm package as fallback"
Cohesion: 0.12
Nodes (16): ADDED Requirements, MODIFIED Requirements, repository-build Specification Delta, Requirement: A single executable is built where Node supports it, with the npm package as fallback, Requirement: SEA build embeds the built web UI assets, Requirement: Unembedded packaged builds keep the honest absence, Scenario: Asset-less binary answers the envelope, not a fake shell, Scenario: CI smoke-tests the SEA and uploads nothing (+8 more)

### Community 651 - "UX API contracts (ADR-041)"
Cohesion: 0.20
Nodes (10): Agent plugins (ADR-042), Dashboard, Discovery, Doctor, Key vault, Provider connection test, Recipes, Reviewed overlay entries (+2 more)

### Community 652 - "Decisions"
Cohesion: 0.06
Nodes (32): ADDED Requirements, MODIFIED Requirements, REMOVED Requirements, RENAMED Requirements, Requirement: Every footer key has a scenario, Requirement: Filter key f, Requirement: Focus mode toggle, Requirement: Navigation, search, palette, help, quit (+24 more)

### Community 653 - "Proposal: M9-04 Roles designer backend (GitHub #86)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of Scope, Proposal: M9-04 Roles designer backend (GitHub #86), Traceability, What Changes (+1 more)

### Community 654 - "createDiscoveryService"
Cohesion: 0.14
Nodes (22): 1. Detection seams stay inside discovery, What Changes, createDiscoveryService(), authArtifactPaths(), probeAgent(), probeGateway(), probeLmStudio(), probeModels() (+14 more)

### Community 655 - "Requirement: Load cap uses hysteresis and never starves dispatch"
Cohesion: 0.25
Nodes (7): ADDED Requirements, device-profile Specification, Requirement: Load cap uses hysteresis and never starves dispatch, Scenario: Oscillating load inside the window produces no cap change, Scenario: Sustained high load lowers the cap once, Scenario: Sustained low load raises the cap once, Scenario: The cap never falls below one running attempt

### Community 656 - "Requirement: CLI subcommands"
Cohesion: 0.14
Nodes (14): Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: Interrupted replay degrades to counts without annotations, Scenario: No completion marker degrades to counts without annotations, Scenario: Non-TTY tui is a one-shot, Scenario: `providers test` runs the connection test, Scenario: `serve` starts the controller and API (+6 more)

### Community 657 - "Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)"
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

### Community 665 - "Expected results — pass/fail criteria + #29 attachments (prep template)"
Cohesion: 0.20
Nodes (10): A. Gates (attach all four + licence outputs to #29), Attachment bundle checklist for #29 (copy into the issue comment), B. Scenario 8 — branch fence (OA-11 → #29), C. Scenario 9 — restart reconciliation (OA-11 → #29), D. Scenario 10 — real task, bounded validation (OA-11 → #29), E. First real `checkPush` push (→ #29), Expected results — pass/fail criteria + #29 attachments (prep template), F. Packaged TUI (→ #29) (+2 more)

### Community 666 - "createApiServer"
Cohesion: 0.01
Nodes (290): F-06 — **FYI / no defect:** loopback admission design is sound, F-07 — **FYI / no defect:** redaction covers logs, API bodies, SSE and plugin output, F-10 — **FYI / no defect:** path traversal on project roots and UI serving, DetailedRange paraphrase, FeatureRange paraphrase (lines 1-33), Findings, Stage 6: Comprehension Test, D6. UI sessions: hash computed by the api, storage owned by the store (ADR-018) (+282 more)

### Community 667 - "Requirement: CLI exit codes"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: CLI exit codes, Requirement: `--json` machine output, Scenario: Bare `help` prints the global listing, Scenario: Bare `--version` flag prints the version, Scenario: `config set` accepts a JSON array for an array key, Scenario: Controller unreachable exits 4, Scenario: Generic failure exits 1 (+8 more)

### Community 668 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 669 - "Requirement: Design-token system with checked contrast"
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

### Community 681 - "SecretStore"
Cohesion: 0.05
Nodes (37): ADR-041: Guided setup, key vault, roles designer and premium web and terminal UX, Amendment 1 (2026-12-14): Learn area, Consequences, Context, Decision, Reversal, Automated evidence, Failure-matrix summary (all cells exercised) (+29 more)

### Community 682 - "2026-12-10-m5-03-tui/proposal.md"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why

### Community 683 - "Command table"
Cohesion: 0.18
Nodes (11): Before any controller (MANUAL §1), Command table, Controller running (MANUAL §2, README quick start, FIRST-10 §1), Fake-runner flow (FIRST-10 §4 steps 1–3, MANUAL §3), Not run (quota) — model execution and catalogue refresh, Projects, tasks, logs (README, FIRST-10 §4, MANUAL §3), README development gates (README.md §Development), Review / restart (MANUAL §4) (+3 more)

### Community 684 - "devweft/package.json"
Cohesion: 0.13
Nodes (16): bin, devweft, dependencies, ink@8.0.0, react@19.3.1, engines, node, exports (+8 more)

### Community 685 - "Design: Provider catalogue, model eligibility and accounts"
Cohesion: 0.14
Nodes (13): Accounts (`provider-accounts`, ADR-021, ADR-015), Catalogue layer (`provider-catalogue`, ADR-021), Data model (columns and keys), Design: Provider catalogue, model eligibility and accounts, Eligibility contract (`provider-eligibility`, ADR-021), Explicit approval before upstream verification (ADR-021), Gateway (`provider-accounts`, ADR-015), Open questions (conflicts / design uncertainties) (+5 more)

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

### Community 693 - "workspace/store.ts"
Cohesion: 0.09
Nodes (32): DiffFile, ACTIVE_TASK, AGENT_RANK, agentCursor(), agentItems(), AgentRow, agentRows(), AgentState (+24 more)

### Community 694 - "Requirement: Approval scope gate"
Cohesion: 0.50
Nodes (4): Requirement: Approval scope gate, Scenario: Approval refused by admission, Scenario: Protected merge approval is unavailable in M1, Scenario: Scoped approval succeeds after confirmation prompt

### Community 695 - "professional-skills.ts"
Cohesion: 0.08
Nodes (30): CommandRunResult, ALLOWED_GIT_SUBCOMMANDS, ALLOWED_PROGRAMS, AttemptLog, CreateProfessionalSkillsExerciseInput, DEFAULT_PRO_SKILLS_LIMITS, GIT_FLAG_REFUSALS, GIT_IDENTITY_ARGS (+22 more)

### Community 696 - "Decisions"
Cohesion: 0.11
Nodes (18): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. Knowledge entries are learner-owned Store rows, retrieved via the settled search port, D3. "Weak topic" is derived from settled evidence states; revision is a variation, not a repeat, D4. Cadence is a learner setting; off means off, D5. Bangla/English first; glossary keeps original technical terms, D6. Low-bandwidth: text first, offline complete, heavy assets labelled before fetch, D7. Accessibility by reference; learning-specific content rules only (+10 more)

### Community 697 - "Proposal"
Cohesion: 0.07
Nodes (26): ADDED Requirements, Requirement: Compaction keeps the data, Requirement: One controller per data root, Requirement: Portable export and import in an open text format, Requirement: Read-only store health check, Requirement: Recover a damaged store from the newest verified snapshot, Requirement: Rehearse pending migrations on a copy, Requirement: Snapshot inventory and bounded pruning (+18 more)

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
Cohesion: 0.06
Nodes (56): Progress notes (R-Q01e slice, worker impl-pack-permissions-23), AdmissionIssue, AdmissionResult, EXECUTABLE_EXTENSIONS, isExecutableByMagic(), isExecutableFile(), MAX_PACK_ENTRIES, MAX_PACK_FILE_BYTES (+48 more)

### Community 709 - "discovery/detect.ts"
Cohesion: 0.14
Nodes (25): PackPermissionKey, activePackQuarantine(), CAPABILITY_EFFECTS, capabilityEffect(), clearPackQuarantine(), declaredCapabilities(), evaluatePackCapabilities(), findPackRemoteAssets() (+17 more)

### Community 710 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: Archived work kept out of the active list, Requirement: Focus mode, Requirement: Help lists the actual bindings, Requirement: Mission Control layouts per §08, Requirement: Status glyph, word, colour with ASCII fallback, Scenario: 120-wide shows tree plus inspector, 70-wide shows one tabbed pane, Scenario: Archived group renders last, separately (+7 more)

### Community 711 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.08
Nodes (25): MODIFIED Requirements, Requirement: Allowed state transitions, Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: Cancelled is terminal and never satisfies a dependency, Scenario: checkpointed to ready for rescheduling, Scenario: Clean exit without completion report is worker loss, Scenario: draft to ready (+17 more)

### Community 712 - "Decisions"
Cohesion: 0.12
Nodes (16): Decisions, Context, D1. Canonical token source is one JSON file; CSS and TUI tables are projections, D2. Token values are the supplied §03 tables, verbatim, D3. Status semantics: one mapping, three distinct state axes, D4. Logo: PNG untouched; derivatives are new simplified artwork, honestly labelled, D5. Existing contracts reconciled by delta, behaviour preserved, D6. Platform behaviour (ADR-023) (+8 more)

### Community 713 - "Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95)"
Cohesion: 0.29
Nodes (6): Out of Scope, Owner approval required, Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95), Traceability, What Changes, Why

### Community 714 - "Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)"
Cohesion: 0.29
Nodes (6): Out of Scope, Owner approval required, Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88), Traceability, What Changes, Why

### Community 715 - "2026-12-12-m12-review-workflow/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Traceability, What Changes, Why

### Community 716 - "leaseTask"
Cohesion: 0.07
Nodes (30): Context, D1. Empty-queue reconciliation is a pure function of store rows, evaluated at end of tick, D3. Persist per-task eligibility context; re-derive signatures and holds from the store, D4. Blocker reasons are derived at skip time and recorded as events, D5. Recovery leasing filters through `recoveryCandidates` by failed provider, D6. Dispatcher isolation is explicit and ordered, D7. Leadership stays first in the tick and is failure-isolated, D8. Product/watchdog vocabulary parity, separate implementations (+22 more)

### Community 717 - "Requirement: Doctor report read endpoint"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Doctor report read endpoint, Scenario: Admitted read returns doctor report, Scenario: Doctor endpoint is read-only, Scenario: Unadmitted caller is refused, Spec Delta

### Community 718 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Catalogue and core, 2. Web New-task UI, 3. Validation, Tasks, Workflow follow-up

### Community 719 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, Agent sessions delta, Requirement: Antigravity trust for session worktrees, Requirement: Exit, kill and revive, Requirement: Session CLI and doctor, Requirement: Session input, screen and resize, Requirement: Session waiting status, Requirement: Session worktrees and merge-back (+23 more)

### Community 720 - "Requirement: Vault mutations never echo a secret"
Cohesion: 0.29
Nodes (7): Requirement: Vault mutations never echo a secret, Scenario: Add sends the secret once and shows last-4 only, Scenario: Export requires the passphrase and shows the bundle, Scenario: Provider creation stores a key id, never the secret, Scenario: Remove requires confirmation before DELETE, Scenario: Unscoped session sees the vault read-only, Scenario: Verify sends the key command without a secret

### Community 721 - "Install record: user-local DevWeft review prefix"
Cohesion: 0.07
Nodes (28): 10. R-K04 reinstall (R-C01 + R-M06 fixes), 10. Stop state, 11. R-K05 reinstall (R-L03 toolchain folders, R-L04 worker git identity), 12. R-K06 reinstall (R-C02 task contract in the prompt), 13. R-K07 reinstall (R-H03 Overview on the brand guide, dark by default), 14. R-K08 reinstall (R-H04 architect panel, R-H05 Tasks table), 15. R-K09 reinstall (R-H06 Projects/Agents, R-I02 readable TUI, R-H07 review fixes), 16. R-K10 reinstall (R-I03 TUI live dashboard, R-H08 Overview workstream, R-H09 log paths) (+20 more)

### Community 722 - "createRouterService"
Cohesion: 0.15
Nodes (25): createRouterService(), candidates(), consentOk(), headers(), headroom(), isConnected(), manualOrder(), models() (+17 more)

### Community 723 - "Requirement: Responsive shell with bottom bar"
Cohesion: 0.33
Nodes (6): Requirement: Responsive shell with bottom bar, Scenario: Bottom-bar padding clears the bar edge at 390 px, Scenario: Bottom bar replaces sidebar on phones, Scenario: Sidebar collapses on desktop, Scenario: State-history timeline is reachable at 390 px, Scenario: State-history timeline is readable at 390 px

### Community 724 - "run-matrix.mjs"
Cohesion: 0.22
Nodes (14): api(), check(), cleanEnv(), cli(), failures, here, main(), mainTs (+6 more)

### Community 725 - "MODIFIED Requirements"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Every section page carries an area eyebrow, Requirement: Grouped navigation keeps every route reachable, Requirement: Responsive shell with bottom bar, Requirement: Shell matches the brand-guide Web UI mock, Scenario: Bottom bar replaces sidebar on phones, Scenario: Collapsed rail still labels sections (+6 more)

### Community 726 - "ensureRoots"
Cohesion: 0.13
Nodes (16): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-03a Platform module, Capabilities, Impact, Modified Capabilities (+8 more)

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

### Community 732 - "manual.ts"
Cohesion: 0.08
Nodes (35): DesignEvidenceLink, DesignEvidenceLinkResult, DesignEvidenceRefusalCode, destParts(), linkDesignFileAsEvidence(), LinkDesignFileInput, listDesignEvidenceForTask(), refuse() (+27 more)

### Community 733 - "Decisions"
Cohesion: 0.13
Nodes (14): Context, D1 — Routing without new dependencies, D2 — Design deal (taste software / developer-tool), D3 — Page map (parallelisable), D4 — Asset pipeline for real UI, D5 — Messaging spine (copy source of truth), D6 — Testing, D7 — Branching (+6 more)

### Community 734 - "Requirement: Learning aids appear on the web UI and the TUI"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Learning aids appear on the web UI and the TUI, Scenario: Learning off hides aids on both surfaces, Scenario: Non-model aids appear without a model on both surfaces, Scenario: Same labelled explanation on both surfaces

### Community 735 - ".sync"
Cohesion: 0.12
Nodes (15): checkPush is a pure pre-flight gate, Context, Decisions, Design, Goals / Non-Goals, Import-source mapping, Migration Plan, Onboarding flow (+7 more)

### Community 736 - "Release-gate refresh — evidence (2026-12-13)"
Cohesion: 0.20
Nodes (10): 1. Environment and prerequisites, 2. Release gate — `node scripts/release.ts check`, 3. Release build — `node scripts/release.ts build <out>`, 4. Counts: notices, SBOM, licences, 5. Full gate suite from `RELEASE-0.1-RUNBOOK.md`, 7. What still requires the owner (#29), Baseline (verified), Hygiene (+2 more)

### Community 737 - "Design"
Cohesion: 0.17
Nodes (11): Activation and deactivation sequence, Context, Decisions, Design, Goals / Non-Goals, Matching rule, Migration Plan, Open questions (+3 more)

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

### Community 744 - "localmodels/index.ts"
Cohesion: 0.16
Nodes (20): What Changes, estimateCandidateFit(), weightsDownloadSizeMb(), classifyFit(), DEFAULT_KV_BYTES_PER_TOKEN, DEFAULT_OVERHEAD_MB, estimateFit(), finiteNonNegative() (+12 more)

### Community 745 - "Requirement: Learning labels in existing TUI panes"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Learning labels in existing TUI panes, Scenario: Explanation line in task detail, Scenario: Git and checklist aids in context, Scenario: Learning off omits TUI learning lines

### Community 746 - "fixtures.test.ts"
Cohesion: 0.08
Nodes (29): 0. Owner decisions before build (OA-29..OA-36 — recorded, not decided here), 1. Pack validator (spec only in this task; build tasks for the apply phase), 2. Resolver and lock record, 3. Boundaries and fixtures, 4. Verification, Progress notes (R-Q01b slice, worker dda32d3c), Progress notes (R-Q01f slice, worker impl-pack-fixtures-31), Tasks (+21 more)

### Community 748 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. First-10-minutes guide, 2. Screenshots and README, 3. Validation, Tasks, Workflow follow-up

### Community 749 - "Requirements"
Cohesion: 0.07
Nodes (29): Requirement: A refused duplicate nudge is not a recovery, Requirement: A worker holding several claims is reported, Requirement: Active lease hold fences voluntary handback, Requirement: Architect-authored dispatch list, Requirement: Free fallback models are accepted at runtime, Requirement: Idle sessions release resources, Requirement: Instructions digest command is read-only, Requirement: Lease hold cancels in-flight handback (+21 more)

### Community 750 - "StoredKnowledgeEntry"
Cohesion: 0.12
Nodes (6): LearningKnowledgeEntries, InsertKnowledgeEntryInput, KnowledgeEntryRevisionPatch, StoredKnowledgeEntry, StoredKnowledgeEntryRevision, StoredKnowledgeIndexRow

### Community 751 - "ADDED Requirements"
Cohesion: 0.08
Nodes (23): ADDED Requirements, Requirement: Local-models route is read-only behind admission, Requirement: Paired devices revoke with confirmation, Requirement: Pairing code has a one-time lifecycle in the UI, Requirement: Settings Device shows sourced readings and worker recommendation, Requirement: Settings Local models recommends only fitting eligible models, Requirement: Settings Security shows remote-access state and policy, Scenario: Code removed on close (+15 more)

### Community 752 - "Model list with no catalogue (deferred: not implemented in this change)"
Cohesion: 0.18
Nodes (10): API change, Design, Design Decision, Design Decision 3: reviewed overlay file entries count as listing evidence, How it works, Model list with no catalogue (deferred: not implemented in this change), Output format, R-U02b: one `candidates-disabled` event per build when any candidate's provider is registry-disabled. (+2 more)

### Community 753 - "Requirement: Command palette"
Cohesion: 0.40
Nodes (5): Requirement: Command palette, Scenario: One project hides switch-project, Scenario: Palette approve calls the approve route, Scenario: Palette refuses without scope, Scenario: Switch project picks a project

### Community 754 - "Decisions"
Cohesion: 0.15
Nodes (12): Architect review corrections (2026-12-09), Context, Decisions, Design: M1-05 SandboxBackend on Linux, Goals / Non-Goals, Isolation levels on Linux, Level detection (`levels()`), Open questions settled by this change (+4 more)

### Community 755 - "ideation/index.ts"
Cohesion: 0.08
Nodes (33): ADAPTERS, buildTranscript(), chatArgv(), cliName(), CliStreamMode, cliStreamPlan(), COST_CLASSES, draftPromptTurns() (+25 more)

### Community 756 - "Design"
Cohesion: 0.14
Nodes (13): Context, D1. The snapshot sits beside the store, named by the version left behind, D3. One snapshot per source version, verified before reuse, D4. Fail closed: no snapshot, no migration, D5. Restore is the existing backup restore, D6. Old schemas have missing tables; row counts must tolerate that, Decisions, Design (+5 more)

### Community 757 - "VaultError"
Cohesion: 0.21
Nodes (6): createDpapiStore(), runPs(), createSecretServiceStore(), run(), dpapiFile(), VaultError

### Community 758 - "app.test.ts"
Cohesion: 0.08
Nodes (16): fakeSource(), Harness, lastFrame(), makeHarness(), MC_TASKS, renderTui, stripAnsi(), tick() (+8 more)

### Community 759 - "Design: M1-04 Store module"
Cohesion: 0.11
Nodes (18): Architect review note, Context, D1. WAL single writer, secure file, explicit transactions (ADR-017), D3. Schema from the archived design outline (ADR-017), D4. Leases: CAS acquire, monotonic tokens, one live lease per task (ADR-017, ADR-018), D5. Fenced guard (`assertFenced`) and stale-writer refusal (controller-recovery), D6. Events: append-only, never reused, no retention in M1 (settles archived Q1), D7. Crash safety test ported from the gate (ADR-017 evidence) (+10 more)

### Community 760 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Chat brand and design tokens, Requirement: Chat rename and delete, Requirement: Open chat in the URL, Scenario: Assistant reply shows the DevWeft logo, Scenario: Cancel a rename, Scenario: Delete the open chat, Scenario: Reload keeps the chat (+2 more)

### Community 762 - "ui-gate/main.tsx"
Cohesion: 0.08
Nodes (11): ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components, Alternatives, Consequences, Context, Decision, Evidence, Reversal, DwEvent (+3 more)

### Community 763 - "Requirement: Command palette"
Cohesion: 0.50
Nodes (4): Requirement: Command palette, Scenario: Palette opens on shortcut and navigates, Scenario: Palette searches tasks client-side, Scenario: Slash opens the palette in search mode

### Community 765 - "IMPL-SEA-MOBILE-REBUILD — SEA rebuilt from foundation + reinstalled with phone bottom-bar clearance"
Cohesion: 0.09
Nodes (18): 1. Build (Node 26, no installs), 2. Reinstall — binary only, home preserved, 3. Restart serve on 127.0.0.1:44851, 4. Proofs, 4a. Unauthenticated 401, 4b. `devweft ui` bootstrap, 4c. 390px Settings clearance (Playwright headless, real clicks), Baseline (verified) (+10 more)

### Community 766 - "R-F01 — UX research: personas and journeys (MM-13)"
Cohesion: 0.14
Nodes (13): 2. Personas, 3. Primary journeys, 4. Pain → opportunity map (feeds R-G01 / MM-14 / MM-15), 5. What this means for the next specs (short version), 6. Non-claims — read before citing this pack, 7. Traceability, J1 — First 10 minutes (all personas; P1-critical), J2 — Review a worker result (P3-critical, P2-daily) (+5 more)

### Community 767 - "cli/doctor.ts"
Cohesion: 0.06
Nodes (31): ADDED Requirements, MODIFIED Requirements, Requirement: Management controls are wired, named and confirmed, Requirement: Management views are keyboard operable at WCAG 2.2 AA, Requirement: Provider and agent create and edit happen in a modal dialog, Requirement: Provider and agent lists carry explicit states, Requirement: Provider dialogs never expose a secret, Requirement: Providers hub combines discovery and overlay with health and tests (+23 more)

### Community 769 - "Requirement: Roles and Recipes views are explicit, inert and accessible"
Cohesion: 0.67
Nodes (3): Requirement: Roles and Recipes views are explicit, inert and accessible, Scenario: Failure states are explicit with retry, Scenario: Malicious server text stays inert

### Community 770 - "createBrowserManager"
Cohesion: 0.11
Nodes (22): D11. Threat model (security-and-hardening), D9. Detection without install: offer, agree, decline, Context, Decisions, Risks / Trade-offs, BrowserManagerError, createBrowserManager(), acquireInternal() (+14 more)

### Community 771 - "Decisions"
Cohesion: 0.13
Nodes (14): Context, D1. Delta on `learning-paths`, all ADDED, D2. Competency is a record over evidence, capped without explain-back, D3. Explain-back is learner text first, model comment second and labelled, D4. Contribution attribution is per-artefact provenance, kept separate end-to-end, D5. Export is a local, reviewed, redacted bundle — blocked by default, D6. Sign-off is a separate, non-authoritative record, D7. Persistence and tamper handling reuse the evidence contract (+6 more)

### Community 772 - "Requirement: The owner can keep their own task templates (DW-009, DW-021, DW-024; ADR-018)"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Requirement: Template writes need local scope and leave an audit trail (DW-021, DW-022; ADR-018), Requirement: The CLI and web UI manage the owner's templates (DW-009, DW-021; ADR-019, ADR-020), Requirement: The owner can keep their own task templates (DW-009, DW-021, DW-024; ADR-018), Scenario: A bad shape or unknown id is refused, Scenario: A created template is listed and fetched, Scenario: A write without a token is refused, Scenario: Bundled and duplicate ids are refused (+5 more)

### Community 773 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.14
Nodes (13): ADDED Requirements, MODIFIED Requirements, Requirement: Home hero follows the brand guide, Requirement: Landing claims stay accurate and scoped, Scenario: Brand wordmark in the nav, Scenario: CTA points at in-repo guidance, Scenario: CTAs resolve from a dist-only hosted build, Scenario: Explainer routes stay vision-scoped (+5 more)

### Community 776 - "Requirement: Learning panels in task and failure views"
Cohesion: 0.40
Nodes (5): Requirement: Learning panels in task and failure views, Scenario: Checklist on failed check, Scenario: Explanation label on a completed task, Scenario: Git aid on a Git action surface, Scenario: Learning off omits panels

### Community 777 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Social preview metadata, 2. CI gates, 3. ROADMAP evidence, 4. Validation, Tasks, Workflow follow-up

### Community 778 - "2026-12-15 (afternoon) — OpenCode architect seat (epoch 18); R-J05a/R-J05d/e/f + R-P01c + R-P04b integrated"
Cohesion: 0.10
Nodes (16): agent_alive_fn(), alive(), classify_service_servers(), classify_stdio(), collect_service_orphans(), descendants(), is_opencode(), is_opencode_service() (+8 more)

### Community 781 - "RemoteService"
Cohesion: 0.11
Nodes (17): Context, D10. CLI and API surface (single writer, ADR-017), D11. Events, D3. Store: migration 9 plus placeholders 7–8, D4. Admission: connect and scope changes need `local`, D5. Auth methods recorded by name only, D6. `checkPush` gate (order is normative), D7. Push mechanics and failure behaviour (+9 more)

### Community 782 - "Requirement: CLI subcommands"
Cohesion: 0.14
Nodes (13): MODIFIED Requirements, Requirement: CLI subcommands, Scenario: Happy-path subcommands succeed, Scenario: Human setup output summarises model counts, Scenario: Interrupted replay degrades to counts without annotations, Scenario: No completion marker degrades to counts without annotations, Scenario: `providers test` runs the connection test, Scenario: `serve` starts the controller and API (+5 more)

### Community 783 - "R-N10 Web UI re-audit after wave 2 — defects (2026-12-14)"
Cohesion: 0.07
Nodes (24): Method note, R-N10 API-to-UI coverage (2026-12-14), R-N gap list — all now covered, Routes with no web UI caller (deliberate — all channels covered elsewhere), False positives carried over from R-N06 (re-confirmed, do not fix), New defects found in wave-2 screens (R-N10), R-N10 Web UI re-audit after wave 2 — defects (2026-12-14), Sweep totals (raw, before dedupe/disproof) (+16 more)

### Community 784 - "EligibilityContext"
Cohesion: 0.03
Nodes (72): ASSISTANCE_SET, BuildRehearsalPackInput, CareerCompletion, CareerRehearsal, CareerRehearsalOutcome, CareerRehearsalRefusalReason, CareerStatement, CareerSummary (+64 more)

### Community 785 - "2026-12-14-webui-guide-pages-a/specs/web-ui/spec.md"
Cohesion: 0.14
Nodes (13): ADDED Requirements, MODIFIED Requirements, REMOVED Requirements, Requirement: Providers and Setup share the control-center components, Requirement: Tasks legend and review-versus-verified honesty, Requirement: Tasks state column and review-versus-verified honesty, Requirement: Work, provider and activity pages use the guide's table language, Scenario: Approvals table (+5 more)

### Community 786 - "playground-checker.ts"
Cohesion: 0.11
Nodes (25): admitPlaygroundPackBody(), degraded(), checkPlaygroundSubmission(), CheckPlaygroundSubmissionDeps, EXECUTABLE_FIELD_NAMES, findExecutableField(), HostPlaygroundValidator, invalidSubmission() (+17 more)

### Community 787 - "Requirement: Dashboard with fixtures and live detection"
Cohesion: 0.14
Nodes (13): Anti-RE vs reproducibility / debug / Playwright, BLA (qybaihe/bla) assessment for optional DevWeft SEA hardening, Dependencies / engines, Evidence inventory, Formats (26 claimed), Licence, Maintenance, Open-source transparency tradeoffs (+5 more)

### Community 788 - "Requirement: Review controls reflect supported actions"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Review controls reflect supported actions, Scenario: Human submits a local review, Scenario: Protected merge is unavailable

### Community 789 - "2. Findings"
Cohesion: 0.17
Nodes (12): 1. Method and sources, 2. Findings, 3. Suggested next tasks (for the architect to schedule; none started here), 4. Limits of this audit, 4a. Refresh outcomes (2026-12-13, IMPL-AUDIT-MATRIX), Capability audit — findings (2026-12-12), F1 — M10-06 (`worker-sandbox`) is the one real defect in the integrated build, F2 — Nothing is release-verified; three owner gates hold code that is done (+4 more)

### Community 790 - "createSessionService"
Cohesion: 0.19
Nodes (14): clamp(), createSessionService(), argvFor(), customCli(), ensureAvailable(), event(), hostCall(), refresh() (+6 more)

### Community 793 - "Requirement: Controller transition chokepoint"
Cohesion: 0.14
Nodes (13): ADDED Requirements, MODIFIED Requirements, Requirement: Controller transition chokepoint, Requirement: Protected-approval refusal records from/to, Requirement: Renderers never fabricate unknown states, Scenario: Legal transition writes status and event, Scenario: Protected approval refused with endpoints recorded, Scenario: Refusal event names the attempted endpoints (+5 more)

### Community 794 - "Requirement: Setup flag and palette walk live routes"
Cohesion: 0.40
Nodes (5): Requirement: Setup flag and palette walk live routes, Scenario: CLI --setup degrades missing routes, Scenario: CLI --setup walks present routes, Scenario: Palette Setup uses the same walk, Scenario: Setup walk never shows secrets

### Community 795 - "DispatchDecision"
Cohesion: 0.11
Nodes (23): D5. Stop detection is narrow, then explicit, 2. Provider stop detection (`src/architect/profiles.ts`), D4. Scenarios are deterministic, no wall-clock sleeps > 5s, bounded(), DetectOptions, detectStopSignal(), familyForProvider(), isAgentContent() (+15 more)

### Community 796 - "3. Per-capability classification"
Cohesion: 0.11
Nodes (17): 1. Classification key, 2. Summary counts, 3.10 Continuous scheduling, 3.11 Remaining living specs (grouped; all integrated, none release-verified), 3.1 Core serve / store / scheduler, 3.3 Providers / gateway, 3.4 Knowledge / skills, 3.5 Web UI (+9 more)

### Community 797 - "src/companions.ts"
Cohesion: 0.06
Nodes (47): getDoctor(), ProjectRow, head(), ProjectsView(), ProjectsViewProps, registered(), QualityStack(), QualityStackView() (+39 more)

### Community 798 - "Requirement: Settings section is live with doctor"
Cohesion: 0.50
Nodes (4): Requirement: Settings section is live with doctor, Scenario: Doctor route missing degrades Settings, Scenario: Settings loads doctor checks, Scenario: Settings refuses repository settings mutation

### Community 800 - "Design"
Cohesion: 0.29
Nodes (6): Context, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 801 - "Requirement: Built assets served only when present"
Cohesion: 0.40
Nodes (5): Requirement: Built assets served only when present, Scenario: Built UI loads at the origin, Scenario: Configured dist wins over embedded assets, Scenario: No build, no change, Scenario: Packaged UI loads at the origin from embedded assets

### Community 802 - "Requirement: Failure states are explicit"
Cohesion: 0.67
Nodes (3): Requirement: Failure states are explicit, Scenario: Controller unreachable shown, not blank, Scenario: Session not admitted shown

### Community 803 - "Requirement: Recipe import preview before importing"
Cohesion: 0.67
Nodes (3): Requirement: Recipe import preview before importing, Scenario: File is previewed before import sends, Scenario: Unparseable file sends nothing

### Community 804 - "profileFromProbe"
Cohesion: 0.25
Nodes (3): DeviceProbe, profileFromProbe(), RecommendLocalModelsOptions

### Community 807 - "Tasks: M1-06 Controller — task state machine and scheduler"
Cohesion: 0.33
Nodes (5): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-06 Controller — task state machine and scheduler

### Community 808 - "ADDED Requirements"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Requirement: Board selection keys move the task cursor, Requirement: Move keys preserve modal behaviour, Requirement: Scrollable-pane keys keep scrolling, Scenario: Board arrows move selection, Scenario: Board vim keys move selection up, Scenario: Events arrows scroll, Scenario: Help and detail keep their keys (+5 more)

### Community 809 - "ServeDispatcher"
Cohesion: 0.06
Nodes (30): ADDED Requirements, Requirement: AI claims and AI code verify only on evidence, never on confidence, Requirement: Arena and AI lessons never spend, publish or require accounts, Requirement: Arena reports one sample honestly; unknown metrics stay unknown, Requirement: Delegation is taught as a constrained task, never a bare instruction, Requirement: Learning content and mentor output are data; injection cannot escalate, Requirement: Model Arena runs one pinned bounded task identically on eligible models, Requirement: Model choice explains eligibility from the catalogue, free-only (+22 more)

### Community 810 - "ideation-panel.tsx"
Cohesion: 0.05
Nodes (72): Page audit (UF-06) — disposition per visible control, build(), add(), top(), ChatCodeBlock(), ChatMarkdown(), Frame, md (+64 more)

### Community 811 - "architecture-lab.ts"
Cohesion: 0.06
Nodes (30): ASSUMPTION_KEYS, COMPONENT_KEYS, CONNECTOR_KEYS, CONSTRAINT_KEYS, CONSTRAINT_KIND_SET, COST_CLASS_SET, DECISION_KEYS, DOCUMENT_KEYS (+22 more)

### Community 812 - "rn12-audit-replay2.mjs"
Cohesion: 0.13
Nodes (22): AREA_TABS, auditView(), BIN, clickByIndex(), closeOverlays(), CONFIRMISH, DESTRUCTIVE, dismissDialog() (+14 more)

### Community 813 - "launch.ts"
Cohesion: 0.13
Nodes (21): 1. Register and licences, 2. Catalogue and probes, 3. Launch, MCP and evidence, companionRouteClassFor(), companionsCheckDispatch(), companionsLaunch(), resolveCompanionRoute(), checkCompanionDispatch() (+13 more)

### Community 814 - "Proposal"
Cohesion: 0.17
Nodes (11): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Shared contracts (+3 more)

### Community 815 - "index.astro"
Cohesion: 0.11
Nodes (10): paths, Props, lanes, tasks, setups, board, chapters, gateways (+2 more)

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

### Community 822 - "Design: M9-02 key vault (GitHub #84)"
Cohesion: 0.06
Nodes (30): compatibility, core, learningRuntime, conflicts, dependencies, digest, entrypoint, estimatedMinutes (+22 more)

### Community 823 - "AgentCliDefinition"
Cohesion: 0.07
Nodes (29): ADDED Requirements, Requirement: Bangla and English first, glossary keeps original terms, Requirement: Knowledge exports as local redacted Markdown, Requirement: Knowledge is editable, deletable and retrievable offline, Requirement: Low-bandwidth text path stays complete offline, Requirement: Milestones derive from evidence with labelled origins, Requirement: Personal knowledge entries are learner-owned with provenance, Requirement: Spaced revision is optional, local and coercion-free (+21 more)

### Community 824 - "TickResult"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: Product continuous scheduling and empty-queue reconciliation, Traceability (+2 more)

### Community 825 - "Stage 6: Comprehension Test"
Cohesion: 0.15
Nodes (12): capture(), consoleMsgs, DIAGRAM, env, home, OUT, REPO, repoDir (+4 more)

### Community 826 - "classifyEmptyQueue"
Cohesion: 0.09
Nodes (21): Claim 1 — Blocker isolation (independent work proceeds), Claim 2 — Empty queue ⇒ reconciliation verdict, never false completion, Continuous-scheduling runtime evidence (2026-12-13), How the live run was produced, Reproduction, Unit tests covering the same behaviours, Verdict (narrow), What this does not show (+13 more)

### Community 827 - "MODIFIED Requirements"
Cohesion: 0.15
Nodes (13): MODIFIED Requirements, Requirement: Dashboard feature detection, Requirement: Machine and runs status panels, Requirement: Provider strip and events ticker, Requirement: Task detail view, Requirement: Themes and no-colour rendering, Scenario: Dashboard 404 falls back to fixtures, Scenario: Machine and runs boxes (+5 more)

### Community 828 - "Decisions"
Cohesion: 0.07
Nodes (29): ADDED Requirements, Requirement: Comprehension follows Predict–Run–Investigate–Modify–Make, Requirement: Comprehension works on a copy of the learner's code, Requirement: CS fundamentals are embedded in project work, Requirement: Every scale activity is checked only at the sandbox floor, Requirement: Evidence, assistance and assessment rules hold at every scale, Requirement: Professional skills use scratch workspaces and validated commands, Requirement: Three scales compose over one primitive set (+21 more)

### Community 829 - "Evidence: SEA reinstall + embedded UI proof on Ubuntu (isolated install)"
Cohesion: 0.18
Nodes (11): 1. Environment and build (Node 26), 2. Isolated install (binary alone), 3. Installed CLI without a controller, 4.1 `setup` (non-interactive, controller running), 4. Controller from the installed binary + client commands, 5. Packaged UI from the binary alone (acceptance core), 6. Stop, restart, persistence; real data untouched; stopped state, 7. Result (+3 more)

### Community 830 - "2026-12-10-m3-08-release-0-3-wiring/tasks.md"
Cohesion: 0.33
Nodes (5): 1. Skill activation at dispatch, 2. Browser check tool, 2b. Owner skill intake surface, 3. Runbook, 4. Review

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

### Community 835 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Ideation chat delete, Requirement: Ideation chat rename, Requirement: Ideation retry without a duplicate turn, Scenario: Delete a chat, Scenario: Delete an unknown chat, Scenario: Empty or long title refused, Scenario: Rename a chat (+1 more)

### Community 836 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.10
Nodes (19): ADDED Requirements, Controller delta, Requirement: A limit-paused architect hands over to its backup and comes back, Requirement: A pre-built architecture names the architect, its backups and the workers, Requirement: An architecture launch is never guessed, Requirement: Architecture and review work launch on the plan, Requirement: The architecture view is read-only, Requirement: The model step follows the task weight (+11 more)

### Community 837 - "Website publish checklist — DevWeft marketing site (owner-operated)"
Cohesion: 0.14
Nodes (14): 0. Current state (verified 2026-12-13, this pack), 1. Decide the host + public origin FIRST (owner choice), 2.1 Known limitation: `og:image` is an SVG mark, 2.2 Optional head additions (owner's call, low value on a one-page site), 2. Publish-time absolute URLs — exact edits (do at publish, not before), 3. The `base` trap — root-absolute assets (proof, row A only), 4.0 Pre-publish (any machine), 4.1 Publish (host dashboard — owner only) (+6 more)

### Community 838 - "cli/index.ts"
Cohesion: 0.04
Nodes (50): 1. Tests first, 2. Implementation, 3. Verification, Out of scope (later tasks), CatalogueStatusBody, connectCatalogue(), overlayFor(), printCatalogueMissingGuidance() (+42 more)

### Community 839 - "ADDED Requirements"
Cohesion: 0.09
Nodes (22): ADDED Requirements, Requirement: Connection status follows the event stream, Requirement: Hash routes address every page and task, Requirement: One component system with self-hosted fonts, Requirement: Session terminal placeholder boundary, Requirement: Setup opens on first run, Requirement: Status labels come from one map, Requirement: Task list search and filters refetch (+14 more)

### Community 840 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 841 - "makeFixture"
Cohesion: 0.43
Nodes (5): labelsFor(), makeFixture(), artefactDirOf(), idOf(), rootOf()

### Community 842 - "tuiActionForKey"
Cohesion: 0.03
Nodes (79): D-1. Review-view diff navigation (`n`/`p` hunks, `]`/`[` files) is dead; `n`/`p` are stolen by steer/pause, D-2. `q` quits the whole UI from inside the Help overlay, D-3. Confirmation window swallows `R`/`p`/`n` with no feedback (and `f` verdict-fail is undiscoverable), P1 — documented keys that lie, Boundaries, Finding: board cursor cannot move (j/k/arrows unreachable), IMPL-TUI-PTY — real-PTY evidence for the installed `devweft tui`, Method (+71 more)

### Community 843 - "2. Modules and ports"
Cohesion: 0.33
Nodes (5): Impact, Out of scope, Owner approval required, What Changes, Why

### Community 844 - "createIdeationSeam"
Cohesion: 0.15
Nodes (13): policyRefusal(), configFromRow(), createIdeationSeam(), askDraft(), requireRoot(), requireSession(), send(), errorOutcome() (+5 more)

### Community 845 - "ADDED Requirements"
Cohesion: 0.09
Nodes (21): ADDED Requirements, Requirement: Conversation contract is shared, Requirement: Create and run tasks from the TUI, Requirement: Create or open a project from the TUI, Requirement: Live agent sessions in the TUI, Requirement: Project scope filters everything, Requirement: Review with a diff viewer, Requirement: Steering says whether an agent will read it (+13 more)

### Community 846 - "Requirement: Design-token system with checked contrast"
Cohesion: 0.09
Nodes (21): ADDED Requirements, MODIFIED Requirements, Requirement: Area tabs use the tab pattern, Requirement: Design-token system with checked contrast, Requirement: Focus is retained across dialogs and view switches, Requirement: Responsive shell with bottom bar, Requirement: Stale GETs are aborted and de-duplicated, Scenario: Arrow keys move between area tabs (+13 more)

### Community 847 - "Requirement: Controller candidates are built from stored evidence and ranked"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Requirement: Controller candidates are built from stored evidence and ranked, Requirement: Live listing comes from the runner and the gateway, Scenario: Evidence-backed candidate is eligible and ranked, Scenario: Evidence changes take effect without restart, Scenario: Limit pause from the accounts store applies, Scenario: Listing source failure lists nothing, Scenario: Missing listing keeps the candidate ineligible (+2 more)

### Community 848 - "task-lifecycle-e2e.test.ts"
Cohesion: 0.23
Nodes (7): helpers(), cli(), events(), ok(), task(), waitFor(), withProject()

### Community 849 - "router/service.ts"
Cohesion: 0.13
Nodes (19): consentNeeded(), consentReasons(), consentValid(), digestInput(), termsDigest(), pinnedCandidate(), requestNeed(), RouterServiceDeps (+11 more)

### Community 850 - "Controller"
Cohesion: 0.05
Nodes (31): Fixture, Controller, World, World, World, TaskRow, branchOf(), createDemoRepos() (+23 more)

### Community 851 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 852 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 853 - "agent-log.ts"
Cohesion: 0.19
Nodes (9): 1. Live log, 2. Task rows, 3. Guide layout, AgentLogLine, clean(), formatAgentLogLine(), obj(), TARGET_KEYS (+1 more)

### Community 854 - "Requirement: Views cover control surface"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: Views cover control surface, Scenario: Dashboard route fixture is not a section placeholder, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data, Scenario: Placeholder section renders contract fixture, Scenario: Setup wizard and providers hub load their data, Scenario: Tasks for a selected project still loads (+2 more)

### Community 855 - "Proposal: Correct the repository-build install-free test claim"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: Correct the repository-build install-free test claim, Traceability (+2 more)

### Community 856 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 857 - "Decisions"
Cohesion: 0.07
Nodes (26): 1. Traceability of accepted decisions, 2. Scenarios required by the proposal, 3. Design contracts and platform notes, 4. Validation and integration, Tasks, Workflow follow-up, Shared contracts, Adapter ownership and pinning (+18 more)

### Community 858 - "Requirements"
Cohesion: 0.06
Nodes (34): Purpose, Requirement: Every footer key has a scenario, Requirement: Filter key f, Requirement: Navigation, search, palette, help, quit, Requirement: One meaning per key per view (new keymap), Requirement: Pane cycling with Tab, Requirement: View switching keys, Requirement: View switching keys 1–7 (+26 more)

### Community 859 - "Requirement: Strict CSP"
Cohesion: 0.67
Nodes (3): Requirement: Strict CSP, Scenario: CSP violation is blocked, Scenario: External resource load is refused

### Community 860 - "ai-engineering-evidence.test.ts"
Cohesion: 0.03
Nodes (121): CheckStatus, AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL, AI_ENGINEERING_EVIDENCE_TASK_ID_PREFIX, AI_ENGINEERING_FIXTURE_LABEL, aiEngineeringAttributions(), AiEngineeringEvidence, AiEngineeringEvidenceEntry, AiEngineeringEvidenceOutcome (+113 more)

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
Cohesion: 0.13
Nodes (16): Architect review (2026-12-10), Decisions, Dependencies (exact pins, installed only in this worktree), Design — M5-01 web UI foundation, Living-spec scenarios: covered here or deferred, Platform differences (Linux, macOS, Windows), Testing notes, 1. Controller static serving (api module) (+8 more)

### Community 869 - "Requirement: Ordered architect recovery and safe automatic handback"
Cohesion: 0.18
Nodes (11): Requirement: Ordered architect recovery and safe automatic handback, Scenario: Activation is undelivered, Scenario: All architects were unavailable, Scenario: Claude recovers while a backup holds leadership, Scenario: Codex recovers while the tertiary holds leadership, Scenario: Epoch-9 style tried list does not block Codex recovery probes, Scenario: Failed backup transfers to verified higher-priority member, Scenario: Historical quota and ambiguous status (+3 more)

### Community 870 - "playwright"
Cohesion: 0.10
Nodes (11): fails, projBtns, res, uiUrl, checks, consoleErrs, failed, uiUrl (+3 more)

### Community 872 - "Release readiness reconciliation (docs task `dedd8d81`)"
Cohesion: 0.20
Nodes (9): Cross-check verdicts, claim by claim, Follow-ups for the architect (not this task), Local gate findings (recorded, not fixed by this docs task), Not true yet / in flight (honest notes), Owner-only remaining (unchanged by this task; not marked passed), Packaged `GET /` serves no UI (known, tracked), Release readiness reconciliation (docs task `dedd8d81`), Verified locally (this worktree, 2026-12-14) (+1 more)

### Community 873 - "createSocketForwarder"
Cohesion: 0.44
Nodes (9): createSocketForwarder(), ensureSocket(), fail(), fetchListing(), handleLine(), onData(), settleListing(), toolResult() (+1 more)

### Community 874 - "ADDED Requirements"
Cohesion: 0.07
Nodes (27): ADDED Requirements, Requirement: Bundled signals, opt-in refresh, no telemetry, Requirement: Consent before restricted sources, Requirement: Failover only before the first answer byte, Requirement: Free only, one account per provider, no impersonation, Requirement: Health, cooldown and usage, Requirement: Manual or automatic ordering with explanation, Requirement: Source catalogue and connection (+19 more)

### Community 875 - "Decisions"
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
Nodes (47): Alternatives considered, Context and evidence, Decision: one shared hardened helper in `checkout/`, Design: host-git-hardening (R-M03, #114), Not covered (explicit), Open questions, Platform differences (ADR-023), Wiring (+39 more)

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
Cohesion: 0.07
Nodes (28): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+20 more)

### Community 888 - "companions/catalogue.ts"
Cohesion: 0.15
Nodes (20): What was built, BUILT_IN_MERMAID, companionLabel(), CompanionMcpSpec, CompanionStatus, DESIGN_COMPANION_CANDIDATES, isMayBePaid(), listDesignCompanions() (+12 more)

### Community 889 - "Design: M8-06 L1 agent paths (GitHub #80)"
Cohesion: 0.07
Nodes (28): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+20 more)

### Community 890 - "ref_node_crypto"
Cohesion: 0.04
Nodes (30): Fixtures, GIT_PACK, okValue(), setup(), SHARED_PACK, tmpDir(), ADR-0013, WEB_PACK (+22 more)

### Community 891 - "run-browser-interact.mjs"
Cohesion: 0.07
Nodes (28): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+20 more)

### Community 892 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, MODIFIED Requirements, Requirement: Live log lines are readable, Requirement: Mission-control tree and detail semantics, Requirement: Task list rows are one line, Scenario: Error event is toned, Scenario: Long title truncates, Scenario: Needs-you lane floats to the top (+3 more)

### Community 893 - "Requirements"
Cohesion: 0.06
Nodes (31): Purpose, Requirement: Agents screen is the default TUI screen, Requirement: Command Center screen, Requirement: Ponytail bar, Requirement: Shared visual language, Requirement: Views Agents and Providers, Requirement: Views Overview and Tasks, Requirement: Views Review and Activity (+23 more)

### Community 894 - "R-J01 website-brand-redesign — evidence note"
Cohesion: 0.22
Nodes (8): Architect review corrections (2026-12-13, second pass), Assets needing owner replacement, Checks (exact results, this run), Decisions flagged for architect review, Motion evidence, R-J01 website-brand-redesign — evidence note, Screenshots, What changed (pages + narrative)

### Community 895 - "Lease"
Cohesion: 0.07
Nodes (27): ADDED Requirements, Purpose, Requirement: Honest derivative logo assets, Requirement: No font CDN and no new dependency by adoption, Requirement: One canonical shared token source, Requirement: Original logo PNG stays untouched, Requirement: Semantic status colours are one shared mapping, Requirement: Supplied brand palette is adopted verbatim (+19 more)

### Community 896 - "Design"
Cohesion: 0.22
Nodes (8): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Platform differences, Risks / Trade-offs

### Community 897 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.22
Nodes (8): MODIFIED Requirements, Requirement: Landing claims stay accurate and scoped, Scenario: CTA points at in-repo guidance, Scenario: CTAs resolve from a dist-only hosted build, Scenario: Relative or non-repo CTA hrefs are rejected, Scenario: Secondary CTA points at in-repo guidance, Scenario: Vision-aligned supporting copy, Spec Delta

### Community 898 - "Proposal: Tasks view shows guidance (not a raw 400) when no project is selected"
Cohesion: 0.07
Nodes (27): ADDED Requirements, Requirement: Chapters advance only on the learner's evidence, Requirement: Flagship mission is "A Better Place to Live", Requirement: Local completion never needs hosting or accounts, Requirement: Missions are versioned packs with registered checks, Requirement: Missions work offline and under exhausted quota, Requirement: Presets change presentation only, Requirement: Progress is local and private (+19 more)

### Community 899 - "Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump"
Cohesion: 0.22
Nodes (8): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump, Traceability, What Changes, Why

### Community 900 - "MODIFIED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard with fixtures and live detection, Requirement: Motion respects reduced-motion, Requirement: Overview shows the project workstream, Scenario: Fixture banner while the route is absent, Scenario: Live data replaces fixtures without the banner, Scenario: Navigation animation stays within budget (+3 more)

### Community 901 - "layoutColumnsFor"
Cohesion: 0.12
Nodes (14): D-4. `f` focus mode: footer still advertises it, but at 80×24 it does nothing visible, D-5. `Tab` / `Shift-Tab` pane cycling is invisible at wide widths, D-6. `T` (tree overlay) is a silent no-op at ≥120 cols, D-7. Review view always shows `diff unavailable` — `getDiff` is never wired by the CLI, D-8. Settings view always shows `config --` / `data --` — settings seam never wired, D-9. Palette `switch-project` silently closes the palette doing nothing, P2 — documented features unreachable / silently degraded, Architecture (+6 more)

### Community 902 - "Design"
Cohesion: 0.22
Nodes (8): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Platform notes, Risks / Trade-offs

### Community 903 - "Tasks"
Cohesion: 0.22
Nodes (8): 1. Design contract and foundation shell, 2. Home and what-it-is, 3. How it works and audiences (parallel-safe after §1), 4. Architecture, providers, platforms (parallel-safe after §1), 5. Open source and get-started (parallel-safe after §1), 6. Integration tests, build, docs status, Tasks, Workflow follow-up

### Community 904 - "learning/learning.ts"
Cohesion: 0.07
Nodes (27): ADDED Requirements, project-files Specification, Purpose, Requirement: Entries carry git status and touching task links, Requirement: Open in editor goes through the controller, Requirement: Paths never escape the project root, Requirement: Preview is text-only, capped, and never shows a secret, Requirement: Project files are listed read-only and bounded (+19 more)

### Community 905 - "Tasks"
Cohesion: 0.07
Nodes (27): brand-design-system Specification, Purpose, Requirement: Honest derivative logo assets, Requirement: No font CDN and no new dependency by adoption, Requirement: One canonical shared token source, Requirement: Original logo PNG stays untouched, Requirement: Semantic status colours are one shared mapping, Requirement: Supplied brand palette is adopted verbatim (+19 more)

### Community 906 - "cli/companions.test.ts"
Cohesion: 0.18
Nodes (12): SeamOpts, detectionFor(), okReply(), PNG_BYTES, stubClient(), StubReply, ADR-0017, ADR-0028 (+4 more)

### Community 907 - "_quota_exempt_names"
Cohesion: 0.13
Nodes (8): _clear_stale_quota_exempt_evidence(), _is_quota_exempt(), _quota_evidence_by_name(), _quota_exempt_names(), _quota_resets_by_name(), _quota_resets_by_name_filtered(), _quota_resets_filtered(), _quota_session_owner()

### Community 908 - "3. Findings (severity-ranked)"
Cohesion: 0.11
Nodes (17): 1. magpie: what it does, and what DevWeft should not copy, 2. Published limit messages, 3. Why these look like user input, 4. Reset time forms seen in the wild, 5. Limits of this research, Antigravity (Google), Architect tiers and provider stop messages — research, Claude Code (+9 more)

### Community 909 - "Decisions"
Cohesion: 0.09
Nodes (22): Architect review flags, Context, Design: M10-04 Roles designer and recipes gallery (web UI) (#95), Open questions settled, Context, D10 — Shared model (UF-14), D1 — Button family (UF-01), D2 — Page-header placement (UF-01) (+14 more)

### Community 910 - "Requirements"
Cohesion: 0.07
Nodes (28): Requirement: Changed criteria re-verify their evidence, Requirement: Educator workspace authors data-only curricula on existing packs, Requirement: Founder path builds an evidence-backed business case, Requirement: Hidden tests are host-reviewed and never shown to learners, Requirement: Imported research is untrusted data, sanitised when rendered, Requirement: Missions work offline and under exhausted quota, Requirement: Progress is local and private, Requirement: Research artefacts stay inside their project (+20 more)

### Community 911 - "Landing.astro"
Cohesion: 0.16
Nodes (8): year, links, footerColumns, href(), mainNav, repo, Props, year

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

### Community 916 - "progress.test.ts"
Cohesion: 0.09
Nodes (15): MISSION, Resp, setup(), stubCtx(), ADR-0017, createMissionProgress(), MissionProgressSnapshot, dbFile() (+7 more)

### Community 917 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Open questions, Platform notes, Risks / Trade-offs

### Community 918 - "Tasks — website-depth-pass (M16 / #110)"
Cohesion: 0.25
Nodes (7): 1. Assets + DESIGN contract, 2. Live fragments + TUI stage (Home / How), 3. Page craft + moments, 4. Tests + validate, Parallelisation, Tasks — website-depth-pass (M16 / #110), Worker skills (every IMPL task)

### Community 919 - "Requirement: Themes and no-colour rendering"
Cohesion: 0.07
Nodes (27): project-files Specification, Purpose, Requirement: Entries carry git status and touching task links, Requirement: Open in editor goes through the controller, Requirement: Paths never escape the project root, Requirement: Preview is text-only, capped, and never shows a secret, Requirement: Project files are listed read-only and bounded, Requirements (+19 more)

### Community 920 - "probes.ts"
Cohesion: 0.07
Nodes (27): CompanionCostClass, httpGetLoopback(), isLoopbackUrl(), ADR-0028, CompanionProbePortOptions, createCompanionProbePort(), DEFAULT_PROBE_TIMEOUT_MS, defaultSeams() (+19 more)

### Community 921 - "Requirement: Deterministic watchdog suite is a named CI gate"
Cohesion: 0.15
Nodes (12): ci-gates Specification, Purpose, Requirement: Deterministic watchdog suite is a named CI gate, Requirement: Workflow security audit is a named CI gate, Requirement: Workflows do not keep credentials or caches they do not need, Requirements, Scenario: A risky workflow change fails CI, Scenario: Clean workflows pass (+4 more)

### Community 922 - "Requirement: Landing claims stay accurate and scoped"
Cohesion: 0.25
Nodes (8): Requirement: Landing claims stay accurate and scoped, Scenario: CTA points at in-repo guidance, Scenario: CTAs resolve from a dist-only hosted build, Scenario: Explainer routes stay vision-scoped, Scenario: Product imagery is labelled by capture origin, Scenario: Relative or non-repo CTA hrefs are rejected, Scenario: Secondary CTA points at in-repo guidance, Scenario: Vision-aligned supporting copy

### Community 923 - "R-N09 — TUI functional audit (report only, 2026-12-14)"
Cohesion: 0.11
Nodes (16): Checked and working (no defect), D-11. Long task ids/titles are truncated with `…` and never wrap (80/120 cols), D-12. Footer at 120 cols clips mid-hint (`: p…`), D-13. Provider rows render as bare `--` with no guidance, D-14. Header counters use compact glyphs at 120 cols without labels, Environment note, P3 — cosmetic / clipping / drift, R-N09 — TUI functional defects (severity-sorted) (+8 more)

### Community 924 - "ADDED Requirements"
Cohesion: 0.11
Nodes (17): ADDED Requirements, MODIFIED Requirements, Requirement: Help lists the actual bindings, Requirement: Key strip and help show only valid actions, Requirement: Lifecycle actions confirm before sending, Requirement: Lifecycle command refusals render verbatim, Requirement: TUI lifecycle keys act on the selected task, Scenario: 409 refusal shown (+9 more)

### Community 925 - "Settled decisions"
Cohesion: 0.13
Nodes (14): Agent skill paths (spec: Agent paths unverified until tested), API & CLI (ADR-017/018), Copy rules (pinned storage and activation), Design: M3-05 — Skill registry (#48), Open questions settled, Per-task activation (spec: Per-task activation, Activation refuses…), Platform differences (ADR-023), Promotion (spec: Registry promotes only after approval) (+6 more)

### Community 926 - "Decisions"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 927 - "Learning"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 928 - "Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B)"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 929 - "Decisions"
Cohesion: 0.12
Nodes (16): Context, D10. No new dependency; reuse the merged contracts, D1. Profiles are data: named pack lists plus one runtime flag, in the Store, D2. Core/optional classification, and what Essential contains, D3. Applying a profile composes R-Q02, never bypasses it, D5. OA-30 gate: the runtime is referenced, never assumed, D6. Footprint baseline: measured per OS/arch and build form, recorded as data, D7. Regression check and OA-34 budgets: owner-set severity, no invented numbers (+8 more)

### Community 930 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.18
Nodes (16): argValue(), buildEssentialMeasurement(), BuildForm, entryKey(), FootprintBaselineFile, FootprintEntry, FootprintMetrics, FootprintTolerance (+8 more)

### Community 931 - "cli/setup.ts"
Cohesion: 0.08
Nodes (19): ACCOUNT_PROVIDER, AgentPluginInstallBody, AgentPluginOfferBody, AgentPluginsBody, DiscoveryPluginBody, SETUP_USAGE, SetupApiClient, SetupCommandOptions (+11 more)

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

### Community 944 - "Design"
Cohesion: 0.12
Nodes (15): D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. Delegation is practised on DevWeft's own artefacts, brief-first, D3. Model choice is the catalogue's eligibility verdict, explained verbatim, D4. Injection stays data; the MCP example is host-scoped, loopback, prompted, D5. The Arena pins one bounded task and runs it identically per eligible model, D6. One sample, labelled; unknown metrics are never fabricated, D7. No spend, no accounts, no publishing — from any part of this change, Decisions (+7 more)

### Community 945 - "Decisions"
Cohesion: 0.11
Nodes (17): D10. No new dependency; reuse, don't parallel-build, D1. Trust tiers are host records on (id, version, digest), never manifest fields, D2. One admission walk, `lstat` first, links never followed, D3. Bounds are one constants block; archive expansion is bounded while it runs, D4. Executables are classified by content, refused for `local` tier, D4a. Secret-shaped content is defined by the vault's patterns, D5. Permission prompts are per capability, grants are digest-scoped records, D7. Content handling hooks (render/run separation is R-Q04's, the contract is this spec's) (+9 more)

### Community 946 - "Design: Provider catalogue, model eligibility and accounts"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Configured gateway feeds route evidence to the controller, Requirement: Gateway token is read only from an owner-only file, Scenario: Gateway alias with an ineligible member is ineligible, Scenario: Group-readable token file is refused, Scenario: No gateway configured makes no gateway request, Scenario: Token never appears in output, Scenario: Unreachable gateway leaves the alias unknown

### Community 947 - "ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product"
Cohesion: 0.33
Nodes (6): ADR-042: TokenEconomizer and Elephant-Goldfish Model, in development and in the product, Alternatives considered, Consequences, Context, Decision, Reversal

### Community 948 - "server.ts"
Cohesion: 0.10
Nodes (15): hostAllowed(), readBody(), ROUTER_HOST, RouterServerHandle, RouterServerOptions, RouterStartResult, sendError(), startRouterServer() (+7 more)

### Community 949 - "M11-02 web accessibility audit — WCAG 2.2 AA checklist"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 950 - "recommendWorkers"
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

### Community 956 - "Decisions"
Cohesion: 0.12
Nodes (16): Context, D10. Validation reuses the existing pattern, D1. Five visible states, three stored, D3. Store tables, single writer, journal, D4. Install/import transaction, D5. Sharing and reference counting, D6. Local import sources: folder only; archive import deferred until OA-32, D7. Remove and clean (+8 more)

### Community 957 - "noticesPathFor"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 958 - "knowledge-search.ts"
Cohesion: 0.07
Nodes (39): Context, D1 — F4: clip `acc-history` cells, keep widths (web-ui), D3 — F6: `draft-held` marker, not a new state (task-lifecycle), D4 — Freshness after completion without storms, Decisions, Design, Goals / Non-Goals, Migration Plan (+31 more)

### Community 959 - "routerPort"
Cohesion: 0.10
Nodes (20): Connect more sources, Consent, DSH and OpenCode Zen, Free router user guide, Order, Quick start, Settings, Use it from your tools (+12 more)

### Community 960 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 961 - "R-K16 rerun after R-H14 (2026-12-14)"
Cohesion: 0.20
Nodes (9): Environment, Files, Findings, Not covered, Processes, R1 (mid-run note): PASS (second task, r2), r1 side observation (note posted after completion), R2 (late note, deferral path): NOT RUN (+1 more)

### Community 962 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 963 - "semver.ts"
Cohesion: 0.17
Nodes (22): Progress notes (R-Q01c slice, worker impl-pack-semver-13), isValidRange(), collectRequirements(), caretUpperBound(), checkCoreCompatibility(), comparePackVersions(), component(), CoreCompatibilityCheck (+14 more)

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

### Community 977 - "Design: M6-04 learning support (student preset)"
Cohesion: 0.29
Nodes (6): Architect review (2026-12-10), Context, Deferrals, Design: M6-04 learning support (student preset), Risks, Scenario coverage

### Community 978 - "Requirement: Real product and terminal visuals"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 979 - "missions-install.ts"
Cohesion: 0.11
Nodes (17): bundledPackDir(), bundledPackSource(), DEFAULT_MISSION_PACKS_DIR, ensureBundledMissionPacks(), FLAGSHIP_MISSION_ID, installBundledPacks(), installMissionDir(), SEA_PACKS_PREFIX (+9 more)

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

### Community 1007 - "router/index.ts"
Cohesion: 0.17
Nodes (18): refreshSignals(), ADR-0029, ADR-0045, ROUTE_AUTO, ROUTE_CODING, clampNumber(), loadSignals(), normaliseModelName() (+10 more)

### Community 1008 - "Design: M8-04 end-to-end fixes (GitHub #76)"
Cohesion: 0.17
Nodes (11): 1. Projects store (migration 13), 2. Projects API, 3. CLI `project`, 5. Real-CLI E2E (item 1), 6. Version unification (item 2), 7. UI bootstrap (item 3), 8. Catalogue guidance (item 4), 9. Empty lists (item 5) (+3 more)

### Community 1009 - "Requirement: CI gates marketing package test and production build"
Cohesion: 0.07
Nodes (27): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+19 more)

### Community 1010 - "TmuxTui"
Cohesion: 0.25
Nodes (3): tui(), quote(), TmuxTui

### Community 1011 - "Requirement: Dealt moments on explainer pages"
Cohesion: 0.07
Nodes (26): compatibility, core, learningRuntime, conflicts, dependencies, entrypoint, estimatedMinutes, id (+18 more)

### Community 1012 - "Requirements"
Cohesion: 0.20
Nodes (10): Requirement: An empty diff cannot pass review, Requirement: Retries carry every owner note, Requirement: Tick result surfaces the reconciliation outcome, Requirement: Worker pulls owner notes through task.notes, Requirements, Scenario: Existing consumers are unaffected, Scenario: Leased work needs no classification, Scenario: Nothing to pass (+2 more)

### Community 1013 - "Requirement: Interactive provider and platform explainers"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

### Community 1014 - "Requirement: Live HTML app-frame fragments"
Cohesion: 0.07
Nodes (26): compatibility, core, conflicts, dependencies, entrypoint, estimatedMinutes, id, level (+18 more)

### Community 1015 - "Requirement: Original brand assets ship with the site"
Cohesion: 0.08
Nodes (25): ADDED Requirements, Requirement: Career output never fabricates credentials or guarantees, Requirement: Career paths compose over shared packs without deleting progress, Requirement: Career rehearsal uses the learner's own project evidence, Requirement: Client changes and defects stay inside the simulation, Requirement: Founder path builds an evidence-backed business case, Requirement: Specialist tools follow OA-33 groups, never silently installed, Requirement: Specialist tracks are reviewed reference activities (+17 more)

### Community 1016 - "tokens-contrast.ts"
Cohesion: 0.14
Nodes (15): ContrastKind, contrastRatio(), DARK, DARK_STATUS, DARK_TINTS, LIGHT, LIGHT_STATUS, LIGHT_TINTS (+7 more)

### Community 1017 - "Requirement: Social preview metadata matches accurate landing claims"
Cohesion: 0.17
Nodes (11): 1. Your project is a folder you already own, 2. An OpenSpec "change" is one planned piece of work, 3. The task lifecycle, 4. Creating a task, 5. Keeping the checklist and the work in sync, 6. One model, two screens, FAQ, Glossary (+3 more)

### Community 1018 - "companions/index.ts"
Cohesion: 0.11
Nodes (15): DesignCompanion, CompanionMcpActivator, CompanionMcpConnectInput, CompanionMcpConnection, CompanionMcpConnectResult, CompanionMcpPort, CompanionMcpPortOptions, CompanionMcpRefusalReason (+7 more)

### Community 1019 - "plugins/intake.test.ts"
Cohesion: 0.08
Nodes (10): agentPrincipal, fakeRunningPlugin(), fakeSkillScanner(), FIXTURE, human, openTestStore(), PluginFixtureOpts, remote (+2 more)

### Community 1020 - "roots.ts"
Cohesion: 0.22
Nodes (13): Baseline (verified before any work), D2. Layout under the existing data root, AclOptions, EnsureRootsOptions, envValue(), nonEmpty(), resolvePaths(), isAbsolute() (+5 more)

### Community 1021 - "site/package.json"
Cohesion: 0.14
Nodes (14): astro, @astrojs/starlight, sharp, dependencies, astro@^7.5.3, @astrojs/starlight@^0.43.4, sharp@^0.35.6, engines (+6 more)

### Community 1022 - "logs.ts"
Cohesion: 0.08
Nodes (23): ADDED Requirements, Requirement: Assistance defaults and viva reuse settled assessment rules, Requirement: Cohort evidence is local, selected and consent-gated, Requirement: Contribution runs on a local simulated upstream, never a real one, Requirement: Educator workspace authors data-only curricula on existing packs, Requirement: Hidden tests are host-reviewed and never shown to learners, Requirement: Licence and contribution rules gate the pathway before branching, Requirement: Team projects share local Git and OpenSpec with scoped rotating roles (+15 more)

### Community 1023 - "recommend.test.ts"
Cohesion: 0.33
Nodes (3): DeviceProfile, recommendLocalCandidate(), ADR-0021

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

### Community 1044 - "Decisions"
Cohesion: 0.17
Nodes (11): jobs, release, name, on, push, workflow_dispatch, permissions, contents (+3 more)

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

### Community 1050 - "initBoard"
Cohesion: 0.24
Nodes (18): initBoard(), approve(), architect(), chip(), fill(), finish(), lane(), move() (+10 more)

### Community 1051 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Charts show their data, Requirement: One typeface across the site, Requirement: Screenshots are legible, Scenario: Controls and code inherit the site fonts, Scenario: Gallery columns and links, Scenario: Orchestration graph is even, Scenario: Quota relay checkpoint matches its lane (+1 more)

### Community 1052 - "Solution audit, 2026-12-21"
Cohesion: 0.18
Nodes (10): Findings, ranked, High, Low / process, Medium, Not covered, Owner answers (2026-12-21) and what was done, Questions for the owner, Solution audit, 2026-12-21 (+2 more)

### Community 1053 - "Requirement: Help lists the actual bindings"
Cohesion: 0.67
Nodes (3): Requirement: Help lists the actual bindings, Scenario: Documented bindings are exactly the acted-on bindings, Scenario: Help/keymap consistency is enforced

### Community 1054 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 1055 - "createRevisionSchedule"
Cohesion: 0.26
Nodes (23): createRevisionSchedule(), clearTopicControl(), defaultGlobal(), disable(), disableTopic(), duePrompts(), enable(), getGlobal() (+15 more)

### Community 1056 - "providers.test.ts"
Cohesion: 0.10
Nodes (14): ConnectionTestBody, ProviderListRecord, PROVIDERS_USAGE, ProvidersApiClient, ProvidersCommandOptions, Capture, failBody, okBody (+6 more)

### Community 1057 - "tui-after/pty_harness.py"
Cohesion: 0.18
Nodes (4): main(), pump(), Screen, winsize()

### Community 1058 - "BrowserManager"
Cohesion: 0.10
Nodes (13): Goals / Non-Goals, Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required (+5 more)

### Community 1059 - "Requirement: Phone bottom-bar content clearance"
Cohesion: 0.20
Nodes (9): ADDED Requirements, MODIFIED Requirements, Requirement: Diagram source never reaches the DOM as markup, Requirement: Mermaid diagrams sandboxed, Scenario: Diagram loads only when viewed, Scenario: Diagram renders to sanitised SVG, Scenario: Malicious diagram cannot run script, Scenario: Script payload stays out of the DOM (+1 more)

### Community 1060 - "home.ts"
Cohesion: 0.21
Nodes (11): copy(), initHome(), ink(), parallax(), plays(), reduceMotion(), steps(), tabs() (+3 more)

### Community 1061 - "2026-12-18 — Phase Q packs (storage lifecycle, trust boundaries, install profiles)"
Cohesion: 0.20
Nodes (10): 2026-12-14 (afternoon) — owner review wave 2, 2026-12-14 evening checkpoint, 2026-12-14 (evening) — owner learning and design brief, 2026-12-14 (late) — auto-dispatch and backlog, 2026-12-14 (night) — owner answers, 2026-12-15 (01:55) — Phase U unattended run: review queue for whoever holds the lease, 2026-12-15 (afternoon) — Grok integrated R-U02b + R-U05b + R-N22; R-U07 dispatched, 2026-12-15 (midday) — Grok holds lease (epoch 17); Claude weekly-limit handoff (+2 more)

### Community 1062 - "R-N06 Web UI functional audit — evidence (2026-12-14)"
Cohesion: 0.18
Nodes (9): R-N06 Web UI functional audit — defects (2026-12-14), Sweep totals (raw, before dedupe/disproof), Verified non-defects / false positives (do not fix), Baseline, Coverage, Notes on method and limits, R-N06 Web UI functional audit — evidence (2026-12-14), Rerun (+1 more)

### Community 1063 - "PacksSeam"
Cohesion: 0.06
Nodes (10): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal: skill CLI renders its own decision results (typed, no fabricated fields), Traceability, What Changes (+2 more)

### Community 1066 - "Decisions"
Cohesion: 0.22
Nodes (9): D1. Tabs inside the Settings section, no new SectionId, D3. Revoke is confirm-gated, one request, hash-addressed, D4. Policy summary is read-only and assembled from existing seams, D5. `GET /v1/local-models` is a read-scope seam over `recommendLocalModels`, D6. No stated size ⇒ no fit row, never a name-derived estimate, D7. Device ages are per-fetch timestamps, D8. Platform behaviour (ADR-023), Decisions (+1 more)

### Community 1067 - "steps"
Cohesion: 0.17
Nodes (12): GH_REPO, GH_TOKEN, steps, env, if, name, run, uses (+4 more)

### Community 1068 - "indexfile.ts"
Cohesion: 0.15
Nodes (16): Port and construction, Sync pipeline (`sync.ts`), assertOpen(), checkHealthy(), discardIndexFile(), INDEX_LAYOUT_VERSION, IndexFileHandle, migrateResearchLedger() (+8 more)

### Community 1069 - "Proposal"
Cohesion: 0.17
Nodes (11): ADDED Requirements, MODIFIED Requirements, Requirement: Files view is read-only with explicit states, Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019), Scenario: Empty project directory is explicit, Scenario: File link navigates to its task, Scenario: Files tab reachable and keyboard navigable, Scenario: Register project reuses the existing flow (+3 more)

### Community 1070 - "SessionService"
Cohesion: 0.08
Nodes (11): 2. Per-task agent and model, 3. Session core (`src/sessions/`), 4. API, 5. CLI and doctor, Antigravity trust for session worktrees (owner 2026-12-24), Results, Tasks, SessionsSeam (+3 more)

### Community 1076 - "Decisions"
Cohesion: 0.25
Nodes (8): 1. Baseline and overlap, 2. Decisions taken under the mandate, 3. OpenSpec change plan and roadmap placement, 3a. Phase Q: modular packs and community ecosystem, 4. Owner actions, 5. Website and README content inventory, 6. Next eligible tasks, Learning, design and zero-cost product expansion: reconciliation plan

### Community 1077 - "Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)"
Cohesion: 0.11
Nodes (17): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. Primitives are data with stable ids; execution stays host-reviewed, D3. Instance lifecycle wraps, never replaces, chapter state, D4. Progress is derived from evidence; storage is learner-owned and separate, D5. Assistance levels are recorded activity policies, not security roles, D6. Mentor and persona reuse the settled contract; personas are not agents, D7. Labs, playgrounds and events are specifications, executed by existing ports (+9 more)

### Community 1078 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Detail shows the task conversation, Requirement: Owner can steer a task from the terminal, Scenario: Entries render safely, Scenario: Load failure, Scenario: Note sent, Scenario: Terminal task, Spec Delta: tui

### Community 1079 - "TuiLearnSource"
Cohesion: 0.17
Nodes (9): Impact, Learn chapter verify inputs, Out of scope, Owner approval, Traceability, What Changes, Why, 1. Learn chapter verify inputs (+1 more)

### Community 1080 - "Decisions"
Cohesion: 0.11
Nodes (17): D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. A lab is one disposable instance with a seeded state and a reset point, D3. Fault injection is a closed, host-reviewed family list; events are labelled simulations, D4. Topology lab edits data; measurements are local or labelled simulated, D5. The sandbox floor is inherited; risky families are blocked below it, data labs are not, D6. Evidence order and labelling feed the settled assessment view, D7. Lab content is data packs of existing kinds; no new dependency, no network, D8. Third-party runtimes follow OA-33 (decided 2026-12-14), exactly as grouped (+9 more)

### Community 1081 - "R-J02 product screens refresh — evidence"
Cohesion: 0.25
Nodes (7): Captions, Checks (this run), Phone gutter (390px), R-J02 product screens refresh — evidence, Screenshots, Stop state, Website evidence

### Community 1082 - "Decisions"
Cohesion: 0.15
Nodes (12): Anti-flap hold time (Config), Context, Decisions, Design, Goals / Non-Goals, Handover sequence, Leadership lease storage and fencing, Open Questions (+4 more)

### Community 1083 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 1084 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: TUI reads the live dashboard, Requirement: TUI shows the next action and architect epoch, Scenario: Live dashboard fills the runs block, Scenario: Older controller answers 404, Scenario: Reviews are waiting, Spec Delta: tui

### Community 1085 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Command palette reaches every section, Requirement: Every section page carries an area eyebrow, Scenario: Arrow-key navigation, Scenario: Grouped section, Scenario: Many tasks loaded, Scenario: Ungrouped section

### Community 1086 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Agents page shows worker state history, Requirement: History route lists task transitions, Scenario: Gap shown as unknown, Scenario: No project, Scenario: Project required, Scenario: Transitions listed

### Community 1087 - "Evidence: packaged DevWeft install on Ubuntu (isolated paths)"
Cohesion: 0.11
Nodes (17): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. A playground is a deterministic simulation with a five-action loop over local state, D3. PRIMM composes over playground state; the runtime does not re-decide it, D4. Browser runtimes are Group A optional packs in an opaque-origin sandboxed iframe, no network, D5. The text alternative is an authored part of the exercise, not a generated summary, D6. Evidence authority stays with host-reviewed validators, D7. Accessibility is the exercise surface, not an overlay (+9 more)

### Community 1088 - "R-K12 acceptance run on the installed build (2026-12-14)"
Cohesion: 0.29
Nodes (6): Commands (tokens elided), Environment, Findings, Not covered, R-K12 acceptance run on the installed build (2026-12-14), Results

### Community 1089 - "Design: M9-07 load cap hysteresis; never starve dispatch"
Cohesion: 0.12
Nodes (17): 0. Evidence and root cause, 1. The tracker (`device/load-cap.ts`), 2. The recommendation (`device/recommend.ts`), 3. Serve wiring (`cli/serve.ts`), 4. Event rule (M8-05), 5. Tests (failing-first), 6. Platform notes, 7. Open questions (+9 more)

### Community 1090 - ".discoveryService"
Cohesion: 0.47
Nodes (3): Injected seams, tokenEconomizerPathIsSymlink(), createProcessCommandRunner()

### Community 1091 - "Requirement: Knowledge search view (DW-013, ADR-025)"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Agent, knowledge and settings pages use the guide's language, Requirement: Knowledge search view (DW-013, ADR-025), Requirement: New task can be saved as a held draft, Scenario: Leadership history cells never overlap, Scenario: Mark ready releases the held draft, Scenario: Never-synced project is honest (+6 more)

### Community 1092 - "Requirement: Empty-runnable-queue reconciliation classification"
Cohesion: 0.13
Nodes (14): controller Specification Delta, MODIFIED Requirements, Requirement: Empty-runnable-queue reconciliation classification, Scenario: Classification dedupes unchanged conditions, Scenario: Classification is per project, Scenario: Config-related no-eligible reasons classify as owner-only, not quota, Scenario: Empty queue with outstanding work is not completion, Scenario: Genuine completion requires all-terminal state (+6 more)

### Community 1093 - "Requirement: Verified product screenshot gallery"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Verified product screenshot gallery, Scenario: Assets module paths resolve in the production build, Scenario: Gallery inventory meets minimum count, Scenario: Missing evidence file fails the test suite, Scenario: Screenshots come from the current build

### Community 1094 - "Decisions"
Cohesion: 0.06
Nodes (27): D10. Deferred scenarios (OA-14) — named here, tested at adapter task, D12. Platform notes (ADR-023), D2. Registry is caller-supplied; selection is cheapest-qualifying, D3. Visual and full-fidelity needs always require a full engine, D4. Result mapping to evidence: `unsupported` is a value, never a pass, D6. Binding refusal and loopback endpoints, D7. Per-task isolation: fresh context per attempt, deleted on release, D8. Origin allowlist enforced at the routing layer (+19 more)

### Community 1095 - "Proposal"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal, What Changes, Why

### Community 1096 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Completion waits for undelivered owner notes, Requirement: Retries carry every owner note, Scenario: Note posted while the worker runs, Scenario: Retry after a failed attempt, Scenario: Second call completes

### Community 1097 - "ADDED Requirements"
Cohesion: 0.13
Nodes (14): ADDED Requirements, cli delta, Requirement: `devweft stop` halts a running controller from live data, Requirement: `providers add` validates `--kind`, Requirement: setup detect reports grok, Requirement: `version` prints the SEA build commit, Scenario: controller keeps running, Scenario: controller stops (+6 more)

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

### Community 1105 - "ADDED Requirements"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Palette navigation and quit always work, Requirement: Status glyph, word, colour with ASCII fallback, Requirement: Status panes tell one story, Requirement: The Providers view shows registered providers, Requirement: The tab bar is stable and readable, Scenario: Exhausted task (+6 more)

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

### Community 1110 - "Worker procedure"
Cohesion: 0.12
Nodes (16): Context, D1. New capability, not a MODIFIED requirement on existing specs, D2. Cost class is a closed seven-value set, separate from model price classes, D3. Records are non-secret evidence; credentials stay in existing services, D4. Estimates are forecasts with assumptions and confidence, never billing, D5. Preflight is an action gate, not a ranking filter, D6. Refresh reuses the catalogue pattern: opt-in config gate, controller-mediated, D7. Seeds are first-party evidence records, not live-verified claims (+8 more)

### Community 1111 - "ADDED Requirements"
Cohesion: 0.12
Nodes (16): ADDED Requirements, Purpose, Requirement: Global search endpoint, Requirement: Paginated list contract, Scenario: Empty query is refused, not a full dump, Scenario: Existing filters compose with paging, Scenario: Limit above the maximum clamps, Scenario: Malformed paging is refused (+8 more)

### Community 1112 - "buildCandidates"
Cohesion: 0.15
Nodes (17): 2. Reviewed-overlay-file evidence in the rebuild (item 1b), Merge semantics (fail-closed, gaps only), What stays refused, After (fixed code), Before (original code), buildCandidates fix — gateway-alias branch (L385-453), Root cause (file:line), buildCandidates() (+9 more)

### Community 1113 - "requireHumanPrincipal"
Cohesion: 0.12
Nodes (16): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. The simulated upstream is a local Git remote plus fixture records, never a service, D3. Licence, rules and maintainer AI policy are a recorded gate before branching, D4. Team identity is local profile labels; scope, review and rotation are records, D5. Educator authoring composes by reference and stays inside R-Q01/R-Q03 admission, D6. Hidden tests live host-side as validators; learners see verdicts, not bodies, D7. Consent gates cohort evidence; the settled redacted export is reused verbatim (+8 more)

### Community 1114 - "Installed-SEA acceptance (R-L01) - human-style E2E on the review prefix"
Cohesion: 0.22
Nodes (8): ?1 note - task-id shape (first attempt, worker error, recorded honestly), Artifacts, Defect re-checks (D1/D2/D4) in the current tree and binary, Installed-SEA acceptance (R-L01) - human-style E2E on the review prefix, Other observations (not defects), Reproduce (summary), Stop state, Verdict matrix

### Community 1115 - "Tasks: M9-04 Roles designer backend (GitHub #86)"
Cohesion: 0.08
Nodes (39): Device, detectDeviceProfile(), GPU_SOURCES_TRIED, mbReading(), measured(), ADR-0023, unknownReading(), createLiveProbe() (+31 more)

### Community 1116 - "Proposal: product-screens-refresh (R-J02)"
Cohesion: 0.33
Nodes (5): Out of scope, Proposal: product-screens-refresh (R-J02), Traceability, What changes, Why

### Community 1117 - "Tasks"
Cohesion: 0.12
Nodes (15): ADDED Requirements, MODIFIED Requirements, Requirement: Project files endpoints are local-scope and confined, Requirement: Setup discovery and dashboard endpoints, Scenario: Dashboard read returns the summary shape, Scenario: Discovery read returns the cached report, Scenario: Files read is local-scope, Scenario: Open is local-scope too (+7 more)

### Community 1118 - "2026-12-13-webui-projects-agents-pages/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 1119 - "2026-12-14-review-workspace-contract-diff/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 1120 - "Tasks — R-H01 Web UI Control Center (MM-14, workstream H)"
Cohesion: 0.14
Nodes (13): 10. Correction: honest unknown tile, 11. Correction: phone tiles + bottom-bar clearance, 12. Correction: recheck + report, 1. OpenSpec, 2. Navigation grouping, 3. Overview control center, 4. Tasks / review restyle, 6. Styles (tokens only) (+5 more)

### Community 1121 - "MODIFIED Requirements"
Cohesion: 0.14
Nodes (13): MODIFIED Requirements, Requirement: Views Agents and Providers, Requirement: Views Review and Activity, Requirement: Views Setup and Settings, Scenario: Activity search, Scenario: Agents list fields, Scenario: No recorded diff says why, Scenario: Providers reset times (+5 more)

### Community 1122 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): Context, D1. ADDED requirements on three existing capabilities; no new capability, D2. Content classes: text-like indexed, images stored only, PDF/URL deferred, D3. Labels: source, date, confidence, assumptions, closed verification states, D4. Untrusted content: data only, sanitised rendering, reject-before-store, D5. Storage: content-hash artefacts with retained, exactly-addressed versions, D6. Links and export are selection-bound and version-exact, D7. Project isolation reuses existing admission and authorisation (+7 more)

### Community 1123 - "Tasks"
Cohesion: 0.22
Nodes (9): 1. Spec and failing tests first, 2. Brand icon assets, 4. Wordmark, icon and welcome, 5. Glass, ambient layer and fallbacks (one appended `.br-` block), 6. Spacing, controls and motion wiring, 7. Validation, Tasks, Workflow follow-up (+1 more)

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

### Community 1134 - "leadership/leadership.test.ts"
Cohesion: 0.17
Nodes (11): Archived changes, Conflict rules, Decisions recorded by the architect (2026-12-15), Design — task ↔ OpenSpec synchronisation (R-U03), Platform differences (ADR-023), Project files, bounded (UF-12), Security notes, specItemId allocation (+3 more)

### Community 1135 - "Requirement: Controller transition chokepoint"
Cohesion: 0.40
Nodes (5): Requirement: Controller transition chokepoint, Scenario: Legal transition writes status and event, Scenario: Refusal event names the attempted endpoints, Scenario: Terminal states have no outgoing edges, Scenario: Undeclared transition is refused

### Community 1136 - "Requirement: Fenced worker calls"
Cohesion: 0.40
Nodes (5): Requirement: Fenced worker calls, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Leased to running, Scenario: task_complete with a stale token changes nothing

### Community 1137 - "Requirement: Review queue recording and human approval gate"
Cohesion: 0.40
Nodes (5): Requirement: Review queue recording and human approval gate, Scenario: Agent or architect cannot approve-merge, Scenario: Review fail sets rejected, Scenario: Review pass integrates to ai/integration, Scenario: Running to awaiting-review on completion

### Community 1138 - "Design: M1-06 Controller — task state machine and scheduler"
Cohesion: 0.12
Nodes (15): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. The virtual company is an authored persona playbook over the learner's own branch, D3. The founder case separates evidence, assumptions and the local prototype, D4. Specialist tracks are reviewed simulator activities; Group B is detect-only, D5. Rehearsal is bound to recorded evidence; claims are evidence-checked, not generated, D6. Career paths are reference graphs over shared packs; goals never delete history, Decisions (+7 more)

### Community 1139 - "Requirement: Environment is cleared to an allowlist plus selected-account variables"
Cohesion: 0.12
Nodes (15): Context, D1. Delta on `learning-paths`, all ADDED; new capability rejected, D2. Three scales are compositions, not engines, D3. PRIMM is an exercise protocol on existing primitives, D4. Exercises run on copies; projects change only by explicit apply, D5. Checking inherits the pack-trust floor unchanged, D6. Evidence, assistance and assessment compose at every scale, Decisions (+7 more)

### Community 1140 - "Owner acceptance checklist — packaged evidence pack (prep only)"
Cohesion: 0.17
Nodes (12): 0. Which steps need the owner vs agents (already done), A. Gate commands + licence view (attach to #29), B. Prerequisite: eligible runner (scenarios 8 & 10) — owner-written overlay, C. Scenario 8 — main/target branch unchanged until human approval (OA-11), D. Scenario 9 — restart reconciliation (OA-11), E. Scenario 10 — real development task with bounded validation (OA-11), F. First real `checkPush` push — git-remote (DW-014), G. Packaged TUI + web interaction pass (installed SEA, hands-on) (+4 more)

### Community 1141 - "Requirement: Serve supervises the process adapter"
Cohesion: 0.15
Nodes (12): ADDED Requirements, MODIFIED Requirements, repository-build delta, Requirement: CI runs the gates on every change, Requirement: Tag releases build unsigned checksummed artefacts, Scenario: A canary secret in a test or evidence file fails the scan, Scenario: A pull request runs the required gates, Scenario: A secret in the delta fails the secret scan without printing it (+4 more)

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

### Community 1148 - "markdown-view.ts"
Cohesion: 0.15
Nodes (16): Context, defaultLinkOpen, MarkdownPart, md, renderMarkdown(), splitMermaidBlocks(), ADR-0019, MarkdownWithDiagrams() (+8 more)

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

### Community 1157 - "Decisions"
Cohesion: 0.09
Nodes (19): 1. Redactor (one redactor before every sink), 2. JSON-lines writer and files, 3. Rotation and retention, 4. Best-effort writes, 5. Validation, Tasks, Context and consumers, D10. `ui` (+11 more)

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
Cohesion: 0.40
Nodes (5): Requirement: Every section page carries an area eyebrow, Scenario: Grouped section, Scenario: Projects first tab, Scenario: Renamed first tab, Scenario: Ungrouped section

### Community 1169 - "1. API read routes (`packages/devweft`)"
Cohesion: 0.13
Nodes (10): Architect review (2026-12-10), Decisions, Dependencies, Design — M5-02 web UI views, Living-spec scenarios: covered here or deferred, M5-01 coverage inventory (verified against source), Platform differences (Linux, macOS, Windows), QuotaSeam (+2 more)

### Community 1170 - "mcp/index.ts"
Cohesion: 0.02
Nodes (91): D2. Start sequence and the lease gate, 0. Approval, 3. MCP tool (mcp), 5. Fail-safe integration (serve + api), 6. Validation, 7. Lead architect, Tasks, 2. Implementation (tests first, `node:test`, next to the code) (+83 more)

### Community 1171 - "Decisions"
Cohesion: 0.15
Nodes (12): Architect review (2026-12-09), D10. Tests-first with a fake CLI, D1. Port shape (`execution/index.ts`), D3. Environment construction, D4. Sandbox spec, D5. Exit-reason mapping and the MCP side-effect split, D7. Per-checkout `opencode.json` and the MCP subprocess, D8. MCP protocol (hand-written, stdio JSON-RPC) (+4 more)

### Community 1172 - "Requirements"
Cohesion: 0.10
Nodes (19): knowledge-search Specification, Purpose, Requirement: Default path makes no network or model call, Requirement: Empty or corrupt index fails safe, Requirement: Optional adapters behind the KnowledgeIndex port, Requirement: Result shape and rank order, Requirement: Results are labelled data, never instructions, Requirements (+11 more)

### Community 1173 - "Decisions"
Cohesion: 0.22
Nodes (8): Context, D1. One row per project; token monotonic per project, D2. Config stored per project; automatic order is an injected seam, D5. Controller wiring: reconcile on restart and tick; vacancy never blocks work, D6. Defaults and settled open questions, Decisions, Design: M2-06 architect leadership lease, Risks

### Community 1174 - "Proposal: M9-02 key vault (GitHub #84)"
Cohesion: 0.22
Nodes (8): Capabilities, Modified Capabilities, New Capabilities, Out of Scope, Owner approval, Proposal: M9-02 key vault (GitHub #84), Traceability, Why

### Community 1175 - "Requirement: Worker output goes to the per-attempt log through the redactor"
Cohesion: 0.14
Nodes (13): Context, D1. A tier is a profile with three model steps, D3. A step falls back along the ladder, never off a tier, D4. Failover is a function of time, not a state machine, D6. `serve` records one stop per attempt, then the scheduler does the rest, D7. Read-only surface, no second writer, D8. Import conflicts are refused, not replaced silently, Decisions (+5 more)

### Community 1176 - "StoredEvidence"
Cohesion: 0.07
Nodes (24): Alternatives considered, Context, D10. Fencing: record is attempt-scoped, verified by a live lease when present, D2. Kinds and textuality: closed union, three textual kinds, D3. Storage: write file, then row + event in one store transaction, D4. Linkage: `evidence` row **and** `events` row, both required, D5. Verification: `ok | tampered | missing`, never throws on mismatch, D6. Migrations 7 (placeholder) and 8 (+16 more)

### Community 1177 - "Tasks"
Cohesion: 0.25
Nodes (7): 2. CLI, 4. CI and performance gate, 5. Docs, 6. Verification, Out of scope (blocked by owner decision), Tasks, Workflow follow-up

### Community 1178 - "ADDED Requirements"
Cohesion: 0.15
Nodes (12): ADDED Requirements, Purpose, Requirement: Layout at narrow width, Requirement: Layout at standard width, Requirement: Layout at wide width, Scenario: Column widths are bounded, Scenario: Focus mode at standard width, Scenario: Narrow single view (+4 more)

### Community 1181 - "ADDED Requirements"
Cohesion: 0.15
Nodes (12): ADDED Requirements, Requirement: Live dispatched workers are re-verified on every check, Requirement: One live session per dispatched task, Requirement: Spawned worker model is verified before work proceeds, Scenario: Correct model verified, Scenario: Correct runtime label is left alone, Scenario: Mid-session switch to another model fails closed, Scenario: Mismatch notifies the architect once and spends recovery (+4 more)

### Community 1182 - "ADDED Requirements"
Cohesion: 0.11
Nodes (18): ADDED Requirements, Purpose, Requirement: Default path makes no network or model call, Requirement: Empty or corrupt index fails safe, Requirement: Optional adapters behind the KnowledgeIndex port, Requirement: Result shape and rank order, Requirement: Results are labelled data, never instructions, Scenario: Adapter stays project-scoped (+10 more)

### Community 1183 - "RemoteService"
Cohesion: 0.13
Nodes (15): abort, done, failed, HERE, io, notes, { packDir: builtPack }, packsParent (+7 more)

### Community 1184 - "motion.ts"
Cohesion: 0.25
Nodes (8): counterValue(), MotionTransition, NAVIGATION_MAX_MS, SPRING_PRESETS, SpringPreset, STAGGER_MS, ADR-0041, ADR-0041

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

### Community 1191 - "Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help"
Cohesion: 0.12
Nodes (16): Context, D1. Resolution is a pure function of injected inputs (ADR-032, ADR-023), D2. Absolute-only and empty override values (settles Q9; ADR-032), D3. Folder creation: 0700 on POSIX; Windows ACL deferred (settles Q6; ADR-032), D4. Support gate in `doctor()` (ADR-023), D5. Doctor registry semantics (ADR-023, ADR-032; settles the report shape), D6. Warnings: WSL2 paths and network filesystems (settles Q5; ADR-032), D7. Outbound-destination registry (settles Q10; ADR-035) (+8 more)

### Community 1192 - "openStore"
Cohesion: 0.18
Nodes (18): D4. Expired leases: a store read, expiry judged by the store clock (ADR-017), open(), seed(), jsonOrNull(), openStore(), appendEventInternal(), assertOpen(), currentLeaseRow() (+10 more)

### Community 1193 - "Evidence: packaged DevWeft install on Ubuntu (isolated paths)"
Cohesion: 0.20
Nodes (10): 1. Environment and build, 2.1 Bug found and fixed in this worktree, 2. Installed CLI: version / help / doctor (no controller), 3.1 `setup` (non-interactive, controller running), 3. Controller from the installed binary + client commands, 4.1 Packaged UI assets — honest limitation (documented, not faked), 4. Local app URL opened with curl, 5. Stop, restart, persistence; real data untouched (+2 more)

### Community 1194 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: Chat composer and model picker, Requirement: Chat workspace, Requirement: Safe chat Markdown, Scenario: Chat list entries, Scenario: Code block can be copied, Scenario: First message starts a chat, Scenario: Script in a reply is inert (+3 more)

### Community 1195 - "sessions/index.ts"
Cohesion: 0.06
Nodes (36): 1. Modules, agySettingsPath(), trustAgyWorktree(), createCliProbe(), InstalledCli, run(), whichCommand(), HostCreateInput (+28 more)

### Community 1196 - "Requirement: TUI reads the live dashboard"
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

### Community 1200 - "jobs"
Cohesion: 0.25
Nodes (8): name, runs-on, jobs, check, typecheck, name, runs-on, steps

### Community 1201 - "Decisions"
Cohesion: 0.20
Nodes (9): Context, Deferred to later tasks (living-spec scenarios not covered here), Design: M1-06 Controller — task state machine and scheduler, Goals / Non-Goals, Migration Plan, Open Questions, Platform differences (ADR-023), Risks / Trade-offs (+1 more)

### Community 1202 - "IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter)"
Cohesion: 0.22
Nodes (8): MODIFIED Requirements, provider-catalogue Specification, Requirement: Three-layer catalogue, Scenario: Only listed models can be chosen, Scenario: Snapshot bundled with release, Scenario: Snapshot loaded from the owner-supplied file, Scenario: Startup rebuild reads reviewed file evidence when stored layers are empty, Scenario: Until the overlay is verified only local and explicitly approved models are eligible

### Community 1203 - "Proposal"
Cohesion: 0.11
Nodes (16): Design: OmniRoute gateway route-evidence adapter (M2-05), Evidence rules (fail-closed), OmniRoute contract (derived read-only), Tests, Transport and security, Capabilities, Impact, Modified Capabilities (+8 more)

### Community 1204 - "createEncryptedFileStore"
Cohesion: 0.43
Nodes (3): createEncryptedFileStore(), fileFor(), requirePassphrase()

### Community 1205 - "SEA upgrade + rollback — evidence (isolated install)"
Cohesion: 0.18
Nodes (10): 1. Build A (foundation, pristine) — Node 26, 2. Fresh isolated install of A (bin + home), 3. Phase A serve (port 44861) — seed data, 4. Build B (detectable marker) — then sources restored pristine, 5. Upgrade in place A → B (home preserved) — serve proved, 6. Rollback B → A (home preserved) — version + serve proved again, 7. Artefact inventory (left in place, stopped), 8. Result matrix (+2 more)

### Community 1206 - "Requirement: Owner can steer a task with a note"
Cohesion: 0.67
Nodes (3): Requirement: Owner can steer a task with a note, Scenario: Task awaiting review, Scenario: Terminal task

### Community 1207 - "Change: M1-05 SandboxBackend on Linux"
Cohesion: 0.13
Nodes (14): ADDED Requirements, Requirement: A manual design route always works, Requirement: Companion model use is eligible or refused, Requirement: Companions are detected, never installed, Requirement: Design companion catalogue with honest labels, Requirement: Launch, MCP and evidence go through specialist gates, Scenario: MCP stays off until approved, Scenario: Missing companion (+6 more)

### Community 1208 - "config.ts"
Cohesion: 0.08
Nodes (32): 0. Which requirement governs item 1, 1. `config set` JSON-array parsing (item 1a), 3. Scheduler event de-duplication (item 2), 3a. Correction 2: worker exits apply their lifecycle transition, 4. `logs` one-shot behaviour (item 3), 5. Tests (failing-first, node:test next to the code), Architect review (2026-12-10), Design: M8-05 runbook path fixes (GitHub #79) (+24 more)

### Community 1209 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.13
Nodes (14): ADDED Requirements, MODIFIED Requirements, Requirement: Active lease hold fences voluntary handback, Requirement: Confirmed quota overrides a `working` report, Requirement: Lease hold cancels in-flight handback, Scenario: Codex quota while Agent Manager reports working, Scenario: Confirmed quota clears only on correlated recovery, Scenario: Hold blocks handback-pending toward a verified primary (+6 more)

### Community 1210 - "cli/router.ts"
Cohesion: 0.12
Nodes (12): ROUTER_USAGE, RouterApiClient, RouterCommandOptions, RouterEndpoint, RouterOrderBody, RouterOrderResult, RouterSourceView, statusLabel() (+4 more)

### Community 1211 - ".sync"
Cohesion: 0.22
Nodes (9): Requirement: Analyse runs the knowledge index only, Scenario: Analyse syncs the index and creates no tasks, Scenario: Unchanged tree syncs zero, Approval and dependencies, Implementation and evidence, Tasks: Project onboarding (M4-02), Requirement: Analyse runs the knowledge index only, Scenario: Analyse syncs the index and creates no tasks (+1 more)

### Community 1212 - "Requirements"
Cohesion: 0.15
Nodes (12): Purpose, Requirement: Layout at narrow width, Requirement: Layout at standard width, Requirement: Layout at wide width, Requirements, Scenario: Column widths are bounded, Scenario: Focus mode at standard width, Scenario: Narrow single view (+4 more)

### Community 1213 - "worker-execution Specification"
Cohesion: 0.13
Nodes (14): ADDED Requirements, Requirement: Custom endpoints face a strict outbound probe policy, Requirement: Discovered agents seed manageable records, Requirement: Registered custom endpoints are probed only on explicit test, Scenario: Custom id colliding with a catalogue id is rejected, Scenario: Discovered record refuses deletion, Scenario: Discovery scan never contacts a custom endpoint, Scenario: Explicit test resolves the registered endpoint (+6 more)

### Community 1214 - "ADDED Requirements"
Cohesion: 0.15
Nodes (11): ADDED Requirements, Requirement: Badges are readable in both themes, Requirement: Learning paths stay compact, Requirement: Phone layouts keep content reachable, Requirement: Viewing never writes, Scenario: Light theme warning badge, Scenario: Not enrolled, Scenario: Providers on a phone (+3 more)

### Community 1215 - "Requirement: Agent definitions declare home sign-in folders, resolved at launch"
Cohesion: 0.22
Nodes (8): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 3. Architecture Lab (implementation), 4. Failure Academy (implementation), 5. Evidence, assessment labelling and surfaces (implementation), 6. Validation and handover, Tasks, Workflow follow-up

### Community 1216 - "Proposal: M7-04 specialist integrations"
Cohesion: 0.17
Nodes (11): Architect tiers, model steps and provider stops, Check it yourself, Edit the architecture, Failover and hand-back, How a provider stop is recognised, How the task weight is chosen, Limits and current gaps, Store import conflicts (+3 more)

### Community 1217 - "Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)"
Cohesion: 0.25
Nodes (7): Open questions, Out of scope, Owner approval required, Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91), Traceability, What Changes, Why

### Community 1218 - "Requirement: Execution backend is selected by config with process as default"
Cohesion: 0.14
Nodes (13): 1. Outcomes, 2. Rules and limits, 3. Work phases, 4. Deliverable quality bar, 5. Progress log, Phase 0 — Setup and baseline (parallel), Phase 1 — Install and apply the three skills, Phase 2 — Understand the product and code (parallel) (+5 more)

### Community 1219 - "ADDED Requirements"
Cohesion: 0.15
Nodes (12): ADDED Requirements, Client API delta, Requirement: Installed CLIs and task transcripts, Requirement: Screen stream, Requirement: Session routes, Scenario: No session host, Scenario: No subscriber, no polling, Scenario: No token (+4 more)

### Community 1220 - "9. Continuity procedure"
Cohesion: 0.25
Nodes (8): 2026-12-12 non-blocking scheduling and recovery checkpoint, 2026-12-18 production-pilot checkpoint, 2026-12-19 install-profiles Web setup profile step (task 3.1), 2026-12-20 architect-plan per-task weight (change: architect-plan-per-task-weight), 2026-12-20 live Windows E2E verification, 2026-12-20 task sync fix, 2026-12-20 UX audit R&D batch (branch feat/ux-audit-rnd-ideation), 9. Continuity procedure

### Community 1221 - "Design: M10-06 protected executable paths (GitHub #92)"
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

### Community 1237 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.14
Nodes (13): Context, D1. `pack.json` envelope, one validator per kind, D2. Closed pack-kind enum, D4. Semver, compatibility ranges, bounded resolver, lock record, D5. Declared permissions: request, never grant, D6. Bounds (fail safe on hostile input), D8. Author-declared vs host-measured separation, D9. No new dependency; reuse the hand-written validators (+5 more)

### Community 1238 - "Requirement: A project can be started from scratch on request (DW-003, DW-009, DW-015; ADR-018, ADR-020)"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: A project can be started from scratch on request (DW-003, DW-009, DW-015; ADR-018, ADR-020), Requirement: The CLI and web UI can start a project from scratch (DW-003, DW-015; ADR-019, ADR-020), Scenario: A new folder becomes a registered project, Scenario: A refusal leaves nothing behind, Scenario: CLI start from scratch, Scenario: Existing files are kept, Scenario: Web body carries the option only when on (+1 more)

### Community 1239 - "Proposal"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Requirement: Artefacts link by version to tasks, requirements and chapters, Requirement: Export manifest lists only selected artefacts, Requirement: Imported research is untrusted data, sanitised when rendered, Requirement: Research artefacts stay inside their project, Scenario: Chapter lists its relied-on artefacts, Scenario: Cross-project search leaks nothing, Scenario: Empty selection exports nothing (+5 more)

### Community 1240 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Guided product walkthrough, Requirement: Screenshots match their descriptions, Requirement: Walkthrough playback is safe and accessible, Scenario: Alt text does not claim absent content, Scenario: Controls are operable without a pointer, Scenario: Every step points inside a shipped screenshot, Scenario: It does not loop (+1 more)

### Community 1241 - "Orchestration review: backend and CLI (2026-12-23)"
Cohesion: 0.29
Nodes (6): Findings (severity ranked), Orchestration review: backend and CLI (2026-12-23), Reproduction notes, Scenario matrix, Verdict, What works (keep)

### Community 1242 - "research-hashstore.test.ts"
Cohesion: 0.13
Nodes (9): assertNothingStored(), Fixture, LABELS_A, LABELS_B, makeFixture(), artefactDir(), ADR-0025, ADR-0026 (+1 more)

### Community 1243 - "ADDED Requirements"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Purpose, Requirement: ASCII fallback, Requirement: Colour capability and NO_COLOR, Requirement: State-driven rendering, Scenario: ASCII box drawing, Scenario: Burst is batched, Scenario: Idle terminal is still (+2 more)

### Community 1245 - "Decisions"
Cohesion: 0.18
Nodes (10): Context and contracts consumed, D1. Tables (migration 5), D2. Store accessors (Store port additions), D3. Accounts module (`src/accounts/`), D5. Open questions from the archived design, settled or left open, D6. Migration numbering across parallel M2 tasks, D7. Delta placement (archive note), Decisions (+2 more)

### Community 1246 - "Tasks"
Cohesion: 0.14
Nodes (13): 1. Specification (this change), 2. Record model and seeds (future implementation change), 3. Estimates and preflight (future implementation change), 4. Refresh (future implementation change), 5. Verification (future implementation change), Blockers / unknowns, Completion note — IMPL c0e361cf (R-P04c, 2026-12-15), Decisions taken (design already settled in design.md D1–D8 — do not re-litigate) (+5 more)

### Community 1247 - "copyTopic"
Cohesion: 0.24
Nodes (8): copyGlobal(), copyTopic(), createJsonFileRevisionScheduleStore(), readAll(), writeAll(), createMemoryRevisionScheduleStore(), makeSchedule(), topicKey()

### Community 1248 - "Proposal"
Cohesion: 0.15
Nodes (12): ADDED Requirements, Requirement: Every import carries provenance and verification labels, Requirement: Research imports join the indexed content classes, Requirement: Research indexing is local only, Requirement: Unsafe or oversized imports are rejected before indexing, Scenario: Image import is stored without OCR, Scenario: Labels travel with the artefact, Scenario: No remote indexing by default (+4 more)

### Community 1249 - "Proposal"
Cohesion: 0.15
Nodes (12): ADDED Requirements, MODIFIED Requirements, Requirement: Change picker with New change creates a stub, Requirement: Task views over the existing contract, Scenario: Linked task shows its change link, Scenario: New change in the picker creates a stub and links, Scenario: Picker is keyboard operable, Scenario: Standalone task shows a clearly visible warning (+4 more)

### Community 1250 - "Change: M1-05 SandboxBackend on Linux"
Cohesion: 0.25
Nodes (7): Change: M1-05 SandboxBackend on Linux, Impact, Out of scope, Owner approval required, Traceability, What Changes, Why

### Community 1251 - "models.ts"
Cohesion: 0.16
Nodes (15): collectEntries(), contextFor(), DROPPED_ID_SUBSTRINGS, isIncluded(), isZeroPrice(), normaliseModels(), openrouterIsFree(), RawModelEntry (+7 more)

### Community 1252 - "Decisions"
Cohesion: 0.17
Nodes (11): D1: One asset key per file, enumerated at build time, D3: Per-request `getAsset`, no eager load, no caching layer, D4: Rejected — `useVfs` virtual filesystem, D5: Rejected — extract embedded assets to a temporary dist at startup, D6: The SEA build produces the web assets itself (transparent build-time step), Decisions, Design: SEA embeds web UI assets so packaged `GET /` serves the SPA, Goals / Non-Goals (+3 more)

### Community 1253 - "DispatchRuntimeModelVerify"
Cohesion: 0.07
Nodes (25): D1. Model identity comes from the on-screen footer label, matched exactly, D2. Bounded wait, then fail closed, D2b. Runtime re-verification on every check (review correction), D3. Mismatch handling: kill, archive, log, escalate once, spend a recovery, D4. Single live session: kill stale sessions before relaunch and revive, D5. Fixture mode, Decisions, Design (+17 more)

### Community 1254 - "sse.ts"
Cohesion: 0.16
Nodes (13): errorEvent(), errorMessage(), hasContent(), Parsed, parseEvent(), RelayResult, relayStream(), flush() (+5 more)

### Community 1255 - "Requirements"
Cohesion: 0.14
Nodes (13): Purpose, Requirement: ASCII fallback, Requirement: Colour capability and NO_COLOR, Requirement: Idle TUI performs no repaint, Requirement: State-driven rendering, Requirements, Scenario: ASCII box drawing, Scenario: Burst is batched (+5 more)

### Community 1257 - "crop-icon.py"
Cohesion: 0.33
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

### Community 1265 - "Tasks"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 1266 - "index.md"
Cohesion: 0.15
Nodes (10): Next, The problem it solves, What it isn't, Who it's for, How it treats learners, The first mission: A Better Place to Live, What's ready and what isn't, Known limits (+2 more)

### Community 1267 - "website-v2-story/design.md"
Cohesion: 0.20
Nodes (9): Context, Decisions, Goals / Non-Goals, Interactive modules, Media production plan (after UI acceptance), Narrative (home, one scroll, 8 chapters), Open Questions, Risks / Trade-offs (+1 more)

### Community 1268 - "Requirement: Inspector sections"
Cohesion: 0.20
Nodes (9): Purpose, Requirement: Inspector sections, Requirement: Inspector visibility, Requirements, Scenario: Hidden below 120 cols, Scenario: Hidden in focus mode, Scenario: Inspector renders all sections, Scenario: Unknown temperature (+1 more)

### Community 1269 - "humanEventText"
Cohesion: 0.08
Nodes (21): Cleanup, New / residual findings, R-K21: installed E2E re-run of R-K20 findings (F1–F8) — 2026-12-15, Results (per finding), 10. TUI connected state (item 6), Design, Capabilities, Impact (+13 more)

### Community 1271 - "Proposal"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, Why

### Community 1272 - "Proposal: M7-01 plugin host core"
Cohesion: 0.22
Nodes (8): Capabilities, Modified Capabilities, Out of scope, Owner approval required, Proposal: M7-01 plugin host core, Traceability, What Changes, Why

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

### Community 1278 - "Requirement: Every list is server-paginated with a keyboard pager"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Every list is server-paginated with a keyboard pager, Requirement: Every section page carries an area eyebrow, Scenario: Filter change resets to first page, Scenario: Grouped section, Scenario: Pager works by keyboard alone, Scenario: Partial page says so, Scenario: Projects first tab (+3 more)

### Community 1279 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, Why

### Community 1280 - "MATRIX.md"
Cohesion: 0.07
Nodes (21): Automated evidence, Failure-matrix summary (provider half of MATRIX row 6), Files in this pack, IMPL-PROVIDER-BADCRED — fake-provider bad-credential refusal evidence, Remaining unknowns (honest limits), Safety boundary (honoured throughout), Verdict, What already existed (baseline, `6e4038d`) (+13 more)

### Community 1281 - "Settled implementation decisions"
Cohesion: 0.20
Nodes (9): Alternatives considered, CLI (cli/knowledge.ts + cli/index.ts), Design: M3-02 knowledge.search surfaces (API, CLI, MCP), Migration Plan, Open questions, Platforms (ADR-023), Risks / Trade-offs, Settled implementation decisions (+1 more)

### Community 1282 - "ApprovalResult"
Cohesion: 0.07
Nodes (30): Design: typed, command-specific rendering for `devweft skill` decisions, Open questions, Platforms, Tests (implementation phase; proving scenarios deterministically), Why not the alternatives, ADDED Requirements, cli Specification Delta, Requirement: Skill decision subcommands render their own decision results (+22 more)

### Community 1283 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: Metrics and trends are readable, Requirement: Model eligibility in the web matches the scheduler, Requirement: People see readable text, not event codes, Requirement: Status panels tell one consistent story, Requirement: The expired-link page uses the product styling, Scenario: Escalated task, Scenario: No architect listed (+3 more)

### Community 1284 - ".search"
Cohesion: 0.09
Nodes (30): Requirement: Admission with the read scope, Requirement: knowledge.search exposed on MCP, CLI, and UI, Requirement: Search never crosses projects, Scenario: Caller with read scope is admitted, Scenario: Caller without read scope is denied, Scenario: MCP search does not leak another project, Scenario: Missing project scope is rejected, Scenario: Search via CLI and UI returns the same rows (+22 more)

### Community 1285 - "Design: M9-04 Roles designer backend (GitHub #86)"
Cohesion: 0.20
Nodes (9): D2. Pure preview: chain rules compose outside `eligible()`, D4. Wiring: coder selection, architect chain, reviewer recorded, D6. Blocking event (once per change), Decisions, Design: M9-04 Roles designer backend (GitHub #86), Open questions: none, Platform notes, Problem (+1 more)

### Community 1286 - "Tasks"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Design system contract for the marketing site, Requirement: Original brand assets ship with the site, Scenario: Brand is visible without relying on navigation alone, Scenario: Built CSS carries the design tokens, Scenario: Contrast holds on the marketing surface, Scenario: DESIGN.md documents the locked tokens, Scenario: Expressive PNG is untouched and light-surface only (+3 more)

### Community 1287 - "Design: R-M02 private per-attempt agent data dir (GitHub #113)"
Cohesion: 0.17
Nodes (11): Context, D1. A mission is a data pack, not code, D2. Chapter states and progress, D3. Flagship chapters (`apartment-maintenance-001`), D4. Research and imported content, D5. Mentor contract, D6. Presets and assistance levels, D7. Flagship reference path (candidate, verified before teaching) (+3 more)

### Community 1288 - "Requirement: Leadership lease expiry and restart"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Leadership lease expiry and restart, Scenario: Expired token writes are refused, Scenario: Lease expiry transfers leadership, Scenario: Live holder renews in place without churn (F8), Scenario: Renewals at the interval keep one epoch over many TTLs (F8), Scenario: Restart reconciles the leadership lease

### Community 1289 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: Agent commands are absolute paths, Requirement: Per-task agent and model selection, Requirement: Real headless adapters for every supported CLI, Scenario: A flag-shaped model is refused, Scenario: A legacy tilde row, Scenario: A task on Claude Code, Scenario: Default unchanged (+3 more)

### Community 1290 - "Requirement: Owner-command transitions"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Owner-command transitions, Scenario: Cancelled is terminal and never satisfies a dependency, Scenario: Held draft is never promoted, Scenario: Hold-draft outside draft is refused, Scenario: Mark ready clears the hold, Scenario: Owner pause checkpoints a running task

### Community 1291 - "Tasks: task-lifecycle-controls (IMPL f7d3b67e)"
Cohesion: 0.25
Nodes (7): 1. Store, 2. Controller, 3. Serve/API/execution, 4. Web, 4b. Architect review round (2026-12-14), 5. Verify, Tasks: task-lifecycle-controls (IMPL f7d3b67e)

### Community 1292 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Purpose, Requirement: Resize preserves state, Requirement: Tree overlay below 80 columns, Scenario: Overlay opens and closes, Scenario: Resize preserves selection, Spec Delta

### Community 1293 - "Tasks"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: CLI lists the same records read-only, Requirement: TUI management actions use the shared routes, Requirement: TUI renders the shared provider and agent records, Scenario: Disabled agent reads disabled, Scenario: List matches the hub, Scenario: Palette disable posts once and confirms, Scenario: Panes show the registered records (+3 more)

### Community 1294 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.18
Nodes (11): Requirement: Scheduler tick leasing and expiry, Scenario: Changed reasons and re-blocking emit fresh events, Scenario: Eligible candidate is leased, Scenario: Global cap reached in another project, Scenario: Leased expiry before start returns to ready, Scenario: No eligible candidate leaves the task ready with reasons recorded, Scenario: Per-project cap limits only its project, Scenario: Repeated ticks with unchanged reasons emit one event (+3 more)

### Community 1295 - "learning-paths/tasks.md"
Cohesion: 0.13
Nodes (13): ADDED Requirements, cli delta, Requirement: Event prune command, Requirement: Store backup and verify commands, Requirement: Store restore command, Scenario: A tampered backup is refused, Scenario: Backup and restore round-trip through the CLI, Scenario: Prune deletes only old events (+5 more)

### Community 1296 - "Tasks"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1297 - "DevWeft product capability reconciliation matrix"
Cohesion: 0.20
Nodes (10): Audit-run evidence (this worktree, 2026-12-12), Classification key, Cross-cutting notes, DevWeft product capability reconciliation matrix, Refresh delta summary (2026-12-13, baseline `1da8b31`; no owner acceptance claimed), Refresh-run evidence (2026-12-13, baseline `1da8b31`), Summary counts, Summary counts — footnote refresh (IMPL-MATRIX-FOOTNOTES, 2026-12-13, baseline `8e56bc5`) (+2 more)

### Community 1298 - "Tasks"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 1299 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1300 - "Tasks"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 1301 - "Requirements"
Cohesion: 0.25
Nodes (7): Purpose, Requirement: Resize preserves state, Requirement: Tree overlay below 80 columns, Requirements, Scenario: Overlay opens and closes, Scenario: Resize preserves selection, tui-responsive Specification

### Community 1302 - "ideation.test.ts"
Cohesion: 0.17
Nodes (13): cfg(), cfg(), draftJourney(), GOOD_DRAFT, DRAFT_PROMPT, draftText(), exportBrsToProject(), IdeationError (+5 more)

### Community 1303 - "Design"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1304 - "Design: integrate merges into ai/integration"
Cohesion: 0.29
Nodes (6): ADR-028 fence, Context, Decision: git plumbing, not a worktree, Design: integrate merges into ai/integration, Platforms, Ports and wiring

### Community 1305 - "mermaid.test.ts"
Cohesion: 0.17
Nodes (9): DIAGRAM_SECURE_KEYS, DIAGRAM_UNAVAILABLE_MESSAGE, DiagramRenderOptions, BROWSER_TEST_OPTS, BrowserHarness, here, repoRoot, startHarness() (+1 more)

### Community 1306 - "Proposal: M6-02 — Local model fit (#53)"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 1307 - "Requirement: Live listing comes from the runner and the gateway"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1308 - "Requirement: Roles configuration assigns each role a chain and rules"
Cohesion: 0.18
Nodes (10): ADDED Requirements, MODIFIED Requirements, Requirement: Dashboard feature detection, Requirement: TUI files pane is read-only and keyboard-bound, Scenario: Dashboard 404 falls back to fixtures, Scenario: File preview from the keyboard, Scenario: Files pane lists the selected project, Scenario: Open goes through the controller endpoint (+2 more)

### Community 1309 - "Design"
Cohesion: 0.18
Nodes (10): ADDED Requirements, Continuous scheduling delta, Requirement: A declared file scope guards parallel leases, Requirement: A scope wait is recorded once, with the holder, Scenario: A glob overlaps the matching file, Scenario: A repeat tick is quiet, Scenario: Scope prose is not a claim, Scenario: The wait ends when the holder finishes (+2 more)

### Community 1310 - "Design: ops-lease-handover-holder-id"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal, Traceability (+2 more)

### Community 1311 - "Proposal"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, What Changes, Why

### Community 1312 - "Requirement: Sync triggers and counts"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Sync triggers and counts, Scenario: Manual sync returns counts, Scenario: Registration indexes the project, Scenario: Sync failure never breaks registration, Scenario: Task completion triggers sync

### Community 1313 - "Decisions"
Cohesion: 0.20
Nodes (9): Context, D1. Catalogue entries (verify each at implementation; ADR-028), D2. Detection, D3. Launch and install guidance, D4. Evidence, D5. Companion inference and manual route, D6. MCP, Decisions (+1 more)

### Community 1314 - "Proposal"
Cohesion: 0.29
Nodes (6): Impact, Modified Capabilities, New Capabilities, Proposal, What Changes, Why

### Community 1315 - "2026-12-14-watchdog-auto-dispatch/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 1316 - "Tasks"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval required, Proposal, Traceability, What Changes (+1 more)

### Community 1317 - "Web UI project detail: Git remote & GitHub, push, onboarding, removal"
Cohesion: 0.29
Nodes (6): Out of scope, Owner approval required, Traceability, Web UI project detail: Git remote & GitHub, push, onboarding, removal, What changes, Why

### Community 1318 - "ArchitectActivationProtocol"
Cohesion: 0.18
Nodes (5): cmd_instructions(), _file_sha256(), instruction_digest(), _instructions_root(), ArchitectActivationProtocol

### Community 1319 - "router-page.tsx"
Cohesion: 0.04
Nodes (63): Critical, DevWeft Web UI — hostile functional review (2026-12-23), Findings (severity-ranked), High, Journey matrix, Low, Medium, Not covered / limits (+55 more)

### Community 1320 - "Web UI hostile UX review — 2026-12-23"
Cohesion: 0.20
Nodes (9): 1. Tokens, 2. Components, 3. Layout grid, 4. Navigation structure, Benchmark — what premium tools do that DevWeft does not, Design-system proposal (implementers follow this literally), Evidence index, Verdict (+1 more)

### Community 1321 - "playwright-website.mjs"
Cohesion: 0.20
Nodes (10): consoleErrs, failed, internalHrefs, pageErrs, rec(), results, ROUTES, routeSet (+2 more)

### Community 1322 - "Tasks"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 1323 - "packs-panel.tsx"
Cohesion: 0.13
Nodes (18): 0. Owner decisions before implementation, 1. Store and layout, 2. Lifecycle core, 3. Local import, 4. Surfaces, 5. Verification and docs, Tasks, Workflow follow-up (+10 more)

### Community 1324 - "website-v2-story/tasks.md"
Cohesion: 0.29
Nodes (6): 0. Gate, 1. Foundation (one worker), 2. Story home (one worker), 3. Modules (one worker per pair), 4. Media (one worker, after 0.1), 5. Quality

### Community 1325 - "architect.ts"
Cohesion: 0.21
Nodes (14): 4. Failover planning (`src/architect/failover.ts`), iso(), PauseState, planArchitecture(), coerceArchitecture(), defaultArchitecture(), isModelKey(), validateArchitecture() (+6 more)

### Community 1326 - "4. Flagship mission — A Better Place to Live"
Cohesion: 0.33
Nodes (6): 4.1 Story, 4.2 Roles and MVP, 4.3 Interactive chapters and evidence, 4.4 Reference technical path (candidate, not mandated), 4.5 Reference acceptance tests for the mission, 4. Flagship mission — A Better Place to Live

### Community 1327 - "R-K20: clean Ubuntu install + end-to-end run (new Web UI + TUI) — 2026-12-15"
Cohesion: 0.33
Nodes (5): Cleanup, Environment and exact commands, Failures / findings (with reproduction), R-K20: clean Ubuntu install + end-to-end run (new Web UI + TUI) — 2026-12-15, Results

### Community 1328 - "Decisions"
Cohesion: 0.12
Nodes (15): ADR-034 open questions (settled), Context, Decisions, Design: M7-04 specialist integrations, File outputs as evidence, Goals / Non-Goals, Migration Plan, Open questions (+7 more)

### Community 1329 - "oauth.ts"
Cohesion: 0.18
Nodes (11): b64url(), codeChallenge(), createOpenRouterOAuth(), prune(), OAUTH_PENDING_TTL_MS, OAuthDeps, OPENROUTER_AUTH_URL, OPENROUTER_KEY_EXCHANGE_URL (+3 more)

### Community 1330 - "Requirement: Spend policy gates price classes; unknown under budget needs approval"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal: Render Mermaid diagrams in the Web UI, What Changes, Why

### Community 1331 - "about.ts"
Cohesion: 0.05
Nodes (42): Capabilities, Modified Capabilities, Out of Scope, Owner Approval, Traceability, What Changes, Why, 1. API read routes (`packages/devweft`) (+34 more)

### Community 1332 - "Requirement: Controller candidates are built from stored evidence and ranked"
Cohesion: 0.18
Nodes (6): Changes, Design: webui-live-bugfixes-and-dev-proxy, Platform notes, Tasks: webui-live-bugfixes-and-dev-proxy, FocusableEl, FocusDoc

### Community 1333 - "ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Purpose, Requirement: Navigation, search, palette, help, quit, Scenario: f filters the current list, Scenario: Help lists real bindings, Scenario: q exits without stopping workers, Scenario: q inside Help closes Help, never the app, Scenario: q typed in palette is query text (+2 more)

### Community 1334 - "Requirement: Automatic succession uses merit ranking over eligible architects"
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

### Community 1340 - "Requirement: Leadership lease expiry and restart"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1341 - "taskCounts"
Cohesion: 0.05
Nodes (43): Captures, Comparison against the mockup, How to reproduce, Pending wiring (honest, not fabricated), TUI Mission Control v2 — acceptance evidence (R-U05b, task 945dfbdb; R-U04b wiring follow-up; round-2 fixes; R-U01b integration; round-3 close; round-4 polish), Context and contracts, Design: M10-05 Live dashboard, TokenEconomizer panel and vault page (web), Open questions settled here (+35 more)

### Community 1342 - "Requirement: Owner-command transitions"
Cohesion: 0.33
Nodes (6): Requirement: Owner-command transitions, Scenario: Cancelled is terminal and never satisfies a dependency, Scenario: Held draft is never promoted, Scenario: Hold-draft outside draft is refused, Scenario: Mark ready clears the hold, Scenario: Owner pause checkpoints a running task

### Community 1343 - "Requirement: Lifecycle actions confirm before sending"
Cohesion: 0.33
Nodes (6): Requirement: Lifecycle actions confirm before sending, Scenario: Armed confirmation lists only its keys, Scenario: Cancel sends nothing and shows the reason, Scenario: Confirm-out sends nothing, Scenario: Empty note refuses locally, Scenario: Other keys during confirmation explain themselves

### Community 1344 - "device/device.test.ts"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1345 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1346 - "capacity"
Cohesion: 0.12
Nodes (12): Architect review (2026-12-10), Decisions, 1. Device profile, 2. Live concurrency, 3. Review, 1. Specification, 3. Recommendation floor and engaged flag (device), 4. Serve wiring (+4 more)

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
Cohesion: 0.20
Nodes (9): ADDED Requirements, Provider accounts delta, Requirement: A detected stop pauses the matching accounts for its reset, Requirement: A provider plan-limit line is a stop, never user input, Scenario: A purchase offer is a stop, Scenario: A real question is not a stop, Scenario: A repeated prompt records one event, Scenario: No reset time is invented (+1 more)

### Community 1352 - "ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1353 - "Requirement: Capability fits the role"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Sequencing and approvals, Traceability (+2 more)

### Community 1354 - "ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist"
Cohesion: 0.18
Nodes (10): ADDED Requirements, cli delta, Requirement: Task lifecycle subcommands, Scenario: cancel posts cancel command and prints status, Scenario: cancel refusal maps to exit 1 naming current state, Scenario: delete posts delete command, Scenario: edit sends patch fields, Scenario: request-changes requires a note (+2 more)

### Community 1355 - "2026-12-10-m2-06-leadership/proposal.md"
Cohesion: 0.18
Nodes (10): 10. Verification, 11. Dispatch uses the plan (follow-up, 2026-12-20), 12. Plan surfaces in the TUI and Web (2026-12-20), 1. Research and evidence, 6. CLI, 7. Import conflict refusal (owner request; `src/store/portable.ts`), 8. Real serve start restores a damaged store, 9. Documents (+2 more)

### Community 1356 - "R-K15: real OpenCode steering end-to-end (2026-12-14)"
Cohesion: 0.29
Nodes (6): Cost, processes, cleanup, Environment, Findings, R-K15: real OpenCode steering end-to-end (2026-12-14), S1: prompt delivery. PASS, S2: mid-run pull. FINDING (worker never polled)

### Community 1357 - "DevWeft master programme (owner mandate, 2026-12-13)"
Cohesion: 0.29
Nodes (7): 1. Requirements (mandate ids), 2. Workstreams, 3. Completion gates (mandate §26), 4. Master task register, 5. Owner-only items (consolidated), DevWeft master programme (owner mandate, 2026-12-13), Phase U — UI completion from owner review 2026-12-15 ([feedback](../requirements/OWNER-UI-FEEDBACK-2026-12-15.md))

### Community 1358 - "Worker procedure"
Cohesion: 0.07
Nodes (24): ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development, Alternatives, Consequences, Context, Decision, Reversal, Common setup, Gate commands (run from the repository root) (+16 more)

### Community 1359 - ".renewLease"
Cohesion: 0.14
Nodes (12): Cleanup, Defects found by the real run (fixed before the final run), Follow-up run: toolchain inside the sandbox (R-L03), R-C01: task leases were never renewed (P0), R-M06: OpenCode ran outside the sandbox (P0 security), Real OpenCode end-to-end run (2026-12-13), Result: PASS (after two P0 fixes), Setup (+4 more)

### Community 1360 - "Requirement: Goal selection writes only the learner goal record"
Cohesion: 0.18
Nodes (10): ADDED Requirements, learning-path-catalogue delta, Requirement: Goal selection writes only the learner goal record, Requirement: Named learning paths compose over shared packs and skills, Scenario: Catalogue lists every built-in path honestly, Scenario: Selecting a path updates the durable goal, Scenario: Switching goal keeps mission progress, Scenario: Switching path keeps progress (+2 more)

### Community 1361 - "Design"
Cohesion: 0.18
Nodes (10): D1. Real process, loopback only, D2. Stand-in agent on a private PATH, D3. No product code changes, D5. Assert through event log / API / CLI `--json`, Decisions, Design, Migration Plan, Open Questions (+2 more)

### Community 1362 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 1363 - "cli/client.ts"
Cohesion: 0.04
Nodes (55): Context, Decisions, Design, Goals / Non-Goals, Open Questions, Platform differences, Risks / Trade-offs, Capabilities (+47 more)

### Community 1364 - "createServeDispatcher"
Cohesion: 0.03
Nodes (50): 1. Specification, 3. Selection wiring, 4. Tests (node:test, fake CLI runner — never the real CLI), 5. Checks, Tasks: agent-manager ExecutionBackend (M2-07), 3. Dispatch, fixture(), createServeDispatcher() (+42 more)

### Community 1365 - "Requirement: Knowledge search view (DW-013, ADR-025)"
Cohesion: 0.40
Nodes (5): Requirement: Knowledge search view (DW-013, ADR-025), Scenario: Never-synced project is honest, Scenario: No index yet state, Scenario: Search returns highlighted results, Scenario: Synced empty result reads as no-match

### Community 1366 - "Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028)"
Cohesion: 0.40
Nodes (5): Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028), Scenario: Connect with chosen scopes, Scenario: Disconnect requires confirmation, Scenario: Insufficient scope disables mutation controls, Scenario: No remote configured is a quiet empty state

### Community 1367 - "Baseline security review — installed review prefix + source trust boundaries"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 1368 - "Tasks"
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

### Community 1372 - "2026-12-09-m1-09-checkout/tasks.md"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Artefact versions are retained and addressed exactly, Requirement: Rejected imports store nothing, Requirement: Research artefacts are stored by content hash with licence and provenance, Scenario: Identical content is stored once, Scenario: Import returns its hash, licence and provenance, Scenario: Links stay pinned to the cited version, Scenario: Oversized import is refused whole (+1 more)

### Community 1373 - "Requirement: Account state gates eligibility"
Cohesion: 0.20
Nodes (9): ADDED Requirements, client-api Specification, Requirement: Provider and agent management routes, Requirement: Provider mutations require a human principal, Scenario: Bad Origin is refused before any mutation, Scenario: List returns records over the existing contract, Scenario: Local scope may disable a provider, Scenario: Non-human principal cannot enable a provider (+1 more)

### Community 1374 - "Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B)"
Cohesion: 0.22
Nodes (8): Capabilities, Modified capabilities, New capabilities, Out of scope, Owner approval required, Summary, Task ↔ OpenSpec synchronisation (R-U03), Traceability

### Community 1375 - "Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free"
Cohesion: 0.20
Nodes (9): ADDED Requirements, client-api delta — task ↔ OpenSpec synchronisation, Requirement: Change metadata is served from the project tree, Requirement: Spec sync endpoint is explicit, Scenario: Change list reads metadata from the project tree, Scenario: Create without changeName is refused, Scenario: Link accepted on manual create, Scenario: Sync rewrites checkboxes and reports counts (+1 more)

### Community 1376 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Requirement: Acceptance screenshots at three sizes, Requirement: Colour depth fallbacks and no-colour mode, Requirement: Enter focus and step-back, Requirement: Filter, search and help overlays, Requirement: KPI strip tiles, Requirement: Mission Control layout at 160×44, Requirement: Motion tokens and event-driven redraw (+27 more)

### Community 1377 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Integration activity shows the merge commit, Scenario: Integrated task shows its merge SHA

### Community 1378 - "Design: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.12
Nodes (15): Architect review (2026-12-10), Call path: fenced activator `callTool`, redacted data out, Decisions, Design: M7-04b specialist tools on the per-attempt MCP server, Goals / Non-Goals, Listing is computed live, per attempt, from the activator, Migration Plan, Naming: `specialist.<plugin>.<tool>` (+7 more)

### Community 1379 - "setup"
Cohesion: 0.40
Nodes (10): setup(), cli(), events(), jsonLines(), plan(), reviewUntilDone(), start(), statuses() (+2 more)

### Community 1380 - "SessionHost"
Cohesion: 0.12
Nodes (7): ADR-044: Live agent sessions on a private tmux server, Alternatives, Consequences, Context, Decision, Reversal, SessionHost

### Community 1381 - "Parity review: DevWeft vs Agent Manager (2026-12-23)"
Cohesion: 0.22
Nodes (6): Feature table, Must add before the owner can develop DevWeft with DevWeft (in order), Not checked, Parity review: DevWeft vs Agent Manager (2026-12-23), Show-stoppers (verified in code), What would make it clearly better

### Community 1383 - "playwright-rl01.mjs"
Cohesion: 0.20
Nodes (5): consoleMsgs, failedReqs, pageErrors, results, uiUrl

### Community 1384 - "Requirement: Anti-flap minimum hold time"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 1385 - "ci.yml"
Cohesion: 0.17
Nodes (11): workflow-audit, name, on, pull_request, push, permissions, contents, branches (+3 more)

### Community 1386 - "Requirement: Leadership events are recorded"
Cohesion: 0.20
Nodes (9): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 2. Virtual company simulation (implementation, after `learning-paths` + primitives), 3. Founder path (implementation), 4. Specialist tracks (implementation), 5. Career rehearsal and paths (implementation), 6. Validation and handover, Tasks (+1 more)

### Community 1387 - "Requirement: Leadership events never stall the scheduler tick"
Cohesion: 0.20
Nodes (9): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 2. Contribution pathway (implementation, after `learning-paths` + primitives), 3. Team projects (implementation), 4. Educator workspace (implementation), 5. Consent, assistance and viva (implementation), 6. Validation and handover, Tasks (+1 more)

### Community 1388 - "Requirement: Leadership is configured per project"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Sequencing and approvals, Traceability, What Changes (+1 more)

### Community 1389 - "remote_gate.mjs"
Cohesion: 0.29
Nodes (7): clock, controller(), admit(), ADR-0027, now(), results, sha()

### Community 1390 - "ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform"
Cohesion: 0.29
Nodes (7): ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 1391 - "hardenedGitArgs"
Cohesion: 0.21
Nodes (16): 1. Shared helper + pointer validation (checkout/), D3 — Files listing: git-aware, bounded, root-confined, 2. Project files port (packages/devweft, project-files), git(), hardenedGitArgs(), hardenedGitEnv(), git(), sha() (+8 more)

### Community 1392 - "Requirement: SSE streams resume by event id"
Cohesion: 0.22
Nodes (8): ADR-043: Freeze the `pack.json` envelope (v1) and folder-only import, Alternatives considered, Consequences of accepting, Context, Decision needed, Decision proposed, Explicitly not frozen here, Reversal

### Community 1393 - "Requirement: Live dispatched workers are re-verified on every check"
Cohesion: 0.50
Nodes (4): Requirement: Live dispatched workers are re-verified on every check, Scenario: Correct runtime label is left alone, Scenario: Mid-session switch to another model fails closed, Scenario: Unobservable periodic check leaves the session alone

### Community 1394 - "Requirement: Spawned worker model is verified before work proceeds"
Cohesion: 0.40
Nodes (5): Requirement: Spawned worker model is verified before work proceeds, Scenario: Correct model verified, Scenario: First spawn mismatch retries once, Scenario: Mismatch notifies the architect once and spends recovery, Scenario: Wrong model fails closed

### Community 1395 - "Requirement: Key strip and help show only valid actions"
Cohesion: 0.50
Nodes (4): Requirement: Key strip and help show only valid actions, Scenario: No key letter twice, Scenario: No local scope, Scenario: Ready task strip

### Community 1396 - "Requirement: Mission Control layouts per §08"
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

### Community 1401 - "Tasks: M7-02 plugin intake core (part A)"
Cohesion: 0.33
Nodes (5): 1. Specification, 3. Checks, 4. Follow-up (NOT this task), 5. Integration, Tasks: M7-02 plugin intake core (part A)

### Community 1402 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Footer hints fit whole at 120 cols, Requirement: Project picker lists projects, Requirement: Provider placeholder carries its reason, Scenario: 120-col footer drops whole hints, Scenario: No reading yet is labelled, Scenario: Picker cancel keeps the project, Scenario: Picker switches the board (+1 more)

### Community 1403 - "Requirement: Sandbox-unavailable releases the lease and offers L0"
Cohesion: 0.22
Nodes (8): 1. Canonical token source and parity checks, 2. Web UI token re-pointing (packages/web), 3. Website contract reconciliation (packages/website), 4. TUI palette adapter (packages/devweft), 5. Derivative logo assets, 6. Validation and handover, Tasks, Workflow follow-up

### Community 1404 - "Design"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval, Traceability, What Changes, Why

### Community 1405 - "playwright-pass1.mjs"
Cohesion: 0.20
Nodes (5): consoleMsgs, failedReqs, pageErrors, results, uiUrl

### Community 1406 - "1. Vision and outcome"
Cohesion: 0.67
Nodes (3): 1.1 Audiences and experience presets, 1.2 Product success, 1. Vision and outcome

### Community 1407 - "7. Free Resource Catalogue and project cost governance"
Cohesion: 0.67
Nodes (3): 7.1 Requirements, 7.2 Example apartment pilot resource plan, 7. Free Resource Catalogue and project cost governance

### Community 1408 - "9. Product UX — Control Center and Mission Control"
Cohesion: 0.67
Nodes (3): 9.1 Control Center (local web UI), 9.2 Mission Control (TUI) and CLI, 9. Product UX — Control Center and Mission Control

### Community 1409 - "Requirement: Import reads GitHub issues only with read-issues scope"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, New Capabilities, Out of scope, Sequencing and approvals, Traceability, What Changes, Why

### Community 1410 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: Accurate installation guide, Requirement: Free-only providers in student mode, Requirement: Standalone executable build, Scenario: Build produces an executable, Scenario: Guide matches setup, Scenario: Student mode blocks paid providers (+1 more)

### Community 1411 - "learn.test.ts"
Cohesion: 0.16
Nodes (10): LearnAidsBody, LearnApiClient, LearnCommandOptions, LearnExplanationBody, LearnExplanationsBody, aidsBody, Capture, explainBody (+2 more)

### Community 1412 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Dependent tasks launch only after review of their dependency, Requirement: Failed review is terminal, Requirement: Lifecycle commands are observable end to end, Requirement: Nothing reaches a shared branch before review and integration, Scenario: Changes requested then accepted, Scenario: Dependency reviewed, Scenario: Failing verdict (+1 more)

### Community 1413 - "tui-lazygit-redesign/proposal.md"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Traceability, What Changes (+1 more)

### Community 1414 - "Proposal: web-premium-shell"
Cohesion: 0.20
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal: web-premium-shell, Traceability, What Changes (+1 more)

### Community 1415 - "Requirements"
Cohesion: 0.20
Nodes (9): m6-student-workflow Specification, Purpose, Requirement: Accurate installation guide, Requirement: Free-only providers in student mode, Requirement: Standalone executable build, Requirements, Scenario: Build produces an executable, Scenario: Guide matches setup (+1 more)

### Community 1416 - "detect.test.ts"
Cohesion: 0.12
Nodes (7): FakeHttp, getJson(), makeService(), startFake(), ADR-0041, ADR-0042, DiscoveryOptions

### Community 1417 - "Requirement: Exactly one fenced leader per project"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal: tui-mission-control-v2, Traceability, What Changes, Why

### Community 1418 - "Requirement: Leadership configuration is validated and durable"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Purpose, Requirement: Global search over the shared endpoint, Requirement: TUI lists consume the paginated contract, Scenario: Board page turn fetches the next page, Scenario: Endpoint absent renders the refusal, Scenario: Slash searches across kinds, Spec Delta: tui

### Community 1419 - "Requirement: Owner lifecycle commands"
Cohesion: 0.27
Nodes (6): Requirement: Owner lifecycle commands, Requirement: Protected-approval refusal records from/to, Scenario: Cancel of a running task stops the attempt first, Scenario: Owner merge is recorded, Scenario: Protected approval refused with endpoints recorded, Scenario: Retry and request-changes create linked follow-ups

### Community 1420 - "issue"
Cohesion: 0.53
Nodes (16): checkUnknownKeys(), isBoundedText(), isRecordValue(), issue(), joinPath(), parseAssumptions(), parseComponents(), parseConnectors() (+8 more)

### Community 1421 - ".appendEvent"
Cohesion: 0.25
Nodes (6): 4. Audit, Impact, 1. Spec artifacts (this task), 2. Implementation (this IMPL task 7354acd8), Tasks: provider-and-agent-management, AppendEventInput

### Community 1422 - "Tasks"
Cohesion: 0.20
Nodes (9): 0. Traceability (EDU/AC ids → requirements), 1. Specification (this change), 2. Delegation, claims and review exercises (implementation, after `learning-primitives-and-progress`), 3. Safe MCP example and model choice (implementation), 4. Model Arena (implementation), 5. Evidence, assessment labelling and surfaces (implementation), 6. Validation and handover, Tasks (+1 more)

### Community 1423 - "Requirement: One live session per dispatched task"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox), Traceability, What Changes, Why

### Community 1424 - "Requirement: Resource-gated automatic launch"
Cohesion: 0.67
Nodes (3): Requirement: Resource-gated automatic launch, Scenario: Eligible task launches with the fixed route, Scenario: Low memory defers launch

### Community 1425 - "Requirement: Strict quota-evidence architect identity"
Cohesion: 0.67
Nodes (3): Requirement: Strict quota-evidence architect identity, Scenario: Contaminated by-name evidence is reconciled, Scenario: No cross-architect legacy fallback when sid is absent

### Community 1426 - "architecture-lab.test.ts"
Cohesion: 0.13
Nodes (11): MAX_TOPOLOGY_COMPONENTS, MAX_TOPOLOGY_CONNECTORS, ASSUMPTIONS, BaselineDocument, cacheVariant(), DECISION, measuredFigure(), ADR-0026 (+3 more)

### Community 1427 - "faq.md"
Cohesion: 0.20
Nodes (9): Can I use local models?, Can it push to my main branch?, Does it come with an AI model?, Does it send my code or usage data anywhere?, Does it work on Windows?, I'm a student. Where do I start?, Is DevWeft free?, Why is my task stuck at `ready`? (+1 more)

### Community 1428 - "Requirement: Checked-out ai/integration refuses integration"
Cohesion: 0.67
Nodes (3): Requirement: Checked-out ai/integration refuses integration, Scenario: Clean checked-out ai/integration refuses, Scenario: Linked worktree on ai/integration refuses

### Community 1429 - "Requirement: Integration merges the task branch into ai/integration"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Drafted OpenSpec change is validated strictly before syncing tasks (DW-022; ADR-036), Requirement: Ideation session exports a safe project BRS/PRD document (DW-015, DW-022; ADR-017), Requirement: Persistent multi-turn requirements chat via dual adapter (DW-003, DW-005, DW-011, DW-023; ADR-015, ADR-018, ADR-021), Scenario: Conversation persists and routes via fake HTTP adapter, Scenario: Invalid generated change surfaces validation errors, Scenario: Path traversal slug is rejected, Scenario: Unknown-price route is refused under free-only policy (+1 more)

### Community 1430 - "Decisions"
Cohesion: 0.13
Nodes (14): Architect review (2026-12-10), D10. Threat model (security-and-hardening), D11. Platform differences (ADR-023), D12. Test strategy, D2. Capability declaration: full Chromium, no cross-browser claim, D3. Optional dependency, dynamic import, honest absence, D4. Per-task isolation: one fresh `BrowserContext` per task, D5. Origin allowlist: manager gate plus `page.route` enforcement (+6 more)

### Community 1431 - "Requirement: Task contract"
Cohesion: 0.40
Nodes (5): Requirement: Task contract, Scenario: Architect plans a task in draft state, Scenario: Incomplete draft stays out of the scheduler, Scenario: Manual create with a new change name, Scenario: Task carries its change link

### Community 1432 - "Proposal: draft-from-conversation"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval, Proposal: draft-from-conversation, Traceability, What Changes (+1 more)

### Community 1433 - "Requirement: Failed count stays visible in the header"
Cohesion: 0.25
Nodes (8): consoleMsgs, failed, failedReqs, pageErrors, rec(), results, strip(), uiUrl

### Community 1434 - "Proposal: M3-05 — Skill registry (#48)"
Cohesion: 0.29
Nodes (6): Out of scope, Owner approval, Proposal: M3-05 — Skill registry (#48), Scope, Traceability, What & why

### Community 1435 - "Requirement: Project picker lists projects"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Click and wheel interactions map to real TUI actions (DW-003, DW-021; ADR-020), Requirement: Mouse tracking always disables cleanly on exit and opt-out (DW-002; ADR-020, ADR-023), Requirement: SGR mouse parser decodes clicks and wheel events safely (DW-002, DW-003; ADR-020, ADR-023), Scenario: Clicking a view tab switches views, Scenario: Exit emits disable sequences even once on repeated signals, Scenario: Left click and wheel events parse accurately, Scenario: Mouse wheel scrolls the focused or hovered pane (+1 more)

### Community 1436 - "Requirement: Views cover control surface"
Cohesion: 0.25
Nodes (8): Requirement: Views cover control surface, Scenario: Dashboard route fixture is not a section placeholder, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data, Scenario: Placeholder section renders contract fixture, Scenario: Setup wizard and providers hub load their data, Scenario: Tasks for a selected project still loads, Scenario: Tasks with no project selected shows guidance

### Community 1437 - "Proposal: free-recipe-runner"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval, Proposal: free-recipe-runner, Traceability, What Changes (+1 more)

### Community 1438 - "Requirement: Approvals request-changes"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: Fallback to free remote providers, Requirement: Free-only spend policy, Requirement: Prefer local models when available, Scenario: Fallback when local is unavailable, Scenario: Local model is used first, Scenario: No paid calls are made (+1 more)

### Community 1439 - "ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Event history indexes, Requirement: Event retention prune, Scenario: Empty prune adds no audit event, Scenario: Fresh and upgraded stores carry the indexes, Scenario: History and prune queries use the indexes, Scenario: Only old events are deleted, store delta

### Community 1442 - "Requirement: Glass chrome with solid fallbacks"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Motion respects reduced-motion preferences, Requirement: Web Learn area shows packs and install profiles with confirm-after-preview, Scenario: Panel shows empty state on a clean install, Scenario: Profile apply requires preview and confirmation, Scenario: Read-only session cannot mutate, Scenario: Reduced motion disables panel animation, web-tui-ux-polish delta

### Community 1443 - "ADDED Requirements"
Cohesion: 0.13
Nodes (14): ADDED Requirements, Requirement: Agents screen is the default TUI screen, Requirement: Command Center screen, Requirement: Ponytail bar, Requirement: Shared visual language, Requirement: Web parity screens, Scenario: Add a provider from the terminal, Scenario: Approve from Needs you (+6 more)

### Community 1444 - "Requirement: Mermaid diagrams sandboxed"
Cohesion: 0.40
Nodes (5): Requirement: Mermaid diagrams sandboxed, Scenario: Diagram loads only when viewed, Scenario: Diagram renders to sanitised SVG, Scenario: Malicious diagram cannot run script, Scenario: Source stays reachable and editable

### Community 1446 - "Design: DevWeft free-model router"
Cohesion: 0.13
Nodes (13): Automatic order, Clients, Context and ports, Design: DevWeft free-model router, Kilo, DSH and OpenCode Zen, Module layout (`packages/devweft/src/router/`), Open questions, Platforms (+5 more)

### Community 1447 - "Requirement: Bootstrap token TTL is 1 hour"
Cohesion: 0.33
Nodes (5): ADDED Requirements, client-api delta, Requirement: Bootstrap token TTL is 1 hour, Scenario: Fresh bootstrap token still answers the UI, Scenario: Stale bootstrap token serves expiry page

### Community 1448 - "Requirement: Paired devices revoke with confirmation"
Cohesion: 0.67
Nodes (3): Requirement: Paired devices revoke with confirmation, Scenario: Revoke confirms then sends one request, Scenario: Unscoped session sees no revoke control

### Community 1449 - "Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019)"
Cohesion: 0.50
Nodes (4): Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019), Scenario: Files tab reachable and keyboard navigable, Scenario: Register project reuses the existing flow, Scenario: Row click opens the detail page

### Community 1450 - "Tasks"
Cohesion: 0.22
Nodes (8): 1. Pure layout functions, 2. Header wordmark and strip, 3. Project tree and views 1–8, 5. Live PTY verification, 6. Checks and validation, Architect review corrections (2026-12-14), Tasks, Workflow follow-up

### Community 1451 - "Requirement: Providers Accounts tab over accounts and quota"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Themes and no-colour rendering, Scenario: NO_COLOR renders without colour, Scenario: PALETTE tones match the shared source, Scenario: Status survives no-colour and quantisation, Scenario: Theme cycles on t, Spec Delta: tui

### Community 1452 - "sea-smoke.mjs"
Cohesion: 0.29
Nodes (7): binary, child, fail(), home, livedataPath, ADR-0016, waitFor()

### Community 1453 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 1454 - "Requirement: Learn verify sends the inputs in the request body"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Learn chapter verify collects the check inputs, Requirement: Learn verify sends the inputs in the request body, Scenario: Cancel sends nothing, Scenario: Empty input sends nothing, Scenario: Fields appear for learner-confirms, Scenario: File path is sent, Scenario: Learner confirms a chapter (+1 more)

### Community 1455 - "M9-06 TUI evidence: real tmux captures (CORRECTION 1 + addendum, CORRECTION 2, CORRECTION 3)"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, What Changes, Why

### Community 1456 - "serve-device.test.ts"
Cohesion: 0.14
Nodes (4): Fixture, freeWorker(), setup(), ADR-0029

### Community 1457 - "IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app"
Cohesion: 0.22
Nodes (9): Commands (exact, reproducible in this worktree), Environment, Evidence artifacts, Files (all under this directory; no product code touched), Honest limitations, IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app, Target (packaged app, pre-existing instance — untouched lifecycle), Verdict (+1 more)

### Community 1458 - "Requirement: Spacing and control geometry follow the guide"
Cohesion: 0.50
Nodes (4): Requirement: Spacing and control geometry follow the guide, Scenario: Desktop spacing at 1440px and compact at 390px, Scenario: Loading button announces busy, Scenario: No page-local control families remain

### Community 1459 - "Requirement: Adaptive multi-pane layout"
Cohesion: 0.10
Nodes (20): MODIFIED Requirements, REMOVED Requirements, Requirement: Adaptive multi-pane layout, Requirement: Filter and help overlay, Requirement: Focus mode, Requirement: Help lists the actual bindings, Requirement: Mission Control layouts per §08, Requirement: Owner can steer a task from the terminal (+12 more)

### Community 1460 - "Tasks: R-M02 private per-attempt agent data dir (GitHub #113)"
Cohesion: 0.29
Nodes (6): 1. Specification, 2. Execution adapter — private dir helper (failing-first), 3. Launch wiring (failing-first), 4. Real-sandbox proof (failing-first), 5. Gates, Tasks: R-M02 private per-attempt agent data dir (GitHub #113)

### Community 1461 - "scanners.ts"
Cohesion: 0.11
Nodes (25): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why (+17 more)

### Community 1462 - "Requirement: Home hero follows the brand guide"
Cohesion: 0.33
Nodes (3): free_port(), main(), winsize()

### Community 1463 - "Requirement: Open-source and get-started CTAs stay on GitHub docs"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Purpose, Requirement: Explicit failure and empty states, Scenario: Controller unreachable is shown with retry, Scenario: Empty list never renders blank, Scenario: Not admitted directs to re-bootstrap, Spec Delta: web-ui

### Community 1464 - "Requirement: One-click merge into the target branch"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: One-click merge into the target branch, Scenario: Confirmed merge approves the task, Scenario: Conflict changes nothing, Scenario: Remote session refused

### Community 1465 - "Requirement: Provider capacity errors are transient for workers"
Cohesion: 0.22
Nodes (8): ADDED Requirements, MODIFIED Requirements, Requirement: A refused duplicate nudge is not a recovery, Requirement: Provider capacity errors are transient for workers, Scenario: Duplicate nudge refused, Scenario: Idle after a failed compaction switch, Scenario: Oversized request on a free route, Scenario: Provider error persists for an hour

### Community 1466 - "Tasks"
Cohesion: 0.25
Nodes (8): Requirement: Task lifecycle subcommands, Scenario: cancel posts cancel command and prints status, Scenario: cancel refusal maps to exit 1 naming current state, Scenario: delete posts delete command, Scenario: edit sends patch fields, Scenario: request-changes requires a note, Scenario: request-changes sends note, Scenario: unreachable controller exits 4

### Community 1468 - "Proposal"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal, What Changes, Why

### Community 1469 - "Demo workspace seeder (R-U06 / UF-11)"
Cohesion: 0.40
Nodes (4): Demo workspace seeder (R-U06 / UF-11), Run the UI against the demo home, Seed a demo home, Test

### Community 1470 - "Requirement: Recovery leasing uses different-provider candidates"
Cohesion: 0.22
Nodes (8): ADDED Requirements, MODIFIED Requirements, Requirement: A limit pause recorded at run time is respected, Requirement: Recovery leasing uses different-provider candidates, Scenario: Limit pause recovers on another provider, Scenario: No recovery candidate waits honestly, Scenario: No relaunch before the reset, Scenario: Pause expiry resumes leasing automatically

### Community 1471 - "sandbox-os"
Cohesion: 0.29
Nodes (7): sandbox-os, os, name, runs-on, strategy, fail-fast, matrix

### Community 1472 - "Requirement: Web session terminal"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Web session terminal, Scenario: Answering a prompt, Scenario: Card opens the session, Scenario: Watching a running session

### Community 1473 - "Proposal"
Cohesion: 0.22
Nodes (9): Capabilities, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability, What Changes (+1 more)

### Community 1474 - "2026-12-10-m3-08-release-0-3-wiring/design.md"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Local-scope directory browser discovers existing repos safely (DW-004, DW-015; ADR-018, ADR-023), Requirement: TUI supports opening existing projects (DW-003, DW-015; ADR-020), Requirement: Web UI provides an Open Existing Project picker (DW-003, DW-015, DW-021; ADR-019), Scenario: Existing Git and OpenSpec repo is detected, Scenario: Palette opens folder browser in TUI, Scenario: Remote principal is refused, Scenario: Selecting a detected repo fills project id and opens it

### Community 1475 - "Stage 6: Comprehension Test"
Cohesion: 0.22
Nodes (8): ADDED Requirements, CI gates delta, Requirement: Real-OS store recovery suites in CI, Requirement: Store performance gate, Scenario: A recorded budget is enforced, Scenario: Bubblewrap job proves real isolation, Scenario: No budget means report only, Scenario: Windows and macOS run the store suites

### Community 1476 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Brand canvas and readable chat colours, Requirement: TUI progress view, Scenario: Running worker listed, Scenario: Tool call in chat, Scenario: Truecolor dark theme

### Community 1477 - "2026-12-24-web-ui-consistency/tasks.md"
Cohesion: 0.33
Nodes (5): 1. Page headers, 2. Sections and cards, 3. Buttons and colours, 4. Task Activity, 5. Verification

### Community 1478 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Proposal, Traceability, Why

### Community 1479 - "DevWeft acceptance scenario catalogue"
Cohesion: 0.05
Nodes (35): Acceptance results ledger, Findings during the run (fixed unless noted), Web, sync and journey results, 2026-12-24, A. Installation and lifecycle, B. Providers, accounts and keys, C. Projects, D. Tasks and specs, DevWeft acceptance scenario catalogue (+27 more)

### Community 1480 - "createProfessionalSkillsExercises"
Cohesion: 0.44
Nodes (15): createProfessionalSkillsExercises(), assess(), createExercise(), getExercise(), loadRecord(), resetExercise(), resolveStep(), resolveStepRecord() (+7 more)

### Community 1481 - "Requirement: Shared view-model data binding"
Cohesion: 0.25
Nodes (7): Disk space, Install profiles, Installing a pack, Packs and install profiles, Removing a pack, Trust, What a pack is

### Community 1482 - "Proposal: task-lifecycle-controls"
Cohesion: 0.29
Nodes (5): Capabilities, Proposal: task-lifecycle-controls, Traceability, What Changes, Why

### Community 1483 - "Decisions"
Cohesion: 0.14
Nodes (13): Alternatives considered, Context, Decisions, Design, FTS5 table layout, Goals / Non-Goals, Indexing pipeline, Migration Plan (+5 more)

### Community 1484 - ".run"
Cohesion: 0.05
Nodes (35): Alternatives considered, Context, Decisions, Design, Engine-capability matrix, Evidence storage and verification, Loopback binding and install consent, Open questions (+27 more)

### Community 1485 - "Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap)"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Out of Scope, Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap), Why

### Community 1486 - "Requirement: Global search dialog"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: editor.command names the user's editor, user layer only, Scenario: Defaults keep the editor unset, Scenario: Project file cannot set the editor, Scenario: User value takes effect, Spec Delta: configuration

### Community 1487 - "Design: Fix Branch Detection in `devweft project add`"
Cohesion: 0.22
Nodes (8): Architecture, Branch Detection Logic, Code Location, Design: Fix Branch Detection in `devweft project add`, Implementation Details, Modified Logic in handleProjectAdd, Security, Testing

### Community 1488 - "Requirement: Record creation happens in a modal dialog"
Cohesion: 0.29
Nodes (6): key-vault Specification, MODIFIED Requirements, Requirement: Secrets are accepted only in POST bodies and never returned, Scenario: No response echoes the secret, Scenario: Provider creation stores a key id, never the secret, Scenario: Rotate replaces the stored secret

### Community 1489 - "Requirement: Widening project values are ignored, reported and approval-bound"
Cohesion: 0.22
Nodes (9): Requirement: Widening project values are ignored, reported and approval-bound, Scenario: A fresh clone grants nothing extra, Scenario: Approval does not transfer to another project, Scenario: Changed widening values ask again, Scenario: Local approval bound to the widening hash takes effect, Scenario: Widening a budget is ignored and reported, Scenario: Widening approvals is ignored and reported, Scenario: Widening egress is ignored and reported (+1 more)

### Community 1490 - "Requirement: Spacing and control geometry follow the guide"
Cohesion: 0.29
Nodes (7): ADDED Requirements, Requirement: One form field pattern, Requirement: Shared empty state with the logo mark, Scenario: Empty tasks list shows logo, message, one action, Scenario: Error is attached to its field, Scenario: Filtered-to-zero list offers reset, not create, Scenario: Hint and label survive validation

### Community 1491 - "scripts"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Owner approval required, Traceability, What Changes, Why

### Community 1492 - "1. Implementation"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Discovered agents seed manageable records, Scenario: Discovered record refuses deletion, Scenario: Host without L1 seeds discovered agents at L0, Scenario: Installed agents are seeded once, setup-discovery delta

### Community 1494 - "setup"
Cohesion: 0.44
Nodes (9): setup(), cli(), events(), jsonLines(), pause(), plan(), statuses(), waitFor() (+1 more)

### Community 1495 - "roles-and-fallback.md"
Cohesion: 0.22
Nodes (8): A model that fits the task, Architect, backup and workers, Give a role its models, Related, Starter setups, The six roles, What each chain does today, When a provider hits its limit

### Community 1496 - ".dashboardView"
Cohesion: 0.07
Nodes (26): 3. API seams (routes only), 1. Specification, 2. Discovery plugin detection (failing-first), 3. Agent plugins module (failing-first), 4. API routes (failing-first), 5. Serve wiring, 6. CLI (failing-first), 7. Sandbox binds and doctor (failing-first) (+18 more)

### Community 1497 - "Requirement: Views cover control surface"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Views cover control surface, Scenario: Doctor view mirrors the CLI doctor capability, Scenario: Each view loads its data, Scenario: Placeholder section renders contract fixture, Scenario: Setup wizard and providers hub load their data

### Community 1498 - "safety.md"
Cohesion: 0.22
Nodes (8): Backups, Found a security problem?, Keys and secrets, No surprise bills, Nothing leaves your machine, Sandboxes, Skills and plugins, Your main branch is yours

### Community 1499 - "Requirement: Worker prompts include the default quality stack across providers (DW-008, DW-012, DW-013, DW-022; ADR-036, ADR-037)"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Project readiness checklist covers post-review run, test, and human-gated deploy (DW-009, DW-014, DW-022; ADR-028), Requirement: Worker prompts include the default quality stack across providers (DW-008, DW-012, DW-013, DW-022; ADR-036, ADR-037), Scenario: Missing capabilities are omitted honestly, Scenario: Project with OpenSpec and Graphify injects both rules, Scenario: Unreviewed tasks block ready-to-deploy status

### Community 1500 - "2026-12-22-runtime-limit-pause-respected/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 1502 - "Requirement: Environment is cleared to an allowlist plus selected-account variables"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Proposal, Traceability, What Changes, Why

### Community 1503 - "2026-12-10-m2-priced-candidate-resolution/proposal.md"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Proposal, Traceability, What Changes, Why

### Community 1504 - "Tasks: M7-01 plugin host core"
Cohesion: 0.33
Nodes (5): Checks, Not verified, Results, Sandbox live run — 2026-12-18, Setup

### Community 1505 - "Requirement: Agent plugin setup subcommands"
Cohesion: 0.40
Nodes (5): Requirement: Agent plugin setup subcommands, Scenario: Confirmed install prints the commands run, Scenario: Install asks before it dials, Scenario: Plugin subcommands with no controller are unreachable, Scenario: Plugins list renders the catalogue

### Community 1506 - "Requirement: MCP task tools are DevWeft-hosted and fencing-checked"
Cohesion: 0.29
Nodes (7): Requirement: Paginated list contract, Scenario: Existing filters compose with paging, Scenario: Limit above the maximum clamps, Scenario: Malformed paging is refused, Scenario: No paging params returns the default page, Scenario: Offset past the end returns an empty page, Scenario: Page slice and total agree

### Community 1507 - "StoredSkillAgentPath"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Proposal, Traceability, What Changes, Why

### Community 1508 - "Requirement: Status shows TokenEconomizer measurements when present"
Cohesion: 0.50
Nodes (4): Requirement: Status shows TokenEconomizer measurements when present, Scenario: Status and task detail show the latest EGM review, Scenario: Status prints TokenEconomizer lines, Scenario: Status without rows is unchanged

### Community 1509 - "Requirement: Design system contract for the marketing site"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Proposal, Traceability, What Changes, Why

### Community 1510 - "Requirement: Multi-route product explainer"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Responsive layout at mobile breakpoints, Scenario: CTAs stack on phones, Scenario: Hero visual scales, Scenario: Mobile navigation does not overlap, Scenario: No horizontal overflow at mobile widths, Scenario: Step pills wrap

### Community 1511 - "Proposal"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Proposal, What Changes, Why

### Community 1512 - "Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help"
Cohesion: 0.14
Nodes (13): Shared contracts (owned here), 2. Connection test (`test-connection.ts`), 7. CLI (`cli/`), 8. Per-command help fix, 9. Tests (failing-first, `node:test` next to code), Architect review (2026-12-11), Context and constraints, Correction 1 addendum (architect review, 2026-12-11) (+5 more)

### Community 1513 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, Owner approval, Proposal, Traceability, What Changes, Why

### Community 1514 - "cli Specification"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Lifecycle stepper shows current project stage honestly (DW-021, DW-024; ADR-019), Requirement: Overview shows a guided Start Here card when empty (DW-003, DW-021; ADR-019, ADR-041), Requirement: Single-command launcher simplifies startup (DW-001, DW-003, DW-021; ADR-020), Scenario: Existing controller is reused cleanly, Scenario: Fresh install shows three actionable entry points, Scenario: Project with OpenSpec changes highlights Spec/Build stage

### Community 1515 - "Requirement: Streamed reply storage and policy"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Streamed ideation reply, Requirement: Streamed reply storage and policy, Scenario: Client disconnect, Scenario: OpenAI-compatible stream, Scenario: Policy refusal, Scenario: Provider error, Scenario: Provider ignores streaming

### Community 1516 - "Requirement: The CLI registers and removes providers and agents (DW-003, DW-005; ADR-020, ADR-021)"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: The CLI registers and removes providers and agents (DW-003, DW-005; ADR-020, ADR-021), Scenario: A missing command is a usage error, Scenario: A terminal-only user registers a provider, Scenario: A user registers a custom agent

### Community 1517 - "Requirement: Drafted OpenSpec content comes from the conversation"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Drafted OpenSpec content comes from the conversation, Requirement: Template fallback is explicit, Scenario: Model draft becomes the change, Scenario: Oversized or hostile output is bounded, Scenario: Policy refusal makes no call and falls back, Scenario: Synced tasks carry objective and acceptance criteria, Scenario: Unparseable reply falls back

### Community 1518 - "Requirement: TUI Learn verify asks for the check inputs"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: TUI Learn verb keys, Requirement: TUI Learn verify asks for the check inputs, Scenario: Confirm step for learner-confirms, Scenario: Esc cancels the input, Scenario: Hint names the keys, Scenario: Text input sends the path, Scenario: Verb keys only when offered

### Community 1519 - "Requirement: Five profiles are editable lists of packs over one core"
Cohesion: 0.25
Nodes (8): Requirement: Five profiles are editable lists of packs over one core, Scenario: Custom preview shows exact effects, Scenario: Declining a custom edit persists nothing, Scenario: Educator profile names authoring and curriculum tooling, Scenario: Professional profile lists engineering adapters only, Scenario: Profile definitions survive restart, Scenario: Student profile names the learning runtime and starter packs, Scenario: Unknown pack in a profile is reported, never fetched

### Community 1520 - "Decisions"
Cohesion: 0.25
Nodes (7): D1. Commit stamp, D2. `devweft stop [--wait <seconds>]`, D3. Grok detection, D4. Provider kind, Decisions, Design, Risks / Trade-offs

### Community 1521 - "Requirement: Web project registration uses the controller"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Traceability, What Changes, Why

### Community 1522 - "Requirement: Agent CLI definitions are small and version-gated"
Cohesion: 0.33
Nodes (5): Assets (packages/website/public/brand/), DevWeft brand derivatives — provenance and verification (R-J12), Limits, Provenance, Verification (headless Chromium via installed Playwright, 2026-12-15)

### Community 1523 - "Requirement: Execution backend is selected by config with process as default"
Cohesion: 0.33
Nodes (5): Out of scope / limits, Proposal: web-tui-ux-polish, Traceability, What changes, Why

### Community 1524 - "Decisions"
Cohesion: 0.14
Nodes (13): Context, D11. Parallel-work discipline (M3-02), D1. Module shape (`packages/devweft/src/onboarding/`), D2. Idempotency: deterministic ids + recorded sources, D3. Analyse runs the knowledge index only, D4. Spec import mapping (from the archived onboarding design, verbatim mechanics), D5. Issue import is scope-gated by the remote service, D8. Imported content is data, never instructions (+5 more)

### Community 1525 - "Proposal"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, What Changes, Why

### Community 1526 - "Requirement: Leadership handback is proven end-to-end"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Failover launches the leased candidate's own model, Requirement: Leadership handback is proven end-to-end, Scenario: Combined journey loses no task (M03), Scenario: Handback after reset and hold (F05), Scenario: Retry after a provider stop runs on the deputy, Scenario: Stop transfers leadership (F02)

### Community 1527 - "2026-12-10-m1-14-reviewed-overlay/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Out of scope, Traceability, What changes, Why

### Community 1528 - "companionInstallGuidance"
Cohesion: 0.18
Nodes (11): Catalogue ordering and labels (task 2.1), Owner-run install guidance (task 2.3), Probe matrix (task 2.2), R-P01c design companions catalogue + read-only probes (evidence), Verification, DESIGN_COMPANIONS, companionInstallGuidance(), entryFor() (+3 more)

### Community 1529 - "Requirement: Registered providers and agents are metadata-only store rows"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Registered providers and agents are metadata-only store rows, Scenario: Migration adds tables without touching existing rows, Scenario: Record round-trips through the store, store Specification

### Community 1530 - "Requirement: Project files and specs live in the project repository"
Cohesion: 0.33
Nodes (5): ADDED Requirements, project-onboarding delta — where a project's files and specs live, Requirement: Project files and specs live in the project repository, Scenario: Changes live under the project openspec tree, Scenario: Many untracked files prompt the user

### Community 1531 - "appendOverlayEntry"
Cohesion: 0.04
Nodes (50): 1. Specification, 2. Overlay write path (TDD), 3. Recipes module + bundled data (TDD), 5. CLI commands (TDD), 6. Gates, Correction 1 (post-merge review, owner's machine run), Tasks: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88), 10. Open questions (+42 more)

### Community 1532 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Dependency queue drains without nudges, Requirement: Held task blocks only its dependants, Requirement: Restart mid-run does not double dispatch, Scenario: Controller stopped while workers run, Scenario: Hold and release, Scenario: Six dependent tasks drain

### Community 1533 - "2026-12-18-gap-analysis-uncommitted/design.md"
Cohesion: 0.25
Nodes (7): 1. Bootstrap TTL (api.ts), 2. Opencode testedRange (execution/index.ts), 3. Motion-gate overlay fix (styles.css), Context, Design, Open Questions, Tests

### Community 1534 - "Requirement: Motion-gate forces entering content visible"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Motion-gate forces entering content visible, Scenario: Paused motion shows all content, Scenario: Reduced motion shows all content, website delta

### Community 1536 - "accounts-leadership-api.test.ts"
Cohesion: 0.40
Nodes (5): ACCOUNT, LEAD, stubFetch(), StubResponse, withFetch()

### Community 1538 - "Requirement: Browser runtimes run only as Group A optional packs in a sandboxed iframe"
Cohesion: 0.33
Nodes (6): Requirement: Browser runtimes run only as Group A optional packs in a sandboxed iframe, Scenario: Digest-verified bytes, self-hosted, no network, Scenario: Group A fetched only on profile need, after the licence gate, Scenario: Iframe is opaque-origin, never same-origin, never srcdoc, Scenario: Main Web UI CSP is unchanged, Scenario: Refused group reference is refused here too

### Community 1539 - "failover-continuation-e2e.test.ts"
Cohesion: 0.23
Nodes (11): accountStatus(), bootstrap(), MAIN, parseJsonLines(), readEvents(), REPO_ROOT, run(), startServe() (+3 more)

### Community 1540 - "Requirement: Secret leaks stay synthetic; recovery is verified, never claimed"
Cohesion: 0.33
Nodes (6): Requirement: Secret leaks stay synthetic; recovery is verified, never claimed, Scenario: A real-format secret in a pack is still refused, Scenario: Claimed recovery without verification does not complete, Scenario: Leak redacted and rotated on evidence, Scenario: The fake never reaches exports or shared evidence, Scenario: The guard fires on the fake in the lab

### Community 1541 - "Requirement: Conflict rules — git for text, store for status"
Cohesion: 0.33
Nodes (6): Requirement: Conflict rules — git for text, store for status, Scenario: Concurrent writes are serialised, Scenario: Dirty tree is refused, Scenario: Git conflict never changes a status, Scenario: Store cannot accept a hand tick, Scenario: Write commits on the integration branch

### Community 1542 - "Requirement: Manual creation appends to tasks.md or creates the change"
Cohesion: 0.33
Nodes (6): Requirement: Manual creation appends to tasks.md or creates the change, Scenario: changeName escaping the project root is refused, Scenario: Explicit change name beats a guessed one, Scenario: Invalid changeName is refused, Scenario: Manual create appends to an existing change, Scenario: Manual create creates a missing change

### Community 1543 - "Requirement: Setup discovery and dashboard endpoints"
Cohesion: 0.25
Nodes (8): Requirement: Setup discovery and dashboard endpoints, Scenario: Dashboard read returns the summary shape, Scenario: Discovery read returns the cached report, Scenario: Overview KPIs come from stored controller data, Scenario: Provider test delegates and validates its body, Scenario: Refresh is local-only and rescans, Scenario: Unknown KPI stays null, never guessed, Scenario: Unwired seam answers 501

### Community 1544 - "filesSourceFrom"
Cohesion: 0.52
Nodes (4): filesSourceFrom(), base(), num(), text()

### Community 1545 - "Requirement: Five profiles are editable lists of packs over one core"
Cohesion: 0.25
Nodes (8): Requirement: Five profiles are editable lists of packs over one core, Scenario: Custom preview shows exact effects, Scenario: Declining a custom edit persists nothing, Scenario: Educator profile names authoring and curriculum tooling, Scenario: Professional profile lists engineering adapters only, Scenario: Profile definitions survive restart, Scenario: Student profile names the learning runtime and starter packs, Scenario: Unknown pack in a profile is reported, never fetched

### Community 1546 - "provider-agent-api.test.ts"
Cohesion: 0.40
Nodes (5): AGENT, PROVIDER, stubFetch(), StubResponse, withFetch()

### Community 1547 - "2026-12-10-m2-09-provider-quota-view/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Impact, Modified Capabilities, What Changes, Why

### Community 1548 - "Known limitations"
Cohesion: 0.22
Nodes (9): validateOpenSpecDefault(), 2026-12-18 production-pilot checkpoint, 2026-12-19 install-profiles Web setup profile step (task 3.1), 2026-12-20 architect-plan per-task weight (change: architect-plan-per-task-weight), 2026-12-20 live Windows E2E verification (interactive TUI + Web UI), 2026-12-20 task sync links and updates created tasks, 2026-12-20 UX audit R&D batch (branch feat/ux-audit-rnd-ideation), 2026-12-21 three functional gaps closed (branch task/gaps-providers-scratch-templates) (+1 more)

### Community 1549 - "research-admission.test.ts"
Cohesion: 0.14
Nodes (11): assertNoLeak(), collectStrings(), Fixture, FORBIDDEN_B, LABELS_A, LABELS_B, makeFixture(), artefactDirOf() (+3 more)

### Community 1550 - "router/service.test.ts"
Cohesion: 0.15
Nodes (10): A, B, base, Fake, fakeFetch(), K, P, Reply (+2 more)

### Community 1551 - "LeadershipLease"
Cohesion: 0.15
Nodes (6): D4. Store accessors live in the store; policy lives in `leadership`, 1. Backend, F8 — leadership renewal in place (`leadership/leadership.ts`, controller tick), AcquireLeadershipInput, LeadershipLease, TransferLeadershipInput

### Community 1552 - "Requirement: No visible control is dead"
Cohesion: 0.40
Nodes (5): Requirement: No visible control is dead, Scenario: Absent handler omits the control, Scenario: Audit table is satisfied, Scenario: Disabled always explains itself, Scenario: Populated-state audit passes (R-U06 seed)

### Community 1553 - "ADDED Requirements"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Opencode testedRange extended to <2.6.0, Scenario: testedRange accepts 2.5.x, worker-execution delta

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

### Community 1562 - "Tasks: M7-04b specialist tools on the per-attempt MCP server"
Cohesion: 0.40
Nodes (4): 1. Specification, 3. Checks, 4. Integration, Tasks: M7-04b specialist tools on the per-attempt MCP server

### Community 1563 - "Requirement: Every task belongs to a change; standalone is warned"
Cohesion: 0.40
Nodes (5): Requirement: Every task belongs to a change; standalone is warned, Scenario: Create without changeName is refused, Scenario: devweft spec link migrates legacy tasks, Scenario: Legacy standalone task shows one clearly visible warning, Scenario: Linked task names its change and line

### Community 1565 - "Requirement: No visible control is dead"
Cohesion: 0.40
Nodes (5): Requirement: No visible control is dead, Scenario: Absent handler omits the control, Scenario: Audit table is satisfied, Scenario: Disabled always explains itself, Scenario: Populated-state audit passes (R-U06 seed)

### Community 1566 - "Requirement: Recovery leasing uses different-provider candidates"
Cohesion: 0.15
Nodes (12): ADDED Requirements, MODIFIED Requirements, Requirement: A provider stop pauses the route that ran, Requirement: Only provider envelopes pause in structured output, Requirement: Recovery leasing uses different-provider candidates, Scenario: A named reset is not shortened, Scenario: Another account stays eligible, Scenario: Crash on the only route backs off (+4 more)

### Community 1567 - "2026-12-09-m1-12-restart-reconciliation/design.md"
Cohesion: 0.33
Nodes (5): Architect decisions (lease holder, 2026-12-09), Constraints, Startup and dispatch, Verification, Worker IPC

### Community 1568 - "DevWeft — project status"
Cohesion: 0.06
Nodes (30): 0. Owner decisions before implementation (recorded, not decided here), 1. Profile definitions and storage, 2. Resolution, plan and apply (composing R-Q01/R-Q02), 3. Setup wizard integration, 4. Footprint baseline and regression check, 5. Per-profile disk reporting, 6. CLI profile verbs, 7. Verification and docs (+22 more)

### Community 1569 - "2026-12-21-cli-register-provider-agent/proposal.md"
Cohesion: 0.40
Nodes (4): Impact, Traceability, What Changes, Why

### Community 1570 - "2026-12-21-custom-task-templates/proposal.md"
Cohesion: 0.40
Nodes (4): Impact, Traceability, What Changes, Why

### Community 1571 - "2026-12-10-m6-02-local-models/tasks.md"
Cohesion: 0.40
Nodes (4): 1. OpenSpec change, 2. localmodels module (tests first), 3. Checks, 4. Review

### Community 1572 - "One-click merge into main"
Cohesion: 0.40
Nodes (4): Impact, One-click merge into main, What Changes, Why

### Community 1573 - "2026-12-18-production-pilot-readiness/tasks.md"
Cohesion: 0.33
Nodes (5): 1. F2 worker network policy (owner decision), 3. F10 secret scan, 4. F11 event history indexes and retention, 5. F9 release path and F12 platform claims, 6. Validation

### Community 1574 - "Requirement: Recipe apply updates user allowedRunners through validated setter"
Cohesion: 0.33
Nodes (5): ADDED Requirements, configuration Specification Delta, Requirement: Recipe apply updates user allowedRunners through validated setter, Scenario: Confirmed recipe apply expands user allowedRunners, Scenario: Duplicate or already-listed runner keys are not duplicated

### Community 1575 - "scripts"
Cohesion: 0.50
Nodes (4): scripts, build, test, typecheck

### Community 1576 - "Web chat management"
Cohesion: 0.40
Nodes (4): Impact, Web chat management, What Changes, Why

### Community 1577 - "DevWeft website"
Cohesion: 0.25
Nodes (7): Check it, DevWeft website, Licences, Publish it (free), Rules for the content, Where things are, Work on it

### Community 1578 - "commands.md"
Cohesion: 0.25
Nodes (7): Data and recovery, Exit codes, Learning, Models and agents, Projects and tasks, Start and check, Useful options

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

### Community 1588 - "snippets.ts"
Cohesion: 0.31
Nodes (11): clientSnippets(), escapeSingleQuote(), LOOPBACK_PREFIXES, maskToken(), openaiEnvSnippet(), opencodeProviderSnippet(), opendesignSnippet(), requireLoopbackBaseUrl() (+3 more)

### Community 1589 - "2026-12-21-project-start-from-scratch/proposal.md"
Cohesion: 0.40
Nodes (4): Impact, Traceability, What Changes, Why

### Community 1590 - "pack.ts"
Cohesion: 0.21
Nodes (12): call(), CleanPlanJson, confirm(), connectPacks(), flagValue(), fmtBytes(), InstallPlanJson, PacksListJson (+4 more)

### Community 1591 - "Web-only journey"
Cohesion: 0.40
Nodes (4): Impact, Web-only journey, What Changes, Why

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

### Community 1621 - "Tasks"
Cohesion: 0.25
Nodes (7): 0. Traceability (LX/QA ids → requirements), 1. Specification (this change), 2. Assessment records and explain-back (implementation, after `learning-paths`), 3. Portfolio export and sign-off (implementation), 4. Validation and handover, Tasks, Workflow follow-up

### Community 1622 - "Requirement: Checkpoints"
Cohesion: 0.50
Nodes (4): Requirement: Checkpoints, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Resume from latest checkpoint

### Community 1623 - "Requirement: Colour depth fallbacks and no-colour mode"
Cohesion: 0.50
Nodes (4): Requirement: Colour depth fallbacks and no-colour mode, Scenario: 16-colour and NO_COLOR keep labels, Scenario: 256-colour terminal degrades hues, Scenario: Footer mode line reflects the actual session

### Community 1624 - "Web session terminal"
Cohesion: 0.40
Nodes (4): Impact, Web session terminal, What Changes, Why

### Community 1625 - "Requirement: Motion tokens and event-driven redraw"
Cohesion: 0.50
Nodes (4): Requirement: Motion tokens and event-driven redraw, Scenario: Flood stays bounded, Scenario: Reduced motion is instant, Scenario: Tab switch animates once, then rests

### Community 1626 - "plugin.ts"
Cohesion: 0.15
Nodes (11): PluginApiClient, PluginApproval, PluginCommandOptions, PluginRevocation, PluginSummary, SUBCOMMANDS, ADR-0017, ADR-0018 (+3 more)

### Community 1627 - "Requirement: Recipes pick a discovered, evidence-bound runner"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Recipes pick a discovered, evidence-bound runner, Scenario: Candidate without public free evidence is refused at validation, Scenario: Confirmed apply makes the runner eligible, Scenario: First discovered candidate becomes the runner, Scenario: No candidate is listed, Scenario: Unconfirmed apply writes no runner

### Community 1628 - "Requirement: Worker state history timeline"
Cohesion: 0.50
Nodes (4): Requirement: Worker state history timeline, Scenario: Drill-down reaches source events, Scenario: Gap renders as idle, never invented work, Scenario: Segments match stored events

### Community 1629 - "Requirement: Change picker with New change creates a stub"
Cohesion: 0.50
Nodes (4): Requirement: Change picker with New change creates a stub, Scenario: New change in the picker creates a stub and links, Scenario: Picker is keyboard operable, Scenario: TUI picker matches the Web UI

### Community 1630 - "Requirement: Every list is server-paginated with a keyboard pager"
Cohesion: 0.40
Nodes (5): Requirement: Every list is server-paginated with a keyboard pager, Scenario: Filter change resets to first page, Scenario: Pager works by keyboard alone, Scenario: Partial page says so, Scenario: Second page loads from the server

### Community 1631 - "Requirement: Files view is read-only with explicit states"
Cohesion: 0.50
Nodes (4): Requirement: Files view is read-only with explicit states, Scenario: Empty project directory is explicit, Scenario: File link navigates to its task, Scenario: Secret preview refused in the UI

### Community 1632 - "Requirement: Global search endpoint"
Cohesion: 0.33
Nodes (6): Requirement: Global search endpoint, Scenario: Empty query is refused, not a full dump, Scenario: Markup in snippets stays data, Scenario: One query returns every kind, Scenario: Search limit defaults and clamps, Scenario: Search never crosses projects

### Community 1633 - "Requirement: Management views are keyboard operable at WCAG 2.2 AA"
Cohesion: 0.50
Nodes (4): Requirement: Management views are keyboard operable at WCAG 2.2 AA, Scenario: Keyboard-only management path, Scenario: Running-on-disabled count is visible, Scenario: State is never colour alone

### Community 1634 - "Requirement: One button family and page-header placement"
Cohesion: 0.50
Nodes (4): Requirement: One button family and page-header placement, Scenario: Destructive is not primary-styled, Scenario: Primary action sits top-right, Scenario: Two primaries never coexist on one page

### Community 1635 - "website-guided-walkthroughs/proposal.md"
Cohesion: 0.40
Nodes (4): Impact, Traceability, What Changes, Why

### Community 1636 - "Requirement: Row actions in a trailing kebab; no meaningless chevrons"
Cohesion: 0.50
Nodes (4): Requirement: Row actions in a trailing kebab; no meaningless chevrons, Scenario: Kebab holds only valid actions, Scenario: Row activation opens detail, chevron absent, Scenario: Seeded lists carry no decorative arrows

### Community 1637 - "website-visual-review/proposal.md"
Cohesion: 0.40
Nodes (4): Impact, Traceability, What Changes, Why

### Community 1638 - "Requirement: A conflicting import row is refused, not silently replaced"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: A conflicting import row is refused, not silently replaced, Scenario: A migration seed row is not overwritten silently, Scenario: An identical row is not rewritten, Scenario: Replacement is explicit, Store delta

### Community 1639 - "Requirement: Task egm-review subcommand runs through the loopback API"
Cohesion: 0.67
Nodes (3): Requirement: Task egm-review subcommand runs through the loopback API, Scenario: EGM review prints the outcome, Scenario: EGM review subcommand with no controller is unreachable

### Community 1640 - "Web UI consistency"
Cohesion: 0.40
Nodes (4): Impact, Web UI consistency, What Changes, Why

### Community 1641 - "Web visual polish"
Cohesion: 0.40
Nodes (4): Impact, Web visual polish, What Changes, Why

### Community 1642 - "Web app UI/UX audit — 2026-12-22"
Cohesion: 0.29
Nodes (6): Later passes (recorded, not in pass 1), Pass 1 result, Pass 1 (this change: `web-ux-pass-1`), Pass 2 (change `web-ux-pass-2`), Pass 2 result, Web app UI/UX audit — 2026-12-22

### Community 1643 - "Proposal: integration-conflict-redo"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Proposal: integration-conflict-redo, Traceability, What Changes, Why

### Community 1644 - "Master technology register"
Cohesion: 0.25
Nodes (8): Adoption rule, Evaluation checkpoint (2026-12-07), Latest owner-supplied resources (30/30), Master technology register, OA-33 learning tools (verified 2026-12-15), Owner-approved 2026-12-25 (from the ERP registry review), Provider catalogue seed categories, R-P01 design companions (verified 2026-12-15)

### Community 1645 - "Proposal: overview-kpis-per-project"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Proposal: overview-kpis-per-project, Traceability, What Changes, Why

### Community 1646 - "Requirement: Roles endpoints expose and validate the roles configuration"
Cohesion: 0.40
Nodes (5): Requirement: Roles endpoints expose and validate the roles configuration, Scenario: Roles preview returns who would run now, Scenario: Roles read returns the effective configuration, Scenario: Roles write is human-gated and validated, Scenario: Unwired roles seam answers 501

### Community 1647 - "Proposal: redo-with-note"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Proposal: redo-with-note, Traceability, What Changes, Why

### Community 1648 - "Proposal: sequential-drafted-tasks"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Proposal: sequential-drafted-tasks, Traceability, What Changes, Why

### Community 1649 - "Proposal: task-base-integration"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, Proposal: task-base-integration, Traceability, What Changes, Why

### Community 1650 - "Requirement: A worker question is recorded; a limit is not a question"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Controller delta, Requirement: A worker question is recorded; a limit is not a question, Scenario: A disguised limit is a stop, Scenario: A real question is visible, Scenario: Ordinary output is not a prompt

### Community 1651 - "createCountingNetworkSeam"
Cohesion: 0.26
Nodes (4): createCountingNetworkSeam(), record(), refuse(), NetworkDisabledError

### Community 1652 - "Requirement: Read-only recovery report route"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Client API delta, Requirement: Read-only recovery report route, Scenario: Admission and unwired states are honest, Scenario: Repeated reads change nothing, Scenario: Report is served to an admitted caller

### Community 1653 - "Proposal: M2-01 Provider catalogue (#32)"
Cohesion: 0.29
Nodes (6): Owner approval, Proposal: M2-01 Provider catalogue (#32), Scope, Traceability, What changes, Why

### Community 1654 - "manual.test.ts"
Cohesion: 0.25
Nodes (5): MAX_DESIGN_EXPORT_BYTES, PNG_BYTES, ADR-0017, ADR-0021, ADR-0028

### Community 1655 - "store/recovery.ts"
Cohesion: 0.04
Nodes (90): 2. F3 backup and restore, D2. Reuse the backup code; do not write a second copy path, 1. Snapshot helpers, D1. Rehearsal works on a throwaway copy, D2. Recovery preserves what is replaced, D3. Restore is never offered while the controller runs, D4. Export is JSON Lines plus a manifest, D5. The lock is a file with a pid (+82 more)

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

### Community 1675 - "Requirement: UI session bootstrap"
Cohesion: 0.33
Nodes (6): Requirement: UI session bootstrap, Scenario: Bootstrap mint requires local admission, Scenario: One-time token exchanged for cookie, Scenario: Reused one-time token refused, Scenario: Spent bootstrap link shows a guidance page, Scenario: UI session survives controller restart

### Community 1676 - "Requirement: Bangla and English first, glossary keeps original terms"
Cohesion: 0.67
Nodes (3): Requirement: Bangla and English first, glossary keeps original terms, Scenario: Original term stays visible, Scenario: Same challenge, localized explanation (AC-30)

### Community 1678 - "localmodels/catalogue.ts"
Cohesion: 0.22
Nodes (10): buildLocalCandidate(), entryOf(), finiteNumber(), LocalModelCandidateInput, LocalModelDownloadOffer, nonEmptyString(), baseRow, ToolSupport (+2 more)

### Community 1679 - "Requirement: Client changes and defects stay inside the simulation"
Cohesion: 0.67
Nodes (3): Requirement: Client changes and defects stay inside the simulation, Scenario: Change request lands as a persona event, Scenario: Defect handling produces review evidence

### Community 1680 - "Requirement: Cohort evidence is local, selected and consent-gated"
Cohesion: 0.67
Nodes (3): Requirement: Cohort evidence is local, selected and consent-gated, Scenario: Consented export stays local and redacted, Scenario: Denied consent exports nothing (AC-37)

### Community 1681 - "eligible.test.ts"
Cohesion: 0.17
Nodes (10): freeToolEntry, has(), noCostEntry, noToolEntry, NOW, paidToolEntry, reasons(), smallCtxEntry (+2 more)

### Community 1682 - "brand-parity.test.ts"
Cohesion: 0.25
Nodes (6): canonical, DARK_BLOCK_START, LIGHT_BLOCK_START, repoRoot, stylesCss, tokensCss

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

### Community 1688 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 1689 - "review-workflow.test.ts"
Cohesion: 0.40
Nodes (4): stubFetch(), StubResponse, ADR-0019, withFetch()

### Community 1690 - "Requirement: Focus Chat Mode center pane"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: Focus Chat Mode center pane, Scenario: Chat input is capped and sanitized, Scenario: Chat input submits a steer note, Scenario: Chat rows render owner/worker entries, Scenario: Chat scroll clamps at zero, Scenario: Empty chat input sends nothing, Scenario: Empty conversation shows hint (+3 more)

### Community 1691 - "Requirement: Independent mode disables in-app generative assistance honestly"
Cohesion: 0.67
Nodes (3): Requirement: Independent mode disables in-app generative assistance honestly, Scenario: Deterministic path still completes, Scenario: Independent attempt makes no provider call (AC-29)

### Community 1692 - "Design"
Cohesion: 0.29
Nodes (6): Context, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 1693 - "Requirement: Lab outcomes stay instance evidence, honestly labelled"
Cohesion: 0.67
Nodes (3): Requirement: Lab outcomes stay instance evidence, honestly labelled, Scenario: Seeded evidence is labelled in assessment, Scenario: Viewing a lab advances nothing

### Community 1694 - "Requirement: Learning content and mentor output are data; injection cannot escalate"
Cohesion: 0.67
Nodes (3): Requirement: Learning content and mentor output are data; injection cannot escalate, Scenario: Injected instruction in a pack body is ignored (AC-17), Scenario: Mentor output grants no capability

### Community 1695 - "ADR-040: Architect lease file with deterministic failover and handback"
Cohesion: 0.29
Nodes (7): ADR-040: Architect lease file with deterministic failover and handback, Consequences, Context, Decision, Native Grok tertiary cutover (2026-12-12), Ordered recovery amendment, Reversal

### Community 1696 - "Requirement: Local completion never needs hosting or accounts"
Cohesion: 0.67
Nodes (3): Requirement: Local completion never needs hosting or accounts, Scenario: Learner declines GitHub and hosting, Scenario: No deployment without approval

### Community 1697 - "Requirement: Locales map onto stable ids without resetting progress"
Cohesion: 0.67
Nodes (3): Requirement: Locales map onto stable ids without resetting progress, Scenario: Deterministic offline activity survives registry loss (AC-15), Scenario: Locale switch keeps identity and progress (AC-30)

### Community 1698 - "Requirement: Low-bandwidth text path stays complete offline"
Cohesion: 0.67
Nodes (3): Requirement: Low-bandwidth text path stays complete offline, Scenario: Heavy asset is labelled before fetch, Scenario: Offline revision and knowledge flow

### Community 1699 - "ADDED Requirements"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: Discovery device readings are populated before first scan (DW-016; ADR-023), Requirement: Paginated vault and task API consumers unwrap rows safely (DW-003, DW-024; ADR-019), Requirement: Vite dev config supports controller API proxying (DW-003; ADR-019), Requirement: Web package is typechecked by the workspace gate (DW-022; ADR-016, ADR-019), Scenario: Add/Edit provider and agent dialogs read vault key rows, Scenario: Dev server forwards `/v1/version` to configured controller, Scenario: Fresh Windows serve reports real CPU and RAM in discovery (+3 more)

### Community 1700 - "Requirement: Missing runtime falls back to the deterministic text alternative"
Cohesion: 0.67
Nodes (3): Requirement: Missing runtime falls back to the deterministic text alternative, Scenario: Installed deterministic playground works offline (AC-15), Scenario: Offline fallback keeps the exercise completable

### Community 1701 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. OpenSpec change artifacts, 2. Store migration 7 and accessors, 3. Skills inspector (read-only), 5. Verification, 6. Review, Tasks

### Community 1702 - "Requirement: Model choice explains eligibility from the catalogue, free-only"
Cohesion: 0.67
Nodes (3): Requirement: Model choice explains eligibility from the catalogue, free-only, Scenario: Eligible free candidate is choosable with reasons shown, Scenario: Unknown-price model fails closed (AC-40)

### Community 1703 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Install Profiles, Purpose, Requirement: The runtime's packaging form is an open owner decision (OA-30), Scenario: Essential never gains the runtime by update, Scenario: Runtime required but packaging undecided

### Community 1704 - "Requirement: Only host-reviewed validators and actions execute"
Cohesion: 0.67
Nodes (3): Requirement: Only host-reviewed validators and actions execute, Scenario: Arbitrary script in a playground is refused, Scenario: Risky lab is not run on reduced isolation

### Community 1705 - "Agent progress board and design pass"
Cohesion: 0.40
Nodes (4): Agent progress board and design pass, Impact, What Changes, Why

### Community 1706 - "Proposal: M6-02 — Local model fit (#53)"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, Out of scope, Proposal: M6-02 — Local model fit (#53), Why

### Community 1707 - "logs.ts"
Cohesion: 0.29
Nodes (10): controllerLogPath(), humanizeAgentLine(), LogRecord, LogsOptions, parseLine(), readHistory(), renderRecord(), runLogs() (+2 more)

### Community 1708 - "Requirement: Essential footprint is measured as a baseline and regression-checked"
Cohesion: 0.29
Nodes (7): Requirement: Essential footprint is measured as a baseline and regression-checked, Scenario: Baseline recorded on a clean install, Scenario: Low disk fails before mutation, Scenario: No budget set, no invented limit, Scenario: Owner-set budget is enforced exactly as recorded, Scenario: Regression beyond tolerance is reported, not hidden, Scenario: Unmeasurable platform is labelled unverified

### Community 1709 - "brand-polish.test.ts"
Cohesion: 0.17
Nodes (9): DARK_START, darkBlock, indexHtml, LIGHT_START, lightBlock, shellTsx, srcDir, stylesCss (+1 more)

### Community 1710 - "Requirement: Rubric levels are evidence-linked, never numeric"
Cohesion: 0.67
Nodes (3): Requirement: Rubric levels are evidence-linked, never numeric, Scenario: Level shows its evidence, Scenario: Level without evidence is refused

### Community 1711 - "Requirement: Sign-off is optional and separate from checks"
Cohesion: 0.67
Nodes (3): Requirement: Sign-off is optional and separate from checks, Scenario: Sign-off cannot override a failure (QA-13), Scenario: Sign-off shown apart from checks

### Community 1712 - "Requirement: Specialist tools follow OA-33 groups, never silently installed"
Cohesion: 0.67
Nodes (3): Requirement: Specialist tools follow OA-33 groups, never silently installed, Scenario: Installed Group B tool runs only on learner action, Scenario: Missing Group B tool unlocks nothing automatically

### Community 1713 - "Redesign proposal"
Cohesion: 0.18
Nodes (10): 1. Layout: three panes and a command bar at 120 columns or more, 2. Screens, 3. Colour palette, 4. Key map, 5. Mouse support, 6. Acceptance checks for the rework, DevWeft TUI: hostile review (2026-12-23), Missing features compared with Agent Manager (+2 more)

### Community 1714 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.18
Nodes (11): Requirement: Exit reasons map to task-lifecycle events, Scenario: Checkpointed stop exits cleanly, Scenario: Clean task_complete exit queues review, Scenario: Killed by operator stop is worker loss, Scenario: Killed exits carry the stop reason, Scenario: Killed on controller shutdown reconciles on restart, Scenario: Killed on lease expiry is worker loss, Scenario: Killed with limit-pause stop reason frees the lease without consuming a retry (+3 more)

### Community 1715 - "Requirement: The mentor guides but never takes over"
Cohesion: 0.67
Nodes (3): Requirement: The mentor guides but never takes over, Scenario: Direct help on request, Scenario: Learner keeps their own wording

### Community 1716 - "Requirement: Switching profiles is previewed, reference-aware and lossless"
Cohesion: 0.29
Nodes (7): Requirement: Switching profiles is previewed, reference-aware and lossless, Scenario: Interrupted switch reconciles on restart, Scenario: Professional disables learning, work survives, Scenario: Re-applying a profile after removal restores content, not state loss, Scenario: Referenced pack is not removed by a switch, Scenario: Runtime disabled, progress retained, Scenario: Runtime removal is not data deletion

### Community 1717 - "Requirement: Virtual company runs a labelled simulated sprint cycle"
Cohesion: 0.67
Nodes (3): Requirement: Virtual company runs a labelled simulated sprint cycle, Scenario: Simulated label cannot be dropped, Scenario: Ticket travels discovery to reviewed delivery (AC-25)

### Community 1718 - "Requirement: Filter, search and help overlays"
Cohesion: 0.50
Nodes (4): Requirement: Filter, search and help overlays, Scenario: Filter narrows the current list, Scenario: Help overlay lists every binding, Scenario: q closes help instead of quitting

### Community 1719 - "Proposal: learning-path-catalogue"
Cohesion: 0.29
Nodes (6): Not included, Planned paths (from the learning brief §5 and §8.1), Proposal: learning-path-catalogue, Traceability, What changes, Why

### Community 1720 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Pack Trust Boundaries, Purpose, Requirement: Every §6.3 threat is tested here or deferred by name, Scenario: Impersonated publisher id refused, Scenario: Negative catalogue is complete and green

### Community 1721 - "Requirement: Sync is explicit; watcher is optional and off by default"
Cohesion: 0.67
Nodes (3): Requirement: Sync is explicit; watcher is optional and off by default, Scenario: Explicit sync rewrites checkboxes from the store, Scenario: No watcher runs by default

### Community 1722 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. OpenSpec change scaffolding, 2. E2E test file, 3. Verification, Per-scenario outcome, PROGRESS NOTE (hand-off to next worker), Tasks

### Community 1723 - "checkout/index.ts"
Cohesion: 0.03
Nodes (79): 1. Tests first, 2. Implementation, 3. Verification, Out of scope (later tasks), D2. Injected ports (no shell, no network in tests), Tasks: integrate-merges-ai-integration, Design: task-base-integration, git() (+71 more)

### Community 1724 - "Requirement: The architect plan is readable over the loopback API"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Client API delta, Requirement: The architect plan is readable over the loopback API, Scenario: An unwired or broken seam is named, Scenario: The plan is served read-only

### Community 1725 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. A01 — commit stamp, 2. A11 — `devweft stop`, 3. B01 — grok, 4. B02 — provider kind, 5. Verification, Tasks

### Community 1726 - "2026-12-22-r-v09b-stopped-routes-e2e/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 1727 - "Requirement: The TUI shows the architect plan"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: The TUI shows the architect plan, Scenario: The backup and its hand-back are visible, Scenario: The overlay closes with Esc and writes nothing, TUI delta

### Community 1728 - "2026-12-22-r-v10b-checkpoint-race-e2e/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 1729 - "ADR-038 — Integration-first architecture: DevWeft as the governance layer over Agent Manager, OpenCode, OmniRoute, OpenSpec and Graphify"
Cohesion: 0.40
Nodes (5): ADR-038 — Integration-first architecture: DevWeft as the governance layer over Agent Manager, OpenCode, OmniRoute, OpenSpec and Graphify, Alternatives, Consequences, Context, Reversal

### Community 1730 - "Requirement: Capability fits the role"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Capability fits the role, Scenario: Architect without tool calls is allowed, Scenario: Missing reasoning when required, Scenario: Small context is excluded, Scenario: Worker needs tool calls

### Community 1731 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 1732 - "Requirement: Providers Accounts tab over accounts and quota"
Cohesion: 0.67
Nodes (3): Requirement: Providers Accounts tab over accounts and quota, Scenario: Accounts render with quota, Scenario: Empty, error and denied states

### Community 1733 - "Decisions"
Cohesion: 0.18
Nodes (10): 2. New `agentplugins` module owns catalogue, install, report, 5. CLI, 6. Sandbox binds (execution only; sandbox module unchanged), 7. Tests (install-free), Architect review (2026-12-11), Context and constraints, Decisions, Design: M10-01 agent plugins (ADR-042; GitHub #91) (+2 more)

### Community 1734 - "Requirement: Owner can steer a task from the terminal"
Cohesion: 0.50
Nodes (4): Requirement: Owner can steer a task from the terminal, Scenario: Esc steps back from the composer, Scenario: Note sent, Scenario: Terminal task

### Community 1735 - "Requirement: Chat rename and delete"
Cohesion: 0.50
Nodes (4): Requirement: Chat rename and delete, Scenario: Cancel a rename, Scenario: Delete the open chat, Scenario: Rename inline

### Community 1736 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Free fallback models are accepted at runtime, Requirement: Provider capacity errors are transient for workers, Scenario: Oversized request on a free route, Scenario: Provider error persists for an hour, Scenario: Worker rescued onto a free model

### Community 1737 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 1738 - "Requirement: Spawned worker model is verified before work proceeds"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Spawned worker model is verified before work proceeds, Scenario: Correct model verified, Scenario: First spawn mismatch retries once, Scenario: Mismatch notifies the architect once and spends recovery, Scenario: Wrong model fails closed

### Community 1739 - "Requirement: The Web UI shows the architect plan"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: The Web UI shows the architect plan, Scenario: A failed request is honest, Scenario: The primary and the step are visible, Web UI delta

### Community 1740 - "Proposal"
Cohesion: 0.18
Nodes (10): Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval, Proposal, Traceability (+2 more)

### Community 1741 - "Requirement: Roles save refusal and unsaved guard"
Cohesion: 0.67
Nodes (3): Requirement: Roles save refusal and unsaved guard, Scenario: Human-only refusal is shown, draft kept, Scenario: Navigation away with unsaved edits is guarded

### Community 1742 - "Requirement: One-click merge into the target branch"
Cohesion: 0.50
Nodes (4): Requirement: One-click merge into the target branch, Scenario: Confirmed merge approves the task, Scenario: Conflict changes nothing, Scenario: Remote session refused

### Community 1743 - "2026-12-18-gap-analysis-uncommitted/proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Out of scope, Sequencing and approvals, Traceability, Why

### Community 1744 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Stopping and falling back, Requirement: Streaming chat reply, Scenario: Older controller, Scenario: Reply grows in place, Scenario: Stop

### Community 1746 - "Requirement: Web session terminal"
Cohesion: 0.50
Nodes (4): Requirement: Web session terminal, Scenario: Answering a prompt, Scenario: Card opens the session, Scenario: Watching a running session

### Community 1747 - "Tasks"
Cohesion: 0.18
Nodes (10): 1. Decisions and contracts [A], 2. Source catalogue (`router/sources.ts`) [W], 3. Pure core modules [W], 4. Store and configuration [A], 5. Router service and server [A], 6. Management API and CLI, 7. Web (packages/web), 8. TUI and clients (+2 more)

### Community 1748 - "Proposal: Fix Branch Detection in `devweft project add`"
Cohesion: 0.29
Nodes (6): Acceptance Criteria, Problem, Proposal: Fix Branch Detection in `devweft project add`, Scope, Solution, Summary

### Community 1749 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Ponytail level per project, Requirement: Quality stack installed by default, Scenario: Graphify not installed, Scenario: Level off, Scenario: New project gets OpenSpec and Ponytail

### Community 1751 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Overview KPI values fit their cards on phones, Requirement: Setup step navigation does not overflow on phones, Scenario: KPI value fits the card, Scenario: Step nav fits the viewport

### Community 1752 - "Proposal: ai-requirements-chat-and-spec-pipeline"
Cohesion: 0.33
Nodes (5): Out of scope, Owner approval required, Problem, Proposal: ai-requirements-chat-and-spec-pipeline, Traceability

### Community 1753 - "Proposal: default-quality-stack-and-deploy-lifecycle"
Cohesion: 0.33
Nodes (5): Out of scope, Owner approval required, Problem, Proposal: default-quality-stack-and-deploy-lifecycle, Traceability

### Community 1754 - "Proposal: guided-onboarding-and-plain-ux"
Cohesion: 0.33
Nodes (5): Out of scope, Owner approval required, Problem, Proposal: guided-onboarding-and-plain-ux, Traceability

### Community 1755 - "Proposal: project-open-and-workspace-resume"
Cohesion: 0.33
Nodes (5): Out of scope, Owner approval required, Problem, Proposal: project-open-and-workspace-resume, Traceability

### Community 1756 - "Proposal: tui-mouse-support"
Cohesion: 0.33
Nodes (5): Out of scope, Owner approval required, Problem, Proposal: tui-mouse-support, Traceability

### Community 1757 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: A conflicted reviewed task can be rejected, Requirement: A conflicted task can be redone on the latest integration branch, Scenario: Redo keeps the old work and starts fresh, Scenario: Redo needs a recorded conflict, Scenario: Reject a conflicted task

### Community 1758 - "Requirements"
Cohesion: 0.29
Nodes (6): install-profiles Specification, Purpose, Requirement: Profiles are distinct from config and UX presets, Requirements, Scenario: Profile switch leaves presets untouched, Scenario: Student config preset is not the Student profile

### Community 1759 - "Requirement: Essential footprint is measured as a baseline and regression-checked"
Cohesion: 0.29
Nodes (7): Requirement: Essential footprint is measured as a baseline and regression-checked, Scenario: Baseline recorded on a clean install, Scenario: Low disk fails before mutation, Scenario: No budget set, no invented limit, Scenario: Owner-set budget is enforced exactly as recorded, Scenario: Regression beyond tolerance is reported, not hidden, Scenario: Unmeasurable platform is labelled unverified

### Community 1760 - "Requirement: Switching profiles is previewed, reference-aware and lossless"
Cohesion: 0.29
Nodes (7): Requirement: Switching profiles is previewed, reference-aware and lossless, Scenario: Interrupted switch reconciles on restart, Scenario: Professional disables learning, work survives, Scenario: Re-applying a profile after removal restores content, not state loss, Scenario: Referenced pack is not removed by a switch, Scenario: Runtime disabled, progress retained, Scenario: Runtime removal is not data deletion

### Community 1761 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Interviews and mentor hints, Requirement: Mission lessons are readable, Scenario: Interview a resident, Scenario: Path confinement, Scenario: Read the current chapter

### Community 1762 - "website-guided-walkthroughs/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Real images, 2. Guided walkthrough, 3. Verify

### Community 1763 - "Student Workflow and Installation Guide"
Cohesion: 0.40
Nodes (4): Overview, Privacy & Network Guarantees, Quick Start, Student Workflow and Installation Guide

### Community 1764 - "Requirement: The dispatcher chooses the worker model from the coder role chain"
Cohesion: 0.50
Nodes (4): Requirement: The dispatcher chooses the worker model from the coder role chain, Scenario: Blocked coder chain refuses the launch, Scenario: Coder chain primary is launched, Scenario: Empty coder chain keeps today's resolution

### Community 1765 - "website-visual-review/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Audit, 2. Fixes, 3. Verify

### Community 1766 - "Design"
Cohesion: 0.40
Nodes (4): ADR references, Approach, Design, Platform differences

### Community 1767 - "Requirement: The architect plan accepts a task weight"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: The architect plan accepts a task weight, Scenario: A valid weight builds that plan, Scenario: An unknown weight is refused

### Community 1768 - "Requirement: OpenCode listing works on Windows"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: OpenCode listing works on Windows, Scenario: Listing failure is reported, Scenario: Listing succeeds on Windows

### Community 1769 - "Design"
Cohesion: 0.40
Nodes (4): ADR references, Approach, Design, Platform differences

### Community 1770 - "2026-12-20-website-responsive-design/design.md"
Cohesion: 0.40
Nodes (4): Context, Goals, Implementation, Risks

### Community 1771 - "Requirements"
Cohesion: 0.29
Nodes (6): pack-trust-boundaries Specification, Purpose, Requirement: Every §6.3 threat is tested here or deferred by name, Requirements, Scenario: Impersonated publisher id refused, Scenario: Negative catalogue is complete and green

### Community 1772 - "Proposal: ideation-sync-linked-result"
Cohesion: 0.40
Nodes (4): Out of scope, Problem, Proposal: ideation-sync-linked-result, Traceability

### Community 1773 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: A new task branch includes its reviewed dependencies, Requirement: Drafted tasks run in build order, Scenario: Conflicting dependency merge is abandoned safely, Scenario: Dependant sees the reviewed work, Scenario: Second drafted task waits for the first

### Community 1774 - "profile.ts"
Cohesion: 0.25
Nodes (10): call(), confirm(), flagValue(), fmtBytes(), PlanJson, PlanPackJson, printPlan(), ProfileJson (+2 more)

### Community 1775 - "Requirement: Fenced leases and stale-writer refusal"
Cohesion: 0.29
Nodes (7): Requirement: Fenced leases and stale-writer refusal, Scenario: Acquire is compare-and-set, Scenario: Foreign-key violations are refused, Scenario: Released or expired lease cannot write, Scenario: Renewal extends expiry and keeps the token, Scenario: Stale token write is refused and recorded, Scenario: Tokens strictly increase across leases

### Community 1776 - "StoredPackInstallation"
Cohesion: 0.40
Nodes (4): ApplyPackInstallResult, PackView, PackLifecycleState, StoredPackInstallation

### Community 1777 - "check-links.mjs"
Cohesion: 0.29
Nodes (4): base, external, files, ids

### Community 1778 - "scripts/site.ts"
Cohesion: 0.29
Nodes (4): header, menuBtn, nav, reveals

### Community 1779 - "Requirement: Drafted OpenSpec change is validated strictly before syncing tasks (DW-022; ADR-036)"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: Drafted OpenSpec change is validated strictly before syncing tasks (DW-022; ADR-036), Scenario: Invalid generated change surfaces validation errors, Scenario: Validated task sync links controller tasks and updates both sides

### Community 1780 - "cohort-consent.test.ts"
Cohesion: 0.20
Nodes (8): clock(), eligibility, FREE, freeEntry, PAID, paidEntry, setup(), ADR-0013

### Community 1781 - "Requirement: The CLI registers and removes providers and agents (DW-003, DW-005; ADR-020, ADR-021)"
Cohesion: 0.50
Nodes (4): Requirement: The CLI registers and removes providers and agents (DW-003, DW-005; ADR-020, ADR-021), Scenario: A missing command is a usage error, Scenario: A terminal-only user registers a provider, Scenario: A user registers a custom agent

### Community 1782 - "StoredVaultKey"
Cohesion: 0.29
Nodes (3): InsertVaultKeyInput, StoredVaultKey, UpdateVaultKeyInput

### Community 1783 - "playwright-d1.mjs"
Cohesion: 0.33
Nodes (4): env, failedReqs, results, serve

### Community 1784 - "Design: Per-task checkout with `git clone --shared` (M1-09)"
Cohesion: 0.20
Nodes (9): Contract implemented, Deferred to later tasks (named in the delta spec, not implemented here), Design: Per-task checkout with `git clone --shared` (M1-09), How `create` works, How `remove` works, Inputs and authority, Open questions from the archived designs, and how this change settles them, Platform differences (+1 more)

### Community 1785 - "audit2.mjs"
Cohesion: 0.33
Nodes (3): AREAS, report, url

### Community 1786 - "localmodels/recommend.ts"
Cohesion: 0.36
Nodes (9): Decisions, downloadOffer(), LocalCandidateView, FitEstimate, defaultContext(), LocalRecommendation, recommendLocalModels(), ADR-0021 (+1 more)

### Community 1787 - "Hardware Fallback Guide for Students"
Cohesion: 0.50
Nodes (3): Hardware Fallback Guide for Students, Overview, Resource-Based Routing Policy

### Community 1788 - "createArchitectureLab"
Cohesion: 0.36
Nodes (10): createArchitectureLab(), addVariant(), getDocument(), getVariant(), listVariants(), recordDecision(), recordFigure(), refused() (+2 more)

### Community 1791 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: The TUI architect plan supports a per-task weight, Scenario: A weight token selects that plan

### Community 1792 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: The Web Architect plan panel supports a per-task weight, Scenario: Selecting a weight refetches the plan

### Community 1793 - "Design: ai-requirements-chat-and-spec-pipeline"
Cohesion: 0.50
Nodes (3): Architecture, Design: ai-requirements-chat-and-spec-pipeline, Platform notes

### Community 1794 - "Design: default-quality-stack-and-deploy-lifecycle"
Cohesion: 0.50
Nodes (3): Architecture, Design: default-quality-stack-and-deploy-lifecycle, Platform notes

### Community 1795 - "Design: project-open-and-workspace-resume"
Cohesion: 0.50
Nodes (3): Architecture, Design: project-open-and-workspace-resume, Platform notes

### Community 1796 - "Requirement: Automatic succession uses merit ranking over eligible architects"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Automatic succession uses merit ranking over eligible architects, Scenario: Architect chain bounds the leadership pool, Scenario: Limit pause hands leadership to the ranked deputy, Scenario: No eligible architect records vacancy

### Community 1798 - "Design: Offline and Free Cloud Model Integration"
Cohesion: 0.50
Nodes (3): Affected Components, Approach, Design: Offline and Free Cloud Model Integration

### Community 1799 - "Proposal: Offline and Hybrid Model Integration for Students"
Cohesion: 0.50
Nodes (3): Proposal: Offline and Hybrid Model Integration for Students, What, Why

### Community 1800 - "Design: ideation-sync-linked-result"
Cohesion: 0.50
Nodes (3): Architecture, Design: ideation-sync-linked-result, Platform notes

### Community 1801 - "OpenDesign proof of concept (OA-28, R-P01 task 1.4)"
Cohesion: 0.33
Nodes (6): Cleanup, Conclusion, Consequences for `design-companions`, OpenDesign proof of concept (OA-28, R-P01 task 1.4), Results, What was tested

### Community 1802 - "Requirement: Opencode testedRange extended to <2.7.0"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, RENAMED Requirements, Requirement: Opencode testedRange extended to <2.7.0, Scenario: testedRange accepts 2.5.x, Scenario: testedRange accepts 2.6.x

### Community 1803 - "runScratchCheck"
Cohesion: 0.24
Nodes (8): runScratchCheck(), statSyncSafe(), subdir(), plantGitConflict(), git(), resolveInside(), runGit(), safeRelPath()

### Community 1804 - "Requirement: Admission refuses hostile entries and writes nothing outside staging"
Cohesion: 0.33
Nodes (6): Requirement: Admission refuses hostile entries and writes nothing outside staging, Scenario: Case-colliding entries refused, Scenario: Deceptive name refused, Scenario: Entry swapped between walk and copy aborts admission, Scenario: Symlink is refused, never followed, Scenario: Traversal entry refused

### Community 1805 - "Proposal: r-v02-tui-learn-pty"
Cohesion: 0.33
Nodes (5): Not included, Proposal: r-v02-tui-learn-pty, Traceability, What changes, Why

### Community 1806 - "Requirement: Architect command warns on missing ladder models"
Cohesion: 0.33
Nodes (5): ADDED Requirements, architect-leadership Specification Delta, Requirement: Architect command warns on missing ladder models, Scenario: All ladder models listed emits no warning, Scenario: Unlisted ladder model emits warning

### Community 1807 - "ratelimit.ts"
Cohesion: 0.36
Nodes (7): HEADER, headerValue(), parseCount(), parseDurationMs(), parseHttpDateMs(), parseIntSeconds(), parseRateLimit()

### Community 1808 - "Decisions"
Cohesion: 0.22
Nodes (9): D10. Work continues without an architect, D1. One transition chokepoint; illegal edges refused with an event, no write, D3. Task contract validation and completion (settles archived Q2 slug detail), D5. Eligibility ctx, actors and caps, D6. Review queue recording — store-port gap, D7. Attempt accounting — store-port gap, D8. Dependency satisfaction and `task_deps` reads — store-port gap, D9. Review outcomes, integration and human approval (+1 more)

### Community 1809 - "Requirement: Recipe-applied candidates are picked up without restart"
Cohesion: 0.33
Nodes (5): ADDED Requirements, continuous-scheduling Specification Delta, Requirement: Recipe-applied candidates are picked up without restart, Scenario: Applied recipe candidates become eligible immediately, Scenario: Unconfirmed apply does not make overlay runners schedulable

### Community 1811 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Stopped free routes never fall back to paid, Requirement: Work continues with every architect paused, Scenario: All architects unavailable, Scenario: Only a paid route remains

### Community 1812 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Committed work survives a provider stop, Requirement: Concurrent leader writes keep one fenced holder, Scenario: Stop after a commit, Scenario: Writers race the failover

### Community 1813 - "Requirement: Store backup and verify commands"
Cohesion: 0.67
Nodes (3): Requirement: Store backup and verify commands, Scenario: A tampered backup is refused, Scenario: Backup and restore round-trip through the CLI

### Community 1814 - "Requirement: A reviewed overlay entry rescues a gateway route the gateway cannot evaluate"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: A reviewed overlay entry rescues a gateway route the gateway cannot evaluate, Scenario: Entry outside allowedRunners, Scenario: Gateway refuses the listing, Scenario: Gateway reports an ineligible member

### Community 1815 - "Requirement: Career output never fabricates credentials or guarantees"
Cohesion: 0.67
Nodes (3): Requirement: Career output never fabricates credentials or guarantees, Scenario: Fabricated credential request is refused, Scenario: Unavailable model falls back labelled

### Community 1816 - "Requirement: Career paths compose over shared packs without deleting progress"
Cohesion: 0.67
Nodes (3): Requirement: Career paths compose over shared packs without deleting progress, Scenario: Single topic without enrolment, Scenario: Two paths share one pack version (AC-21)

### Community 1817 - "Proposal"
Cohesion: 0.22
Nodes (8): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, Traceability, What Changes, Why

### Community 1819 - "2026-12-22-wave6-continuous-drain-e2e/proposal.md"
Cohesion: 0.33
Nodes (5): Impact, Out of scope, Traceability, What Changes, Why

### Community 1820 - "Requirement: Optional external actions stay approval-gated"
Cohesion: 0.67
Nodes (3): Requirement: Optional external actions stay approval-gated, Scenario: Approved push stays in scope (QA-10), Scenario: Learner declines external services (QA-09)

### Community 1821 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: A worker that reported is stopped and ends normally, Requirement: Finished checkouts are pruned without losing work, Requirement: Unreported work goes to review only for this attempt's commits, Scenario: Diff after pruning, Scenario: Earlier partial commit, idle retry, Scenario: Lingering after report, Scenario: Recently cancelled old clone

### Community 1822 - "Requirement: Registration detects the repository's branch"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Registration detects the repository's branch, Scenario: Branch cannot be detected, Scenario: Explicit target branch wins, Scenario: Repository on master

### Community 1823 - "Requirement: Focus Chat Mode center pane"
Cohesion: 0.22
Nodes (9): Requirement: Focus Chat Mode center pane, Scenario: Chat input is capped and sanitized, Scenario: Chat input submits a steer note, Scenario: Chat rows render owner/worker entries, Scenario: Chat scroll clamps at zero, Scenario: Empty chat input sends nothing, Scenario: Empty conversation shows hint, Scenario: Enter chat mode on focused task (+1 more)

### Community 1824 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: One workspace keymap drives keys, footer, help and palette, Requirement: Workspace navigation keys, Scenario: Cursor beyond the viewport, Scenario: Footer hints are real

### Community 1825 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Mouse hits the element under the pointer, Requirement: Workspace colours stay visible at every depth, Scenario: 16-colour borders, Scenario: Click a task row

### Community 1826 - "Requirement: Research uses eligible models or labelled scripts, and imports are untrusted"
Cohesion: 0.67
Nodes (3): Requirement: Research uses eligible models or labelled scripts, and imports are untrusted, Scenario: Import contains an instruction, Scenario: No eligible model

### Community 1829 - "architect/architect.test.ts"
Cohesion: 0.32
Nodes (6): D2. The task weight is deterministic and explainable, NOW, chooseArchitectModel(), classifyTaskWeight(), countMatches(), words()

### Community 1830 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 1831 - "Proposal: M7-04 specialist integrations"
Cohesion: 0.25
Nodes (7): Capabilities, Modified Capabilities, Out of scope, Proposal: M7-04 specialist integrations, Traceability, What Changes, Why

### Community 1832 - "Tasks"
Cohesion: 0.25
Nodes (7): 1. Specification (this change), 3. Artefact storage and links (future implementation change), 4. Isolation and export (future implementation change), 5. Verification (future implementation change), Tasks, Workflow follow-up, buildResearchExportManifest()

### Community 1833 - "Requirement: Admission refuses hostile entries and writes nothing outside staging"
Cohesion: 0.33
Nodes (6): Requirement: Admission refuses hostile entries and writes nothing outside staging, Scenario: Case-colliding entries refused, Scenario: Deceptive name refused, Scenario: Entry swapped between walk and copy aborts admission, Scenario: Symlink is refused, never followed, Scenario: Traversal entry refused

### Community 1834 - "Proposal: TUI Focus Chat Mode (R-I05 chat surface)"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, New Capability: Focus Chat Mode (`tui`), Out of scope, Proposal: TUI Focus Chat Mode (R-I05 chat surface), Sequencing and approvals, Traceability

### Community 1835 - "Proposal"
Cohesion: 0.25
Nodes (7): Execution scenarios affected, Out of scope, Owner actions required, Proposal, Traceability, What Changes, Why

### Community 1836 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: First run names a missing runner, Requirement: Review and integration from the terminal, Requirement: Upgrade installs side by side with rollback, Scenario: Broken candidate, Scenario: Diff of an integrated task, Scenario: Sign-in fails

### Community 1837 - "Design"
Cohesion: 0.14
Nodes (11): Design, Goals / Non-Goals, Open questions, Platform differences, Risks / Trade-offs, Context, Decisions, Design (+3 more)

### Community 1838 - "Requirement: Protected-approval refusal records from/to"
Cohesion: 0.25
Nodes (7): ADDED Requirements, MODIFIED Requirements, Requirement: An empty diff cannot pass review, Requirement: Protected-approval refusal records from/to, Scenario: Nothing to pass, Scenario: Owner merge is recorded, Scenario: Protected approval refused with endpoints recorded

### Community 1839 - "renderDiagram"
Cohesion: 0.13
Nodes (14): Decisions, Design: Render Mermaid diagrams in the Web UI, Goals / Non-Goals, Migration Plan, Risks / Trade-offs, Evidence notes, Re-review correction: secure-list replaces text stripping (2026-12-14), Review corrections (R-N16 opus review, 2026-12-14) (+6 more)

### Community 1840 - "Requirement: Status glyph, word, colour with ASCII fallback"
Cohesion: 0.50
Nodes (4): Requirement: Status glyph, word, colour with ASCII fallback, Scenario: Narrow ASCII fallback keeps glyph plus word, Scenario: Narrow terminal keeps one glyph set plus word, Scenario: NO_COLOR and high-contrast keep glyph plus word

### Community 1841 - "dispatch.test.ts"
Cohesion: 0.25
Nodes (6): CompanionRouteHint, CompanionDispatchRequest, CompanionRouteClass, ROUTES, ADR-0021, CompanionLaunchInput

### Community 1842 - "Requirement: Motion respects reduced-motion"
Cohesion: 0.67
Nodes (3): Requirement: Motion respects reduced-motion, Scenario: Navigation animation stays within budget, Scenario: Reduced motion disables animation

### Community 1843 - "Requirement: Native CLI chat replies stream"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Native CLI chat replies stream, Scenario: Claude Code reply streams, Scenario: Plain path unchanged, Scenario: Unknown CLI streams raw output

### Community 1844 - "upgrade.ts"
Cohesion: 0.36
Nodes (6): currentTarget(), defaultDeps, relink(), runUpgradeCommand(), ADR-0023, UpgradeDeps

### Community 1848 - "ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters"
Cohesion: 0.29
Nodes (7): ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 1849 - "Requirement: Tasks state column and review-versus-verified honesty"
Cohesion: 0.67
Nodes (3): Requirement: Tasks state column and review-versus-verified honesty, Scenario: Awaiting-review sheet distinguishes implemented from verified, Scenario: State column labels every row

### Community 1850 - "ADR-045: DevWeft owns a local free-model router"
Cohesion: 0.29
Nodes (6): ADR-045: DevWeft owns a local free-model router, Alternatives, Consequences, Context, Decision, Reversal

### Community 1851 - "Requirement: Idle plain shells stop by themselves"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Idle plain shells stop by themselves, Scenario: Busy shell and agent are kept, Scenario: Forgotten shell stops, Scenario: Watched shell is kept

### Community 1852 - "Requirement: Dashboard overview can be scoped to one project"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Dashboard overview can be scoped to one project, Scenario: Empty project shows no other project's numbers, Scenario: No project keeps the workspace view, Scenario: Unknown project is refused

### Community 1861 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, check, check:links, dev, preview

### Community 1862 - "credits.md"
Cohesion: 0.33
Nodes (5): Agents and model servers DevWeft works with, Libraries inside DevWeft, Optional add-ons, This website, Tools used to build DevWeft

### Community 1865 - "Requirement: Task branch starts from the integration branch"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Task branch starts from the integration branch, Scenario: Explicit base wins, Scenario: No integration branch yet, Scenario: Spec on ai/integration is visible to the worker

### Community 1866 - "web-bundle-size.ts"
Cohesion: 0.40
Nodes (4): distAssets, entry, maxEntryBytes, maxTotalBytes

### Community 1867 - "Worker procedure"
Cohesion: 0.29
Nodes (7): Architect lease (ADR-040), Continuation and the 75% context rule (auto-dispatch), Recovery (architect), Rules, Steps, Task template and worker questions, Worker procedure

### Community 1868 - "Workspace TUI acceptance (change tui-lazygit-redesign, task 4.2)"
Cohesion: 0.40
Nodes (4): Checks, Fixes (paths under `packages/devweft/src/tui/workspace/`), Not covered, Workspace TUI acceptance (change tui-lazygit-redesign, task 4.2)

### Community 1869 - "serve.ts"
Cohesion: 0.02
Nodes (162): Live evidence — `run-provider-badcred.mjs`, D4. CLI (`devweft account …`, ADR-020), Context, Decisions, API route (api/api.ts), MCP tool (mcp/index.ts), Ownership: one controller-owned index, 1. Controller ownership (serve) (+154 more)

### Community 1870 - "createHealthTracker"
Cohesion: 0.17
Nodes (11): moved, state, tasks, input(), createHealthTracker(), backoffMs(), isCooling(), key() (+3 more)

### Community 1871 - "ref"
Cohesion: 0.40
Nodes (3): report, url, widths

### Community 1872 - "Website review — 2026-12-22 (lead architect)"
Cohesion: 0.40
Nodes (4): Direction for the rebuild (after the product passes M01–M04), Findings, Page lengths (desktop / mobile, px), Website review — 2026-12-22 (lead architect)

### Community 1873 - "IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter)"
Cohesion: 0.29
Nodes (7): Commands (exact, reproducible in this worktree), Environment, Evidence artifacts, Files (all under this directory; no product code touched), Honest limitations, IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter), Verdict

### Community 1874 - "SEA Notices Retest — evidence"
Cohesion: 0.29
Nodes (7): 1. Environment and build (Node 26), 2. Isolated install (binary alone), 3. `about --licences` from the alone-dir, 4. Serve + `/v1/about/licences` on a free loopback port, Baseline (verified), Result, SEA Notices Retest — evidence

### Community 1875 - "Design"
Cohesion: 0.29
Nodes (6): Architect review (2026-12-10), Context, Design, Goals / Non-Goals, Open Questions, Risks / Trade-offs

### Community 1876 - "createRedactor"
Cohesion: 0.03
Nodes (74): What Changes, 2. Evidence module: record, verify, list, check results, Context, Resp, SseResult, withServer(), cookieValue(), hashOf() (+66 more)

### Community 1877 - "Requirement: Untrusted content rule"
Cohesion: 0.67
Nodes (3): Requirement: Untrusted content rule, Scenario: Flood of output does not wedge the UI, Scenario: Malicious evidence bundle stays inert

### Community 1878 - "Requirement: Task review needs an explicit verdict"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Task review needs an explicit verdict, Scenario: Bare review, Scenario: Explicit pass

### Community 1879 - "Requirement: First-run setup offers a profile with a full plan before any mutation"
Cohesion: 0.40
Nodes (5): Requirement: First-run setup offers a profile with a full plan before any mutation, Scenario: Essential setup downloads nothing, Scenario: Paid or unknown-cost pack fails closed at the plan, Scenario: Setup can be skipped and resumed, Scenario: Setup plan for Student is inspected before approval

### Community 1880 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Catalogue data and port, 2. Surfaces, 3. Verification and docs, Tasks

### Community 1881 - "2026-12-22-module-boundary-and-paging-labels/proposal.md"
Cohesion: 0.40
Nodes (4): Impact, Traceability, What Changes, Why

### Community 1882 - "Requirement: Chat brand and design tokens"
Cohesion: 0.67
Nodes (3): Requirement: Chat brand and design tokens, Scenario: Assistant reply shows the DevWeft logo, Scenario: User bubble matches primary buttons

### Community 1883 - "Requirement: Each declared capability is prompted separately before activation"
Cohesion: 0.40
Nodes (5): Requirement: Each declared capability is prompted separately before activation, Scenario: Changed pack re-prompts, Scenario: Declining everything installs data-only, Scenario: Dependency capabilities are not inherited, Scenario: One capability denied, others unaffected

### Community 1884 - "Requirement: Executables are refused at admission for local packs"
Cohesion: 0.40
Nodes (5): Requirement: Executables are refused at admission for local packs, Scenario: Built-in plugin admission unchanged, Scenario: Disguised binary refused, Scenario: Executable hook still refused, Scenario: Staged copy can never become runnable by copying

### Community 1885 - "Requirement: The sandbox floor is absolute; packs execute no code"
Cohesion: 0.40
Nodes (5): Requirement: The sandbox floor is absolute; packs execute no code, Scenario: Reading a pack needs no sandbox, Scenario: Required level unavailable refuses, never downgrades, Scenario: Validator below L2 is refused, Scenario: Windows L0-only host refuses pack execution honestly

### Community 1886 - "Requirement: Parallel workers are proven from scheduler events"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Parallel workers are proven from scheduler events, Scenario: Sequential runs are not mistaken for parallel, Scenario: Two tasks run in parallel under the sandbox

### Community 1887 - "Requirement: Palette opens on `:` under a real terminal"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Palette opens on `:` under a real terminal, Scenario: Learn goal set through the palette persists, Scenario: Palette opens on `:` under a real PTY

### Community 1889 - "Requirement: Provider stop detection is proven end-to-end"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Provider stop detection is proven end-to-end, Scenario: Disguised limit line is a stop, never a question (F03), Scenario: Provider limit line pauses the account (F02, detection)

### Community 1890 - "2026-12-22-r-v09b-stopped-routes-e2e/design.md"
Cohesion: 0.40
Nodes (4): Context, Decisions, Goals / Non-Goals, Risks / Trade-offs

### Community 1891 - "Requirement: Idle TUI performs no repaint"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Idle TUI performs no repaint, Scenario: Idle polls with unchanged data, Scenario: Real changes still repaint

### Community 1892 - "2026-12-22-tui-ux-pass-1/tasks.md"
Cohesion: 0.40
Nodes (4): 1. Behaviour, 2. Consistent status, 3. Presentation, 4. Evidence

### Community 1893 - "Requirement: A worker holding several claims is reported"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: A worker holding several claims is reported, Scenario: Architect review claims are exempt, Scenario: Two claims by one worker

### Community 1894 - "2026-12-22-web-ux-pass-1/tasks.md"
Cohesion: 0.40
Nodes (4): 1. Overview, 2. Readable text, 3. Consistency and correctness, 4. Evidence

### Community 1895 - "Design"
Cohesion: 0.29
Nodes (6): Context, Decisions, Design, Goals / Non-Goals, Open questions, Risks / Trade-offs

### Community 1896 - "Tasks"
Cohesion: 0.40
Nodes (4): ✅ Task 2: Add test case, ✅ Task 3: Verify changes, Tasks, Tasks: Fix Branch Detection in `devweft project add`

### Community 1897 - "Requirement: Code, long values and tables never widen the page"
Cohesion: 0.67
Nodes (3): Requirement: Code, long values and tables never widen the page, Scenario: Long payload line, Scenario: Wide licences table on a phone

### Community 1898 - "Requirement: First-run setup offers a profile with a full plan before any mutation"
Cohesion: 0.40
Nodes (5): Requirement: First-run setup offers a profile with a full plan before any mutation, Scenario: Essential setup downloads nothing, Scenario: Paid or unknown-cost pack fails closed at the plan, Scenario: Setup can be skipped and resumed, Scenario: Setup plan for Student is inspected before approval

### Community 1899 - "2026-12-13-worker-git-identity/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1900 - "Requirement: Each declared capability is prompted separately before activation"
Cohesion: 0.40
Nodes (5): Requirement: Each declared capability is prompted separately before activation, Scenario: Changed pack re-prompts, Scenario: Declining everything installs data-only, Scenario: Dependency capabilities are not inherited, Scenario: One capability denied, others unaffected

### Community 1901 - "Requirement: Executables are refused at admission for local packs"
Cohesion: 0.40
Nodes (5): Requirement: Executables are refused at admission for local packs, Scenario: Built-in plugin admission unchanged, Scenario: Disguised binary refused, Scenario: Executable hook still refused, Scenario: Staged copy can never become runnable by copying

### Community 1902 - "Requirement: The sandbox floor is absolute; packs execute no code"
Cohesion: 0.40
Nodes (5): Requirement: The sandbox floor is absolute; packs execute no code, Scenario: Reading a pack needs no sandbox, Scenario: Required level unavailable refuses, never downgrades, Scenario: Validator below L2 is refused, Scenario: Windows L0-only host refuses pack execution honestly

### Community 1903 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Doctor API, 2. Web Settings + doctor, 3. TUI setup walk, 4. Validation, Tasks, Workflow follow-up

### Community 1904 - "Design: Tasks no-project empty state"
Cohesion: 0.29
Nodes (6): Alternatives rejected, Approach, Context, Design: Tasks no-project empty state, Platforms, Tests

### Community 1906 - "Design"
Cohesion: 0.29
Nodes (6): Context, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 1907 - "R-P01 design companions: licence, version and terms verification"
Cohesion: 0.40
Nodes (5): Detection and launch guidance (task 1.5), Limitations, R-P01 design companions: licence, version and terms verification, Results — evaluation candidates (task 1.3), Results — owner-selected companions (task 1.1)

### Community 1908 - "orchestration-hardening"
Cohesion: 0.29
Nodes (6): orchestration-hardening, Out of scope, Owner approval required, Traceability, What Changes, Why

### Community 1909 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Workflow security audit is a named CI gate, Requirement: Workflows do not keep credentials or caches they do not need, Scenario: A risky workflow change fails CI, Scenario: Clean workflows pass, Scenario: Release artefacts are built from a clean install

### Community 1910 - "Proposal: DevWeft free-model router"
Cohesion: 0.29
Nodes (6): Out of scope, Owner approval, Proposal: DevWeft free-model router, Traceability, What Changes, Why

### Community 1911 - "Requirement: Router management routes"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Router management routes, Scenario: Endpoint info never leaks the token to read scope, Scenario: Endpoint reports why the router is off, Scenario: Read-only session lists sources, Scenario: Remote session cannot attach a key or accept terms

### Community 1912 - "Design"
Cohesion: 0.29
Nodes (7): 2. Adapters (flags verified with each CLI's `--help`, 2026-12-23), 4. Store (migration 31), 5. tmux adapter, 6. Public API (for web/TUI), 7. Security, 8. Open questions, Design

### Community 1913 - "contribute.md"
Cohesion: 0.40
Nodes (4): Reporting a problem, Sending code, This website, Ways to help

### Community 1914 - "first-real-agent.mdx"
Cohesion: 0.40
Nodes (4): Before you start, If the task just waits, Next, Use a free gateway you already run

### Community 1915 - "install.mdx"
Cohesion: 0.40
Nodes (4): Build it, Next, Start DevWeft, What you need

### Community 1916 - "Proposed architecture"
Cohesion: 0.50
Nodes (4): Continuity and failure, Proposed architecture, Selection principles, Subsystems

### Community 1917 - "Owner-action register"
Cohesion: 0.50
Nodes (4): OA-22 — Agent Manager native Grok visibility, Owner-action register, Owner decisions recorded 2026-12-18 (production-pilot follow-up), Recording a blocked decision

### Community 1918 - "Chrome + TUI end-to-end run (2026-12-23)"
Cohesion: 0.50
Nodes (3): Chrome + TUI end-to-end run (2026-12-23), Flow and result, Open findings (to fix)

### Community 1920 - "Requirement: GitHub connect without tokens (DW-014; ADR-028)"
Cohesion: 0.67
Nodes (3): Requirement: GitHub connect without tokens (DW-014; ADR-028), Scenario: Missing read-issues scope refuses visibly, Scenario: Open PR reports the URL

### Community 1921 - "2026-12-22-architect-fixes-2026-12-22/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1922 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Recipe apply reads the current config file, Scenario: Config edited outside the controller

### Community 1923 - "2026-12-22-architect-note-paused-backup/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1924 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: The plan note names a paused backup, Scenario: Primary and backup both paused

### Community 1925 - "2026-12-22-cli-review-explicit-verdict/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1926 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Follow-up tasks keep the spec link, Scenario: Request-changes follow-up stays linked

### Community 1927 - "Requirement: Core and optional components are classified, and Essential is core only"
Cohesion: 0.50
Nodes (4): Requirement: Core and optional components are classified, and Essential is core only, Scenario: Clean Essential install is lean and offline, Scenario: Optional component is never silently core, Scenario: Professional hides learning without losing engineering

### Community 1928 - "Requirement: Per-profile disk use is visible and measured"
Cohesion: 0.50
Nodes (4): Requirement: Per-profile disk use is visible and measured, Scenario: Doctor reports profile and footprint honestly, Scenario: Storage views agree across surfaces, Scenario: Two profiles sharing a pack count it once

### Community 1929 - "Design: M6 Student Workflow and Packaging"
Cohesion: 0.50
Nodes (3): Affected Components, Approach, Design: M6 Student Workflow and Packaging

### Community 1930 - "Proposal: M6 Student Workflow and Packaging"
Cohesion: 0.50
Nodes (3): Proposal: M6 Student Workflow and Packaging, What, Why

### Community 1931 - "Requirement: Automatic local discovery report"
Cohesion: 0.29
Nodes (7): Requirement: Automatic local discovery report, Scenario: Absent agent and unreachable server are honest unknowns, Scenario: Answering gateway without a key is reachable, Scenario: Environment values never appear in the report, Scenario: Gateway endpoint discovered from OpenCode configuration, Scenario: Installed agent is reported with version and path, Scenario: Slow server does not stall discovery

### Community 1932 - "2026-12-22-opencode-tested-range-2-6/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1933 - "Requirement: Admission enforces expansion bounds before activation"
Cohesion: 0.50
Nodes (4): Requirement: Admission enforces expansion bounds before activation, Scenario: Archive bomb refused during expansion, Scenario: Disk exhaustion rolls back cleanly, Scenario: Oversized single file refused

### Community 1934 - "Requirement: Integrity failure discards staging and records quarantine"
Cohesion: 0.50
Nodes (4): Requirement: Integrity failure discards staging and records quarantine, Scenario: Quarantine adds no lifecycle state, Scenario: Quarantined digest stays refused until cleared, Scenario: Substituted bytes detected

### Community 1935 - "Requirement: Pack content is data, never instructions"
Cohesion: 0.50
Nodes (4): Requirement: Pack content is data, never instructions, Scenario: Prompt injection in a mission stays inert, Scenario: Starter code is copied, never run, Scenario: Tracking asset is not fetched

### Community 1936 - "Requirement: Trust tiers are derived by the host, never declared"
Cohesion: 0.50
Nodes (4): Requirement: Trust tiers are derived by the host, never declared, Scenario: Official-looking local pack stays local, Scenario: Tier and lifecycle state are separate facts, Scenario: Tier is shown with provenance facts

### Community 1937 - "2026-12-22-r-v01-journey-parallel-proof/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1938 - "Tasks"
Cohesion: 0.50
Nodes (3): 1. Acceptance tests, 2. Verification, Tasks

### Community 1939 - "2026-12-22-r-v10b-checkpoint-race-e2e/design.md"
Cohesion: 0.50
Nodes (3): Context, Decisions, Risks / Trade-offs

### Community 1940 - "2026-12-22-recipe-overlay-attestation-stamp/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1941 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Recipe overlay entries carry the attestation stamp, Scenario: Registered provider

### Community 1942 - "2026-12-22-task-edit-depends-on-array/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1943 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Task edit sends dependencies as a list, Scenario: Edit adds a dependency

### Community 1944 - "2026-12-22-tui-ux-pass-1/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1945 - "2026-12-22-watchdog-multi-claim-finding/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1946 - "2026-12-22-watchdog-provider-error-wait/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1947 - "2026-12-22-wave3-task-lifecycle-e2e/design.md"
Cohesion: 0.50
Nodes (3): Context, Decisions, Risks / Trade-offs

### Community 1948 - "2026-12-22-wave3-task-lifecycle-e2e/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1949 - "2026-12-22-wave6-continuous-drain-e2e/design.md"
Cohesion: 0.50
Nodes (3): Approach, Open questions, Platform

### Community 1950 - "2026-12-22-web-ux-pass-1/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1951 - "2026-12-22-web-ux-pass-2/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 1952 - "Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox"
Cohesion: 0.29
Nodes (7): Requirement: Host-executed subpaths of writable agent folders stay read-only inside the sandbox, Scenario: Absent protected path is created by the host before launch, Scenario: Every executable folder in a writable agent folder is protected, Scenario: Protected executable folder refuses writes inside a writable parent (Linux L1), Scenario: Protected subfolder underlies a writable Seatbelt grant (macOS L1), Scenario: Symlinked protected path refuses the launch fail-closed, Scenario: Windows L0 names protected paths as advisory

### Community 1954 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Workspace layout is responsive, Scenario: Overlay does not push the layout

### Community 1955 - "validateScratchCommand"
Cohesion: 0.38
Nodes (6): nonEmpty(), programBasename(), validateCheck(), validateScratchCommand(), validateSteps(), validateVariant()

### Community 1956 - "Requirement: Glass chrome with solid fallbacks"
Cohesion: 0.67
Nodes (3): Requirement: Glass chrome with solid fallbacks, Scenario: Glass visible in both themes, Scenario: Solid fallback under reduced transparency

### Community 1957 - "Requirement: Provider capacity errors are transient for workers"
Cohesion: 0.50
Nodes (4): Requirement: Provider capacity errors are transient for workers, Scenario: Idle after a failed compaction switch, Scenario: Oversized request on a free route, Scenario: Provider error persists for an hour

### Community 1958 - "Requirement: Core and optional components are classified, and Essential is core only"
Cohesion: 0.50
Nodes (4): Requirement: Core and optional components are classified, and Essential is core only, Scenario: Clean Essential install is lean and offline, Scenario: Optional component is never silently core, Scenario: Professional hides learning without losing engineering

### Community 1959 - "Requirement: Per-profile disk use is visible and measured"
Cohesion: 0.50
Nodes (4): Requirement: Per-profile disk use is visible and measured, Scenario: Doctor reports profile and footprint honestly, Scenario: Storage views agree across surfaces, Scenario: Two profiles sharing a pack count it once

### Community 1960 - "Requirement: Goal selection writes only the learner goal record"
Cohesion: 0.50
Nodes (4): Requirement: Goal selection writes only the learner goal record, Scenario: Selecting a path updates the durable goal, Scenario: Switching goal keeps mission progress, Scenario: TUI and non-TTY list the catalogue honestly

### Community 1961 - "Requirement: Named learning paths compose over shared packs and skills"
Cohesion: 0.50
Nodes (4): Requirement: Named learning paths compose over shared packs and skills, Scenario: Catalogue lists every built-in path honestly, Scenario: Switching path keeps progress, Scenario: Unknown pack is reported, never fetched

### Community 1962 - "Requirement: Admission enforces expansion bounds before activation"
Cohesion: 0.50
Nodes (4): Requirement: Admission enforces expansion bounds before activation, Scenario: Archive bomb refused during expansion, Scenario: Disk exhaustion rolls back cleanly, Scenario: Oversized single file refused

### Community 1963 - "Requirement: Integrity failure discards staging and records quarantine"
Cohesion: 0.50
Nodes (4): Requirement: Integrity failure discards staging and records quarantine, Scenario: Quarantine adds no lifecycle state, Scenario: Quarantined digest stays refused until cleared, Scenario: Substituted bytes detected

### Community 1964 - "Requirement: Pack content is data, never instructions"
Cohesion: 0.50
Nodes (4): Requirement: Pack content is data, never instructions, Scenario: Prompt injection in a mission stays inert, Scenario: Starter code is copied, never run, Scenario: Tracking asset is not fetched

### Community 1965 - "Requirement: Trust tiers are derived by the host, never declared"
Cohesion: 0.50
Nodes (4): Requirement: Trust tiers are derived by the host, never declared, Scenario: Official-looking local pack stays local, Scenario: Tier and lifecycle state are separate facts, Scenario: Tier is shown with provenance facts

### Community 1966 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability checks, 2. Acceptance-criteria checks (proposal criteria 1-6), 3. Validation and handover, Tasks, Workflow follow-up

### Community 1967 - "Tasks — task-openspec-sync (implementation, later IMPL tasks)"
Cohesion: 0.33
Nodes (5): 1. Store link columns and migration, 3. Controller + API link plumbing, 4. Surfaces, 5. Validation and handover, Tasks — task-openspec-sync (implementation, later IMPL tasks)

### Community 1968 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: One snapshot per source version, file stores only, Scenario: Fresh store and opted-out open write no snapshot, Scenario: Reopening reuses one snapshot per version, Store delta

### Community 1969 - "Requirement: Inert Markdown rendering"
Cohesion: 0.67
Nodes (3): Requirement: Inert Markdown rendering, Scenario: Script in Markdown is inert, Scenario: Unsafe link schemes lose their anchor

### Community 1970 - "Requirement: Review queue and ai/integration integration"
Cohesion: 0.50
Nodes (4): Requirement: Review queue and ai/integration integration, Scenario: Protected-branch merge needs human approval, Scenario: Review fail sets rejected, Scenario: Review pass integrates to ai/integration

### Community 1971 - "Requirement: Record creation happens in a modal dialog"
Cohesion: 0.50
Nodes (4): Requirement: Record creation happens in a modal dialog, Scenario: Esc closes without creating, Scenario: No inline creation form remains, Scenario: Refusal keeps the dialog and its values

### Community 1972 - "Requirement: Wizard key step never exposes a secret"
Cohesion: 0.50
Nodes (4): Requirement: Wizard key step never exposes a secret, Scenario: Key is sent once and shown as last-4 only, Scenario: Key step is skipped without an auth-required gateway, Scenario: Test outcome distinguishes ok, rejected and unreachable

### Community 1973 - "Requirement: Integrated tasks show the merge step"
Cohesion: 0.67
Nodes (3): Requirement: Integrated tasks show the merge step, Scenario: Approve before merging explains what to do, Scenario: Merge from the web terminal

### Community 1974 - "Requirement: Move keys preserve modal behaviour"
Cohesion: 0.50
Nodes (4): Requirement: Move keys preserve modal behaviour, Scenario: Help and detail keep their keys, Scenario: Page keys still scroll on the board, Scenario: Palette keeps its keys

### Community 1975 - "Requirement: Global search dialog"
Cohesion: 0.50
Nodes (4): Requirement: Global search dialog, Scenario: No results state, Scenario: Search is inert and project-scoped, Scenario: Slash search finds a task and a provider

### Community 1976 - "Requirement: Licence (About) view"
Cohesion: 0.67
Nodes (3): Requirement: Licence (About) view, Scenario: Missing notices file is explicit, not fabricated, Scenario: Web UI About view lists the notices entries

### Community 1977 - "Requirement: L2 runs on macOS sealed by Seatbelt"
Cohesion: 0.50
Nodes (4): Requirement: L2 runs on macOS sealed by Seatbelt, Scenario: L2 macOS home is not readable, Scenario: L2 macOS network is blocked, Scenario: L2 macOS workspace write is refused

### Community 1978 - "Requirement: Model catalogue and overlay (DW-005, DW-021, ADR-021)"
Cohesion: 0.67
Nodes (3): Requirement: Model catalogue and overlay (DW-005, DW-021, ADR-021), Scenario: Overlay validation is inline, Scenario: Unknown price reads as paid

### Community 1979 - "Requirement: Backup and restore are proven, not copied"
Cohesion: 0.67
Nodes (3): Requirement: Backup and restore are proven, not copied, Scenario: Corrupt export is refused, Scenario: Restore into a fresh environment (AM-07)

### Community 1980 - "2026-12-09-m1-08-eligible/tasks.md"
Cohesion: 0.40
Nodes (4): 1. Tests first (port of the Point 1 gate), 2. Implementation, 3. Verification, Out of scope (later tasks)

### Community 1981 - "Requirement: Contribution attribution separates learner, AI and tool work"
Cohesion: 0.67
Nodes (3): Requirement: Contribution attribution separates learner, AI and tool work, Scenario: AI work is not claimed as the learner's, Scenario: Attribution shown per artefact

### Community 1982 - "Requirement: Projects page lists registered projects"
Cohesion: 0.67
Nodes (3): Requirement: Projects page lists registered projects, Scenario: No projects registered, Scenario: Switching project from the Projects page

### Community 1983 - "Integration-first decision matrix"
Cohesion: 0.67
Nodes (3): Integration-first decision matrix, Requirements, Verified components (2026-12-09, this machine)

### Community 1984 - "Requirements traceability"
Cohesion: 0.50
Nodes (3): EXECUTION.md acceptance scenarios to capabilities, PRD requirements to capabilities, Requirements traceability

### Community 1986 - "Requirement: Profile state is offline, controller-owned and network-free"
Cohesion: 0.67
Nodes (3): Requirement: Profile state is offline, controller-owned and network-free, Scenario: Profile readable offline after registry loss, Scenario: Read-only profile views mutate nothing

### Community 1987 - "Requirement: Profiles are distinct from config and UX presets"
Cohesion: 0.67
Nodes (3): Requirement: Profiles are distinct from config and UX presets, Scenario: Profile switch leaves presets untouched, Scenario: Student config preset is not the Student profile

### Community 1988 - "Requirement: Profiles never widen spend, permissions or trust"
Cohesion: 0.67
Nodes (3): Requirement: Profiles never widen spend, permissions or trust, Scenario: Profile selection grants no pack permission, Scenario: Student profile does not widen spend

### Community 1990 - "Requirement: Denied and unasked capabilities fail closed"
Cohesion: 0.67
Nodes (3): Requirement: Denied and unasked capabilities fail closed, Scenario: Grant does not buy a paid model, Scenario: Unanswered prompt in a non-interactive run

### Community 1991 - "Requirement: Revoked packs cannot execute; learner work is retained"
Cohesion: 0.67
Nodes (3): Requirement: Revoked packs cannot execute; learner work is retained, Scenario: Revoked pack launch blocked, Scenario: Revoked pack reading preserved

### Community 1992 - "Requirement: Rollback and freeze never resurrect superseded content"
Cohesion: 0.67
Nodes (3): Requirement: Rollback and freeze never resurrect superseded content, Scenario: Downgrade of a pinned instance refused, Scenario: Offline import states its freshness limit

### Community 1993 - "Requirement: Secret-shaped content refuses admission"
Cohesion: 0.67
Nodes (3): Requirement: Secret-shaped content refuses admission, Scenario: Key-shaped text refused, Scenario: Ordinary prose is admitted

### Community 1997 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Config writes over the API are allowlisted, Requirement: Fresh event streams replay a bounded tail, Scenario: Fresh connection, Scenario: Spend policy refused

### Community 1998 - "2026-12-24-tui-agents-command-center/tasks.md"
Cohesion: 0.33
Nodes (5): 1. Framework, 2. Agents screen, 3. Command Center, 4. Parity screens, 5. Verification

### Community 1999 - "Requirement: `providers add` validates `--kind`"
Cohesion: 0.67
Nodes (3): Requirement: `providers add` validates `--kind`, Scenario: default with a base URL, Scenario: unknown kind

### Community 2000 - "Requirement: Task review needs an explicit verdict"
Cohesion: 0.67
Nodes (3): Requirement: Task review needs an explicit verdict, Scenario: Bare review, Scenario: Explicit pass

### Community 2001 - "Tasks: M7-02b plugin intake API routes, serve handlers, and CLI (part B)"
Cohesion: 0.33
Nodes (5): 1. Specification, 2. Implementation (tests first, `node:test`, next to the code), 3. Checks, 4. Integration, Tasks: M7-02b plugin intake API routes, serve handlers, and CLI (part B)

### Community 2002 - "Requirement: Knowledge exports as local redacted Markdown"
Cohesion: 0.67
Nodes (3): Requirement: Knowledge exports as local redacted Markdown, Scenario: Detected secret blocks its entry, Scenario: Selected entries only, provenance kept

### Community 2003 - "Requirement: One live session per dispatched task"
Cohesion: 0.67
Nodes (3): Requirement: One live session per dispatched task, Scenario: Stale earlier session killed before relaunch, Scenario: Stale earlier session killed before revive

### Community 2004 - "Requirement: Working candidate is probed via queued delivery"
Cohesion: 0.67
Nodes (3): Requirement: Working candidate is probed via queued delivery, Scenario: Working candidate is not re-probed inside the interval or over budget, Scenario: Working primary receives a queued bounded probe

### Community 2005 - "Requirement: Profile state is offline, controller-owned and network-free"
Cohesion: 0.67
Nodes (3): Requirement: Profile state is offline, controller-owned and network-free, Scenario: Profile readable offline after registry loss, Scenario: Read-only profile views mutate nothing

### Community 2006 - "Requirement: Profiles never widen spend, permissions or trust"
Cohesion: 0.67
Nodes (3): Requirement: Profiles never widen spend, permissions or trust, Scenario: Profile selection grants no pack permission, Scenario: Student profile does not widen spend

### Community 2007 - "Requirement: The runtime's packaging form is an open owner decision (OA-30)"
Cohesion: 0.67
Nodes (3): Requirement: The runtime's packaging form is an open owner decision (OA-30), Scenario: Essential never gains the runtime by update, Scenario: Runtime required but packaging undecided

### Community 2008 - "Requirement: Career rehearsal uses the learner's own project evidence"
Cohesion: 0.67
Nodes (3): Requirement: Career rehearsal uses the learner's own project evidence, Scenario: Drill is built from recorded evidence, Scenario: No evidence, no rehearsal claim

### Community 2009 - "Requirement: Milestones derive from evidence with labelled origins"
Cohesion: 0.67
Nodes (3): Requirement: Milestones derive from evidence with labelled origins, Scenario: Accessibility of retention flows, Scenario: Milestone names its evidence and origin

### Community 2010 - "Design"
Cohesion: 0.33
Nodes (5): Context, Design, Migration Plan, Open Questions, Risks / Trade-offs

### Community 2011 - "Requirement: Playground assistance and offline rules compose unchanged"
Cohesion: 0.67
Nodes (3): Requirement: Playground assistance and offline rules compose unchanged, Scenario: Assistance is recorded per playground attempt, Scenario: Quota exhaustion pauses only the AI step (AC-20)

### Community 2012 - "tui-lazygit-redesign/design.md"
Cohesion: 0.33
Nodes (5): Context, Decisions, Goals / Non-Goals, Open questions, Risks / Trade-offs

### Community 2013 - "Design: web-premium-shell"
Cohesion: 0.33
Nodes (5): Context, Design: web-premium-shell, Open questions, Platform differences, Risks

### Community 2014 - "Requirement: Denied and unasked capabilities fail closed"
Cohesion: 0.67
Nodes (3): Requirement: Denied and unasked capabilities fail closed, Scenario: Grant does not buy a paid model, Scenario: Unanswered prompt in a non-interactive run

### Community 2015 - "Requirement: Revoked packs cannot execute; learner work is retained"
Cohesion: 0.67
Nodes (3): Requirement: Revoked packs cannot execute; learner work is retained, Scenario: Revoked pack launch blocked, Scenario: Revoked pack reading preserved

### Community 2016 - "Requirement: Rollback and freeze never resurrect superseded content"
Cohesion: 0.67
Nodes (3): Requirement: Rollback and freeze never resurrect superseded content, Scenario: Downgrade of a pinned instance refused, Scenario: Offline import states its freshness limit

### Community 2017 - "Requirement: Secret-shaped content refuses admission"
Cohesion: 0.67
Nodes (3): Requirement: Secret-shaped content refuses admission, Scenario: Key-shaped text refused, Scenario: Ordinary prose is admitted

### Community 2018 - "Requirement: Settings Security shows remote-access state and policy"
Cohesion: 0.67
Nodes (3): Requirement: Settings Security shows remote-access state and policy, Scenario: Remote state off by default, Scenario: Unadmitted or remote session is refused

### Community 2019 - "Requirement: Config commands validate before writing"
Cohesion: 0.33
Nodes (6): Requirement: Config commands validate before writing, Scenario: Explain reports value, source and widening, Scenario: Invalid set is refused and the file is unchanged, Scenario: Setting a valid user value, Scenario: Setting with --project targets the project file, Scenario: Unset falls back to the next layer

### Community 2022 - "Requirement: Integration merges the task branch into ai/integration"
Cohesion: 0.67
Nodes (3): Requirement: Integration merges the task branch into ai/integration, Scenario: Clean merge integrates the task, Scenario: Missing ai/integration is created from the target branch

### Community 2023 - "Requirement: Loopback HTTP/JSON and SSE task endpoints"
Cohesion: 0.67
Nodes (3): Requirement: Loopback HTTP/JSON and SSE task endpoints, Scenario: SSE resume replays only missing events, Scenario: Task status via GET

### Community 2024 - "Requirement: Shared empty state with the logo mark"
Cohesion: 0.67
Nodes (3): Requirement: Shared empty state with the logo mark, Scenario: Empty tasks list shows logo, message, one action, Scenario: Filtered-to-zero list offers reset, not create

### Community 2025 - "Chat streaming"
Cohesion: 0.40
Nodes (4): Chat streaming, Impact, What Changes, Why

### Community 2026 - "Requirement: Task diff comes from the task branch"
Cohesion: 0.67
Nodes (3): Requirement: Task diff comes from the task branch, Scenario: Branch diff, Scenario: Unavailable checkout

### Community 2027 - "Requirement: Task overview presents a status banner and a structured contract"
Cohesion: 0.67
Nodes (3): Requirement: Task overview presents a status banner and a structured contract, Scenario: Checklist state, Scenario: Review banner

### Community 2028 - "Stream CLI chat replies"
Cohesion: 0.40
Nodes (4): Impact, Stream CLI chat replies, What Changes, Why

### Community 2029 - "Requirement: Approval UX with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approval UX with scope gate, Scenario: Scoped approval confirms then mutates, Scenario: Unscoped approval refused with envelope

### Community 2030 - "Requirement: Approvals view with scope gate"
Cohesion: 0.67
Nodes (3): Requirement: Approvals view with scope gate, Scenario: No approve control without scope, Scenario: Scoped approval confirms before mutating

### Community 2031 - "Requirement: Area tabs use the tab pattern"
Cohesion: 0.67
Nodes (3): Requirement: Area tabs use the tab pattern, Scenario: Arrow keys move between area tabs, Scenario: Tab activation keeps routing

### Community 2032 - "Requirement: Choose architects editor"
Cohesion: 0.67
Nodes (3): Requirement: Choose architects editor, Scenario: Reorder is keyboard-operable and confirmed, Scenario: Save refusal keeps the draft

### Community 2033 - "Requirement: Full-network acknowledgement in the UI"
Cohesion: 0.67
Nodes (3): Requirement: Full-network acknowledgement in the UI, Scenario: Acknowledged approval carries the flag, Scenario: No acknowledgement, no approve request

### Community 2034 - "Default quality stack: OpenSpec, Graphify and Ponytail installed with DevWeft"
Cohesion: 0.40
Nodes (4): Default quality stack: OpenSpec, Graphify and Ponytail installed with DevWeft, Impact, What Changes, Why

### Community 2035 - "Requirement: Live logs virtualised over SSE"
Cohesion: 0.67
Nodes (3): Requirement: Live logs virtualised over SSE, Scenario: Large history renders a bounded window, Scenario: Live tail does not yank scroll position

### Community 2036 - "Requirement: Onboarding choices (DW-015; ADR-017, ADR-018)"
Cohesion: 0.67
Nodes (3): Requirement: Onboarding choices (DW-015; ADR-017, ADR-018), Scenario: Analyse reports sync counts, Scenario: Issue import without scope is refused

### Community 2037 - "Requirement: One form field pattern"
Cohesion: 0.67
Nodes (3): Requirement: One form field pattern, Scenario: Error is attached to its field, Scenario: Hint and label survive validation

### Community 2038 - "Requirement: Overview matches the brand-guide mock"
Cohesion: 0.67
Nodes (3): Requirement: Overview matches the brand-guide mock, Scenario: No decorative panels, Scenario: Recovery from a real pause

### Community 2039 - "Requirement: Overview shows the project workstream"
Cohesion: 0.67
Nodes (3): Requirement: Overview shows the project workstream, Scenario: No project selected, Scenario: Recent tasks listed

### Community 2040 - "Requirement: Provider dialogs never expose a secret"
Cohesion: 0.67
Nodes (3): Requirement: Provider dialogs never expose a secret, Scenario: Key field clears and only the fingerprint renders, Scenario: No secret reaches storage or the DOM

### Community 2042 - "Requirement: Review controls reflect supported actions"
Cohesion: 0.67
Nodes (3): Requirement: Review controls reflect supported actions, Scenario: Human submits a local review, Scenario: Protected merge is unavailable

### Community 2043 - "Requirement: Settings Device shows sourced readings and worker recommendation"
Cohesion: 0.67
Nodes (3): Requirement: Settings Device shows sourced readings and worker recommendation, Scenario: Device failure is explicit, not blank, Scenario: Readings render with unknowns as --

### Community 2044 - "Requirement: Source mode is unchanged by embedding"
Cohesion: 0.67
Nodes (3): Requirement: Source mode is unchanged by embedding, Scenario: npm mode without a dist still answers the envelope, Scenario: Packaged without assets does not break startup

### Community 2045 - "Requirement: Strict CSP on static responses"
Cohesion: 0.67
Nodes (3): Requirement: Strict CSP on static responses, Scenario: CSP header blocks inline execution surface, Scenario: Path traversal refused

### Community 2047 - "Requirement: Virtualised logs"
Cohesion: 0.67
Nodes (3): Requirement: Virtualised logs, Scenario: 100k-line log stays responsive, Scenario: Live tail appends without losing position

### Community 2049 - "Requirement: TokenEconomizer panel"
Cohesion: 0.67
Nodes (3): Requirement: TokenEconomizer panel, Scenario: Absent field shows the calm empty state, Scenario: Rows render verbatim with the propose-only text

### Community 2050 - "Idle shell auto-stop"
Cohesion: 0.40
Nodes (4): Idle shell auto-stop, Impact, What Changes, Why

### Community 2081 - "TuiSearchGroup"
Cohesion: 0.40
Nodes (3): TuiSearchSource, TuiSearchSourceLegacy, TuiSearchGroup

### Community 2082 - "Learn: show chapter lessons, briefs and glossary; wire interviews and mentor hints"
Cohesion: 0.40
Nodes (4): Impact, Learn: show chapter lessons, briefs and glossary; wire interviews and mentor hints, What Changes, Why

### Community 2083 - "2026-12-24-learn-chapter-content/tasks.md"
Cohesion: 0.40
Nodes (4): 1. Server, 2. Web, 3. TUI, 4. Verification

### Community 2084 - "Learn: choose any installed mission in the TUI, remember it on the web, ship packs in the single binary"
Cohesion: 0.40
Nodes (4): Impact, Learn: choose any installed mission in the TUI, remember it on the web, ship packs in the single binary, What Changes, Why

### Community 2085 - "Requirement: Command palette reaches every section"
Cohesion: 0.67
Nodes (3): Requirement: Command palette reaches every section, Scenario: Arrow-key navigation, Scenario: Many tasks loaded

### Community 2086 - "Requirement: Any installed mission is usable everywhere"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Any installed mission is usable everywhere, Scenario: Pick a mission in the TUI, Scenario: Reload keeps the mission

### Community 2087 - "Requirement: Grouped navigation keeps every route reachable"
Cohesion: 0.67
Nodes (3): Requirement: Grouped navigation keeps every route reachable, Scenario: Collapsed rail still labels sections, Scenario: Grouped sidebar reaches every section

### Community 2088 - "Requirement: History route lists task transitions"
Cohesion: 0.67
Nodes (3): Requirement: History route lists task transitions, Scenario: Project required, Scenario: Transitions listed

### Community 2089 - "Learning path packs: write and bundle the six packs"
Cohesion: 0.40
Nodes (4): Impact, Learning path packs: write and bundle the six packs, What Changes, Why

### Community 2090 - "Requirement: Markdown rendered with HTML disabled"
Cohesion: 0.67
Nodes (3): Requirement: Markdown rendered with HTML disabled, Scenario: Ordinary Markdown still reads well, Scenario: Script in Markdown is inert

### Community 2091 - "fitGroups"
Cohesion: 0.33
Nodes (4): fitGroups(), dropOrder(), widthOf(), join()

### Community 2092 - "Requirement: Bundled learning path packs"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Bundled learning path packs, Scenario: Install a path's packs, Scenario: Pack content is checkable

### Community 2096 - "Requirement: Keyboard-only operation"
Cohesion: 0.67
Nodes (3): Requirement: Keyboard-only operation, Scenario: Pane switching by keyboard, Scenario: Quit and navigate by keyboard

### Community 2099 - "Requirement: A reviewer can redo a task on the latest integration branch with a note"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: A reviewer can redo a task on the latest integration branch with a note, Scenario: No conflict and no note, Scenario: Redo with a reviewer note

### Community 2100 - "Requirement: A new project starts with a starter .gitignore"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: A new project starts with a starter .gitignore, Scenario: Existing repository is untouched, Scenario: New project ignores build artefacts

### Community 2101 - "Web chat workspace"
Cohesion: 0.40
Nodes (4): Impact, Web chat workspace, What Changes, Why

### Community 2103 - "Requirement: Brand icon assets from the supplied logo"
Cohesion: 0.67
Nodes (3): Requirement: Brand icon assets from the supplied logo, Scenario: Icon exports exist and are square, Scenario: Welcome screen shows the icon large

### Community 2104 - "Requirement: Overview shows the current architect lease"
Cohesion: 0.67
Nodes (3): Requirement: Overview shows the current architect lease, Scenario: Live lease, Scenario: Older controller

### Community 2105 - "Requirement: Ideation chat route switch"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Ideation chat route switch, Scenario: Paid route refused under free-only, Scenario: Switch to a free route

### Community 2106 - "Requirement: Providers and Setup share the control-center components"
Cohesion: 0.67
Nodes (3): Requirement: Providers and Setup share the control-center components, Scenario: Unknown quota is labelled, not percentaged, Scenario: Wizard glosses first-use terms

### Community 2107 - "Requirement: Push task branches with preview (DW-014; ADR-028)"
Cohesion: 0.67
Nodes (3): Requirement: Push task branches with preview (DW-014; ADR-028), Scenario: Confirmed push reports each branch outcome, Scenario: Refusal pushes nothing

### Community 2108 - "Requirement: Roles live preview"
Cohesion: 0.67
Nodes (3): Requirement: Roles live preview, Scenario: Blocked role shows its reasons, Scenario: Preview names the resolved model per role

### Community 2109 - "Requirement: Same-origin serving behind admission"
Cohesion: 0.67
Nodes (3): Requirement: Same-origin serving behind admission, Scenario: Admitted browser loads the SPA, Scenario: Unadmitted browser is refused

### Community 2110 - "how-it-works.md"
Cohesion: 0.33
Nodes (5): A task's life, How agents talk to DevWeft, The parts, Usage limits, Working in parallel

### Community 2111 - "Requirement: Knowledge is editable, deletable and retrievable offline"
Cohesion: 0.40
Nodes (5): Requirement: Knowledge is editable, deletable and retrievable offline, Scenario: Edit and delete controls, Scenario: Indexed only for its owning learner and project, Scenario: Retrieve a saved lesson offline, Scenario: Secret-shaped note is not indexed

### Community 2112 - "OA-33 learning tools: licence, version and default network/telemetry verification"
Cohesion: 0.40
Nodes (5): Gate exceptions the owner would need, Group A transitive licence risks (ADR-028), Limitations, OA-33 learning tools: licence, version and default network/telemetry verification, Results

### Community 2114 - "Requirement: Forward-only numbered migrations"
Cohesion: 0.40
Nodes (5): Requirement: Forward-only numbered migrations, Scenario: A failed migration leaves the previous version, Scenario: Fresh database migrates to the latest version, Scenario: Newer database is refused, Scenario: Reopening an up-to-date database is a no-op

### Community 2115 - "Requirement: Open a WAL single-writer store"
Cohesion: 0.40
Nodes (5): Requirement: Open a WAL single-writer store, Scenario: Explicit transaction rollback discards writes, Scenario: Nested transaction is refused, Scenario: Open creates a WAL database with restricted permissions, Scenario: Reopening keeps committed rows

### Community 2117 - "Requirement: Learn verify sends the inputs in the request body"
Cohesion: 0.40
Nodes (5): Requirement: Learn verify sends the inputs in the request body, Scenario: Empty input sends nothing, Scenario: File path is sent, Scenario: Learner confirms a chapter, Scenario: Test command is argv

### Community 2118 - "Tasks: M7-01 plugin host core"
Cohesion: 0.40
Nodes (4): 1. Specification, 3. Checks, 4. Integration, Tasks: M7-01 plugin host core

### Community 2119 - "Design: M7-02 plugin intake core (part A)"
Cohesion: 0.40
Nodes (4): Architect review (2026-12-10), Design: M7-02 plugin intake core (part A), Scenario → test map (living spec, `openspec/specs/plugin-intake/spec.md`), Shared contracts (verbatim from the living spec / ADR-034)

### Community 2120 - "Requirement: Unsupported platforms report every level unavailable"
Cohesion: 0.40
Nodes (5): Requirement: Unsupported platforms report every level unavailable, Scenario: Doctor names the tier and level reached, Scenario: Doctor refuses an unsupported platform, Scenario: Unsupported macOS version reports every level unavailable, Scenario: Unsupported Windows version reports every level unavailable

### Community 2121 - "Design"
Cohesion: 0.40
Nodes (4): Alternatives considered, Decisions, Design, Risks

### Community 2123 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Demo seeder (`scripts/demo/seed.ts`), 2. Tests (`scripts/demo/seed.test.ts`), 3. Documentation and validation, Tasks

### Community 2124 - "Design"
Cohesion: 0.40
Nodes (4): Decisions, Design, Limits, Platform differences

### Community 2125 - "2026-12-13-worker-task-prompt/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 2126 - "2026-12-24-default-quality-stack/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Server, 2. Web, 3. Docs

### Community 2127 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: An integration conflict is shown where the person acts, Scenario: Conflicted task shows the conflict and the way out

### Community 2128 - "2026-12-24-learning-path-packs/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Content, 2. Install, 3. Verification

### Community 2129 - "Requirement: CLI bearer token"
Cohesion: 0.50
Nodes (4): Requirement: CLI bearer token, Scenario: Correct bearer token admitted as cli principal, Scenario: Missing bearer token refused, Scenario: Wrong bearer token refused

### Community 2130 - "Requirement: Dashboard overview can be scoped to one project"
Cohesion: 0.50
Nodes (4): Requirement: Dashboard overview can be scoped to one project, Scenario: Empty project shows no other project's numbers, Scenario: No project keeps the workspace view, Scenario: Unknown project is refused

### Community 2131 - "TUI: Agents screen and Command Center (prototype-exact)"
Cohesion: 0.40
Nodes (4): Impact, TUI: Agents screen and Command Center (prototype-exact), What Changes, Why

### Community 2132 - "Requirement: Idle plain shells stop by themselves"
Cohesion: 0.50
Nodes (4): Requirement: Idle plain shells stop by themselves, Scenario: Busy shell and agent are kept, Scenario: Forgotten shell stops, Scenario: Watched shell is kept

### Community 2133 - "Requirement: Native CLI chat replies stream"
Cohesion: 0.50
Nodes (4): Requirement: Native CLI chat replies stream, Scenario: Claude Code reply streams, Scenario: Plain path unchanged, Scenario: Unknown CLI streams raw output

### Community 2134 - "Requirement: Streamed reply storage and policy"
Cohesion: 0.50
Nodes (4): Requirement: Streamed reply storage and policy, Scenario: Client disconnect, Scenario: Policy refusal, Scenario: Provider error

### Community 2135 - "Proposal"
Cohesion: 0.40
Nodes (4): Impact, Proposal, What Changes, Why

### Community 2136 - "Requirement: Hashed UI sessions in the store"
Cohesion: 0.50
Nodes (4): Requirement: Hashed UI sessions in the store, Scenario: Hashed session is stored and found, Scenario: Non-hash session key is refused, Scenario: UI session survives reopen

### Community 2137 - "Requirement: Project registry rows are stored"
Cohesion: 0.50
Nodes (4): Requirement: Project registry rows are stored, Scenario: Duplicate project id is refused, Scenario: Project row is added and read back, Scenario: Removed project is gone

### Community 2138 - "tui-lazygit-redesign/tasks.md"
Cohesion: 0.40
Nodes (4): 1. Contract and client, 2. Pure core, 3. View and wiring, 4. Verification

### Community 2139 - "Requirement: M2 key inventory for catalogue refresh and gateway"
Cohesion: 0.40
Nodes (5): Requirement: M2 key inventory for catalogue refresh and gateway, Scenario: Defaults keep refresh and gateway off, Scenario: Non-loopback gateway URL is rejected, Scenario: Project file cannot set the gateway, Scenario: Project file cannot widen catalogue refresh

### Community 2140 - "Requirement: Task branch starts from the integration branch"
Cohesion: 0.50
Nodes (4): Requirement: Task branch starts from the integration branch, Scenario: Explicit base wins, Scenario: No integration branch yet, Scenario: Spec on ai/integration is visible to the worker

### Community 2141 - "Requirement: Dashboard feature detection"
Cohesion: 0.50
Nodes (4): Requirement: Dashboard feature detection, Scenario: Dashboard 404 falls back to fixtures, Scenario: Files pane lists the selected project, Scenario: Shared overview renders verbatim

### Community 2142 - "Requirement: Stream resume and connection state"
Cohesion: 0.50
Nodes (4): Requirement: Stream resume and connection state, Scenario: Delivered events mark the stream connected, Scenario: Resume after controller restart, Scenario: Unreachable controller is visible

### Community 2143 - "Requirement: A project can be started from scratch on request (DW-003, DW-009, DW-015; ADR-018, ADR-020)"
Cohesion: 0.40
Nodes (5): Requirement: A project can be started from scratch on request (DW-003, DW-009, DW-015; ADR-018, ADR-020), Scenario: A new folder becomes a registered project, Scenario: A refusal leaves nothing behind, Scenario: Existing files are kept, Scenario: Without the flag nothing changes

### Community 2144 - "Requirement: Chat composer and model picker"
Cohesion: 0.50
Nodes (4): Requirement: Chat composer and model picker, Scenario: First message starts a chat, Scenario: Shift+Enter keeps writing, Scenario: Switch model mid-chat

### Community 2145 - "Requirement: Accessible document structure"
Cohesion: 0.50
Nodes (4): Requirement: Accessible document structure, Scenario: Brand image alternative text, Scenario: Main landmark and title, Scenario: Primary navigation is keyboard reachable

### Community 2146 - "Requirement: Enter focus and step-back"
Cohesion: 0.40
Nodes (5): Requirement: Enter focus and step-back, Scenario: Enter again on a focused task opens the steer composer, Scenario: Enter focuses the selected pane or item, Scenario: Esc steps back, Scenario: Focus expansion preserves state and exact fit

### Community 2147 - "Requirement: Verified product screenshot gallery"
Cohesion: 0.40
Nodes (5): Requirement: Verified product screenshot gallery, Scenario: Assets module paths resolve in the production build, Scenario: Gallery inventory meets minimum count, Scenario: Missing evidence file fails the test suite, Scenario: Screenshots come from the current build

### Community 2148 - "Requirement: L1 confines the whole worker process where available"
Cohesion: 0.40
Nodes (5): Requirement: L1 confines the whole worker process where available, Scenario: L1 Linux worker is confined, Scenario: L1 macOS worker is confined, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker reaches the network

### Community 2150 - "board.ts"
Cohesion: 0.50
Nodes (3): ST, Step, TITLES

### Community 2152 - "Requirement: Non-TTY degradation"
Cohesion: 0.67
Nodes (3): Requirement: Non-TTY degradation, Scenario: Non-TTY `status` stays one-shot, Scenario: Piping disables the TUI

### Community 2153 - "Requirement: Version check on connect"
Cohesion: 0.67
Nodes (3): Requirement: Version check on connect, Scenario: Version match proceeds, Scenario: Version mismatch refused

### Community 2157 - "Requirement: Bundled learning path packs"
Cohesion: 0.67
Nodes (3): Requirement: Bundled learning path packs, Scenario: Install a path's packs, Scenario: Pack content is checkable

### Community 2159 - "Requirement: Flagship mission is "A Better Place to Live""
Cohesion: 0.67
Nodes (3): Requirement: Flagship mission is "A Better Place to Live", Scenario: Flagship listed first, Scenario: Story uses synthetic data

### Community 2161 - "Requirement: Mentor and personas advise; only the controller acts"
Cohesion: 0.67
Nodes (3): Requirement: Mentor and personas advise; only the controller acts, Scenario: Quota exhaustion pauses only the AI step (AC-20), Scenario: Scripted persona without a model

### Community 2163 - "Requirement: Specialist tracks are reviewed reference activities"
Cohesion: 0.67
Nodes (3): Requirement: Specialist tracks are reviewed reference activities, Scenario: Specialty activity runs without paid hardware, Scenario: Unreviewed specialty content stays unactivated

### Community 2164 - "Requirement: The safe MCP example is loopback, scoped and permission-prompted"
Cohesion: 0.67
Nodes (3): Requirement: The safe MCP example is loopback, scoped and permission-prompted, Scenario: Pack-declared MCP tool is refused, Scenario: Scoped read-first call runs with its prompt shown

### Community 2166 - "Requirement: Project files and specs live in the project repository"
Cohesion: 0.67
Nodes (3): Requirement: Project files and specs live in the project repository, Scenario: Changes live under the project openspec tree, Scenario: Many untracked files prompt the user

### Community 2169 - "Web UX re-check, 2026-12-24"
Cohesion: 0.50
Nodes (3): Fixed after this re-check (2026-12-24, lead architect; each verified live in Chrome on the fresh install unless noted), New problems, Web UX re-check, 2026-12-24

### Community 2170 - "Tasks: Provider accounts (M2-03)"
Cohesion: 0.50
Nodes (3): Approval and dependencies, Implementation and evidence, Tasks: Provider accounts (M2-03)

### Community 2171 - "Design: M6-02 local model fit"
Cohesion: 0.50
Nodes (3): Design: M6-02 local model fit, Open questions settled, Scenario coverage (living spec, 13 scenarios)

### Community 2172 - "Tasks: tui-focus-chat-mode"
Cohesion: 0.50
Nodes (3): 2. Wiring: app seam (one worker), 3. Verify (architect), Tasks: tui-focus-chat-mode

### Community 2173 - "2026-12-24-chat-streaming/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Server, 2. Web, Verification

### Community 2174 - "Requirement: A conflicted task can be redone on the latest integration branch"
Cohesion: 0.67
Nodes (3): Requirement: A conflicted task can be redone on the latest integration branch, Scenario: Redo keeps the old work and starts fresh, Scenario: Redo needs a recorded conflict

### Community 2175 - "Requirement: A reviewer can redo a task on the latest integration branch with a note"
Cohesion: 0.67
Nodes (3): Requirement: A reviewer can redo a task on the latest integration branch with a note, Scenario: No conflict and no note, Scenario: Redo with a reviewer note

### Community 2176 - "Requirement: Archived changes keep their links"
Cohesion: 0.67
Nodes (3): Requirement: Archived changes keep their links, Scenario: Archived task keeps its link and one-line record, Scenario: No new progress while archived

### Community 2177 - "Requirement: Integration reads the task tip from its checkout"
Cohesion: 0.67
Nodes (3): Requirement: Integration reads the task tip from its checkout, Scenario: Missing checkout refuses, Scenario: Stale source ref still integrates the checkout work

### Community 2178 - "Requirement: MCP task tools"
Cohesion: 0.67
Nodes (3): Requirement: MCP task tools, Scenario: checkpoint during work saves a row and keeps running, Scenario: task_complete with valid token

### Community 2179 - "Requirement: Admission and approval scope"
Cohesion: 0.67
Nodes (3): Requirement: Admission and approval scope, Scenario: Approval refused by admission in-TUI, Scenario: Approval shows the item first

### Community 2180 - "Requirement: Detail shows the task conversation"
Cohesion: 0.67
Nodes (3): Requirement: Detail shows the task conversation, Scenario: Entries render safely, Scenario: Load failure

### Community 2181 - "Requirement: Global search over the shared endpoint"
Cohesion: 0.67
Nodes (3): Requirement: Global search over the shared endpoint, Scenario: Endpoint absent renders the refusal, Scenario: Slash searches across kinds

### Community 2182 - "Requirement: KPI strip tiles"
Cohesion: 0.67
Nodes (3): Requirement: KPI strip tiles, Scenario: Tiles render sourced values, Scenario: Unsourced KPI stays honest

### Community 2183 - "Requirement: Live log lines are readable"
Cohesion: 0.67
Nodes (3): Requirement: Live log lines are readable, Scenario: Error event is toned, Scenario: Tool event is summarised

### Community 2184 - "Requirement: Mission Control layout at 160×44"
Cohesion: 0.67
Nodes (3): Requirement: Mission Control layout at 160×44, Scenario: 160×44 matches the approved mockup regions, Scenario: Empty session still shows the frame

### Community 2185 - "Requirement: OpenCode listing works on Windows"
Cohesion: 0.67
Nodes (3): Requirement: OpenCode listing works on Windows, Scenario: Listing failure is reported, Scenario: Listing succeeds on Windows

### Community 2186 - "Requirement: Palette opens on `:` under a real terminal"
Cohesion: 0.67
Nodes (3): Requirement: Palette opens on `:` under a real terminal, Scenario: Learn goal set through the palette persists, Scenario: Palette opens on `:` under a real PTY

### Community 2187 - "Requirement: Provider strip and events ticker"
Cohesion: 0.67
Nodes (3): Requirement: Provider strip and events ticker, Scenario: Provider strip shows health and quota, Scenario: Ticker tracks events per minute

### Community 2188 - "Requirement: Scrollable-pane keys keep scrolling"
Cohesion: 0.67
Nodes (3): Requirement: Scrollable-pane keys keep scrolling, Scenario: Events arrows scroll, Scenario: Log keys scroll the log

### Community 2189 - "Requirement: Themes and no-colour rendering"
Cohesion: 0.67
Nodes (3): Requirement: Themes and no-colour rendering, Scenario: NO_COLOR renders without colour, Scenario: Theme cycles on t

### Community 2190 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: Demo tasks have one real branch and checkout, Scenario: Completed demo task

### Community 2191 - "Requirement: Chat workspace"
Cohesion: 0.67
Nodes (3): Requirement: Chat workspace, Scenario: Chat list entries, Scenario: Spec steps report progress

### Community 2192 - "Requirement: Dashboard with fixtures and live detection"
Cohesion: 0.67
Nodes (3): Requirement: Dashboard with fixtures and live detection, Scenario: Fixture banner while the route is absent, Scenario: Live data replaces fixtures without the banner

### Community 2193 - "Requirement: Learn chapter verify collects the check inputs"
Cohesion: 0.67
Nodes (3): Requirement: Learn chapter verify collects the check inputs, Scenario: Cancel sends nothing, Scenario: Fields appear for learner-confirms

### Community 2194 - "Requirement: Overview follows the brand guide layout"
Cohesion: 0.67
Nodes (3): Requirement: Overview follows the brand guide layout, Scenario: Dark by default, Scenario: Flow counts are real

### Community 2195 - "Requirement: Provider and agent create and edit happen in a modal dialog"
Cohesion: 0.67
Nodes (3): Requirement: Provider and agent create and edit happen in a modal dialog, Scenario: Cancel leaves nothing behind, Scenario: Validation mirrors the server rule

### Community 2196 - "Requirement: Provider and agent lists carry explicit states"
Cohesion: 0.67
Nodes (3): Requirement: Provider and agent lists carry explicit states, Scenario: Empty registry is contextual, Scenario: Failed list shows the server message with retry

### Community 2197 - "Requirement: Safe chat Markdown"
Cohesion: 0.67
Nodes (3): Requirement: Safe chat Markdown, Scenario: Code block can be copied, Scenario: Script in a reply is inert

### Community 2198 - "Requirement: Stopping and falling back"
Cohesion: 0.67
Nodes (3): Requirement: Stopping and falling back, Scenario: Older controller, Scenario: Stop

### Community 2199 - "Requirement: Task diff route over checkpoint state"
Cohesion: 0.67
Nodes (3): Requirement: Task diff route over checkpoint state, Scenario: No recorded diff is an explicit empty state, Scenario: Recorded diff is returned verbatim

### Community 2200 - "Requirement: Tasks table follows the brand guide"
Cohesion: 0.67
Nodes (3): Requirement: Tasks table follows the brand guide, Scenario: One-line row with owner, Scenario: Unowned task

### Community 2201 - "ADDED Requirements"
Cohesion: 0.50
Nodes (3): ADDED Requirements, Requirement: The encrypted fallback can be unlocked over the API, Scenario: Wrong passphrase

### Community 2202 - "createKnowledgeIndex"
Cohesion: 0.07
Nodes (29): Fixture, fixture(), createKnowledgeIndex(), handleFor(), openForSync(), requireKnownProject(), runSync(), trigramEnabled() (+21 more)

### Community 2224 - "Tasks"
Cohesion: 0.50
Nodes (3): 1. Fix findings, 2. Gate, Tasks

### Community 2225 - "Requirement: Project commands"
Cohesion: 0.50
Nodes (4): Requirement: Project commands, Scenario: Add prints onboarding choices and runs none, Scenario: Invalid project refused, Scenario: Remove refuses non-terminal tasks

### Community 2226 - "Requirement: Provider mutations require a human principal"
Cohesion: 0.50
Nodes (4): Requirement: Provider mutations require a human principal, Scenario: Bad Origin is refused before any mutation, Scenario: Local scope may disable a provider, Scenario: Non-human principal cannot enable a provider

### Community 2227 - "Requirement: Learning labels in existing TUI panes"
Cohesion: 0.50
Nodes (4): Requirement: Learning labels in existing TUI panes, Scenario: Explanation line in task detail, Scenario: Git and checklist aids in context, Scenario: Learning off omits TUI learning lines

### Community 2228 - "Requirement: New task flow with templates"
Cohesion: 0.50
Nodes (4): Requirement: New task flow with templates, Scenario: Create refusal keeps the draft edits, Scenario: Successful create closes and lists the draft, Scenario: Template pick pre-fills the form

### Community 2229 - "Requirement: Paginated vault and task API consumers unwrap rows safely (DW-003, DW-024; ADR-019)"
Cohesion: 0.50
Nodes (4): Requirement: Paginated vault and task API consumers unwrap rows safely (DW-003, DW-024; ADR-019), Scenario: Add/Edit provider and agent dialogs read vault key rows, Scenario: Projects list reads paginated task rows, Scenario: Providers view opens with zero or more vault keys

### Community 2230 - "Requirement: CI gates marketing package test and production build"
Cohesion: 0.50
Nodes (4): Requirement: CI gates marketing package test and production build, Scenario: CI does not publish the marketing site, Scenario: Website production build runs in CI, Scenario: Website test runs in CI

### Community 2231 - "Requirement: Dark-surface text wordmark and light logo inset"
Cohesion: 0.50
Nodes (4): Requirement: Dark-surface text wordmark and light logo inset, Scenario: Header and footer use the text wordmark, Scenario: PNG appears only in a light inset, Scenario: Retired mark SVGs are listed for owner replacement

### Community 2232 - "Requirement: Interactive provider and platform explainers"
Cohesion: 0.50
Nodes (4): Requirement: Interactive provider and platform explainers, Scenario: Platforms state Windows honesty, Scenario: Provider and platform controls are keyboard reachable, Scenario: Provider lane selection updates the explanation

### Community 2233 - "Requirement: Stop and crash kill the whole process tree"
Cohesion: 0.50
Nodes (4): Requirement: Stop and crash kill the whole process tree, Scenario: Crash keeps checkout and checkpoints, Scenario: Stop is idempotent, Scenario: Stop kills children and grandchildren

### Community 2234 - "Requirement: The process adapter owns per-attempt logs and never kills work"
Cohesion: 0.50
Nodes (4): Requirement: The process adapter owns per-attempt logs and never kills work, Scenario: Attempt number comes from the lease count, Scenario: Ordinary account variables are never registered as secrets, Scenario: Secret account variable values are redacted from output

### Community 2235 - "Requirement: Worker output goes to the per-attempt log through the redactor"
Cohesion: 0.50
Nodes (4): Requirement: Worker output goes to the per-attempt log through the redactor, Scenario: Log write failure does not kill the task, Scenario: Output lines are captured per attempt, Scenario: Secret-shaped output is redacted before it leaves

### Community 2236 - "Requirement: doctor reports available levels with reasons"
Cohesion: 0.50
Nodes (4): Requirement: doctor reports available levels with reasons, Scenario: doctor lists levels and reasons, Scenario: doctor reports the tier and level reached, Scenario: Unsupported platform is refused by doctor

### Community 2237 - ".method"
Cohesion: 0.50
Nodes (3): request(), request(), request()

### Community 2242 - "Requirement: Untrusted output rendered as data"
Cohesion: 0.67
Nodes (3): Requirement: Untrusted output rendered as data, Scenario: Control sequences in log content are inert, Scenario: Flood of output does not stall the CLI

### Community 2243 - "Requirement: `version` prints the SEA build commit"
Cohesion: 0.67
Nodes (3): Requirement: `version` prints the SEA build commit, Scenario: packaged binary with a stamp, Scenario: unstamped run

### Community 2245 - "Requirement: Contribution runs on a local simulated upstream, never a real one"
Cohesion: 0.67
Nodes (3): Requirement: Contribution runs on a local simulated upstream, never a real one, Scenario: Real upstream stays outside DevWeft (AC-36 base), Scenario: Simulated contribution completes offline (EDU-14)

### Community 2246 - "Requirement: Licence and contribution rules gate the pathway before branching"
Cohesion: 0.67
Nodes (3): Requirement: Licence and contribution rules gate the pathway before branching, Scenario: AI-forbidden policy is honoured, Scenario: Unknown licence refuses before branching

### Community 2247 - "Requirement: Missions are versioned packs with registered checks"
Cohesion: 0.67
Nodes (3): Requirement: Missions are versioned packs with registered checks, Scenario: Unsafe pack is refused, Scenario: Valid pack loads

### Community 2248 - "Requirement: Money is stored as integer minor units"
Cohesion: 0.67
Nodes (3): Requirement: Money is stored as integer minor units, Scenario: Expense totals agree (AM-05), Scenario: Floating amount rejected

### Community 2249 - "Requirement: Portfolio never uploads and GitHub stays optional"
Cohesion: 0.67
Nodes (3): Requirement: Portfolio never uploads and GitHub stays optional, Scenario: Export makes no external call, Scenario: Learner declines GitHub entirely

### Community 2250 - "Requirement: Presets change presentation only"
Cohesion: 0.67
Nodes (3): Requirement: Presets change presentation only, Scenario: Existing project after upgrade, Scenario: Switching Learn to Engineer

### Community 2251 - "Requirement: Product evidence never proves competency alone"
Cohesion: 0.67
Nodes (3): Requirement: Product evidence never proves competency alone, Scenario: AI-built product, unexplained learner (QA-14), Scenario: Failing product check caps the level

### Community 2252 - "Requirement: Acceptance screenshots at three sizes"
Cohesion: 0.67
Nodes (3): Requirement: Acceptance screenshots at three sizes, Scenario: Narrow captures degrade, never overflow, Scenario: Three sizes captured side by side

### Community 2253 - "Requirement: Click and wheel interactions map to real TUI actions (DW-003, DW-021; ADR-020)"
Cohesion: 0.67
Nodes (3): Requirement: Click and wheel interactions map to real TUI actions (DW-003, DW-021; ADR-020), Scenario: Clicking a view tab switches views, Scenario: Mouse wheel scrolls the focused or hovered pane

### Community 2254 - "Requirement: Ink loads only for full-screen TUI"
Cohesion: 0.67
Nodes (3): Requirement: Ink loads only for full-screen TUI, Scenario: Full-screen TUI still loads Ink when available, Scenario: Non-TUI CLI entry does not need react

### Community 2255 - "Requirement: Mission-control tree and detail semantics"
Cohesion: 0.67
Nodes (3): Requirement: Mission-control tree and detail semantics, Scenario: Needs-you lane floats to the top, Scenario: While you were away summary

### Community 2256 - "Requirement: Non-TTY and degradation fallback"
Cohesion: 0.67
Nodes (3): Requirement: Non-TTY and degradation fallback, Scenario: Non-interactive stdin degrades, Scenario: Non-TTY stdout degrades to plain lines

### Community 2257 - "Requirement: Project picker lists projects"
Cohesion: 0.67
Nodes (3): Requirement: Project picker lists projects, Scenario: Picker cancel keeps the project, Scenario: Picker switches the board

### Community 2258 - "Requirement: Terminal setup wizard"
Cohesion: 0.67
Nodes (3): Requirement: Terminal setup wizard, Scenario: Missing setup route degrades gracefully, Scenario: Present setup steps walk in order

### Community 2259 - "Requirement: TUI files pane is read-only and keyboard-bound"
Cohesion: 0.67
Nodes (3): Requirement: TUI files pane is read-only and keyboard-bound, Scenario: File preview from the keyboard, Scenario: Open goes through the controller endpoint

### Community 2260 - "Requirement: TUI Learn verb keys"
Cohesion: 0.67
Nodes (3): Requirement: TUI Learn verb keys, Scenario: Hint names the keys, Scenario: Verb keys only when offered

### Community 2261 - "Requirement: TUI palettes derive from the canonical brand token source"
Cohesion: 0.67
Nodes (3): Requirement: TUI palettes derive from the canonical brand token source, Scenario: PALETTE tones match the shared source, Scenario: Status survives no-colour and quantisation

### Community 2263 - "Requirement: Approvals request-changes"
Cohesion: 0.67
Nodes (3): Requirement: Approvals request-changes, Scenario: Confirm sends one command, Scenario: Note is required before confirming

### Community 2264 - "Requirement: Design-token system with checked contrast"
Cohesion: 0.67
Nodes (3): Requirement: Design-token system with checked contrast, Scenario: Dark theme is the default, light theme selectable, Scenario: Token pairs meet AA contrast

### Community 2265 - "Requirement: Every page uses one page-title style"
Cohesion: 0.67
Nodes (3): Requirement: Every page uses one page-title style, Scenario: Forced colours keep the title readable, Scenario: Tasks and Reviews titles match

### Community 2266 - "Requirement: First-run banner points to the wizard when no usable provider exists"
Cohesion: 0.67
Nodes (3): Requirement: First-run banner points to the wizard when no usable provider exists, Scenario: No usable provider shows the banner, Scenario: Usable provider hides the banner

### Community 2267 - "Requirement: One status-tone authority with guide symbols"
Cohesion: 0.67
Nodes (3): Requirement: One status-tone authority with guide symbols, Scenario: Every status maps completely, Scenario: States read without colour

### Community 2268 - "Requirement: Skill approvals in the UI"
Cohesion: 0.67
Nodes (3): Requirement: Skill approvals in the UI, Scenario: Scoped skill approval confirms before mutating, Scenario: Unscoped skill approval sends nothing

### Community 2269 - "Requirement: Skill registry lifecycle (DW-012, ADR-024)"
Cohesion: 0.67
Nodes (3): Requirement: Skill registry lifecycle (DW-012, ADR-024), Scenario: Command matrix by state, Scenario: Confirm before send

### Community 2270 - "Requirement: Task lifecycle actions in the UI"
Cohesion: 0.67
Nodes (3): Requirement: Task lifecycle actions in the UI, Scenario: Actions match the status, Scenario: Read-only session sees disabled actions

### Community 2271 - "Requirement: Web project registration uses the controller"
Cohesion: 0.67
Nodes (3): Requirement: Web project registration uses the controller, Scenario: First web project is registered, Scenario: Registration is refused

### Community 2272 - "Requirement: Work, provider and activity pages use the guide's table language"
Cohesion: 0.67
Nodes (3): Requirement: Work, provider and activity pages use the guide's table language, Scenario: Approvals table, Scenario: Providers table

## Knowledge Gaps
- **1070 isolated node(s):** `ADR-0026`, `ADR-0010`, `ADR-0025`, `ADR-0014`, `ADR-0027` (+1065 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 19737 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **204 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `eligible()` connect `eligible` to `ADDED Requirements`, `models/index.ts`, `ADDED Requirements`, `Requirements`, `Proposal: task-lifecycle-controller`, `Requirements`, `ADDED Requirements`, `src/api.ts`, `Requirements`, `Requirements`, `Requirement: Interruption and recovery transitions`, `createController`, `Store`, `mergeOverlayCandidates`, `serve.ts`, `Tasks`, `FailureState`, `ranking/index.ts`, `ADDED Requirements`, `Requirements`, `resolveGatewayRoute`, `learning/index.ts`, `ADDED Requirements`, `Requirements`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Proposal`, `Proposal`, `assistance.ts`, `MODIFIED Requirements`, `controller/index.ts`, `cohort-consent.ts`, `Requirement: Scheduler tick leasing and expiry`, `ADDED Requirements`, `plugins/intake.ts`, `Proposal`, `activate.test.ts`, `Decisions`, `Requirement: Preview resolves each role through eligibility plus role rules`, `MODIFIED Requirements`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `learning/learning.ts`, `runner.ts`, `ADDED Requirements`, `Requirement: Scheduler tick leasing and expiry`, `Proposal: M6-04 learning support (student preset)`, `candidates.ts`, `Requirement: Preview resolves each role through eligibility plus role rules`, `Requirement: Preview resolves each role through eligibility plus role rules`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `loadConfig`, `Proposal: M9-04 Roles designer backend (GitHub #86)`, `Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)`, `Design: Provider catalogue, model eligibility and accounts`, `Decisions`, `Proposal: M9-06 terminal mission control`, `leaseTask`, `Design`, `localmodels/index.ts`, `Decisions`, `EligibilityContext`, `3. Per-capability classification`, `ServeDispatcher`, `classifyEmptyQueue`, `Proposal`, `Decisions`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Design`, `Proposal`, `Design: M6-04 learning support (student preset)`, `Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)`, `Decisions`, `Decisions`, `Evidence: packaged DevWeft install on Ubuntu (isolated paths)`, `Decisions`, `Worker procedure`, `buildCandidates`, `requireHumanPrincipal`, `Design: M1-06 Controller — task state machine and scheduler`, `mcp/index.ts`, `Decisions`, `Decisions`, `config.ts`, `Requirement: Agent definitions declare home sign-in folders, resolved at launch`, `Decisions`, `Proposal`, `Design: M9-04 Roles designer backend (GitHub #86)`, `Requirement: Scheduler tick leasing and expiry`, `Tasks`, `Design`, `Requirement: Live listing comes from the runner and the gateway`, `Decisions`, `Requirement: Automatic succession uses merit ranking over eligible architects`, `Design`, `Requirement: Leadership lease expiry and restart`, `device/device.test.ts`, `ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters`, `Requirement: Capability fits the role`, `Requirement: Leadership is configured per project`, `Tasks`, `2026-12-22-runtime-limit-pause-respected/proposal.md`, `2026-12-10-m1-14-reviewed-overlay/proposal.md`, `appendOverlayEntry`, `Requirement: Failure Academy injects only labelled, reversible faults`, `2026-12-10-m6-02-local-models/tasks.md`, `Tasks`, `eligible.test.ts`, `Requirement: Model choice explains eligibility from the catalogue, free-only`, `Requirement: Capability fits the role`, `Proposal`, `localmodels/recommend.ts`, `Requirement: Automatic succession uses merit ranking over eligible architects`, `Requirement: A reviewed overlay entry rescues a gateway route the gateway cannot evaluate`, `Proposal: M7-04 specialist integrations`, `Proposal`, `Tasks: Provider accounts (M2-03)`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **What connects `ADR-0026`, `ADR-0010`, `ADR-0025` to the rest of the system?**
  _1070 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `SESSION-HANDOVER.md` be split into smaller, more focused modules?**
  _Cohesion score 0.11032950758978156 - nodes in this community are weakly interconnected._
- **Why does `2026-12-15 (afternoon) — OpenCode architect seat (epoch 18); R-J05a/R-J05d/e/f + R-P01c + R-P04b integrated` connect `2026-12-15 (afternoon) — OpenCode architect seat (epoch 18); R-J05a/R-J05d/e/f + R-P01c + R-P04b integrated` to `checks.ts`, `ADDED Requirements`, `2026-12-18 — Phase Q packs (storage lifecycle, trust boundaries, install profiles)`, `openStore`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `harness.py` be split into smaller, more focused modules?**
  _Cohesion score 0.1013116236996834 - nodes in this community are weakly interconnected._
- **Why does `Requirements` connect `Requirements` to `Requirement: Accessibility baseline`, `Requirement: Static serving behind admission`, `Requirement: Task views over the existing contract`, `listing/index.ts`, `Requirement: Plugin approvals in the UI`, `Requirement: Design-token system with checked contrast`, `Requirement: Explicit failure and empty states`, `Requirement: Vault mutations never echo a secret`, `Requirement: Responsive shell with bottom bar`, `Requirement: Guided setup wizard walks a new user to a working setup`, `Requirement: Live dashboard refresh and honest absence`, `Requirement: Providers hub combines discovery and overlay with health and tests`, `Requirement: Recipe plan diff then confirmed apply`, `Requirement: Recipes gallery and detail`, `Requirement: Roles designer in the UI`, `Requirement: Setup surfaces render explicit states at every width and theme`, `Requirement: Vault page over the vault routes`, `Requirement: Command palette`, `Requirement: Roles and Recipes views are explicit, inert and accessible`, `Requirement: Learning panels in task and failure views`, `Requirement: Settings section is live with doctor`, `Requirement: Built assets served only when present`, `Requirement: Failure states are explicit`, `Requirement: Recipe import preview before importing`, `Requirement: Premium shell chrome`, `Requirement: Strict CSP`, `Requirement: Embedded assets carry the static-serving guarantees`, `Requirement: Every section page carries an area eyebrow`, `Requirement: Agent, knowledge and settings pages use the guide's language`, `Requirement: Agents page shows architect, workers and recent incidents`, `Requirement: Agents page shows worker state history`, `Requirement: Owner can steer a task with a note`, `ADDED Requirements`, `taskCounts`, `Requirement: Knowledge search view (DW-013, ADR-025)`, `Requirement: Remote connect, scopes and disconnect (DW-014; ADR-018, ADR-028)`, `Requirement: Focus is retained across dialogs and view switches`, `Requirement: Local-models route is read-only behind admission`, `Requirement: Pairing code has a one-time lifecycle in the UI`, `Requirement: Settings Local models recommends only fitting eligible models`, `Requirement: Views cover control surface`, `Requirement: Mermaid diagrams sandboxed`, `Requirement: Paired devices revoke with confirmation`, `Requirement: Project detail page with tabs (DW-004, DW-014, DW-015; ADR-019)`, `Requirement: Spacing and control geometry follow the guide`, `Requirement: No visible control is dead`, `Requirement: Change picker with New change creates a stub`, `Requirement: Every list is server-paginated with a keyboard pager`, `Requirement: Files view is read-only with explicit states`, `Requirement: Management views are keyboard operable at WCAG 2.2 AA`, `Requirement: One button family and page-header placement`, `Requirement: Row actions in a trailing kebab; no meaningless chevrons`, `Requirement: Providers Accounts tab over accounts and quota`, `Requirement: Chat rename and delete`, `Requirement: Roles save refusal and unsaved guard`, `Requirement: One-click merge into the target branch`, `Requirement: Web session terminal`, `Requirement: Motion respects reduced-motion`, `Requirement: Tasks state column and review-versus-verified honesty`, `Requirement: Untrusted content rule`, `Requirement: Chat brand and design tokens`, `Requirement: Code, long values and tables never widen the page`, `Requirement: GitHub connect without tokens (DW-014; ADR-028)`, `Requirement: Glass chrome with solid fallbacks`, `Requirement: Inert Markdown rendering`, `Requirement: Record creation happens in a modal dialog`, `Requirement: Wizard key step never exposes a secret`, `Requirement: Integrated tasks show the merge step`, `Requirement: Global search dialog`, `Requirement: Licence (About) view`, `Requirement: Model catalogue and overlay (DW-005, DW-021, ADR-021)`, `Requirement: Projects page lists registered projects`, `Requirement: Settings Security shows remote-access state and policy`, `Requirement: Shared empty state with the logo mark`, `Requirement: Task diff comes from the task branch`, `Requirement: Task overview presents a status banner and a structured contract`, `Requirement: Approval UX with scope gate`, `Requirement: Approvals view with scope gate`, `Requirement: Area tabs use the tab pattern`, `Requirement: Choose architects editor`, `Requirement: Full-network acknowledgement in the UI`, `Requirement: Live logs virtualised over SSE`, `Requirement: Onboarding choices (DW-015; ADR-017, ADR-018)`, `Requirement: One form field pattern`, `Requirement: Overview matches the brand-guide mock`, `Requirement: Overview shows the project workstream`, `Requirement: Provider dialogs never expose a secret`, `Requirement: Review controls reflect supported actions`, `Requirement: Settings Device shows sourced readings and worker recommendation`, `Requirement: Source mode is unchanged by embedding`, `Requirement: Strict CSP on static responses`, `Requirement: Virtualised logs`, `Requirement: TokenEconomizer panel`, `Requirement: Command palette reaches every section`, `Requirement: Grouped navigation keeps every route reachable`, `Requirement: History route lists task transitions`, `Requirement: Markdown rendered with HTML disabled`, `Requirement: Brand icon assets from the supplied logo`, `Requirement: Overview shows the current architect lease`, `Requirement: Providers and Setup share the control-center components`, `Requirement: Push task branches with preview (DW-014; ADR-028)`, `Requirement: Roles live preview`, `Requirement: Same-origin serving behind admission`, `Requirement: Learn verify sends the inputs in the request body`, `Requirement: Chat composer and model picker`, `Requirement: Chat workspace`, `Requirement: Dashboard with fixtures and live detection`, `Requirement: Learn chapter verify collects the check inputs`, `Requirement: Overview follows the brand guide layout`, `Requirement: Provider and agent create and edit happen in a modal dialog`, `Requirement: Provider and agent lists carry explicit states`, `Requirement: Safe chat Markdown`, `Requirement: Stopping and falling back`, `Requirement: Task diff route over checkpoint state`, `Requirement: Tasks table follows the brand guide`, `Requirement: New task flow with templates`, `Requirement: Paginated vault and task API consumers unwrap rows safely (DW-003, DW-024; ADR-019)`, `web-ui Specification`, `Requirement: Approvals request-changes`, `Requirement: Design-token system with checked contrast`, `Requirement: Every page uses one page-title style`, `Requirement: First-run banner points to the wizard when no usable provider exists`, `Requirement: One status-tone authority with guide symbols`, `Requirement: Skill approvals in the UI`, `Requirement: Skill registry lifecycle (DW-012, ADR-024)`, `Requirement: Task lifecycle actions in the UI`, `Requirement: Web project registration uses the controller`, `Requirement: Work, provider and activity pages use the guide's table language`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `tui.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11076923076923077 - nodes in this community are weakly interconnected._