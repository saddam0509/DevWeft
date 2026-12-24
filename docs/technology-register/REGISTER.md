# Master technology register

Initial baseline: 2026-12-07. All entries are candidates or references, not approved dependencies. Priority means research relevance. Licence labels are preliminary except where actual licence files were inspected (Free Claude Code and Task Master); confirm pinned release and component-level terms before adoption. No upstream source copied. Canonical URLs marked for verification must be resolved before evaluation.

## Latest owner-supplied resources (30/30)

| Resource | Category | Priority | Licence indicator | Proposed evaluation/use |
|---|---|---|---|---|
| [agy-fast](https://github.com/INK-Q/agy-fast) | Agent extension | High | MIT | Antigravity batched tools and context optimisation; claimed savings unverified |
| [TurboVec](https://github.com/ryancodrai/turbovec) | Knowledge index | High | MIT | Compressed vector index; compare with XERJ, not a full RAG engine |
| [LLMRun](https://llmrun.dev/) | Model discovery | Medium | Verify | Hardware/model fit UI reference |
| [OpenWorker](https://github.com/andrewyng/openworker) | Agent runtime | Critical | MIT | Durable harness SDK; API evolving; distinguish desktop and SDK |
| [Claude Code Mods (hamzafer)](https://github.com/hamzafer/claude-code-mods) | Agent extension | High | MIT per README | Hooks, context bar, mission control, Markdown previews |
| [Claude Code Mods (leonidb)](https://github.com/leonidb/claude-code-mods) | Agent extension | Medium | Verify | Evidence cards; checked, inferred, not checked |
| [WeKnora](https://github.com/tencent/weknora) | Knowledge service | High | MIT per README | Optional advanced document retrieval/RAG |
| [Agent OS](https://github.com/buildermethods/agent-os) | Standards workflow | Critical | MIT | Discover and inject relevant repository conventions |
| [ODS](https://github.com/Osmantic/ODS) | Local AI deployment | High | Apache-2.0 core; Portal separate | Hardware detection, local models and services; Windows via WSL2 |
| [SkillSpector](https://github.com/NVIDIA/SkillSpector) | Skill security | Critical | Apache-2.0 per README | Chosen optional scanner adapter, static and sealed ([ADR-024](../decisions/ADR-024-SKILL-INTAKE-AND-SCANNING.md)); safety not guaranteed |
| [Unslop](https://github.com/heydamir/unslop) | UI skill | High | Verify | Task-scoped UI design review/refinement |
| [100x Engineer Skill](https://github.com/DeadInternetStudios/100x-engineer-skill) | Verification workflow | High | MIT | Risk-based invariants and evidence; not blanket formal proof |
| [Benji Taylor skills](https://github.com/benjitaylor/skills) | Design skills | Medium | Per skill | Stageshow, React-based design/motion; asset rights |
| [BLA](https://github.com/qybaihe/bla) | Specialist security | **Rejected** (2026-12-13) | MIT (LICENSE verified @ v3.10.5) | Assessed for optional SEA hardening: **reject**. Default JS shield emits anti-inspector/Playwright/WebDriver detectors; self-seal hard-fails under `--inspect`; no Node SEA/postject support; decoys conflict with third-party-transparency. Evidence: [bla-assessment-2026-12-13](../research/evidence/bla-assessment-2026-12-13/REPORT.md). Do not enable in product builds. Optional later owner revisit: read-only `bla-readonly` audit tool only (separate decision). |
| [XERJ](https://github.com/xerj-org/xerj) | Knowledge search | Critical | Apache-2.0 (release binaries add proprietary model crates, off by default) | Chosen optional adapter ([ADR-025](../decisions/ADR-025-KNOWLEDGE-BACKEND.md)) |
| [Cybersecurity Skills](https://github.com/mukul975/anthropic-cybersecurity-skills) | Security skills | High | Apache-2.0 per README | Community not official Anthropic; per-skill risk gates |
| [Crawl4AI](https://github.com/unclecode/crawl4AI) | Research tool | High | Apache-2.0 crawler | Self-hosted extraction; separate cloud service |
| [GSAP](https://github.com/greensock/gsap) | Animation | Optional | Custom no-charge licence | Restrictions; prefer permissive alternatives for core |
| [HyperFrames](https://github.com/heygen-com/hyperframes) | Media tool | Optional | Apache-2.0 per README | HTML/video creation; tutorials and demonstrations |
| [SkillsClaude](https://skillsclaude.org/) | Discovery | High | Verify | Skill catalogue; external trust not sufficient |
| [Task Master](https://github.com/eyaltoledano/claude-task-master) | Task planning | High | MIT + Commons Clause | Source-available restrictions; reference, not core dependency without resolution |
| [Free Claude Code](https://github.com/alishahryar1/free-claude-code) | Gateway | Critical | AGPL-3.0-only | Multi-harness provider routing; terms/free limits and copyleft review |
| [AI Parabellum](https://aiparabellum.com/) | Discovery | Medium | Verify | AI tool and provider discovery |
| [AI Templates](https://www.aitmpl.com/) | Discovery | High | Verify individual assets | Skills, agents, hooks, MCP and templates |
| [MetaGPT](https://github.com/foundationagents/metagpt) | Multi-agent workflow | High | MIT per README | Software-company role/SOP reference; avoid excess model turns |
| [AppFlowy](https://github.com/appflowy-io/appflowy) | Visual workspace | Medium | AGPL per README | Docs, databases, Kanban; reference or optional adapter |
| [Breakscale](https://github.com/workersio/breakscale) | Simulation | High | MIT per README | System architecture simulation and education; not real load tests |
| [BitDecoding](https://github.com/OpenBitSys/BitDecoding) | Local inference | Optional | MIT per README | GPU KV cache compression; not hosted-token savings |
| [Anime.js](https://github.com/juliangarnier/anime) | Animation | Medium | MIT | Permissive web animation candidate |
| [Dyad](https://github.com/dyad-sh/dyad) | App builder | High | Apache-2.0 core; FSL src/pro | Student workflow reference; mixed licence |

## Earlier candidates and supporting infrastructure

Licence, security, API/OS compatibility and exact versions pending for all entries in this section. Some are commercial external services or standards, not open-source dependencies. Evaluate only where relevant.

| Resource | Category | Proposed use |
|---|---|---|
| [Claw Orchestrator](https://github.com/Enderfga/claw-orchestrator) | Execution foundation | Native-engine delegation, recovery and isolation |
| [Gas Town](https://github.com/gastownhall/gastown) | Execution foundation | Persistent coordination and worker supervision |
| [Ordewell](https://github.com/ordewell/ordewell) | Planning / execution | Deferred by [ADR-038](../decisions/ADR-038-INTEGRATION-FIRST.md); possible future `ExecutionBackend` adapter |
| [Omnigent](https://github.com/omnigent-ai/omnigent) | Runtime | Portable agent definitions, policies, cross-harness delegation |
| [Agent Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) | Execution | Lifecycle, worktrees and PRs |
| [Paperclip](https://github.com/paperclipai/paperclip) | Execution | Persistent organisations, heartbeat and scheduling |
| [Agetor](https://github.com/alamops/agetor) | UI / execution | Local agent board |
| [Beads](https://github.com/gastownhall/beads) | Task state | Durable dependencies and memory; verify canonical repository |
| [Magpie](https://github.com/yetone/magpie) | Gateway | MIT, Go. First optional gateway adapter, API-key/local only ([ADR-015](../decisions/ADR-015-PROVIDER-GATEWAY.md)) |
| [models.dev](https://models.dev/) | Model catalogue | Chosen as bundled capability/price snapshot ([ADR-021](../decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md)); MIT; refresh opt-in |
| [OmniRoute](https://github.com/cheaper-inference/OmniRoute) 3.8.54 | Gateway | MIT. Development worker route `coding-free-fallback`; first product gateway adapter ([ADR-038](../decisions/ADR-038-INTEGRATION-FIRST.md) §5, amends ADR-015); never assumed free |
| [motion](https://github.com/motiondivision/motion) 15.0.2 | Web animation | MIT, exact pin in `packages/web`, bundled; approved in [ADR-041](../decisions/ADR-041-GUIDED-SETUP-AND-PREMIUM-UX.md), added by M9-01; respects reduced motion |
| [lucide-react](https://github.com/lucide-icons/lucide) 1.89.0 | Web icons | ISC, exact pin in `packages/web`, bundled; approved in [ADR-041](../decisions/ADR-041-GUIDED-SETUP-AND-PREMIUM-UX.md), added by M9-01. `@radix-ui/react-dialog` was dropped: its dependency chain bundles `tslib` (0BSD), outside the ADR-028 allowlist |
| [@radix-ui/react-tooltip](https://github.com/radix-ui/primitives) 1.5.1 | Web tooltips | MIT, exact pin in `packages/web`, bundled; full transitive tree is MIT (no `tslib`); owner approved MIT/Apache UI libraries 2026-12-23; fonts OFL-1.1 bundled (`web-premium-shell`) |
| [@xterm/xterm](https://github.com/xtermjs/xterm.js) 6.0.0 | Web session terminal (ADR-044) | MIT, exact pin in `packages/web`, bundled, no dependencies; owner approval 2026-12-23 MIT UI libs (`web-session-terminal`) |
| [@xterm/addon-fit](https://github.com/xtermjs/xterm.js) 0.11.0 | Fits the terminal to its panel | MIT, exact pin in `packages/web`, bundled, no dependencies; owner approval 2026-12-23 MIT UI libs (`web-session-terminal`) |
| [@fontsource-variable/geist](https://github.com/fontsource/font-files) 5.3.1 | Sans UI font | OFL-1.1, exact pin in `packages/web`, woff2 self-hosted through Vite. **Bundled under owner exception OA-47 (2026-12-23)**, recorded in `docs/licensing/EXCEPTIONS.json` |
| [@fontsource-variable/geist-mono](https://github.com/fontsource/font-files) 5.3.1 | Monospace UI font | OFL-1.1, exact pin in `packages/web`, woff2 self-hosted through Vite. **Bundled under owner exception OA-47 (2026-12-23)**, recorded in `docs/licensing/EXCEPTIONS.json` |
| [@fontsource-variable/inter](https://github.com/fontsource/font-files) 5.3.2 | Fallback sans font | OFL-1.1, exact pin in `packages/web`, woff2 self-hosted through Vite. **Bundled under owner exception OA-47 (2026-12-23)**, recorded in `docs/licensing/EXCEPTIONS.json` |
| [TokenEconomizer](https://github.com/microsoft/TokenEconomizer) (commit 7993da5) | Agent cost control | MIT, Python 3.10+. Installed for development (Claude Code project scope; OpenCode plugin link by owner exception), `toolprune=propose`; product detects, offers and shows its savings ([ADR-042](../decisions/ADR-042-TOKENECONOMIZER-AND-EGM.md)) |
| [Elephant-Goldfish Model](https://github.com/google/elephant-goldfish-model) 0.2.0 | Design review | Apache-2.0. Skills and reviewer agents, no hooks. Installed for development (Claude Code project scope); product EGM review step for the reviewer role ([ADR-042](../decisions/ADR-042-TOKENECONOMIZER-AND-EGM.md)) |
| Unsnooze (Canonical repository to confirm) | Recovery | Session resume; secondary rather than task authority |
| [Poracode](https://github.com/Porabuild/Poracode) | UI / execution | Unified terminal workspace; verify exact project |
| [Agent Manager](https://github.com/wainmann/agent-manager) 0.50.0 | Execution | Apache-2.0. Used to develop DevWeft (sessions, worktrees, task queue, ADR-039); optional product `agent-manager` adapter ([ADR-038](../decisions/ADR-038-INTEGRATION-FIRST.md), owner item OA-3) |
| Agent Board (Exact repository to confirm) | UI | Board and session visualisation reference |
| [OpenCode](https://opencode.ai/) | Harness | First-class worker and gateway-compatible fallback |
| [Cline](https://github.com/cline/cline) | Harness | CLI/SDK integration candidate |
| [Claude Code](https://code.claude.com/) | Harness | Native adapter; supported auth only |
| [Codex](https://github.com/openai/codex) | Harness | Native adapter |
| [Cursor](https://cursor.com/) | Harness | Native CLI/provider adapter where supported |
| [Antigravity](https://antigravity.google/) | Harness | Native CLI/provider adapter where supported |
| [DSH Our Free Model](https://github.com/Ebony-Vinyl/dsh-our-free-model) | Provider integration | Free model service; validate upstream terms |
| [OpenDesign](https://github.com/nexu-io/open-design) (canonical `nexu-io/open-design`) | Design | R-P01 design companion (default). Apache-2.0, pinned v0.27.4 in the OA-28 PoC. Verified entry below; source/Docker routes only (desktop builds send non-disableable telemetry). Adapted from the earlier "Canonical repository to confirm" placeholder |
| [Aider](https://aider.chat/) | Harness | Extensible agent adapter candidate |
| [Kilo Code](https://kilocode.ai/) | Harness | Extensible agent adapter candidate |
| [OpenRouter](https://openrouter.ai/) | Provider / gateway | Free and paid discovery with current limits |
| [LiteLLM](https://github.com/BerriAI/litellm) | Gateway | API adapter candidate; verify component terms |
| [Ollama](https://ollama.com/) | Local runtime | Hardware-aware model execution |
| [LM Studio](https://lmstudio.ai/) | Local runtime | External runtime integration; verify licence |
| [llama.cpp](https://github.com/ggml-org/llama.cpp) | Local runtime | Local inference |
| [LLMFit](https://github.com/AlexsJones/llmfit) | Hardware recommendation | Model fit and programmatic CLI/TUI |
| [CanIRunLLM](https://canirunllm.dev/) | Model discovery | Alternative UI reference |
| [LocalModel.run](https://github.com/ansumanshah/localmodel.run) | Model discovery | Alternative candidate |
| [Ponytail](https://github.com/dietrichgebert/ponytail) | Global policy | Adopted: rule text shipped with DevWeft, 5.3.3, MIT, (c) 2026 DietrichGebert; written into user projects, no hooks (default-quality-stack) |
| [Caveman](https://github.com/juliusbrussee/caveman) | Global policy | Concise communication; exceptions |
| [Graphify](https://github.com/Graphify-Labs/graphify) | Knowledge | Adopted for DevWeft development, 0.9.120, local deterministic extraction ([ADR-037](../decisions/ADR-037-GRAPHIFY-AND-SKILLS.md)); for user projects, installed only on click (`graphifyy` via pipx or uv) and built locally (default-quality-stack) |
| [RTK](https://github.com/rtk-ai/rtk) | Efficiency | Command output compression; retain raw logs |
| [Headroom](https://github.com/headroomlabs-ai/headroom) | Efficiency | Context compression candidate |
| [GSD Core](https://github.com/open-gsd/gsd-core) | Workflow | Structured development, selective activation |
| [Superpowers](https://github.com/obra/superpowers) | Workflow | Engineering methodology, task-specific |
| [OpenSpec](https://github.com/Fission-AI/OpenSpec) | Workflow | Adopted as DevWeft's mandatory development workflow, 1.16.1 ([ADR-036](../decisions/ADR-036-OPENSPEC-WORKFLOW.md)); for user projects, `@fission-ai/openspec` 2.4.2 (MIT) is installed user-level on click (`npm -g`), not bundled: its dependency tree includes BlueOak-1.0.0 packages outside the ADR-028 allowlist (bundling needs an owner exception, OA) (default-quality-stack) |
| [Agent Skills](https://agentskills.io/specification) | Standard | Portable skill format |
| [Vercel Skills](https://github.com/vercel-labs/skills) | Skill manager | Discovery, install/sync after security review |
| [Lightpanda](https://github.com/lightpanda-io/browser) | Browser | Chosen light DOM engine, separate process, not bundled (AGPL-3.0); screenshots ignore CSS ([ADR-026](../decisions/ADR-026-BROWSER-MANAGER.md)) |
| [Chromium](https://www.chromium.org/) | Browser | Full engine for rendering and E2E |
| [Firefox](https://www.mozilla.org/firefox/) | Browser | Optional cross-browser verification |
| [Playwright](https://github.com/microsoft/playwright) | Testing | Chosen full engine manager for Chromium visual/E2E ([ADR-026](../decisions/ADR-026-BROWSER-MANAGER.md)) |
| [Playwright CLI](https://github.com/microsoft/playwright-cli) | Browser | Token-efficient agent interface |
| [Agent Browser](https://github.com/vercel-labs/agent-browser) | Browser | Alternative concise automation |
| [Appium](https://github.com/appium/appium) | Testing | Optional mobile automation |
| [tmux](https://github.com/tmux/tmux) | Process | Terminal persistence; not durable task state |
| [systemd](https://systemd.io/) | Process | Linux supervision; OS-specific alternatives needed |
| [SQLite](https://www.sqlite.org/) via [`node:sqlite`](https://nodejs.org/api/sqlite.html) | State | Chosen ([ADR-017](../decisions/ADR-017-DURABLE-STORE.md)); `better-sqlite3` documented fallback |
| [Git shared clones](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt---shared) | Isolation | Chosen per-task checkout ([ADR-022](../decisions/ADR-022-WORKER-ISOLATION.md)); worktrees rejected for sandboxed workers |
| [bubblewrap](https://github.com/containers/bubblewrap) / macOS Seatbelt | Sandbox | Chosen L1/L2 backends via DevWeft `SandboxBackend` ([ADR-022](../decisions/ADR-022-WORKER-ISOLATION.md)); LGPL-2.0+ tool invoked as a process |
| [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) | Remote | Optional private networking; terms and cost review |
| [Headscale](https://github.com/juanfont/headscale) | Remote | Self-hosted coordination |
| [WireGuard](https://www.wireguard.com/) | Remote | Private networking |
| [FRP](https://github.com/fatedier/frp) | Remote | Reverse proxy; authentication required |
| [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) | Remote | Optional hosted service, authentication/cost review |
| [ACP](https://agentclientprotocol.com/) | Protocol | Was planned via Ordewell's ACP connector (deferred by ADR-038) ([ADR-018](../decisions/ADR-018-IPC-ADAPTER-PROTOCOL.md)); DevWeft as ACP agent deferred |
| [MCP](https://modelcontextprotocol.io/) | Protocol | Chosen for agent task tools and tool/browser/knowledge adapters ([ADR-018](../decisions/ADR-018-IPC-ADAPTER-PROTOCOL.md)) |
| [Ink](https://github.com/vadimdemedes/ink) | TUI | Chosen for the full-screen TUI with bounded views ([ADR-020](../decisions/ADR-020-TUI-AND-CLI.md)); MIT |
| [React](https://react.dev/) + [Vite](https://vite.dev/) | UI | Chosen for the local web UI ([ADR-019](../decisions/ADR-019-WEB-UI-FRAMEWORK.md)); Preact documented fallback |
| [TypeScript](https://www.typescriptlang.org/) on [Node.js](https://nodejs.org/) 24 LTS+ | Core language/runtime | Chosen ([ADR-016](../decisions/ADR-016-CORE-LANGUAGE-RUNTIME.md)); SEA embeds Node 26 LTS ([ADR-020](../decisions/ADR-020-TUI-AND-CLI.md)); Go only for the optional Magpie gateway process; Rust not used |

## OA-33 learning tools (verified 2026-12-15)

Licences verified from primary LICENSE files; versions are the current stable tags then seen. Evidence: [oa33-learning-tools-2026-12-15](../research/evidence/oa33-learning-tools-2026-12-15/README.md). Group A packs are fetched only when a profile needs them and still pass the [ADR-028](../decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md) licence gate at pack-build time; nothing here is installed or bundled by this registration.

| Resource | Category | Priority | Licence indicator | Proposed evaluation/use |
|---|---|---|---|---|
| [Pyodide](https://github.com/pyodide/pyodide) 314.0.8 | OA-33 learning runtime | **approved (OA-33), optional pack** | MPL-2.0 (LICENSE verified) | Browser/Node Python (WebAssembly) for offline lessons; self-host the release, no runtime network needed by default; full WASM package licence inventory gated at pack build |
| [Blockly](https://github.com/google/blockly) 13.5.1 | OA-33 learning runtime | **approved (OA-33), optional pack** | Apache-2.0 (LICENSE verified) | Visual block programming editor component; bundling vs CDN is the integrator's choice |
| [JupyterLite](https://github.com/jupyterlite/jupyterlite) 0.8.8 | OA-33 learning runtime | **approved (OA-33), optional pack** | BSD-3-Clause (LICENSE verified) | Browser-only JupyterLab distribution (static site, in-browser kernels); PyPI extras and the full tree are gated at pack build |
| [QEMU](https://www.qemu.org/) 11.1.4 | OA-33 lab tool | **detect-only (OA-33)** | GPL-2.0 (COPYING text; mixed tree, GitHub NOASSERTION) | Detect a user-installed QEMU to unlock emulation labs; never installed or bundled by DevWeft |
| [containerlab](https://github.com/srl-labs/containerlab) v0.83.0 | OA-33 lab tool | **detect-only (OA-33)** | BSD-3-Clause (LICENSE verified) | Detect a user-installed containerlab to unlock networking labs ("install X to unlock"); pulls images at lab runtime by design |
| [Mininet](https://github.com/mininet/mininet) 2.3.0 | OA-33 lab tool | **detect-only (OA-33)** | BSD-3-Clause (LICENSE verified) | Detect a user-installed Mininet to unlock emulated-network labs; latest stable since 2021 (mainline reads 2.3.1b4) |
| [Renode](https://github.com/renode/renode) v1.17.1 | OA-33 lab tool | **detect-only (OA-33)** | MIT (LICENSE body; per-library licences, GitHub NOASSERTION) | Detect a user-installed Renode to unlock embedded-simulation labs; component review needed before any bundling |
| [Godot](https://github.com/godotengine/godot) 4.8-stable | OA-33 lab tool | **detect-only (OA-33)** | MIT (LICENSE.txt verified) | Detect a user-installed Godot to unlock game-engine labs |
| [OpenTofu](https://github.com/opentofu/opentofu) v1.13.11 | OA-33 lab tool | **detect-only (OA-33)** | MPL-2.0 (LICENSE verified) | Detect a user-installed `tofu` to unlock infrastructure labs; tracing off by default, downloads only per user-run commands |
| [OWASP Juice Shop](https://github.com/juice-shop/juice-shop) v20.5.0 | OA-33 security lab | **sandbox-only (OA-33)** | MIT (LICENSE verified) | Intentionally vulnerable training app; local server inside the sandbox floor, security labs only |
| Sandpack hosted bundler | OA-33 hosted service | **rejected (OA-33)** | Not verified; no claim made | Refused for now: hosted bundling would send learner code to a third party |
| Killercoda | OA-33 hosted service | **rejected (OA-33)** | Not verified; no claim made | Refused for now: hosted service, learner code would leave the machine |
| Wokwi | OA-33 hosted service | **rejected (OA-33)** | Not verified; no claim made | Refused for now: hosted service, learner code would leave the machine |

## R-P01 design companions (verified 2026-12-15)

Owner-selected companions for the `design-companions` change (DW-025; ADR-021, ADR-028, ADR-035). Licences verified from primary LICENSE files; versions are the latest releases then seen. Evidence: [design-companions-register-2026-12-15](../research/evidence/design-companions-register-2026-12-15/README.md); OpenDesign runtime proof: [opendesign-poc-2026-12-14](../research/evidence/opendesign-poc-2026-12-14/README.md). Free and open companions sort first with OpenDesign as default; Pencil.dev is last, labelled, and never the default. Nothing here is bundled, installed or auto-updated by DevWeft — companions are detected, explained and launched only (owner-run install steps shown when one is missing). Mermaid (MIT) is already built into the Web UI and stays always available.

| Resource | Category | Priority | Licence indicator | Proposed evaluation/use |
|---|---|---|---|---|
| [OpenDesign](https://github.com/nexu-io/open-design) (`nexu-io/open-design`) open-design-v0.27.4 | R-P01 design companion | **default (1)** | Apache-2.0 (LICENSE verified) | Agent-driven screens, mobile mockups and slides from a brief. Source/Docker routes only — they send no telemetry; official macOS/Windows desktop builds send safety/reliability telemetry that cannot be turned off (upstream PRIVACY.md, v0.27.4). `od mcp install` (global config) is never run. Accept only canonical release artefacts or a user-confirmed path (forks exist) |
| [Excalidraw](https://github.com/excalidraw/excalidraw) v0.18.1 | R-P01 design companion | 2 | MIT (LICENSE verified) | Beginner wireframes and flow sketches with portable `.excalidraw` files; calls no model. Default local/self-hosted only; hosted excalidraw.com shown only as a user-chosen option (design-companions open question) |
| [Penpot](https://github.com/penpot/penpot) 2.20.0 | R-P01 design companion | 3 | MPL-2.0 (LICENSE verified) | Professional design systems, components and handoff. Self-host free (designs stay on the user's server); hosted service would receive them. Official MCP server connects only through the specialist approval gate, per task |
| [Open CoDesign](https://github.com/OpenCoworkAI/open-codesign) (`OpenCoworkAI/open-codesign`) v0.4.0 | R-P01 design companion | 4 | MIT (LICENSE verified) | Alternative desktop generator (prompt → prototype/slides/PDF), bring-your-own model: the user's own key/subscription drives cost, so unknown/paid routes are refused before dispatch (ADR-021). Same-name forks exist — canonical artefacts or user-confirmed path only |
| [Pencil.dev](https://www.pen.dev/) (now pen.dev) | R-P01 design companion | 5, labelled — **proprietary · may be paid** | Proprietary (Terms of Use, High Agency, Inc., eff. 2026-10-26; no open licence) | Design canvas beside code with local MCP and `.pen` files. **Cost unknown, treated as paid (ADR-021, task 1.2):** a $0 tier with limited agent days/hosted generations exists (seen 2026-12-15, [pricing](https://www.pen.dev/pricing)) alongside paid Pro ($16/user/month) and Team/Enterprise plans. User-supplied install only; never bundled, never the default, DevWeft never signs the user in |
| [OpenPencil](https://github.com/open-pencil/open-pencil) (`open-pencil/open-pencil`) v0.18.0 | R-P01 candidate | candidate (P1), **not approved** | MIT (LICENSE verified) | Scriptable editor (`.fig`/`.pen`/`.sketch`), headless CLI and MCP for agents; built-in AI route unverified (unknown = paid). Listed in the catalogue only when `approved` |
| [Pencil Project](https://github.com/evolus/pencil) (`evolus/pencil`) 4.1.0 | R-P01 candidate | candidate (P1), **not approved** | GPL-2.0 (LICENSE.md verified) | Accessible local wireframes; built-in MCP server on loopback per upstream README (smoke-test before reliance). Copyleft review required before any bundling consideration. Listed only when `approved` |
| [Doop](https://github.com/doop-design/doop) (`doop-design/doop`) desktop-v0.17.1 | R-P01 candidate | candidate (P2), **not approved** | AGPL-3.0 (LICENSE verified) | Human/AI multiplayer canvas. Server-based: self-host (`docker compose up`, embedded Postgres, designs stay local) or hosted doop.design after sign-in (designs leave the machine); built-in agent runs on a connected key/subscription or the server's `ANTHROPIC_API_KEY`, so route eligibility is checked per task (unknown = paid). Copyleft review required before any bundling consideration. Listed only when `approved` |

Detection and launch guidance (task 1.5, from the OA-28 PoC at v0.27.4):

- **Detection reports version + smoke-test result, not just presence.** Example: "OpenDesign 0.27.4 found, but its OpenCode adapter fails on OpenCode v2.4.4 (`Unrecognized flag: --dir … --pure`)" is shown as `unknown` with the stderr reason, never a plain "found".
- **Launch guidance warns that onboarding preselects a paid CLI:** OpenDesign's "Local AI" step preselects Claude Code and starts "Testing connection…" through it immediately, before the user chooses, and the first screen promotes paid cloud sign-up above the local options. Users are told to choose "Local AI → OpenCode" or BYOK on a verified free route explicitly; the free route needs BYOK (the UI cannot pin a free model).
- **Re-test on the next OpenDesign release** (adapter compatibility, free-model pinning); upstream issue reporting is the owner's choice.

## Provider catalogue seed categories

Hosted free/paid: Google Gemini API, OpenRouter, Cloudflare Workers AI, DSH community integration and other eligible providers; subscriptions/API: OpenAI, Anthropic, Cursor, Google, xAI, DeepSeek, Mistral and others. Local: Ollama, LM Studio, llama.cpp and compatible engines. Distinguish model, provider, gateway, harness, account and shared quota group. This is not a current free-tier guarantee; discover current official terms, pricing, regional availability, student programmes and supported authentication.

## Owner-approved 2026-12-25 (from the ERP registry review)

| Resource | Category | Licence | Use |
|---|---|---|---|
| [zizmor](https://github.com/zizmorcore/zizmor) | CI security audit | MIT (LICENSE verified 2026-12-25) | `workflow-audit` CI job, pinned 1.33.1 via `pipx run` (OA-49); CI only |
| [dnd-kit](https://github.com/clauderic/dnd-kit) | Web drag and drop | MIT (LICENSE verified 2026-12-25) | Drag-to-reorder in the web UI, starting with Free router "My order" (OA-50) |

## Adoption rule

Use one execution foundation and one controller. Prefer minimal defaults, optional adapters and on-demand skills; do not install competing gateways, indexes or workflows indiscriminately. AGPL components require copyleft review; Task Master Commons Clause, Dyad FSL portions, ODS Portal and GSAP custom terms require separate analysis. See [evaluation methodology](../research/EVALUATION.md).

## Evaluation checkpoint (2026-12-07)

[Foundation source evaluation](../research/FOUNDATION-EVALUATION.md) adds selected implementation evidence for execution candidates. [ADR-013](../decisions/ADR-013-MODULAR-REUSE.md) approves modular component reuse, not any dependency. Individual source selection, licences, pinning and integration remain pending.
