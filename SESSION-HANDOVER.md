# DevWeft — session handover

Updated: 2026-12-08. This is the continuity document for a new ChatGPT conversation or a future coding agent. Read it together with PROJECT-STATUS.md and the linked canonical documents. It supersedes any stale chat recollection about current project state.

## 1. Project identity and authority

- Product: **DevWeft**. Tagline: Many agents. One mission.
- Repo: https://github.com/saddam0509/DevWeft (public, Apache-2.0).
- Active documentation branch: `docs/foundation`; `main` remains the original initial commit unless the owner later changes it. Read latest branch HEAD; never assume main has the documents.
- Owner's mission: encourage students to get hands-on AI-driven development even without paid subscriptions, while enabling independent and professional developers to deliver global-standard software using multiple AI tools and providers.
- Stage M0; documentation and component selection, **not coding**. User explicitly approved Option C: modular reuse; do not re-open this decision without new material evidence and explicit discussion.
- User wants to discuss and finalise recommendations one by one, then update Git with agreed decisions. Do not treat suggested implementations as approvals.
- The repository is the single source of truth, not chat memory. If repository content is unavailable, explain the access limitation, use the handover prompt as provisional context, and request only genuinely missing evidence. Do not invent progress.

## 2. Product vision and confirmed scope

DevWeft is a local-first, terminal-first AI software development operating system, with a lightweight local web UI for visual progress, Markdown, diagrams, long outputs and management. One installation/management experience should eventually replace the fragmented experience of Agent Manager, Agent Board, Unsnooze, Poracode, Magpie and similar tools; it can still reuse native agents, libraries and services behind adapters. No compulsory paid DevWeft subscription or cloud dependency.

Confirmed owner answers:
1. Open source.
2. Ubuntu/Linux, Windows and macOS where possible; disclose adapter limitations.
3. Terminal first; local web dashboard for visualisation and readable documentation.
4. Multiple projects concurrently.
5. Multiple legitimate authorised accounts per provider, subject to terms.
6. Dynamic selection of one or more architects; students may use free-only or a single available model. No mandatory Claude or paid subscription.
7. Agent-discovered skills reviewed first, safe additions registered under policy, suspicious/uncertain ones flagged for user review.
8. GitHub integration optional and asks for user permission before mutations.
9. Existing project analysis and backlog creation optional; may be skipped.
10. Development/test infrastructure recommended based on device capacity; user approves provisioning.
11. Low-cost optional remote management, preferably open-source/private networking.
12. Consolidate fragmented tools into one product.

The platform must support an expandable ecosystem: Claude Code, Codex, Cursor, Antigravity, OpenCode, Cline, DSH Our Free Model, OpenDesign and future integrations. Not all are model providers: distinguish provider/model/account, native coding harness, gateway, local inference runtime, design/specialist tool and skill. Discover available free/paid/subscription/local options with current official terms, model capability, quotas, pricing, geographic eligibility and connection instructions. Multiple accounts must not be used to bypass usage restrictions. No unexpected paid calls; fail closed when billing is uncertain. Free availability must not be promised as permanent.

## 3. Non-negotiable execution behaviour

The lead architect plans, decomposes requirements, assigns tasks by merit/complexity and selects appropriate models, harnesses and exact skills. Tasks must contain enough scoped context, acceptance criteria, dependencies, permissions and test expectations to execute independently. All eligible providers can be primary coders based on merit; OpenCode through a compatible gateway such as OmniRoute is a first-class worker and eligible backup across lanes, not merely a last resort. Free-only users must not be blocked by a missing premium architect.

A deterministic independent controller maintains task state, readiness, resource limits, account/quota availability, worktree ownership, checkpoints and review queues. It does not require an active architect conversation. A worker receives a task, implements it, uses targeted verification, commits/pushes to the authorised task branch, records evidence, queues review and takes another eligible task without waiting for the preceding review.

