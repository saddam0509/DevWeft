# Foundation candidates — selected source review

Date: 2026-12-07. Review level: repository metadata/tree inspection and selected implementation files, package manifests and documentation. This is **not** full audit, runtime testing, security validation, or final selection. Links below point to upstream main/master; inspected tree identifiers are recorded for provenance (not commit IDs). Pin actual commit/tag and recheck file versions before reuse. Prior findings are sufficient to avoid repeating broad discovery.

## Strongest candidates

### Claw Orchestrator — execution candidate

[Repository](https://github.com/Enderfga/claw-orchestrator); MIT (repository metadata); TypeScript; package version inspected 8.5.0; Node >=22. Inspected tree `155da20004da883dd7c461386197491ee32757cc`.

| Implementation | Observed evidence |
|---|---|
| [src/failover.ts](https://github.com/Enderfga/claw-orchestrator/blob/main/src/failover.ts) | FallbackTarget supports engine, model, effort and ACP/custom/A2A options; failover records from/to/reason/reset |
| [src/engine-spawn.ts](https://github.com/Enderfga/claw-orchestrator/blob/main/src/engine-spawn.ts) | Native engine launching, Windows shim handling and argument safety |
| [src/session-manager.ts](https://github.com/Enderfga/claw-orchestrator/blob/main/src/session-manager.ts) | Session management and disk persistence; separate session manager abstraction |
| [src/autoloop/dispatcher.ts](https://github.com/Enderfga/claw-orchestrator/blob/main/src/autoloop/dispatcher.ts) | Different engines per planner/coder/reviewer role, bounded transcript replay and verification integration |
| [src/autoloop/runner.ts](https://github.com/Enderfga/claw-orchestrator/blob/main/src/autoloop/runner.ts) | Workflow state and pause/resume behaviour; runner contains deterministic control |
| [package.json](https://github.com/Enderfga/claw-orchestrator/blob/main/package.json) | CLI/MCP/ACP entrypoints and published package boundary |

Assessment: strong native execution/engine adapter candidate. Need to verify actual exported SDK interfaces, account/model identity, process/session isolation, limits of failover, ownership and restart semantics, ability to invoke one task without a competing workflow scheduler, native Cursor support, and OS support. No guarantee of independent multi-project backlog or automatic architect restoration.

### Ordewell — application/task foundation candidate

[Repository](https://github.com/ordewell/ordewell); Apache-2.0; TypeScript; package version inspected 0.15.10; tree `2f61d79e4cd783986e3001491532b2a8fb5a2aa2`. Monorepo packages/core, cli, ui, web, desktop, vscode. README documents Windows, macOS and Linux desktop/CLI paths; not independently tested.

| Implementation | Observed evidence |
|---|---|
| [packages/cli/src/commands/task-assign.ts](https://github.com/ordewell/ordewell/blob/main/packages/cli/src/commands/task-assign.ts) | Task runner -> model -> effort -> mode assignment |
| [packages/core/src/services/taskSkills.ts](https://github.com/ordewell/ordewell/blob/main/packages/core/src/services/taskSkills.ts) | Planner-attached skills injected into task prompt; lookup global/workspace and worktree consideration |
| [packages/core/src/services/sessionLease.ts](https://github.com/ordewell/ordewell/blob/main/packages/core/src/services/sessionLease.ts) | Session host lease, heartbeat, stale holder/orphan runner detection |
| [packages/cli/src/commands/task-control.ts](https://github.com/ordewell/ordewell/blob/main/packages/cli/src/commands/task-control.ts) | Daemon task run, retry, force-start, cancellation commands |
| [package.json](https://github.com/ordewell/ordewell/blob/main/package.json) | Existing application package structure |
| [README.md](https://github.com/ordewell/ordewell/blob/main/README.md) | Parallel dependency-ready worktrees, evidence, manual pause/resume/move after usage limits |

Assessment: first candidate for substantial reusable application/task/skills/UI modules. Fully autonomous quota recovery, architecture-role takeover and architect-independent global scheduling unproven. Task-specific prompt injection is not the same as central skill synchronisation. Inspect core APIs, runner interfaces, state schema, task scheduler, web dependencies, ability to use external engine adapter without double orchestration, licence/NOTICE and versioning. Do not fork wholesale merely because it looks close.

### Gas Town — scheduler/recovery patterns

[Repository](https://github.com/gastownhall/gastown); MIT; Go; tree `94cc82289d2ead275a62e1db4ef1d4ada4a1f98e`.
- [internal/scheduler/capacity/dispatch.go](https://github.com/gastownhall/gastown/blob/main/internal/scheduler/capacity/dispatch.go): capacity-based dispatch with readiness, validation, execute and success/failure callbacks; cross-rig prefix guard.
- [internal/deacon/redispatch.go](https://github.com/gastownhall/gastown/blob/main/internal/deacon/redispatch.go): persistent retry state, cooldown, attempt caps and model escalation.
- [internal/cmd/scheduler.go](https://github.com/gastownhall/gastown/blob/main/internal/cmd/scheduler.go): pause/resume, scheduled work dispatch via daemon or manual.
- [go.mod](https://github.com/gastownhall/gastown/blob/main/go.mod): Beads and Dolt-related dependencies.

Assessment: reuse concepts/selectively adapt where worthwhile, not entire organisational role hierarchy or second scheduler. Cross-platform support and resource demands not verified.

### Agetor — quota/recovery/discovery reference

[Repository](https://github.com/alamops/agetor); MIT; TypeScript/Bun; package 1.2.4; tree `1714df1b77af1ef6104ad8d3d6ccb223d768ab51`.
- [src/bun/harness-failover.ts](https://github.com/alamops/agetor/blob/main/src/bun/harness-failover.ts): persisted intent, bounded retry and restart rearm, quota eligibility and swap reconciliation; hooks into orchestrator.
- [src/bun/orchestrator.ts](https://github.com/alamops/agetor/blob/main/src/bun/orchestrator.ts): tasks/runs, agent launch, quota and stall handling integration.
- [docs/architecture/harness-stacks.md](https://github.com/alamops/agetor/blob/main/docs/architecture/harness-stacks.md): detailed quota, cooldown and recovery semantics; README describes same-harness account stacks.
- [README.md](https://github.com/alamops/agetor/blob/main/README.md): native agents, model discovery, worktrees, pipelines, delegation and quota UI; ships Apple Silicon macOS only at inspection, Linux/Windows configured but not built/tested.

Assessment: valuable recovery/discovery/reference candidate. Do not assume same-harness account stack equals cross-provider task failover. Do not inherit macOS-specific credential/session transfer approaches or any policy-violating account rotation. Review independent reusable boundary.

## Other foundations

| Project | Evidence and intended treatment |
|---|---|
| [Agent Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) | Apache-2.0 metadata; tree 60235722936431282a6acea6599c3a8686be1501. Go backend includes [Antigravity adapter](https://github.com/OrchestratorInc/agent-orchestrator/blob/main/backend/internal/adapters/agent/agy/agy.go) for process launch, native session resume, hooks and platform-specific binary detection. Broad native adapter reference; assess scheduler and coupling if needed. |
| [OpenWorker](https://github.com/andrewyng/openworker) | MIT metadata; tree 83dc779b6e6f36316b4886a7ba460b687d5ae183. [Harness SDK](https://github.com/andrewyng/openworker/blob/main/harness/README.md) documents Rust engine, TS/Rust SDKs, durable sessions, cloud/local APIs, OpenShell tool isolation and explicitly evolving API; desktop Python engine is separate. Alternative runtime, not proven native CLI orchestration. |
| [Omnigent](https://github.com/omnigent-ai/omnigent) | Apache-2.0 metadata; tree a3a7b70ad5818d9a91e7fb31ed18d28a4f57295c. Repository tree includes scheduled task, session permission and usage migrations, worker infrastructure. Cross-harness portability reference; selected source path semantics not fully audited. |
| [Paperclip](https://github.com/paperclipai/paperclip) | MIT metadata; tree 888ee99de1b547ac60508d1969aedd6375b8ed3b. [run coordinator](https://github.com/paperclipai/paperclip/blob/master/packages/adapter-utils/src/acpx-engine/run-coordinator.ts) describes startup, turn, settlement and typed result ownership with rollback/resource release. Broad AI organisation and runtime reference; not primary foundation at this point. |

## Subsystem shortlist (proposed, not approved)

| Subsystem | Candidate strategy |
|---|---|
| Application/task | Ordewell selective modules; compare coupling |
| Native execution | Claw Orchestrator SDK or selective code; compare adapters from AO |
| Scheduler and durable recovery | Gas Town patterns, Agetor recovery, Unsnooze reference; one controller |
| Gateway | Compare Magpie, OmniRoute, Free Claude Code; separate native subscription/auth and API routing |
| Skill format/manager/security | Agent Skills standard, Vercel Skills, NVIDIA SkillSpector |
| Standards/workflows | Agent OS, OpenSpec, GSD Core, Superpowers; select task-specific |
| Knowledge | XERJ + Graphify candidate; TurboVec and WeKnora optional if justified |
| Efficiency | RTK, Ponytail, Caveman, agy-fast; Headroom evaluate |
| Local hardware/inference | LLMFit, LLMRun, ODS; optional Ollama, llama.cpp, LM Studio |
| Browser/testing | Lightpanda vs Chromium by capability, Playwright, Playwright CLI, Agent Browser |
| Research/design/education | Crawl4AI, OpenDesign, Unslop, Breakscale; optional media/animation/verification |
| Remote | Tailscale/Headscale/private access alternatives |

See [full technology register](../technology-register/REGISTER.md) for all 92 rows and licence notes. Owner approved Option C; see [ADR-013](../decisions/ADR-013-MODULAR-REUSE.md).

## Remaining evidence before foundation selection

Inspect only the missing boundaries: Ordewell's public/core task and runner contracts, persistence, scheduler ownership and UI packaging; Claw Orchestrator exported API for one task and engine capabilities, failover limits, account identity and state; determine whether adapter integration or a single extended component is simpler than extraction. Then compare gateways for legal authentication, official provider coverage, free tiers, quotas, no-spend, streaming/tool support, OS, dependency/licence boundaries. No need to rerun prior broad README or repository tree discovery. Use local/mock tests only when needed after design; one bounded real task after implementation, no deliberate quota exhaustion.

*The execution-boundary items above were resolved on 2026-12-08 (next section). Gateway comparison remains open.*

## Execution boundary evaluation (2026-12-08)

Sources: Ordewell `71e8bf062a3bf8332bc09d2af9acf4b9ae28f03b` (core v0.16.0, Apache-2.0); Claw Orchestrator `b8ffbb4f0dd5f48656932c807d276b96bb6cd429` (v8.6.0, MIT). Method: transitive runtime-import analysis of TypeScript sources (type-only imports excluded), targeted file/ADR reading, and one local test run. Outcome: [ADR-014](../decisions/ADR-014-EXECUTION-BOUNDARY.md), option B.

| Module | Runtime import closure | Loads orchestrator / planner / plan store / supervisor / createSession? |
|---|---|---|
| Ordewell `StructuredRunner` (all agents) | 257/556 files, ~57k lines | No |
| Ordewell Claude Code / OpenCode adapters | ~110 files, ~30k lines | No |
| Ordewell `OrdewellMcpServer` (task tools) | 58 files | No |
| Ordewell `GitWorktreeIsolation` / `SkillsService` / `AccountLimitMonitor` | 41 / 34 / 1 files | No |
| Ordewell `createSession` (full application) | 481 files | Yes |
| Claw `SessionManager` | 181/197 files, ~93k lines | Yes: own orchestrator, autoloop, swarm, council |
| Claw base session classes | ~81 files | Yes: `types.ts` imports the swarm engine at runtime |
| Claw `engine-spawn.ts` | 23 files | No |

Verified findings:
- Ordewell ships 18 runner manifests (Claude Code, Codex, Cursor agent, Antigravity CLI, OpenCode, Cline, Gemini, Goose, Copilot, Qwen, Kimi, Pi, DeepSeek, Grok and others) plus a generic ACP connector; accounts are separate sign-in folders run as runners of their own (Ordewell ADR-0082).
- Durable state: per-root append-only event log behind an `EventStore` port (SQLite noted as future), session leases, multi-workspace daemon, shared `SlotPool`.
- Usage limits: tasks pause until reset; moving work to another runner (`carryOver`) exists but is triggered by the user, planner or AI supervisor. The supervisor is the planner conversation (levels Off/Watch/Act); Ordewell ADR-0029 states the run never depends on it. Deterministic, architect-independent reassignment is a DevWeft responsibility.
- OS: Ordewell has a Windows support ADR and CI on Windows and Linux images; Claw CI is Ubuntu-only and its sessions persist to one JSON file under `~/.openclaw`.
- Maintenance: Ordewell created 2026-07-31, ~98% of commits by one maintainer, several releases per day. Claw created 2026-01-30, three regular contributors, daily releases.
- Ordewell's name and logos are trademarked (NOTICE); UI packages depend on `@ordewell/core` and its daemon contract, so UI reuse is not assumed.

Gate test (local, `npm ci --ignore-scripts` of `packages/core` only, no paid resources): Ordewell runner contract suites `StructuredRunner`, `StructuredSession.contract`, `runnerConnectors.contract`, `runnerProcess.contract`, `runnerCommandLine.contract` passed 547/547 (four of these five load no orchestrator/planner). [DevWeft standalone test](evidence/ordewell-standalone.test.ts) passed: a host-owned `OrdewellMcpServer` plus `StructuredRunner` with the Claude Code adapter and a scripted fake process; the agent-facing MCP config pointed to the host's loopback server, and a `task_complete` call over HTTP reached `session.onTaskComplete`. A deliberately wrong assertion failed, confirming the test is effective.

Not verified: real agent binaries, macOS and Windows at runtime, hidden global state in the runner layer (e.g. `sharedMcpServer` default), dynamic imports outside the static analysis.

## Provider gateway evaluation (2026-12-08)

Sources: Magpie `003ea565e1e3097cc60c3c581a3c295c1b640778`; OmniRoute `84e545b40cd684f188876840c4a3098bcb3e1b57` (canonical: `cheaper-inference/OmniRoute`); Free Claude Code `c75de5aef096828c8f7bf93b3155c9942cb279a0`; OpenCode provider and config docs. Outcome: [ADR-015](../decisions/ADR-015-PROVIDER-GATEWAY.md).

| | Magpie | OmniRoute | Free Claude Code |
|---|---|---|---|
| Licence / stack | MIT; Go; gateway package ~185k lines coupled to ~55 internal packages (process, not library) | MIT; Next.js, 105 deps, Node 22/24 | AGPL-3.0-only (licence file; GitHub reports NOASSERTION); Python ==3.14.10; ~81k lines incl. Telegram/Discord bots |
| Default bind | `127.0.0.1:3425` (`DefaultAddr`) | loopback components | `127.0.0.1` |
| Spend caps | Per-key limits from persistent `usage.jsonl` (`internal/budget`) | Opt-in strict zero-cost filter | None found; README warns fallback may consume several providers |
| ToS posture | Subscription pooling across agents, account failover, warm-up (conflict with DW-006) | 39 `*-web` executors, MITM module; `excludeTosAvoid` default true only for `avoid` on `auto` traffic; `caution` routed | Mostly official API keys; states it removes integrations no longer allowed |
| Activity | 46.7k stars, created 2026-09 | 92.9k stars, ~12k commits by one maintainer, 1,166 open issues | 78k stars |

OpenCode docs: native providers via models.dev (OpenRouter, Google, Vertex, Bedrock, xAI, openai-/anthropic-compatible), local Ollama/LM Studio/vLLM, custom `providers.<id>.settings.baseURL`, `policies` provider allow/deny; no documented provider fallback on quota errors and no spend caps.

Gate test: [magpie_gate.py](evidence/magpie_gate.py), 15/15 passed (Anthropic tool-call translation both directions, non-streaming and streaming) against a local mock upstream; mutation of the mock's arguments failed 2 checks. Spend limits, unknown-price handling, subscription detection and non-Linux runtime not tested.
