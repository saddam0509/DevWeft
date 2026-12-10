# Graph Report - DevWeft  (2026-12-10)

## Corpus Check
- 415 files · ~323,427 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 6)

## Summary
- 5584 nodes · 7392 edges · 372 communities (351 shown, 21 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 483 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fc9dba61`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ADDED Requirements
- SESSION-HANDOVER.md
- harness.py
- tui.tsx
- eligibility_gate.mjs
- sandbox_gate.mjs
- skill_intake_gate.mjs
- browser_gate.mjs
- ADDED Requirements
- ADDED Requirements
- Requirements
- Requirements
- ipc_gate.mjs
- sqlite_gate.mjs
- knowledge_gate.mjs
- Requirement: Interruption and recovery transitions
- Requirement: Interruption and recovery transitions
- ADDED Requirements
- Design: Provider catalogue, model eligibility and accounts
- ADDED Requirements
- Technical architecture (Point 2)
- config.yaml
- Requirements
- ADDED Requirements
- remote_gate.mjs
- ADDED Requirements
- Foundation candidates — selected source review
- Proposal: task-lifecycle-controller
- Requirements
- ADR-028 — Release milestones, validation gates and branch policy
- DevWeft — session handover
- ADDED Requirements
- eligible
- ADR-015 — Provider gateway: optional, replaceable, API-key/local only
- ADR-030 — Consuming Ordewell: exact-pinned npm dependency
- platform/doctor.ts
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
- ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters
- ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist
- ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions
- ADR-036 — OpenSpec is the mandatory specification-driven workflow
- Proposal: Provider catalogue, model eligibility and accounts
- Requirements
- ADR-013 — Modular open-source component reuse
- TECHNICAL-ARCHITECTURE.md
- Design: M1-06 Controller — task state machine and scheduler
- Design: M1-03a Platform module
- ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention
- ADR-034 — Plugin interface: declarative manifests and out-of-process plugins; no third-party code in the controller
- ADR-035 — No telemetry; no automatic network calls the user did not configure
- Research and component selection
- Master technology register
- mcp/index.ts
- Requirements
- DevWeft — project status
- Requirements
- Requirement: Redactor matches registered secrets and built-in token shapes
- Requirements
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
- store/index.ts
- Tasks
- store.ts
- serve.ts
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
- execution.test.ts
- Requirement: Checkpoints
- Requirement: Leases with fencing tokens
- api.ts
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
- Proposal
- Proposal
- Proposal
- Requirements
- ADDED Requirements
- Requirements
- ADDED Requirements
- Requirements
- Design
- Requirement: High-severity file inventory findings
- Requirement: High-severity file inventory findings
- Tasks
- Release 0.1 runbook (owner)
- Requirement: Agent Skills validation
- Requirement: Tree digest
- Tasks
- Change: M1-05 SandboxBackend on Linux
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
- Requirement: Sealed scanner execution
- Requirement: Quarantine landing
- skill-intake Specification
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
- ADDED Requirements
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
- Decisions
- Decisions
- Design
- Decisions
- Decisions
- Proposal
- Proposal
- Proposal
- Proposal
- Proposal
- Design
- Proposal
- Proposal
- Proposal
- Proposal
- Proposal
- ordewell-standalone.test.ts
- Decisions
- Design
- ExecutionBackend
- Product vision
- Tasks
- Tasks
- Tasks
- Tasks: presentation-surfaces
- Tasks
- Skills, capabilities and security
- Tasks
- Tasks
- Decisions
- Tasks
- Tasks
- sandbox/index.ts
- Product requirements (initial baseline)
- DevWeft
- release.ts
- compilerOptions
- Requirement: Worker start is adapter-owned and leased-only
- package.json
- Requirement: Modules import each other only through their port file
- devweft/package.json
- Requirement: Gateway is optional and behind its contract
- Requirement: Modules import each other only through their port file
- Decisions
- .explain
- ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation
- Requirement: MCP task tools
- ensureRoots
- roots.ts
- 2026-12-09-integration-first-alignment/design.md
- ADDED Requirements
- 2026-12-09-m1-01-repository-scaffold/proposal.md
- ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development
- 2026-12-09-m1-01-repository-scaffold/design.md
- 2026-12-09-integration-first-alignment/tasks.md
- 2026-12-09-m1-01-repository-scaffold/tasks.md
- client.ts
- Store
- Requirements
- createController
- models/index.ts
- log/index.ts
- logs.ts
- Controller
- Decisions
- api.test.ts
- .log
- config/index.ts
- Requirement: Scheduler tick leasing and expiry
- ADDED Requirements
- Requirement: Doctor command reports paths, warnings and checks
- api/index.ts
- Design: M1-07 Loopback API module
- Design: M1-04 Store module
- Requirement: Leases with fencing tokens
- Requirement: Worker start is adapter-owned and leased-only
- Requirement: Spend policy gates price classes; unknown under budget needs approval
- ADDED Requirements
- ApiError
- 2026-12-09-m1-13-release-gate/proposal.md
- Decisions
- Decisions
- config.ts
- openspec-explore/SKILL.md
- Requirement: One redactor runs before every sink
- createLogger
- Requirement: Release artefacts are deterministic and checksummed
- Proposal
- Proposal
- Proposal
- Decisions
- Requirement: Logs command reads local logs
- 2026-12-09-m1-11-cli/tasks.md
- 2026-12-10-m1-14-reviewed-overlay/proposal.md
- Proposal
- Requirement: Checkout cloning never exposes main
- Requirement: Exit reasons map to task-lifecycle events
- Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed
- Proposal
- Requirement: M1 key inventory, defaults and widening-hash approval binding
- Proposal: Logging module (M1-03c)
- Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases
- Design: Per-task checkout with `git clone --shared` (M1-09)
- Requirement: Per-task checkout
- Requirement: doctor reports available levels with reasons
- Requirement: Controller crash restart reconciliation
- Proposal
- Requirement: Spend policy gates price classes; unknown under budget needs approval
- Requirement: All processes start only through SandboxBackend
- Requirement: Account state gates eligibility
- Requirement: Scheduler tick leasing and expiry
- Requirement: Capability fits the role
- Requirement: Scheduler tick leasing and expiry
- Requirement: Config commands validate before writing
- ADDED Requirements
- Requirement: Training on prompts requires per-project consent, asked once at setup
- Decisions
- Requirement: Stale-writer refusal
- Requirement: Store schema
- ApiServer
- Requirement: Catalogue CLI and API are read-only and report catalogue failure states
- Design: Pure `eligible()` and recovery-candidate filter (M1-08)
- Requirement: Training on prompts requires per-project consent, asked once at setup
- Requirement: Task CLI commands
- 2026-12-09-m1-12-restart-reconciliation/proposal.md
- Requirement: Environment is cleared to an allowlist plus selected-account variables
- Requirement: MCP task tools are DevWeft-hosted and fencing-checked
- Tasks: M1-04 Store module
- Requirement: UI session bootstrap
- Requirement: Sandbox-unavailable releases the lease and offers L0
- Requirement: Checkout cloning never exposes main
- Requirement: Loopback HTTP/JSON and SSE task endpoints
- 2026-12-09-m1-11-cli/proposal.md
- 2026-12-09-m1-12-restart-reconciliation/design.md
- Requirement: L1 confines the whole worker process where available
- StoredCheckpoint
- Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry
- 2026-12-09-m1-08-eligible/proposal.md
- Requirement: Loopback-only versioned contract
- Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free
- 2026-12-09-m1-10-process-backend/tasks.md
- Requirement: Project allow and deny lists filter eligibility, deny wins
- Requirement: Recovery candidates are eligible models on a different provider
- Requirement: Stop and crash kill the whole process tree
- Requirement: Worker output goes to the per-attempt log through the redactor
- 2026-12-09-m1-12-restart-reconciliation/tasks.md
- Requirement: Sandbox-unavailable releases the lease and offers L0
- Requirement: Task contract
- 2026-12-09-m1-03b-configuration/README.md
- 2026-12-09-m1-04-store/README.md
- 2026-12-09-m1-06-task-state-machine/README.md
- Requirement: The process adapter owns per-attempt logs and never kills work
- Requirement: All processes start only through SandboxBackend
- Requirement: doctor reports available levels with reasons
- Requirement: L0 is always available with clone, allowlist, group kill and limits
- Requirement: L0 runs on Linux with cleared env, group kill and reported limits
- Requirement: L2 sealed runs are offline and read-only
- Requirement: Level detection is probed with reasons, never a false L1
- Requirement: Unavailable L1 is reported, L0 offered under its label, never silent
- Requirement: Windows offers L0 only, labelled reduced isolation
- 2026-12-10-m1-14-reviewed-overlay/design.md
- Requirement: Controller owns worker task-tool mutations
- Requirement: Serve supervises the process adapter
- worker-sandbox Specification
- 2026-12-09-m1-13-release-gate/design.md
- THIRD-PARTY-NOTICES.md

## God Nodes (most connected - your core abstractions)
1. `eligible()` - 116 edges
2. `SandboxBackend` - 47 edges
3. `createController()` - 36 edges
4. `Controller` - 34 edges
5. `ExecutionBackend` - 34 edges
6. `openStore()` - 33 edges
7. `Store` - 33 edges
8. `createApiServer()` - 25 edges
9. `Store` - 24 edges
10. `loadConfig()` - 22 edges

## Surprising Connections (you probably didn't know these)
- `Scenario: Missing scope refused` --references--> `Scope`  [INFERRED]
  openspec/changes/archive/2026-12-09-client-api-admission/specs/client-api/spec.md → packages/devweft/src/api/types.ts
- `Scenario: Missing scope refused` --references--> `Scope`  [INFERRED]
  openspec/changes/archive/2026-12-09-m1-07-loopback-api/specs/client-api/spec.md → packages/devweft/src/api/types.ts
- `Scenario: Missing scope refused` --references--> `Scope`  [INFERRED]
  openspec/specs/client-api/spec.md → packages/devweft/src/api/types.ts
- `Open questions from the archived designs, and how this change settles them` --references--> `objectsPathFor()`  [INFERRED]
  openspec/changes/archive/2026-12-09-m1-09-checkout/design.md → packages/devweft/src/checkout/index.ts
- `Context` --references--> `Config`  [INFERRED]
  openspec/changes/archive/2026-12-09-config-platform-logging/design.md → packages/devweft/src/config/resolve.ts

## Import Cycles
- None detected.

## Communities (372 total, 21 thin omitted)

### Community 0 - "ADDED Requirements"
Cohesion: 0.18
Nodes (11): ADDED Requirements, Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: Task contract, Requirement: Work continues without an architect, Scenario: Architect plans a task in draft state, Scenario: Eligible candidate is leased, Scenario: Incomplete draft stays out of the scheduler (+3 more)

### Community 2 - "harness.py"
Cohesion: 0.10
Nodes (7): free_port(), main(), post(), Upstream, free_port(), main(), winsize()

### Community 3 - "tui.tsx"
Cohesion: 0.06
Nodes (22): m, target, follow(), metricsWriter(), ADR-0018, App(), App(), count0() (+14 more)

### Community 4 - "eligibility_gate.mjs"
Cohesion: 0.09
Nodes (20): ADR-0010, all, AUTHORISED_ACCESS, catalog, failed, freeTool, has(), ineligibility() (+12 more)

### Community 5 - "sandbox_gate.mjs"
Cohesion: 0.05
Nodes (27): ADR-0011, ACCT, AGENTS, CLONE, ENV_ALLOW, FAKE_HOME, MAIN, MAIN_OBJECTS (+19 more)

### Community 6 - "skill_intake_gate.mjs"
Cohesion: 0.10
Nodes (18): ADR-0024, c2, c3, clean, copy, d0, dl, frontmatter() (+10 more)

### Community 7 - "browser_gate.mjs"
Cohesion: 0.10
Nodes (13): ADR-0026, CHROMIUM_ONLY, domTask, engines, leaked, log, posted, results (+5 more)

### Community 8 - "ADDED Requirements"
Cohesion: 0.08
Nodes (23): ADDED Requirements, Purpose, Requirement: Accounts store identity reference and sign-in state only, never credentials, Requirement: Gateway is optional and behind its contract, Requirement: Limit pauses and reset are stored once, in limit_pauses only, Requirement: No failover to another account of the same provider; no pooling or warm-up, Requirement: Only a human may change spend, consent, lists and approvals, Requirement: Subscription access goes through native sign-in only (+15 more)

### Community 9 - "ADDED Requirements"
Cohesion: 0.10
Nodes (20): ADDED Requirements, Purpose, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue, Scenario: Bundled snapshot always present in a release (+12 more)

### Community 10 - "Requirements"
Cohesion: 0.08
Nodes (23): provider-accounts Specification, Purpose, Requirement: Accounts store identity reference and sign-in state only, never credentials, Requirement: Gateway is optional and behind its contract, Requirement: Limit pauses and reset are stored once, in limit_pauses only, Requirement: No failover to another account of the same provider; no pooling or warm-up, Requirement: Only a human may change spend, consent, lists and approvals, Requirement: Subscription access goes through native sign-in only (+15 more)

### Community 11 - "Requirements"
Cohesion: 0.10
Nodes (20): provider-catalogue Specification, Purpose, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Requirement: Catalogue snapshot refresh is opt-in only, Requirement: Missing catalogue is an explicit failure state, not silent ineligibility, Requirement: Overlay table stores per-provider access and training metadata, Requirement: Three-layer catalogue, Requirements (+12 more)

### Community 12 - "ipc_gate.mjs"
Cohesion: 0.18
Nodes (12): freePort(), lanAddress(), rand(), readEvents(), request(), run(), same(), SELF (+4 more)

### Community 13 - "sqlite_gate.mjs"
Cohesion: 0.12
Nodes (14): a, a2, acquire, b, blocked, child, db, db2 (+6 more)

### Community 14 - "knowledge_gate.mjs"
Cohesion: 0.12
Nodes (10): ADR-0025, A, B, dbA, dbB, lat, n0, nNoop (+2 more)

### Community 15 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (18): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running, Scenario: ready to blocked when a decision is needed (+10 more)

### Community 16 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.11
Nodes (18): Requirement: Interruption and recovery transitions, Scenario: blocked to ready when the blocker clears, Scenario: checkpointed to ready for rescheduling, Scenario: draft to ready, Scenario: integrated to approved-merge on human approval, Scenario: leased expiry before start returns to ready, Scenario: leased to running, Scenario: ready to blocked when a decision is needed (+10 more)

### Community 17 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, Requirement: Config commands validate before writing, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings, Requirement: Schema rejects secrets, remote-access and runtime state, Requirement: Schema validation reports file and key path, Requirement: Widening project values are ignored, reported and approval-bound (+27 more)

### Community 18 - "Design: Provider catalogue, model eligibility and accounts"
Cohesion: 0.15
Nodes (12): Accounts (`provider-accounts`, ADR-021, ADR-015), Catalogue layer (`provider-catalogue`, ADR-021), Data model (columns and keys), Design: Provider catalogue, model eligibility and accounts, Eligibility contract (`provider-eligibility`, ADR-021), Explicit approval before upstream verification (ADR-021), Gateway (`provider-accounts`, ADR-015), Open questions (conflicts / design uncertainties) (+4 more)

### Community 19 - "ADDED Requirements"
Cohesion: 0.14
Nodes (13): ADDED Requirements, Purpose, REMOVED Requirements, Requirement: Controller crash restart reconciliation, Requirement: Limit-pause recovery, Requirement: No eligible model, Requirement: Stale-writer refusal, Scenario: Account limit pause recovery (+5 more)

### Community 20 - "Technical architecture (Point 2)"
Cohesion: 0.15
Nodes (13): 1. Runtime topology, 2. Modules and ports, 3. Data, 4. Main flows, 5. Trust zones, 6. Packaging and platforms, 7. Architecture questions closed for Point 2, Data folder layout (roots: [ADR-032](../decisions/ADR-032-DATA-ROOTS.md)) (+5 more)

### Community 21 - "config.yaml"
Cohesion: 0.15
Nodes (12): guidance, guidance, context, operations, apply, archive, rules, design (+4 more)

### Community 22 - "Requirements"
Cohesion: 0.12
Nodes (16): controller-recovery Specification, Purpose, Requirement: Controller crash restart reconciliation, Requirement: Limit-pause recovery, Requirement: No eligible model, Requirement: Stale-writer refusal, Requirements, Scenario: Account limit pause recovery (+8 more)

### Community 23 - "ADDED Requirements"
Cohesion: 0.04
Nodes (45): ADDED Requirements, Purpose, Requirement: A logging failure never stops a task, Requirement: JSON-lines log format, Requirement: Log files for controller and workers, Requirement: Logs command reads local logs, Requirement: One redactor runs before every sink, Requirement: Redactor matches registered secrets and built-in token shapes (+37 more)

### Community 24 - "remote_gate.mjs"
Cohesion: 0.23
Nodes (8): clock, controller(), admit(), ADR-0027, now(), results, sha(), D3. Writer and files; paths passed in (ADR-033, ADR-032)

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
Nodes (13): Purpose, Requirement: Allowed state transitions, Requirement: Eligibility-gated leasing, Requirement: Loopback HTTP/JSON and SSE task endpoints, Requirement: Work continues without an architect, Requirements, Scenario: Eligible candidate is leased, Scenario: Ready work continues with no eligible architect (+5 more)

### Community 29 - "ADR-028 — Release milestones, validation gates and branch policy"
Cohesion: 0.20
Nodes (10): ADR-028 — Release milestones, validation gates and branch policy, Alternatives, Branch policy, Consequences, Context, Decision, Evidence, Releases (semantic versions, pre-1.0: each minor = one milestone) (+2 more)

### Community 30 - "DevWeft — session handover"
Cohesion: 0.20
Nodes (10): 1. Project identity and authority, 2. Product vision and confirmed scope, 3. Non-negotiable execution behaviour, 4. Why this matters — lessons from prior tooling, 5. Shared capabilities and skills, 6. Approved foundation strategy and source findings, 7. Read these documents in order, 8. Exact next conversation task (+2 more)

### Community 31 - "ADDED Requirements"
Cohesion: 0.05
Nodes (37): ADDED Requirements, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+29 more)

### Community 32 - "eligible"
Cohesion: 0.07
Nodes (41): Requirement: Ranking runs only on the eligible set, Scenario: Ineligible high-merit candidate is excluded, Scenario: Ranking adds no candidate, Requirement: Budget amounts and per-task cost ceilings are enforced outside eligible(), Requirement: Merit ranking runs only on the eligible set, Requirement: The eligibility filter is a pure deterministic function with canonical reason order, Scenario: Eligibility makes no network or model calls, Scenario: Free tool model is eligible for a worker under free-only (+33 more)

### Community 33 - "ADR-015 — Provider gateway: optional, replaceable, API-key/local only"
Cohesion: 0.25
Nodes (8): ADR-015 — Provider gateway: optional, replaceable, API-key/local only, Alternatives, Consequences, Context, Decision, Gate result, Open conditions (before Magpie is enabled by default anywhere), Reversal

### Community 34 - "ADR-030 — Consuming Ordewell: exact-pinned npm dependency"
Cohesion: 0.25
Nodes (8): ADR-030 — Consuming Ordewell: exact-pinned npm dependency, Alternatives, Consequences, Context, Decision, Evidence (npm registry metadata, read 2026-12-08; nothing installed), Not yet verified (needs a local install, which needs owner approval), Reversal

### Community 35 - "platform/doctor.ts"
Cohesion: 0.22
Nodes (12): checkRegistry, collectWarnings(), defaultNetworkProbe(), destinationCounts, isWsl2MountPath(), mountsTextHasNetworkFs(), NETWORK_FSTYPES, runDoctor() (+4 more)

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
Cohesion: 0.09
Nodes (21): Agent Manager versus Ordewell for execution, Integration-first decision matrix, Requirements, Verified components (2026-12-09, this machine), ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform, Alternatives, Consequences, Context (+13 more)

### Community 46 - "ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities"
Cohesion: 0.29
Nodes (7): ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 47 - "ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port"
Cohesion: 0.29
Nodes (7): ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 48 - "ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters"
Cohesion: 0.29
Nodes (7): ADR-025 — Knowledge backend: built-in SQLite FTS5 project index, optional graph/vector adapters, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 49 - "ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist"
Cohesion: 0.29
Nodes (7): ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 50 - "ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions"
Cohesion: 0.29
Nodes (7): ADR-027 — Remote access: loopback listener behind a user-chosen private network, paired and scoped remote sessions, Alternatives, Consequences, Context, Decision, Evidence, Reversal

### Community 51 - "ADR-036 — OpenSpec is the mandatory specification-driven workflow"
Cohesion: 0.29
Nodes (7): ADR-036 — OpenSpec is the mandatory specification-driven workflow, Alternatives, Consequences, Context, Decision, Enforcement, Reversal

### Community 52 - "Proposal: Provider catalogue, model eligibility and accounts"
Cohesion: 0.13
Nodes (14): 1. Tests first (port of the Point 1 gate), 2. Implementation, 3. Verification, Out of scope (later tasks), Ownership (no duplication), Capability paths, Change name, Out of scope (+6 more)

### Community 53 - "Requirements"
Cohesion: 0.05
Nodes (37): learning-support Specification, Purpose, Requirement: A failed check offers a guided debugging checklist, Requirement: Architecture view shows project structure from the knowledge index, Requirement: Explanation record is labelled, linked, and never changes task state, Requirement: Explanations are generated only by an eligible model under the spend policy, Requirement: Free and local options are ordered first and paid options labelled, Requirement: Git actions show their command equivalent and effect (+29 more)

### Community 54 - "ADR-013 — Modular open-source component reuse"
Cohesion: 0.33
Nodes (6): ADR-013 — Modular open-source component reuse, Alternatives, Consequences, Context, Decision, Reversal

### Community 55 - "TECHNICAL-ARCHITECTURE.md"
Cohesion: 0.08
Nodes (20): Code layout and checks, Contributing, ADR-029 — Source layout: two-package npm workspace, Alternatives, Consequences, Context, Decision, Reversal (+12 more)

### Community 56 - "Design: M1-06 Controller — task state machine and scheduler"
Cohesion: 0.20
Nodes (9): Context, Deferred to later tasks (living-spec scenarios not covered here), Design: M1-06 Controller — task state machine and scheduler, Goals / Non-Goals, Migration Plan, Open Questions, Platform differences (ADR-023), Risks / Trade-offs (+1 more)

### Community 57 - "Design: M1-03a Platform module"
Cohesion: 0.22
Nodes (8): Context, Deferred to M1-11 (CLI-only scenarios from the living spec), Design: M1-03a Platform module, Migration Plan, Open Questions, Platform differences (ADR-023), Risks / Trade-offs, Shared contracts (owned here)

### Community 58 - "ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention"
Cohesion: 0.29
Nodes (6): ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention, Alternatives, Consequences, Context, Decision, Reversal

### Community 59 - "ADR-034 — Plugin interface: declarative manifests and out-of-process plugins; no third-party code in the controller"
Cohesion: 0.33
Nodes (6): ADR-034 — Plugin interface: declarative manifests and out-of-process plugins; no third-party code in the controller, Alternatives, Consequences, Context, Decision, Reversal

### Community 60 - "ADR-035 — No telemetry; no automatic network calls the user did not configure"
Cohesion: 0.29
Nodes (6): ADR-035 — No telemetry; no automatic network calls the user did not configure, Alternatives, Consequences, Context, Decision, Reversal

### Community 61 - "Research and component selection"
Cohesion: 0.33
Nodes (6): Current research checkpoint, Known failure pattern motivating design, Method, Priority questions, Priority research groups, Research and component selection

### Community 62 - "Master technology register"
Cohesion: 0.33
Nodes (6): Adoption rule, Earlier candidates and supporting infrastructure, Evaluation checkpoint (2026-12-07), Latest owner-supplied resources (30/30), Master technology register, Provider catalogue seed categories

### Community 63 - "mcp/index.ts"
Cohesion: 0.06
Nodes (45): dispatchOne(), readProcessIdentity(), slugFor(), attemptSocketPath(), AttemptSocketServerOptions, capabilityBuffer(), createAttemptSocketServer(), handleRequest() (+37 more)

### Community 64 - "Requirements"
Cohesion: 0.22
Nodes (8): provider-eligibility Specification, Purpose, Requirement: Only listed models are eligible, Requirement: Reasons form a closed set, are all reported, in canonical order, Requirements, Scenario: All applicable reasons reported together, Scenario: Multiple failures reported together in canonical order, Scenario: Unlisted model is excluded

### Community 65 - "DevWeft — project status"
Cohesion: 0.33
Nodes (6): DevWeft — project status, Known limitations, Parked for the owner (needs a decision, download, account or settings change), Planning sequence, Point 3 detailed functional specifications (complete), Repository rules

### Community 66 - "Requirements"
Cohesion: 0.05
Nodes (42): configuration Specification, Purpose, Requirement: Config commands validate before writing, Requirement: M1 key inventory, defaults and widening-hash approval binding, Requirement: One validation path for CLI and web UI, Requirement: Project files only tighten trust settings, Requirement: Schema rejects secrets, remote-access and runtime state, Requirement: Schema validation reports file and key path (+34 more)

### Community 67 - "Requirement: Redactor matches registered secrets and built-in token shapes"
Cohesion: 0.04
Nodes (45): logging Specification, Purpose, Requirement: A logging failure never stops a task, Requirement: JSON-lines log format, Requirement: Log files for controller and workers, Requirement: Logs command reads local logs, Requirement: One redactor runs before every sink, Requirement: Redactor matches registered secrets and built-in token shapes (+37 more)

### Community 68 - "Requirements"
Cohesion: 0.04
Nodes (47): Purpose, Requirement: Append-only events with never-reused ids, Requirement: Checkpoints save without changing status, Requirement: Crash safety under SIGKILL, Requirement: Expired leases are readable from the store, Requirement: Fenced leases and stale-writer refusal, Requirement: Forward-only numbered migrations, Requirement: Hashed UI sessions in the store (+39 more)

### Community 69 - "MODIFIED Requirements"
Cohesion: 0.05
Nodes (37): MODIFIED Requirements, Requirement: Account state gates eligibility, Requirement: Capability fits the role, Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry, Requirement: Only listed models are eligible, Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free, Requirement: Project allow and deny lists filter eligibility, deny wins, Requirement: Reasons form a closed set, are all reported, in canonical order (+29 more)

### Community 70 - "Requirement: Interruption and recovery transitions"
Cohesion: 0.05
Nodes (41): MODIFIED Requirements, Requirement: Allowed state transitions, Requirement: Checkpoints, Requirement: Eligibility-gated leasing, Requirement: Global and per-project concurrency limits, Requirement: Interruption and recovery transitions, Requirement: Review queue and ai/integration integration, Requirement: Task contract (+33 more)

### Community 71 - "store/index.ts"
Cohesion: 0.09
Nodes (19): ADR-0018, dirs, leasedTask(), completeTaskInput(), freeToolEntry(), freeWorkerCandidate(), Harness, harness() (+11 more)

### Community 72 - "ADDED Requirements"
Cohesion: 0.05
Nodes (41): ADDED Requirements, Purpose, Requirement: Activation refuses unapproved or mismatched skills, Requirement: Agent paths unverified until tested, Requirement: Approved-skill record, Requirement: Local-only registry writes, Requirement: Per-task activation copies selected skills only, Requirement: Pinned storage path (+33 more)

### Community 73 - "Requirements"
Cohesion: 0.05
Nodes (41): Purpose, Requirement: Activation refuses unapproved or mismatched skills, Requirement: Agent paths unverified until tested, Requirement: Approved-skill record, Requirement: Local-only registry writes, Requirement: Per-task activation copies selected skills only, Requirement: Pinned storage path, Requirement: Re-verification before every sync (+33 more)

### Community 74 - "ADDED Requirements"
Cohesion: 0.06
Nodes (33): ADDED Requirements, client-api Specification, Purpose, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Local scope is local-only, Requirement: Loopback-only versioned contract (+25 more)

### Community 75 - "Design: Logging module (M1-03c)"
Cohesion: 0.22
Nodes (8): Context, Deferred to later tasks, Design: Logging module (M1-03c), Goals / Non-Goals, Open questions settled by this design, Platform differences, Risks / Trade-offs, Shared contracts (owned here)

### Community 76 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.05
Nodes (38): MODIFIED Requirements, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Doctor lists configured outbound destinations, Requirement: Folders are created user-only and cache is deletable, Requirement: Per-OS data roots, Requirement: Single-folder override and absolute-only XDG, Scenario: A configured provider destination is listed (+30 more)

### Community 77 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.05
Nodes (42): ADDED Requirements, MODIFIED Requirements, Requirement: Agent CLI definitions are small and version-gated, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: Exit reasons map to task-lifecycle events, Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Requirement: Sandbox-unavailable releases the lease and offers L0, Requirement: Stop and crash kill the whole process tree (+34 more)

### Community 78 - "controller/index.ts"
Cohesion: 0.10
Nodes (36): D3. `serve` wiring, createServeDispatcher(), ensureReconciled(), freeCandidate(), setup(), ServeDispatcherOptions, ALLOWED, SATISFIED (+28 more)

### Community 79 - "platform/index.ts"
Cohesion: 0.14
Nodes (16): registerOutboundDestination(), HERE, ADR-0023, ADR-0029, ADR-0032, ADR-0035, DoctorCheck, DoctorCheckResult (+8 more)

### Community 80 - "store/index.ts"
Cohesion: 0.13
Nodes (15): D4. Scheduler tick order (deterministic), ADR-0017, LATEST_SCHEMA_VERSION, AcquireLeaseInput, AppendEventInput, ExpiredLeasesFilter, InterruptAttemptInput, Lease (+7 more)

### Community 81 - "Tasks"
Cohesion: 0.50
Nodes (3): 1. Documentation completeness, 2. Validation, Tasks

### Community 82 - "store.ts"
Cohesion: 0.12
Nodes (11): AttemptDbRow, CheckpointDbRow, EventDbRow, jsonOrNull(), LeaseRow, MIGRATIONS, openStore(), ReviewDbRow (+3 more)

### Community 83 - "serve.ts"
Cohesion: 0.09
Nodes (20): candidatesFromConfig(), controllerOptionsFor(), DispatchResult, envelope(), LiveAttempt, MCP_ENTRYPOINT, seedProjects(), serializeTask() (+12 more)

### Community 84 - "ADDED Requirements"
Cohesion: 0.06
Nodes (33): ADDED Requirements, Purpose, Requirement: Append-only events with never-reused ids, Requirement: Checkpoints save without changing status, Requirement: Crash safety under SIGKILL, Requirement: Fenced leases and stale-writer refusal, Requirement: Forward-only numbered migrations, Requirement: Open a WAL single-writer store (+25 more)

### Community 85 - "MODIFIED Requirements"
Cohesion: 0.06
Nodes (32): MODIFIED Requirements, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Local scope is local-only, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin, Requirement: Single error envelope (+24 more)

### Community 86 - "MODIFIED Requirements"
Cohesion: 0.06
Nodes (32): MODIFIED Requirements, Requirement: Approval scope gate, Requirement: CLI exit codes, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history, Requirement: Non-TTY degradation, Requirement: Untrusted output rendered as data (+24 more)

### Community 87 - "checkout/index.ts"
Cohesion: 0.07
Nodes (31): Impact, Out of scope, Owner approval required, What Changes, Why, 1. Tests first, 2. Implementation, 3. Verification (+23 more)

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
Nodes (33): client-api Specification, Purpose, Requirement: CLI bearer token, Requirement: Contract version endpoint, Requirement: Host must be DevWeft's loopback authority, Requirement: Local scope is local-only, Requirement: Loopback-only versioned contract, Requirement: Origin must be DevWeft's own origin (+25 more)

### Community 93 - "ADDED Requirements"
Cohesion: 0.06
Nodes (35): ADDED Requirements, Purpose, remote-access Specification, Requirement: Allowed hosts are exact and changes need https Origin, Requirement: Bearer token never accepted remotely, Requirement: Default remote scopes are read and approve, Requirement: No remote settings in files, Requirement: Pairing codes are local, single-use, 5-minute (+27 more)

### Community 94 - "cli/index.ts"
Cohesion: 0.10
Nodes (38): OverlayDoctorInfo, overlayDoctorInfo(), repositoryPath(), runDoctor(), ADR-0023, ADR-0032, ADR-0035, writeBundle() (+30 more)

### Community 95 - "execution.test.ts"
Cohesion: 0.06
Nodes (36): Port shape (settles archived open question 6), How `create` works, D2. Start sequence and the lease gate, D9. Log wiring, Checkout, alive(), freeCandidate(), leasedStart() (+28 more)

### Community 96 - "Requirement: Checkpoints"
Cohesion: 0.50
Nodes (4): Requirement: Checkpoints, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Resume from latest checkpoint

### Community 97 - "Requirement: Leases with fencing tokens"
Cohesion: 0.40
Nodes (5): Requirement: Leases with fencing tokens, Scenario: Acquire while leased is refused, Scenario: Lease renewal extends expiry, Scenario: Renew with a stale token is refused, Scenario: Tokens increase across a task's leases

### Community 98 - "api.ts"
Cohesion: 0.14
Nodes (23): D6. UI sessions: hash computed by the api, storage owned by the store (ADR-018), ApiInternals, createApiServer(), handleCommand(), handleEvents(), errorMessageFor(), hashId(), matchRoute() (+15 more)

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
Cohesion: 0.07
Nodes (22): Development operating model (ADR-036, ADR-037), DevWeft agent instructions, General rules, graphify, OpenSpec is mandatory ([ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md)), Activation procedure (manual; automatic failover is not demonstrated), Architect handover record, Current state (update at each checkpoint) (+14 more)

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
Nodes (44): platform Specification, Purpose, Requirement: Doctor command reports paths, warnings and checks, Requirement: Doctor lists configured outbound destinations, Requirement: Folders are created user-only and cache is deletable, Requirement: No telemetry and no unconfigured network calls, Requirement: Per-OS data roots, Requirement: Platform module needs no dependency (+36 more)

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
Cohesion: 0.29
Nodes (6): Purpose, Requirement: Agent CLI definitions are small and version-gated, Requirements, Scenario: OpenCode definition builds the headless run invocation, Scenario: Version probe parses the reported version, worker-execution Specification

### Community 121 - "Requirements"
Cohesion: 0.33
Nodes (6): Requirement: L1 runs on Linux confined by bubblewrap, Requirement: Unsupported platforms report every level unavailable in this task, Requirements, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker is confined to listed writable paths, Scenario: Windows and macOS report unavailable with a platform reason

### Community 122 - "Decisions"
Cohesion: 0.11
Nodes (17): Context, D10. Platform differences that change behaviour (ADR-023), D2. Tighten-only is schema-driven and mechanical (ADR-031), D3. Secrets never enter config; validation fails closed (ADR-031, ADR-027), D4. One `Platform.paths()` resolution, per-OS defaults, one-folder override (ADR-032, ADR-023), D5. User-only folders; cache is disposable; the token stays tighter (ADR-032, ADR-018), D6. `doctor` is a registry, not a hard-coded list (ADR-023, ADR-032, ADR-035), D7. Own JSON-lines writer; no logger dependency (ADR-033) (+9 more)

### Community 123 - "Decisions"
Cohesion: 0.12
Nodes (15): Adapter ownership and pinning, Context, Decisions, Design: Worker execution and sandbox, Environment construction, Exit-reason to lifecycle mapping, Goals / Non-Goals, Isolation backends and levels (+7 more)

### Community 124 - "Decisions"
Cohesion: 0.09
Nodes (26): Context, Credential handling, Decisions, Design, Goals / Non-Goals, Migration Plan, One admission function before every route, Open Questions (+18 more)

### Community 125 - "ADDED Requirements"
Cohesion: 0.05
Nodes (39): ADDED Requirements, Purpose, Requirement: BM25 word index always on, trigram opt-in, Requirement: Deletions leave the index, Requirement: Incremental sync by content hash, Requirement: Indexed content classes, Requirement: No embeddings or model calls in the default path, Requirement: One rebuildable index file per project (+31 more)

### Community 126 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 127 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 128 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 129 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 130 - "Requirements"
Cohesion: 0.05
Nodes (39): knowledge-index Specification, Purpose, Requirement: BM25 word index always on, trigram opt-in, Requirement: Deletions leave the index, Requirement: Incremental sync by content hash, Requirement: Indexed content classes, Requirement: No embeddings or model calls in the default path, Requirement: One rebuildable index file per project (+31 more)

### Community 131 - "ADDED Requirements"
Cohesion: 0.05
Nodes (38): ADDED Requirements, Purpose, Requirement: Cheapest qualifying engine is selected, Requirement: Engine bound to loopback only, Requirement: Engine capability declaration, Requirement: Engine crash mid-check ends the attempt without passing, Requirement: Fallback after error is DOM-only and logged, Requirement: No engine installed, no silent install (+30 more)

### Community 132 - "Requirements"
Cohesion: 0.05
Nodes (38): browser-manager Specification, Purpose, Requirement: Cheapest qualifying engine is selected, Requirement: Engine bound to loopback only, Requirement: Engine capability declaration, Requirement: Engine crash mid-check ends the attempt without passing, Requirement: Fallback after error is DOM-only and logged, Requirement: No engine installed, no silent install (+30 more)

### Community 133 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: Inspection never executes skill code, Requirement: Licence detection and unknown licence, Scenario: Install script is not run during inspection, Scenario: Known licence is recorded, Scenario: Lifecycle hook is not run during inspection, Scenario: Unknown licence goes to human review (+1 more)

### Community 134 - "Requirements"
Cohesion: 0.20
Nodes (10): Requirement: Inspection never executes skill code, Requirement: Licence detection and unknown licence, Requirement: Quarantine landing, Requirements, Scenario: Install script is not run during inspection, Scenario: Known licence is recorded, Scenario: Lifecycle hook is not run during inspection, Scenario: New skill lands in quarantine (+2 more)

### Community 135 - "Design"
Cohesion: 0.25
Nodes (7): Context, Decisions, Design, Goals / Non-Goals, Migration Plan, Open Questions, Risks / Trade-offs

### Community 136 - "Requirement: High-severity file inventory findings"
Cohesion: 0.25
Nodes (8): Requirement: High-severity file inventory findings, Scenario: Binary file is high, Scenario: Install script file is high, Scenario: npm lifecycle hook is high, Scenario: Oversize single file is high, Scenario: Oversize total is high, Scenario: Symlink escaping the skill folder is high, Scenario: Unparsable package.json is high

### Community 137 - "Requirement: High-severity file inventory findings"
Cohesion: 0.25
Nodes (8): Requirement: High-severity file inventory findings, Scenario: Binary file is high, Scenario: Install script file is high, Scenario: npm lifecycle hook is high, Scenario: Oversize single file is high, Scenario: Oversize total is high, Scenario: Symlink escaping the skill folder is high, Scenario: Unparsable package.json is high

### Community 138 - "Tasks"
Cohesion: 0.29
Nodes (6): 1. Traceability and contract fidelity, 2. Acceptance criteria 1–3 (spec scenarios), 3. Requirement format checks, 4. Validation and integration, Tasks, Workflow follow-up

### Community 139 - "Release 0.1 runbook (owner)"
Cohesion: 0.25
Nodes (7): Gate commands (run from the repository root), Prerequisite for scenarios 8 and 10: an eligible runner, Publishing (owner only), Release 0.1 runbook (owner), Scenario 10 — a real development task with bounded validation, Scenario 8 — main/target branch unchanged until human approval, Scenario 9 — restart reconciliation

### Community 140 - "Requirement: Agent Skills validation"
Cohesion: 0.33
Nodes (6): Requirement: Agent Skills validation, Scenario: Invalid name format is high, Scenario: Missing description is high, Scenario: Missing SKILL.md is high, Scenario: Name not matching parent folder is high, Scenario: Oversize description is high

### Community 141 - "Requirement: Tree digest"
Cohesion: 0.33
Nodes (6): Requirement: Tree digest, Scenario: Added file changes digest, Scenario: Content edit changes digest, Scenario: Digest is stable across copies, Scenario: Executable-bit change changes digest, Scenario: Symlink retarget changes digest

### Community 142 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability checks, 2. Acceptance-criteria checks (proposal criteria 1-6), 3. Validation and handover, Tasks, Workflow follow-up

### Community 143 - "Change: M1-05 SandboxBackend on Linux"
Cohesion: 0.25
Nodes (7): Change: M1-05 SandboxBackend on Linux, Impact, Out of scope, Owner approval required, Traceability, What Changes, Why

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

### Community 165 - "Requirement: Sealed scanner execution"
Cohesion: 0.50
Nodes (4): Requirement: Sealed scanner execution, Scenario: No model call during sealed scan, Scenario: Scanner network attempt is refused, Scenario: Scanner runs sealed with no network

### Community 166 - "Requirement: Quarantine landing"
Cohesion: 0.67
Nodes (3): Requirement: Quarantine landing, Scenario: New skill lands in quarantine, Scenario: Quarantined skill is not synchronised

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
Nodes (36): Purpose, Requirement: Accessibility baseline, Requirement: Approval UX with scope gate, Requirement: Diffs shown in a viewer, Requirement: Failure states are explicit, Requirement: Markdown rendered with HTML disabled, Requirement: Mermaid diagrams sandboxed, Requirement: Same-origin serving behind admission (+28 more)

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
Nodes (38): Purpose, Requirement: A new version needs fresh acceptance, Requirement: Acceptance is recorded with the version before install, Requirement: CI refuses a disallowed or undetectable licence, Requirement: Declining the terms changes nothing, Requirement: Licence view on CLI and web UI, Requirement: Lightpanda stays an external binary while its licence is parked, Requirement: NOTICE text is carried where required (+30 more)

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
Cohesion: 0.06
Nodes (32): architect-leadership Specification, Purpose, Requirement: Anti-flap minimum hold time, Requirement: Exactly one fenced leader per project, Requirement: Handover when the leader becomes ineligible, Requirement: Leadership events are recorded, Requirement: Leadership is configured per project, Requirement: Leadership lease expiry and restart (+24 more)

### Community 180 - "Requirements"
Cohesion: 0.06
Nodes (34): cli Specification, Purpose, Requirement: Approval scope gate, Requirement: CLI exit codes, Requirement: CLI subcommands, Requirement: `--json` machine output, Requirement: Line streaming and `logs -f` full history, Requirement: Non-TTY degradation (+26 more)

### Community 181 - "Requirements"
Cohesion: 0.06
Nodes (32): device-profile Specification, Purpose, Requirement: A missing tool is reported absent and offered only later, Requirement: Concurrency recommendation never exceeds the configured caps, Requirement: Detection is read-only with no network call and no install, Requirement: Device profile detects the documented fields, Requirement: Every install is offered with size, source and licence, and runs only on agreement, Requirement: Every reading carries a source and a confidence (+24 more)

### Community 182 - "ADDED Requirements"
Cohesion: 0.06
Nodes (31): ADDED Requirements, git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush (+23 more)

### Community 183 - "Requirements"
Cohesion: 0.06
Nodes (31): git-remote Specification, Purpose, Requirement: A project works with no remote, Requirement: Auth and network failures keep work local, without a retry loop, Requirement: Connecting and changing scopes need the local scope, Requirement: Credentials are never stored or emitted, Requirement: Every push passes checkPush, Requirement: GitHub operations require their scope (+23 more)

### Community 184 - "ADDED Requirements"
Cohesion: 0.07
Nodes (27): ADDED Requirements, Purpose, Requirement: Admission with the read scope, Requirement: Default path makes no network or model call, Requirement: Empty or corrupt index fails safe, Requirement: knowledge.search exposed on MCP, CLI, and UI, Requirement: Optional adapters behind the KnowledgeIndex port, Requirement: Result shape and rank order (+19 more)

### Community 185 - "Requirements"
Cohesion: 0.07
Nodes (27): knowledge-search Specification, Purpose, Requirement: Admission with the read scope, Requirement: Default path makes no network or model call, Requirement: Empty or corrupt index fails safe, Requirement: knowledge.search exposed on MCP, CLI, and UI, Requirement: Optional adapters behind the KnowledgeIndex port, Requirement: Result shape and rank order (+19 more)

### Community 186 - "ADDED Requirements"
Cohesion: 0.07
Nodes (26): ADDED Requirements, project-onboarding Specification, Purpose, Requirement: Analyse runs the knowledge index only, Requirement: Import creates draft tasks from existing specs, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only (+18 more)

### Community 187 - "Requirements"
Cohesion: 0.07
Nodes (26): project-onboarding Specification, Purpose, Requirement: Analyse runs the knowledge index only, Requirement: Import creates draft tasks from existing specs, Requirement: Import reads GitHub issues only with read-issues scope, Requirement: Imported content is treated as data, not instructions, Requirement: Manual definition creates draft tasks only, Requirement: Nothing becomes ready without planning (+18 more)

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
Nodes (24): Purpose, Requirement: Admission and approval scope, Requirement: Bounded live panes, Requirement: Bracketed paste handling, Requirement: Keyboard-only operation, Requirement: Non-TTY and degradation fallback, Requirement: Resize handling, Requirement: Stream resume and connection state (+16 more)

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
Cohesion: 0.10
Nodes (20): plugin-intake Specification, Purpose, Requirement: Approval is local-scope only, Requirement: Approval shows declared capabilities, Requirement: No automatic updates; an upgrade is a full re-intake, Requirement: One port per plugin, Requirement: Plugins enter through the shared intake path, Requirement: Revocation stops a plugin (+12 more)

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
Cohesion: 0.12
Nodes (15): checkPush is a pure pre-flight gate, Context, Decisions, Design, Goals / Non-Goals, Import-source mapping, Migration Plan, Onboarding flow (+7 more)

### Community 201 - "Decisions"
Cohesion: 0.25
Nodes (8): Alternatives considered, Decisions, Engine-capability matrix, Evidence storage and verification, Loopback binding and install consent, Per-task isolation and origin allowlist, Platform differences (ADR-023), Routing rule (decision table)

### Community 202 - "Decisions"
Cohesion: 0.14
Nodes (13): Alternatives considered, Context, Decisions, Design, FTS5 table layout, Goals / Non-Goals, Indexing pipeline, Migration Plan (+5 more)

### Community 203 - "Design"
Cohesion: 0.14
Nodes (13): Context, Decisions, Design, Goals / Non-Goals, JSON-RPC envelope, Manifest, Migration Plan, Open questions (+5 more)

### Community 204 - "Decisions"
Cohesion: 0.14
Nodes (13): CI licence gate (ADR-028), Context, Decisions, Design: third-party transparency, Goals / Non-Goals, Install-time terms acceptance, Lightpanda, Notices file and licence view (+5 more)

### Community 205 - "Decisions"
Cohesion: 0.15
Nodes (12): Anti-flap hold time (Config), Context, Decisions, Design, Goals / Non-Goals, Handover sequence, Leadership lease storage and fencing, Open Questions (+4 more)

### Community 206 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 207 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 208 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

### Community 209 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 210 - "Proposal"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+4 more)

### Community 211 - "Design"
Cohesion: 0.18
Nodes (10): Decisions, Design, Explanation flow, Free-first ordering, Goals / Non-Goals, Learning aids: which need a model, Migration Plan, Open questions (+2 more)

### Community 212 - "Proposal"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+3 more)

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
Cohesion: 0.11
Nodes (16): Concurrency recommendation rule, Context, Decisions, Design: Device profile and local model fit, Detection sources per OS (proposal for M1 verification), Fit formula, Goals / Non-Goals, Install consent (+8 more)

### Community 219 - "Design"
Cohesion: 0.17
Nodes (11): Activation and deactivation sequence, Context, Decisions, Design, Goals / Non-Goals, Matching rule, Migration Plan, Open questions (+3 more)

### Community 220 - "ExecutionBackend"
Cohesion: 0.08
Nodes (26): Continuity and failure, Proposed architecture, Selection principles, Subsystems, ADR-038 — Integration-first architecture: DevWeft as the governance layer over Agent Manager, OpenCode, OmniRoute, OpenSpec and Graphify, Alternatives, Consequences, Context (+18 more)

### Community 221 - "Product vision"
Cohesion: 0.40
Nodes (5): Audiences, Mission, Product principles, Product vision, Success

### Community 222 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability and contract checks, 2. Acceptance criteria 1-4 coverage, 3. Validation, 4. Integration, Tasks

### Community 223 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1–4), 3. Validation, 4. Integration, Tasks

### Community 224 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability and spec coverage, 2. Contracts in design, 3. Validation, 4. Integration, Tasks

### Community 225 - "Tasks: presentation-surfaces"
Cohesion: 0.33
Nodes (5): 1. Traceability checks, 2. Acceptance criteria 1–6 (proposal), 3. Design completeness checks, 4. Validation and handover, Tasks: presentation-surfaces

### Community 226 - "Tasks"
Cohesion: 0.33
Nodes (5): 1. Traceability, 2. Proposal acceptance criteria, 3. Validation and integration, Tasks, Workflow follow-up

### Community 227 - "Skills, capabilities and security"
Cohesion: 0.40
Nodes (5): Capability types and scope, Lifecycle, Security baseline, Security boundaries, Skills, capabilities and security

### Community 228 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability checks, 2. Acceptance criteria checks (proposal criteria 1-5), 3. Integration, Tasks

### Community 229 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability and contract checks, 2. Acceptance checks (proposal criteria 1-6), 3. Integration, Tasks

### Community 230 - "Decisions"
Cohesion: 0.29
Nodes (7): D1. Resolution is a pure function of injected inputs (ADR-032, ADR-023), D2. Absolute-only and empty override values (settles Q9; ADR-032), D4. Support gate in `doctor()` (ADR-023), D5. Doctor registry semantics (ADR-023, ADR-032; settles the report shape), D6. Warnings: WSL2 paths and network filesystems (settles Q5; ADR-032), D7. Outbound-destination registry (settles Q10; ADR-035), Decisions

### Community 231 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability and contract fidelity, 2. Acceptance criteria 1-5 (proposal), 3. Validation and integration, Tasks

### Community 232 - "Tasks"
Cohesion: 0.40
Nodes (4): 1. Traceability, 2. Acceptance criteria 1-5 (proposal.md), 3. Validation and handover, Tasks

### Community 233 - "sandbox/index.ts"
Cohesion: 0.11
Nodes (23): createSandboxBackend(), bwrapArgv(), levels(), run(), wrapWithLimits(), defaultWhich(), handleFor(), LevelInfo (+15 more)

### Community 234 - "Product requirements (initial baseline)"
Cohesion: 0.50
Nodes (4): Explicit constraints, Open decisions, Personas and onboarding, Product requirements (initial baseline)

### Community 235 - "DevWeft"
Cohesion: 0.50
Nodes (4): DevWeft, Documentation, Planned capabilities, Vision

### Community 236 - "release.ts"
Cohesion: 0.06
Nodes (40): shim, Checks, Implementation, checkFile(), checkRepo(), importsOf(), packageName(), none (+32 more)

### Community 237 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+5 more)

### Community 238 - "Requirement: Worker start is adapter-owned and leased-only"
Cohesion: 0.15
Nodes (12): MODIFIED Requirements, Requirement: Environment is cleared to an allowlist plus selected-account variables, Requirement: Worker start is adapter-owned and leased-only, Scenario: Account variables present only for the selected account, Scenario: Agent CLI version outside the tested range, Scenario: agent-manager adapter is labelled and refused where L1 is required, Scenario: agent-manager worker environment is reported, Scenario: Leased task starts with the shared inputs (+4 more)

### Community 239 - "package.json"
Cohesion: 0.17
Nodes (11): engines, node, license, name, private, scripts, check, release:check (+3 more)

### Community 240 - "Requirement: Modules import each other only through their port file"
Cohesion: 0.20
Nodes (9): Purpose, repository-build Specification, Requirement: Modules import each other only through their port file, Requirement: Tests run on Node 24 with no installed packages, Requirements, Scenario: Deep import across modules is rejected, Scenario: Fresh clone runs the tests, Scenario: Port import is accepted (+1 more)

### Community 241 - "devweft/package.json"
Cohesion: 0.17
Nodes (11): bin, devweft, engines, node, exports, files, license, name (+3 more)

### Community 242 - "Requirement: Gateway is optional and behind its contract"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Gateway is optional and behind its contract, Requirement: Subscription access goes through native sign-in only, Scenario: Gateway disabled by default, Scenario: Gateway enabled with API-key providers, Scenario: Gateway present with subscription provider is ineligible for task routing, Scenario: Subscription account used via runner sign-in

### Community 243 - "Requirement: Modules import each other only through their port file"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Modules import each other only through their port file, Requirement: Tests run on Node 24 with no installed packages, Scenario: Deep import across modules is rejected, Scenario: Fresh clone runs the tests, Scenario: Port import is accepted, Scenario: Undeclared package import is rejected

### Community 244 - "Decisions"
Cohesion: 0.29
Nodes (7): D1. Redaction kind labels (settles archived open question 3), D2. One redactor, applied at the sink boundary (ADR-033, DW-023), D4. Rotation and retention from options (ADR-033, ADR-031), D5. Best-effort writes and failure reporting (settles archived open question 8), D6. Registered-secret source (settles archived open question 4), D7. Level filtering, Decisions

### Community 245 - ".explain"
Cohesion: 0.05
Nodes (46): D1. Resolution order and layering (ADR-031), Requirement: Config files and locations, Requirement: Precedence and one-invocation flags, Scenario: Absent project file is not an error, Scenario: Built-in default applies when no file sets a key, Scenario: Flag applies to one invocation only, Scenario: Project file loads as the project layer, Scenario: Project file overrides the user file (+38 more)

### Community 246 - "ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation"
Cohesion: 0.40
Nodes (5): ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation, Consequences, Decision, Reversal, Verified facts (2026-12-09)

### Community 247 - "Requirement: MCP task tools"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: MCP task tools, Scenario: checkpoint during work saves a row and keeps running, Scenario: task_complete with valid token

### Community 248 - "ensureRoots"
Cohesion: 0.22
Nodes (9): D3. Folder creation: 0700 on POSIX; Windows ACL deferred (settles Q6; ADR-032), Goals / Non-Goals, 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-03a Platform module, Risks / Trade-offs (+1 more)

### Community 249 - "roots.ts"
Cohesion: 0.48
Nodes (6): envValue(), nonEmpty(), resolvePaths(), SUBDIRS, ADR-0032, underHome()

### Community 250 - "2026-12-09-integration-first-alignment/design.md"
Cohesion: 0.50
Nodes (3): Context, Decisions, Open questions

### Community 251 - "ADDED Requirements"
Cohesion: 0.08
Nodes (25): ADDED Requirements, MODIFIED Requirements, Requirement: Expired leases are readable from the store, Requirement: Forward-only numbered migrations, Requirement: Hashed UI sessions in the store, Requirement: Persisted task attempt counter, Requirement: Reviews rows are written and read by the store, Requirement: Schema tables and project_id (+17 more)

### Community 252 - "2026-12-09-m1-01-repository-scaffold/proposal.md"
Cohesion: 0.50
Nodes (3): Impact, What Changes, Why

### Community 253 - "ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development"
Cohesion: 0.33
Nodes (6): ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development, Alternatives, Consequences, Context, Decision, Reversal

### Community 257 - "client.ts"
Cohesion: 0.10
Nodes (25): ADMISSION_CODES, ApiResponse, ClientConfig, ClientOutcome, EnvelopeError, envelopeMessage(), EXIT_NOT_ADMITTED, EXIT_UNREACHABLE (+17 more)

### Community 258 - "Store"
Cohesion: 0.13
Nodes (4): Store, InsertReviewInput, StoredAttempt, StoredReview

### Community 259 - "Requirements"
Cohesion: 0.08
Nodes (24): controller Specification, Purpose, Requirement: Controller transition chokepoint, Requirement: Fenced worker calls, Requirement: Persisted attempt accounting, Requirement: Review queue recording and human approval gate, Requirement: Task contract validation and draft creation, Requirements (+16 more)

### Community 260 - "createController"
Cohesion: 0.11
Nodes (30): Shared contracts (owned here), 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-06 Controller — task state machine and scheduler, branchFor(), createController() (+22 more)

### Community 261 - "models/index.ts"
Cohesion: 0.06
Nodes (31): Contract implemented, mergeOverlayCandidates(), removeOwnedDiscoveryFiles(), MAIN, REPO_ROOT, ADR-0017, ADR-0021, ADR-0028 (+23 more)

### Community 262 - "log/index.ts"
Cohesion: 0.11
Nodes (12): collectLines(), ADR-0029, ADR-0033, FailureReport, LEVEL_ORDER, LogFields, LogFileSystem, LoggerOptions (+4 more)

### Community 263 - "logs.ts"
Cohesion: 0.14
Nodes (22): AboutOptions, defaultNoticesDir(), LicenceEntry, noticesPathFor(), parseNoticesEntries(), runAbout(), ADR-0028, EXIT_FAILURE (+14 more)

### Community 264 - "Controller"
Cohesion: 0.15
Nodes (4): ServeHandler, Controller, World, TaskRow

### Community 265 - "Decisions"
Cohesion: 0.17
Nodes (10): D10. Work continues without an architect, D1. One transition chokepoint; illegal edges refused with an event, no write, D2. Fenced worker calls fence first, then transition, D3. Task contract validation and completion (settles archived Q2 slug detail), D5. Eligibility ctx, actors and caps, D6. Review queue recording — store-port gap, D7. Attempt accounting — store-port gap, D8. Dependency satisfaction and `task_deps` reads — store-port gap (+2 more)

### Community 266 - "api.test.ts"
Cohesion: 0.16
Nodes (6): Resp, SseResult, withServer(), createRedactor(), SHAPES, ADR-0033

### Community 267 - ".log"
Cohesion: 0.18
Nodes (14): Context, Design, Goals / Non-Goals, Open questions, Risks / Trade-offs, Shared contracts, Shared contracts, Shared contracts (+6 more)

### Community 268 - "config/index.ts"
Cohesion: 0.10
Nodes (44): D5. Widening approval binding (settles archived OQ1, config side), D8. Public port shape, 3. Writers, D8. `config` commands (M1-03b deferred), Open questions settled, ADR-0029, ConfigError, ConfigExplain (+36 more)

### Community 269 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.10
Nodes (19): ADDED Requirements, MODIFIED Requirements, Requirement: Persisted attempt accounting, Requirement: Review queue recording and human approval gate, Requirement: Scheduler tick leasing and expiry, Scenario: Agent or architect cannot approve-merge, Scenario: Attempt advances on lease acquisition, Scenario: Eligible candidate is leased (+11 more)

### Community 270 - "ADDED Requirements"
Cohesion: 0.10
Nodes (19): ADDED Requirements, Requirement: Controller transition chokepoint, Requirement: Fenced worker calls, Requirement: Review queue recording and human approval gate, Requirement: Task contract validation and draft creation, Scenario: Agent or architect cannot approve-merge, Scenario: Architect plans a task in draft state, Scenario: Checkpoint during work keeps running (+11 more)

### Community 271 - "Requirement: Doctor command reports paths, warnings and checks"
Cohesion: 0.10
Nodes (19): MODIFIED Requirements, Requirement: Doctor command reports paths, warnings and checks, Requirement: Single-folder override and absolute-only XDG, Scenario: A throwing check is reported as failed, Scenario: DEVWEFT_HOME places all four roots under one folder, Scenario: Doctor does not modify settings, Scenario: Doctor prints the resolved paths, Scenario: Doctor report carries paths, warnings, checks and destinations (+11 more)

### Community 272 - "api/index.ts"
Cohesion: 0.21
Nodes (15): admit(), covers(), sessionCookieId(), admitWith(), tokenEqual(), ADR-0018, ADR-0018, AdmitHeaders (+7 more)

### Community 273 - "Design: M1-07 Loopback API module"
Cohesion: 0.08
Nodes (23): Context, D1. One admission gate before every route (ADR-018), D3. UI sessions hashed in the store (ADR-018), D4. Routes (task-lifecycle + client-api table), D5. SSE: durable id resume, flushed headers, redacted payloads (ADR-017, ADR-018, ADR-033), D6. Error envelope everywhere (ADR-018), D7. Loopback-only bind (ADR-018, ADR-027 local mode), Decisions (+15 more)

### Community 274 - "Design: M1-04 Store module"
Cohesion: 0.09
Nodes (23): Architect review note, Context, D1. WAL single writer, secure file, explicit transactions (ADR-017), D2. Forward-only numbered migrations in `schema_version` (task body; ADR-017), D3. Schema from the archived design outline (ADR-017), D4. Leases: CAS acquire, monotonic tokens, one live lease per task (ADR-017, ADR-018), D5. Fenced guard (`assertFenced`) and stale-writer refusal (controller-recovery), D6. Events: append-only, never reused, no retention in M1 (settles archived Q1) (+15 more)

### Community 275 - "Requirement: Leases with fencing tokens"
Cohesion: 0.12
Nodes (16): MODIFIED Requirements, Requirement: Checkpoints, Requirement: Leases with fencing tokens, Requirement: Store schema, Scenario: Acquire while leased is refused, Scenario: Checkpoint during work keeps running, Scenario: Checkpoint with a stale token is refused, Scenario: Events ids are append-only and never reused (+8 more)

### Community 276 - "Requirement: Worker start is adapter-owned and leased-only"
Cohesion: 0.13
Nodes (16): Requirement: Worker start is adapter-owned and leased-only, Scenario: Agent CLI version outside the tested range, Scenario: agent-manager adapter is labelled and refused where L1 is required, Scenario: Leased task starts with the shared inputs, Scenario: No lease, no worker, Scenario: Process adapter refuses an out-of-range agent CLI before starting, Scenario: Start with a stale fencing token starts nothing, Scenario: Version is exact-pinned behind the port (+8 more)

### Community 277 - "Requirement: Spend policy gates price classes; unknown under budget needs approval"
Cohesion: 0.33
Nodes (6): Requirement: Spend policy gates price classes; unknown under budget needs approval, Scenario: Paid model excluded under free-only, Scenario: Paid model under budget gets no spend reason, Scenario: Unknown-price model allowed under budget with approval, Scenario: Unknown-price model excluded under budget without approval, Scenario: Unknown-price model excluded under free-only

### Community 278 - "ADDED Requirements"
Cohesion: 0.12
Nodes (15): ADDED Requirements, Requirement: L0 runs on Linux with cleared env, group kill and reported limits, Requirement: L1 runs on Linux confined by bubblewrap, Requirement: Level detection is probed with reasons, never a false L1, Requirement: Unsupported platforms report every level unavailable in this task, Scenario: Blocked user namespaces are reported with their reason, Scenario: L0 environment is cleared to the spec map, Scenario: L1 sandbox dies with its parent (+7 more)

### Community 279 - "ApiError"
Cohesion: 0.29
Nodes (7): D2. Token file: create-if-absent, 0600, constant-time compare (ADR-018), address(), isPosix(), readTokenFile(), requireBearerToken(), ADR-0018, ApiError

### Community 280 - "2026-12-09-m1-13-release-gate/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Out of scope, Traceability, What changes, Why

### Community 281 - "Decisions"
Cohesion: 0.15
Nodes (12): Architect review corrections (2026-12-09), Context, Decisions, Design: M1-05 SandboxBackend on Linux, Goals / Non-Goals, Isolation levels on Linux, Level detection (`levels()`), Open questions settled by this change (+4 more)

### Community 282 - "Decisions"
Cohesion: 0.15
Nodes (12): Architect review (2026-12-09), D10. Tests-first with a fake CLI, D3. Environment construction, D4. Sandbox spec, D5. Exit-reason mapping and the MCP side-effect split, D6. Processes only through `SandboxBackend`, D7. Per-checkout `opencode.json` and the MCP subprocess, D8. MCP protocol (hand-written, stdio JSON-RPC) (+4 more)

### Community 283 - "config.ts"
Cohesion: 0.33
Nodes (11): configErrorExit(), formatValue(), isForbiddenKey(), loadForRead(), projectFile(), projectRoot(), runConfigCommand(), specForKey() (+3 more)

### Community 284 - "openspec-explore/SKILL.md"
Cohesion: 0.17
Nodes (11): Check for context, Ending Discovery, Guardrails, Handling Different Entry Points, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+3 more)

### Community 285 - "Requirement: One redactor runs before every sink"
Cohesion: 0.17
Nodes (11): logging Specification, MODIFIED Requirements, Requirement: A logging failure never stops a task, Requirement: One redactor runs before every sink, Scenario: Clean text passes through unchanged, Scenario: Failure is reported once in doctor, Scenario: Redaction applies to client streams, Scenario: Redaction applies to evidence (+3 more)

### Community 286 - "createLogger"
Cohesion: 0.43
Nodes (8): 1. Redactor (one redactor before every sink), createLogger(), appendLine(), deleteAged(), maybeRotate(), noteFailure(), redactValue(), rotatedPath()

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
Cohesion: 0.18
Nodes (10): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+2 more)

### Community 291 - "Decisions"
Cohesion: 0.10
Nodes (17): 2. JSON-lines writer and files, 3. Rotation and retention, 4. Best-effort writes, 5. Validation, Tasks, Context and consumers, D1. Entry and command surface, D2. Client discovery, token, version check (ADR-018) (+9 more)

### Community 292 - "Requirement: Logs command reads local logs"
Cohesion: 0.17
Nodes (11): MODIFIED Requirements, Requirement: Logs command reads local logs, Requirement: Support bundle is on request, listed first and redacted, Scenario: Bundle content is redacted, Scenario: Bundle lists contents before writing, Scenario: Follow streams new lines, Scenario: Logs without flags prints the controller log, Scenario: Missing task log is a clear error (+3 more)

### Community 293 - "2026-12-09-m1-11-cli/tasks.md"
Cohesion: 0.33
Nodes (5): 1. Tests first, 2. Implementation, 3. Verification, Out of scope (later tasks), CliResult

### Community 294 - "2026-12-10-m1-14-reviewed-overlay/proposal.md"
Cohesion: 0.33
Nodes (5): Capabilities, Out of scope, Traceability, What changes, Why

### Community 295 - "Proposal"
Cohesion: 0.11
Nodes (16): Acceptance criteria, Capabilities, Impact, Modified Capabilities, New Capabilities, Out of scope, Owner approval required, Proposal (+8 more)

### Community 296 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.18
Nodes (10): MODIFIED Requirements, Requirement: All processes start only through SandboxBackend, Requirement: Checkout cloning never exposes main, Scenario: Checkout git calls are host operations, Scenario: Clone commit leaves main untouched, Scenario: Direct spawn outside the backend is refused by the design, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts (+2 more)

### Community 297 - "Requirement: Exit reasons map to task-lifecycle events"
Cohesion: 0.18
Nodes (11): Requirement: Exit reasons map to task-lifecycle events, Scenario: Checkpointed stop exits cleanly, Scenario: Clean task_complete exit queues review, Scenario: Killed by operator stop is worker loss, Scenario: Killed exits carry the stop reason, Scenario: Killed on controller shutdown reconciles on restart, Scenario: Killed on lease expiry is worker loss, Scenario: Killed with limit-pause stop reason frees the lease without consuming a retry (+3 more)

### Community 299 - "Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed"
Cohesion: 0.33
Nodes (6): Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed, Scenario: Entry without review evidence is refused, Scenario: Gateway route needs M2 route evidence, Scenario: Missing cost stays unknown, Scenario: Owner-only reviewed entry makes an allowed runner eligible, Scenario: World-readable file is refused

### Community 300 - "Proposal"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval required, Proposal, Traceability, What Changes (+1 more)

### Community 301 - "Requirement: M1 key inventory, defaults and widening-hash approval binding"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Purpose, Requirement: M1 key inventory, defaults and widening-hash approval binding, Scenario: Approval bound to the widening hash takes effect, Scenario: Approval does not transfer to another project, Scenario: Changed widening values lose the approval, Scenario: Every trust setting declares a wider direction, Scenario: Unknown schema identifier is rejected (+1 more)

### Community 302 - "Proposal: Logging module (M1-03c)"
Cohesion: 0.20
Nodes (9): Capabilities, Impact, Modified Capabilities, Out of scope, Owner approval required, Proposal: Logging module (M1-03c), Traceability, What Changes (+1 more)

### Community 303 - "Design: M1-04b Store writers for reviews, attempts, UI sessions, expired leases"
Cohesion: 0.11
Nodes (16): Context, D1. Migration 2 adds only `ui_sessions`; reviews needs no schema change (ADR-017), D2. Review queue: one row per completion, verdict stamped on the same row (DW-009), D3. Attempts: persisted counter advanced on lease acquisition only (DW-010), D4. Expired leases: a store read, expiry judged by the store clock (ADR-017), D5. Checkpointed release reads task status, not memory (M1-06 D6 note), D7. No other port changes (ADR-017, ADR-023), Decisions (+8 more)

### Community 304 - "Design: Per-task checkout with `git clone --shared` (M1-09)"
Cohesion: 0.20
Nodes (9): Contract implemented, Deferred to later tasks (named in the delta spec, not implemented here), Design: Per-task checkout with `git clone --shared` (M1-09), How `remove` works, Inputs and authority, Open questions from the archived designs, and how this change settles them, Platform differences, References (+1 more)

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

### Community 309 - "Requirement: Spend policy gates price classes; unknown under budget needs approval"
Cohesion: 0.33
Nodes (6): Requirement: Spend policy gates price classes; unknown under budget needs approval, Scenario: Paid model excluded under free-only, Scenario: Paid model under budget gets no spend reason, Scenario: Unknown-price model allowed under budget with approval, Scenario: Unknown-price model excluded under budget without approval, Scenario: Unknown-price model excluded under free-only

### Community 310 - "Requirement: All processes start only through SandboxBackend"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: All processes start only through SandboxBackend, Scenario: Direct spawn outside the backend is refused by the design, Scenario: Worker start goes through the backend

### Community 311 - "Requirement: Account state gates eligibility"
Cohesion: 0.40
Nodes (5): Requirement: Account state gates eligibility, Scenario: Absent account produces no account reason, Scenario: Expired pause is eligible, Scenario: Limit-paused account is excluded, Scenario: Signed-out account is excluded

### Community 312 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.22
Nodes (9): Requirement: Scheduler tick leasing and expiry, Scenario: Eligible candidate is leased, Scenario: Global cap reached in another project, Scenario: Leased expiry before start returns to ready, Scenario: No eligible candidate leaves the task ready with reasons recorded, Scenario: Per-project cap limits only its project, Scenario: Restarted controller sweeps expired leases from the store, Scenario: Retryable to failed when retries are exhausted (+1 more)

### Community 313 - "Requirement: Capability fits the role"
Cohesion: 0.40
Nodes (5): Requirement: Capability fits the role, Scenario: Architect without tool calls is allowed, Scenario: Missing reasoning when required, Scenario: Small context is excluded, Scenario: Worker needs tool calls

### Community 314 - "Requirement: Scheduler tick leasing and expiry"
Cohesion: 0.25
Nodes (8): Requirement: Scheduler tick leasing and expiry, Scenario: Eligible candidate is leased, Scenario: Global cap reached in another project, Scenario: Leased expiry before start returns to ready, Scenario: No eligible candidate leaves the task ready with reasons recorded, Scenario: Per-project cap limits only its project, Scenario: Retryable to failed when retries are exhausted, Scenario: Running expiry becomes retryable

### Community 315 - "Requirement: Config commands validate before writing"
Cohesion: 0.25
Nodes (7): MODIFIED Requirements, Requirement: Config commands validate before writing, Scenario: Explain reports value, source and widening, Scenario: Invalid set is refused and the file is unchanged, Scenario: Setting a valid user value, Scenario: Setting with --project targets the project file, Scenario: Unset falls back to the next layer

### Community 316 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Controller owns worker task-tool mutations, Requirement: Serve supervises the process adapter, Scenario: Authorized worker checkpoint stays behind the controller, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches, Scenario: Tool authority cannot be reused by a later attempt

### Community 317 - "Requirement: Training on prompts requires per-project consent, asked once at setup"
Cohesion: 0.40
Nodes (5): Requirement: Training on prompts requires per-project consent, asked once at setup, Scenario: Consent given makes the model eligible, Scenario: Consent is asked once at project setup, Scenario: Free tier without statement needs consent, Scenario: Overlay-stated training on an api-key provider needs consent

### Community 318 - "Decisions"
Cohesion: 0.15
Nodes (12): D1. Published schema identifier (settles archived OQ11), D2. Hand-written validator over a declared key inventory (ADR-031), D3. Trust-setting inventory and wider directions (settles archived OQ2), D4. Resolution and the tighten-only rule (ADR-031), D6. Presets do not expand in v1, D7. Validate-before-write writers (ADR-031), Decisions, Design: Configuration module (M1-03b) (+4 more)

### Community 319 - "Requirement: Stale-writer refusal"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Stale-writer refusal, Scenario: Current token passes the guard, Scenario: Refusal is counted, Scenario: Stale token write refusal, Spec Delta

### Community 320 - "Requirement: Store schema"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Store schema, Scenario: Events ids are append-only and never reused, Scenario: Every row carries project_id, Scenario: Insert without project_id is refused, Scenario: Migrations are forward-only and recorded

### Community 321 - "ApiServer"
Cohesion: 0.29
Nodes (3): Deferred to later tasks (scenarios not covered here), D10. `ui`, ApiServer

### Community 322 - "Requirement: Catalogue CLI and API are read-only and report catalogue failure states"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Catalogue CLI and API are read-only and report catalogue failure states, Scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists, Scenario: CLI shows catalogue providers, Scenario: Refresh failure keeps serving the previous snapshot, Spec Delta

### Community 323 - "Design: Pure `eligible()` and recovery-candidate filter (M1-08)"
Cohesion: 0.29
Nodes (6): Deferred to later tasks (named in the delta spec, not implemented here), Design: Pure `eligible()` and recovery-candidate filter (M1-08), Inputs and authority, Open questions from the archived design, and how this change settles them, References, Two ambiguities in the archived design, settled here

### Community 324 - "Requirement: Training on prompts requires per-project consent, asked once at setup"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Training on prompts requires per-project consent, asked once at setup, Scenario: Consent given makes the model eligible, Scenario: Consent is asked once at project setup, Scenario: Free tier without statement needs consent, Scenario: Overlay-stated training on an api-key provider needs consent

### Community 325 - "Requirement: Task CLI commands"
Cohesion: 0.29
Nodes (6): MODIFIED Requirements, Requirement: Task CLI commands, Scenario: Agent or architect cannot approve-merge, Scenario: Checkout command renders branch and path as data, Scenario: Human approves a protected-branch merge, Scenario: Task list shows per-project status

### Community 326 - "2026-12-09-m1-12-restart-reconciliation/proposal.md"
Cohesion: 0.29
Nodes (6): Approval, Capabilities, Out of scope, Traceability, What changes, Why

### Community 327 - "Requirement: Environment is cleared to an allowlist plus selected-account variables"
Cohesion: 0.40
Nodes (5): Requirement: Environment is cleared to an allowlist plus selected-account variables, Scenario: Account variables present only for the selected account, Scenario: agent-manager worker environment is reported, Scenario: Stale account variables are not carried across tasks, Scenario: Unlisted variable is absent

### Community 328 - "Requirement: MCP task tools are DevWeft-hosted and fencing-checked"
Cohesion: 0.40
Nodes (5): Requirement: MCP task tools are DevWeft-hosted and fencing-checked, Scenario: checkpoint during work keeps the task running, Scenario: Process adapter registers the MCP server in the task checkout, Scenario: Stale fencing token MCP call is refused, Scenario: task_complete passes with the current token

### Community 329 - "Tasks: M1-04 Store module"
Cohesion: 0.33
Nodes (5): 1. OpenSpec change, 2. Tests first (RED, `node:test`), 3. Implement (GREEN), 4. Checks, Tasks: M1-04 Store module

### Community 330 - "Requirement: UI session bootstrap"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: UI session bootstrap, Scenario: One-time token exchanged for cookie, Scenario: Reused one-time token refused, Scenario: UI session survives controller restart

### Community 331 - "Requirement: Sandbox-unavailable releases the lease and offers L0"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Sandbox-unavailable releases the lease and offers L0, Scenario: Sandbox unavailable releases the lease and offers L0, Scenario: Unavailable level handle carries the reason and no process, worker-execution Specification

### Community 332 - "Requirement: Checkout cloning never exposes main"
Cohesion: 0.40
Nodes (5): Requirement: Checkout cloning never exposes main, Scenario: Clone commit leaves main untouched, Scenario: Git is invoked without a shell, Scenario: L1 worker cannot write the main repository through the clone mounts, Scenario: Main refs and tree are never mounted

### Community 333 - "Requirement: Loopback HTTP/JSON and SSE task endpoints"
Cohesion: 0.33
Nodes (5): MODIFIED Requirements, Requirement: Loopback HTTP/JSON and SSE task endpoints, Scenario: SSE resume replays only missing events, Scenario: Task status via GET, Spec Delta

### Community 334 - "2026-12-09-m1-11-cli/proposal.md"
Cohesion: 0.33
Nodes (5): Impact, Out of scope, Owner approval required, What Changes, Why

### Community 335 - "2026-12-09-m1-12-restart-reconciliation/design.md"
Cohesion: 0.33
Nodes (5): Architect decisions (lease holder, 2026-12-09), Constraints, Startup and dispatch, Verification, Worker IPC

### Community 336 - "Requirement: L1 confines the whole worker process where available"
Cohesion: 0.40
Nodes (5): Requirement: L1 confines the whole worker process where available, Scenario: L1 Linux worker is confined, Scenario: L1 macOS worker is confined, Scenario: L1 sandbox dies with its parent, Scenario: L1 worker reaches the network

### Community 338 - "Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry"
Cohesion: 0.50
Nodes (4): Requirement: Only authorised access classes are eligible; approval before verification is a reviewed local overlay entry, Scenario: Human-reviewed local overlay entry approves a model before upstream verification, Scenario: Provider without overlay entry is unverified, Scenario: Web-session access is never authorised

### Community 339 - "2026-12-09-m1-08-eligible/proposal.md"
Cohesion: 0.25
Nodes (7): Impact, Out of scope, Owner approval required, What Changes, Why, has(), reasons()

### Community 340 - "Requirement: Loopback-only versioned contract"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: Loopback-only versioned contract, Scenario: Major mismatch refused, Scenario: Version match connects

### Community 341 - "Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free"
Cohesion: 0.50
Nodes (4): Requirement: Price class is free, paid or unknown — missing or partial price is unknown, never free, Scenario: Local model with no price data is free, Scenario: Missing price classifies as unknown, not free, Scenario: Partial price classifies as unknown

### Community 342 - "2026-12-09-m1-10-process-backend/tasks.md"
Cohesion: 0.50
Nodes (3): 1. Tests first, 3. Verification, Out of scope (later tasks)

### Community 343 - "Requirement: Project allow and deny lists filter eligibility, deny wins"
Cohesion: 0.50
Nodes (4): Requirement: Project allow and deny lists filter eligibility, deny wins, Scenario: Allow list restricts, Scenario: Deny list excludes, Scenario: Key in both allow and deny gives denied

### Community 344 - "Requirement: Recovery candidates are eligible models on a different provider"
Cohesion: 0.50
Nodes (4): Requirement: Recovery candidates are eligible models on a different provider, Scenario: No recovery candidates when all are ineligible or same provider, Scenario: Recovery allows another provider, Scenario: Recovery skips same-provider other account

### Community 345 - "Requirement: Stop and crash kill the whole process tree"
Cohesion: 0.50
Nodes (4): Requirement: Stop and crash kill the whole process tree, Scenario: Crash keeps checkout and checkpoints, Scenario: Stop is idempotent, Scenario: Stop kills children and grandchildren

### Community 346 - "Requirement: Worker output goes to the per-attempt log through the redactor"
Cohesion: 0.50
Nodes (4): Requirement: Worker output goes to the per-attempt log through the redactor, Scenario: Log write failure does not kill the task, Scenario: Output lines are captured per attempt, Scenario: Secret-shaped output is redacted before it leaves

### Community 348 - "Requirement: Sandbox-unavailable releases the lease and offers L0"
Cohesion: 0.50
Nodes (4): Requirement: Sandbox-unavailable releases the lease and offers L0, Scenario: Process adapter surfaces sandbox-unavailable without starting a process, Scenario: Sandbox unavailable releases the lease and offers L0, Scenario: Unavailable level handle carries the reason and no process

### Community 349 - "Requirement: Task contract"
Cohesion: 0.67
Nodes (3): Requirement: Task contract, Scenario: Architect plans a task in draft state, Scenario: Incomplete draft stays out of the scheduler

### Community 357 - "Requirement: The process adapter owns per-attempt logs and never kills work"
Cohesion: 0.50
Nodes (4): Requirement: The process adapter owns per-attempt logs and never kills work, Scenario: Attempt number comes from the lease count, Scenario: Ordinary account variables are never registered as secrets, Scenario: Secret account variable values are redacted from output

### Community 358 - "Requirement: All processes start only through SandboxBackend"
Cohesion: 0.50
Nodes (4): Requirement: All processes start only through SandboxBackend, Scenario: Checkout git calls are host operations, Scenario: Direct spawn outside the backend is refused by the design, Scenario: Worker start goes through the backend

### Community 359 - "Requirement: doctor reports available levels with reasons"
Cohesion: 0.50
Nodes (4): Requirement: doctor reports available levels with reasons, Scenario: doctor lists levels and reasons, Scenario: doctor reports the tier and level reached, Scenario: Unsupported platform is refused by doctor

### Community 360 - "Requirement: L0 is always available with clone, allowlist, group kill and limits"
Cohesion: 0.50
Nodes (4): Requirement: L0 is always available with clone, allowlist, group kill and limits, Scenario: L0 components present on Linux and macOS, Scenario: L0 components present on Windows, Scenario: Resource limits bound a runaway worker (Linux)

### Community 361 - "Requirement: L0 runs on Linux with cleared env, group kill and reported limits"
Cohesion: 0.50
Nodes (4): Requirement: L0 runs on Linux with cleared env, group kill and reported limits, Scenario: L0 environment is cleared to the spec map, Scenario: Stop kills children and grandchildren at L0, Scenario: Unenforced limits are reported, never silent

### Community 362 - "Requirement: L2 sealed runs are offline and read-only"
Cohesion: 0.50
Nodes (4): Requirement: L2 sealed runs are offline and read-only, Scenario: L2 is the default for quarantined skills, Scenario: L2 network is blocked, Scenario: L2 workspace cannot be written

### Community 363 - "Requirement: Level detection is probed with reasons, never a false L1"
Cohesion: 0.50
Nodes (4): Requirement: Level detection is probed with reasons, never a false L1, Scenario: Blocked user namespaces are reported with their reason, Scenario: Missing bwrap is reported with its reason, Scenario: Unavailable level starts no process

### Community 364 - "Requirement: Unavailable L1 is reported, L0 offered under its label, never silent"
Cohesion: 0.50
Nodes (4): Requirement: Unavailable L1 is reported, L0 offered under its label, never silent, Scenario: Fallback never happens without the label, Scenario: Missing bwrap is reported, not hidden, Scenario: No worker runs under a false L1 label

### Community 365 - "Requirement: Windows offers L0 only, labelled reduced isolation"
Cohesion: 0.50
Nodes (4): Requirement: Windows offers L0 only, labelled reduced isolation, Scenario: Native Windows reports reduced isolation, Scenario: Unsupported Windows version is refused, Scenario: WSL2 opt-in restores L1

### Community 367 - "Requirement: Controller owns worker task-tool mutations"
Cohesion: 0.67
Nodes (3): Requirement: Controller owns worker task-tool mutations, Scenario: Authorized worker checkpoint stays behind the controller, Scenario: Tool authority cannot be reused by a later attempt

### Community 368 - "Requirement: Serve supervises the process adapter"
Cohesion: 0.67
Nodes (3): Requirement: Serve supervises the process adapter, Scenario: Eligible process backend run reaches independent review, Scenario: Ineligible candidate never launches

## Knowledge Gaps
- **96 isolated node(s):** `ADR-0026`, `ADR-0010`, `ADR-0025`, `ADR-0014`, `ADR-0027` (+91 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 3507 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `eligible()` connect `eligible` to `ADDED Requirements`, `createController`, `models/index.ts`, `.log`, `Requirement: Scheduler tick leasing and expiry`, `Design: M1-04 Store module`, `Design: Provider catalogue, model eligibility and accounts`, `Technical architecture (Point 2)`, `ADDED Requirements`, `Requirements`, `Proposal: task-lifecycle-controller`, `Requirements`, `ADDED Requirements`, `Proposal`, `2026-12-10-m1-14-reviewed-overlay/proposal.md`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `ADDED Requirements`, `Requirements`, `Proposal: Provider catalogue, model eligibility and accounts`, `Requirements`, `Design: M1-06 Controller — task state machine and scheduler`, `Requirement: Scheduler tick leasing and expiry`, `Requirement: Scheduler tick leasing and expiry`, `Requirements`, `DevWeft — project status`, `Design: Pure `eligible()` and recovery-candidate filter (M1-08)`, `Requirement: Interruption and recovery transitions`, `Requirement: Reviewed local overlay file is user-level, owner-only and fail-closed`, `Decisions`, `Proposal`, `controller/index.ts`, `Proposal`, `store/index.ts`, `Design`, `2026-12-09-m1-08-eligible/proposal.md`, `Proposal`, `Decisions`, `Design`, `ExecutionBackend`, `execution.test.ts`, `Tasks`, `.explain`?**
  _High betweenness centrality (0.164) - this node is a cross-community bridge._
- **Are the 103 inferred relationships involving `eligible()` (e.g. with `2. Modules and ports` and `M1 tasks`) actually correct?**
  _`eligible()` has 103 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADR-0026`, `ADR-0010`, `ADR-0025` to the rest of the system?**
  _96 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `harness.py` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Why does `SandboxBackend` connect `SandboxBackend` to `Proposal`, `.log`, `Change: M1-05 SandboxBackend on Linux`, `Design: M1-04 Store module`, `Technical architecture (Point 2)`, `Requirement: Worker start is adapter-owned and leased-only`, `Decisions`, `Decisions`, `DevWeft — session handover`, `Requirement: Checkout cloning never exposes main`, `Requirement: All processes start only through SandboxBackend`, `Master technology register`, `Decisions`, `Requirement: Sandbox-unavailable releases the lease and offers L0`, `Requirement: Exit reasons map to task-lifecycle events`, `controller/index.ts`, `serve.ts`, `Decisions`, `ExecutionBackend`, `Requirement: Sandbox-unavailable releases the lease and offers L0`, `execution.test.ts`, `Requirement: All processes start only through SandboxBackend`, `sandbox/index.ts`, `Requirement: Worker start is adapter-owned and leased-only`, `worker-sandbox Specification`, `ADDED Requirements`, `Decisions`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Are the 39 inferred relationships involving `SandboxBackend` (e.g. with `Agent Manager versus Ordewell for execution` and `2. Modules and ports`) actually correct?**
  _`SandboxBackend` has 39 INFERRED edges - model-reasoned connections that need verification._
- **Should `tui.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06090808416389812 - nodes in this community are weakly interconnected._