Leadership example (not hardcoded): Claude Opus 5.5 as primary, Codex as deputy on exhaustion; Claude may regain leadership at a safe handover after recovery. If both are unavailable, Cursor, Antigravity, OpenCode and all other eligible workers continue executing already-planned, dependency-ready work. Reviews wait; only tasks requiring unresolved decisions, dependencies, capability or approval are blocked. If every eligible resource is unavailable, preserve state and report that honestly. Never promise seamless midstream resume. Reassign unfinished tasks with durable checkpoints and bounded retries, not a dependency on resuming the original conversation.

Use Git worktrees and task branches; architect may integrate reviewed work to an approved AI integration branch, human developer reviews and gradually merges to the protected project target. No autonomous merge into human-controlled target branches, no destructive Git or production deploy by default. Worktrees isolate changes, not filesystem access; permissions and sandboxing must be separate.

## 4. Why this matters — lessons from prior tooling

A previous real development run used multiple nominal subagents but they all requested the lead route. On quota exhaustion the gateway attempted the configured backup, but both eligible providers were exhausted; additional providers were excluded. Session recovery detected limits but repeatedly failed to restore sessions. This established that provider fallback is not genuine multi-provider task orchestration, and that session recovery is not durable task recovery. It did not establish exact quota consumption per worker or every process failure cause. The owner is time-sensitive and frustrated by repeated testing, redundant context loading, wasted subscription usage and activity that did not produce working software.

Avoid repeated connectivity tests, repeated whole-repo scans, duplicate work, overengineering, unbounded retries, needless AI calls and full regression tests on every minor change. Do necessary targeted verification and risk-based integration tests. Use deterministic checks and simulated limit/failure signals before consuming subscriptions. Keep compact logs and raw evidence separate. Success means accepted features, bugs fixed, commits, backlog progress and work ready for human review, not agent count or token consumption.

## 5. Shared capabilities and skills

Central version-controlled capability registry with eight distinct types: global policies, agent-specific extensions, portable skills, development workflows, knowledge services, executable tools, infrastructure adapters and discovery sources. Use Agent Skills specification as candidate standard; architect selects task-specific skills rather than injecting entire libraries. Agent proposes new skill; quarantine; inspect source, licence, permissions, dependencies and scripts; scan with SkillSpector candidate; automatically register low-risk candidates under policy, flag others; pin version/hash; synchronise compatible agent directories; activate only as applicable; rescan updates and support rollback/revocation. A clean scan is not proof of safety.

Global efficiency: Ponytail, Caveman, RTK, Headroom, Graphify; agent-specific: agy-fast and Claude Code Mods; project/technical standards: Agent OS, GSD Core, OpenSpec, Superpowers; high-risk verification: 100x Engineer; security skills need explicit authorisation. Knowledge candidates: XERJ, Graphify, TurboVec, WeKnora; choose minimal default, not duplicate every index. Discover through skills.sh/Vercel Skills, SkillsClaude, AI Templates, AI Parabellum, GitHub and official/community/private libraries. Keep project context scoped and secure.

Browser: likely Lightpanda (lightweight DOM/JS tasks), Chromium/full Playwright for visual/responsive/E2E tests and fallback where needed; optional Firefox, Playwright CLI, Agent Browser, Appium/mobile if relevant. Crawl4AI for research, not a substitute for E2E tests. Hardware recommendations via LLMFit/LLMRun and local deployment candidates ODS, Ollama, llama.cpp/LM Studio; user approves heavy installation. Consider RAM/CPU/GPU/VRAM/disk, model quantisation and context overhead. BitDecoding optional GPU inference, not hosted subscription savings.

Optional design and education: OpenDesign, Unslop, Benji Taylor skills, Anime.js, GSAP (licence review), HyperFrames, Breakscale system simulation, Dyad/student app-building reference, AppFlowy visual workspace reference. Learning mode should explain architecture/code/errors and let learners participate; student/free-first, developer, professional and local/private modes are optional presets, not capability paywalls. Optional private remote management: Tailscale/Headscale/WireGuard/FRP/Cloudflare Tunnel subject to terms/cost and authentication; do not expose local terminal publicly.

## 6. Approved foundation strategy and source findings

Option C: maximum practical source/component reuse with a DevWeft-owned modular architecture; no wholesale application fork and no rewrite everything. One authoritative controller and scheduler, not several competing state machines. Ordewell is the first candidate for substantial application/task/UI reuse; Claw Orchestrator for native engine execution; Gas Town for capacity scheduling/recovery patterns; Agetor for quota, discovery and recovery patterns. These are **candidates**, not approved dependencies. Agent Orchestrator, OpenWorker, Omnigent, Paperclip are alternative/reference candidates. See [FOUNDATION-EVALUATION.md](docs/research/FOUNDATION-EVALUATION.md) for exact selected source links, observed strengths and gaps. No applications executed or complete source audits performed. The register contains 92 rows (30 owner-supplied + 62 earlier); all remain candidates. Do not repeat completed discovery.

**Execution boundary approved 2026-12-08 ([ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md), option B).** DevWeft owns the controller. Ordewell's runner layer is reused as a pinned library behind a DevWeft worker interface; import-graph analysis showed `StructuredRunner`, `OrdewellMcpServer`, runner accounts and limit readers do not load Ordewell's orchestrator/planner/supervisor. Gate test passed locally (547/547 upstream runner contract tests plus a DevWeft standalone `task_complete` test, [evidence](docs/research/evidence/ordewell-standalone.test.ts)). Rejected: extending Ordewell's orchestrator (planner-centric, de facto fork), driving its daemon (two schedulers), Claw `SessionManager` (loads its own orchestrator/swarm), combining both. Claw, Gas Town, Agetor remain references. Risks: Ordewell single maintainer and daily releases (pin, wrap), Node.js worker runtime constrains DW-ADR-009, real binaries/macOS/Windows not yet run.

**Provider gateway approved 2026-12-08 ([ADR-015](docs/decisions/ADR-015-PROVIDER-GATEWAY.md)).** Gateway is optional and replaceable behind a DevWeft contract; default none (OpenCode native providers + Ordewell runner accounts). Magpie (MIT, Go) is the first adapter, API-key/local providers only; never subscription pooling, same-provider account failover or warm-up. Free Claude Code optional sidecar (AGPL, unmodified). OmniRoute not used at runtime; catalogue reference only. Magpie gate test 15/15 (Anthropic tool-call translation both ways, streaming included); spend limits, unknown prices, subscription detection and non-Linux runtime untested. Free Claude Code licence AGPL-3.0-only; Task Master MIT + Commons Clause; GSAP custom; Dyad mixed Apache/FSL; ODS Portal separate; AppFlowy and Lightpanda AGPL. Check exact pinned sources, component boundaries and terms. No restricted upstream code copied. Core language, DB, UI framework, plugin/IPC protocol, sandbox, OS matrix, gateway, knowledge backend, browser and remote networking all pending final approval.

## 7. Read these documents in order

1. [PROJECT-STATUS.md](PROJECT-STATUS.md) — current stage and next decision.
2. [AGENTS.md](AGENTS.md) — agent work rules.
3. [README.md](README.md) and [Vision](docs/product/VISION.md) — product identity.
4. [PRD](docs/requirements/PRD.md) — DW-001 through DW-025.
5. [Decision register](docs/decisions/README.md), [approved ADR-013](docs/decisions/ADR-013-MODULAR-REUSE.md) [approved ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md), [approved ADR-015](docs/decisions/ADR-015-PROVIDER-GATEWAY.md), [approved ADR-016](docs/decisions/ADR-016-CORE-LANGUAGE-RUNTIME.md) and [approved ADR-017](docs/decisions/ADR-017-DURABLE-STORE.md), [approved ADR-018](docs/decisions/ADR-018-IPC-ADAPTER-PROTOCOL.md), [approved ADR-019](docs/decisions/ADR-019-WEB-UI-FRAMEWORK.md), [approved ADR-020](docs/decisions/ADR-020-TUI-AND-CLI.md), [approved ADR-021](docs/decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md).
6. [Architecture](docs/architecture/ARCHITECTURE.md) and [Execution](docs/architecture/EXECUTION.md).
7. [Technology register](docs/technology-register/REGISTER.md) — full resources and URLs, including all 30 latest entries.
8. [Evaluation methodology](docs/research/EVALUATION.md) and [Foundation source evaluation](docs/research/FOUNDATION-EVALUATION.md).
9. [Skills/security](docs/security/SKILLS-AND-SECURITY.md), [Security](SECURITY.md), [Roadmap](ROADMAP.md), [Contributing](CONTRIBUTING.md).

## 8. Exact next conversation task

Resume **Point 1: Master Technology Evaluation**. Option C (ADR-013) and the execution boundary (ADR-014) are approved; do not repeat that research. The provider gateway (ADR-015) and core language/runtime (ADR-016: strict TypeScript on Node.js 24 LTS+, one supervised process, SEA with npm fallback) and durable store (ADR-017: `node:sqlite` behind a Store port, WAL, single writer, fencing-token leases, event table; gate test 14/14 incl. SIGKILL crash safety) and IPC/adapter protocol (ADR-018: loopback HTTP/JSON + SSE resumed by event id, one admission function with bearer token, Host/Origin checks and one-time UI cookie bootstrap; MCP for agents and tools; ACP via Ordewell; gate test 16/16, 7/7 mutants) are also approved. Local web UI (ADR-019: React 19 + Vite + strict TypeScript SPA embedded in the SEA, strict CSP; Ordewell `TaskLogApp` ran unmodified on React 19 over the ADR-018 SSE bridge in Chromium, incl. auto-resume after controller SIGKILL; copy-and-adapt selected Ordewell components; UI sessions persisted hashed) is also approved. Terminal interface (ADR-020: plain CLI commands and `logs -f`, Ink 8 TUI with bounded live views because `<Static>` logs grow ~34 KB/line; Ink needs top-level await so the SEA embeds Node 26 LTS with an ES module entry, tested standalone; ADR-016 amended, Node 24 stays npm floor) is also approved. Provider catalogue/eligibility/accounts (ADR-021: models.dev snapshot, refresh opt-in; live listing; reviewed overlay with access class, ToS and training use; deterministic filter, unknown price = paid, per-project training consent, no same-provider account failover; keychain secrets with warned file fallback, access method open; gate 23/23, 9/9 mutants) is also approved. Next: owner picks among DW-ADR-011 items and DW-ADR-012, and the remaining core capability groups. Prioritise real fit, licence compatibility, cross-platform support, low hardware and token burden, native subscription/authorised account support, privacy and durable autonomous work. Present evidence and recommendation, distinguish findings from inference, identify exact remaining unknowns, discuss one decision at a time. Commit agreed decisions and update status/handover. Do not select technology merely because listed or implement before approval.

After Point 1 is agreed: Point 2 final technical architecture; Point 3 detailed functional specs (modules, workflows, rules, data, API, permissions, UI/UX, acceptance); Point 4 OpenSpec; Point 5 milestones, epics, GitHub issues, dependencies, implementation order; Point 6 actual development strategy and execution, with DevWeft self-hosting its development when the core works. No application code has been written. Do not start by asking the owner to repeat the twelve answered questions or by performing unnecessary provider probes.

## 9. Continuity procedure

Start any new chat by opening the actual repository branch and these documents. Check latest commit and changes since this handover. Use confirmed requirements and approved ADRs as authority, not unsupported memory. At each decision checkpoint write status, evidence, owner approval, open issues and exact next action into Git; preserve history and update handover. Report any inability to read/write or verify Git. Avoid copying personal account details, customer project code, or sensitive operational logs into this public repository. 
