# Product, UX & Ecosystem Benchmark — Magpie, Agent Manager & Peers

Date: 2026-12-21 | Companion to [FOUNDATION-EVALUATION.md](FOUNDATION-EVALUATION.md) (technical reuse) and [architect-tiers-provider-stops.md](architect-tiers-provider-stops.md) (provider stop strings).  
Purpose: evaluate how leading AI coding gateways, orchestrators, and workspaces handle **onboarding, opening existing projects, ideation/requirements chat → spec, TUI mouse UX, free+paid provider switching, and end-to-end lifecycle** — and define where DevWeft must beat them.

> **Honesty / method note:** Secondary desk research from primary docs, official sites, and GitHub repositories listed below (no paid accounts created, no proprietary apps installed). Claims are scoped strictly to what the cited sources confirm.

## 1. Sources (primary)

- **Magpie:** <https://github.com/yetone/magpie>, <https://usemagpie.ai/docs/start>, <https://usemagpie.ai/docs/routing-groups>
- **OmniRoute:** <https://omniroute.online>, <https://github.com/cheaper-inference/OmniRoute>
- **Agent Manager (`agent-manager`):** <https://github.com/asheshgoplani/agent-manager> (Go + tmux multiplexer; also observed directly in DevWeft's own development workflow)
- **Ordewell:** <https://github.com/ordewell/ordewell> (Apache-2.0; TS/monorepo; Windows/macOS/Linux)
- **OpenCode:** <https://opencode.ai>, <https://opencode.ai/docs/tui/> (OpenTUI mouse support, desktop + TUI parity)
- **Paradev (formerly Superset):** <https://paradev.com>
- **Vibe Kanban:** community-maintained task/worktree Kanban orchestrator (referenced in multi-agent comparisons)
- **Conductor:** macOS-native parallel agent cockpit
- **Crystal:** git-worktree-backed parallel agent checkout tool (<https://crystl.dev>)
- **OpenSpec:** <https://openspec.dev> (spec-driven workflow: explore → propose → apply → verify → archive)
- **Zed / ACP:** <https://zed.dev> (Agent Client Protocol integration)

## 2. Capability & UX comparison matrix

| Tool | First-run onboarding | Open existing project | Requirements / ideation chat → spec | TUI mouse UX | Multi-provider (free + paid) | Quality stack by default (spec/graph/skills) | End-to-end deploy | OS support |
|---|---|---|---|---|---|---|---|---|
| **Magpie** | Strong: tiny native Wails tray/window + one-click provider import links + surgical config edits | N/A (gateway, not a project workspace) | None (model routing only) | Basic TUI companion; CLI-first | **Best-in-class gateway:** OpenAI/Anthropic/Gemini translation, routing groups, failover, intent routing | Library shares instructions/MCP/skills into agent configs | None | Linux/macOS/Windows (Linux GUI needs WebKitGTK 4.1) |
| **OmniRoute** | Moderate: Node/npm local server (`localhost:20128`) | N/A (gateway) | None | None | **Broadest free aggregator:** keyless/free-tier routing, fallback, token compression | None | None | Cross-platform Node |
| **Agent Manager** | Moderate (tmux + Go CLI prerequisite) | Launches sessions in a cwd / worktree | None (terminal multiplexer only; you prompt each agent raw) | Minimal / keyboard-first | Delegates to whatever CLI runs in each pane | None (manual prompt setup) | None | Linux/macOS (tmux-bound) |
| **Ordewell** | Good: points at a repo, detects `.git`, guides setup; VS Code/Open VSX + TUI + CLI | **Strong:** directory check + auto git-worktree isolation | **Strongest peer:** interactive read-only planner chat → editable dependency task graph | Keyboard-driven TUI | 18 runner manifests + ACP connector (BYO authenticated CLIs) | Per-task skills prompt injection (not full OpenSpec/Graphify/Ponytail stack) | Review + merge; no guided deploy pipeline | Windows/macOS/Linux |
| **OpenCode** | Strong: single CLI (`opencode`) + Desktop app | **Strong:** launch in any folder | Explore/plan mode in chat, no native BRS/OpenSpec gate enforced | **Strong:** OpenTUI click-to-focus, scroll wheel, split drag | Native provider catalog + OpenAI-compatible custom URLs (OmniRoute/Magpie/Ollama) | Supports OpenSpec/skills via config/commands, opt-in | Terminal commands only | Windows/macOS/Linux |
| **Paradev (Superset)** | Good: all-in-one desktop window | **Strong:** repo/branch switcher + worktrees | Agent chat panes, no mandatory BRS/OpenSpec pipeline | GUI mouse-native | Runs multiple agent CLIs in parallel | Partial | Changes/PR pane, in-app browser | Desktop-focused |
| **Vibe Kanban** | Good: visual board | Repo → board cards | Ticket-first, weaker deep ideation chat | GUI drag-and-drop | Multi-agent dispatcher | Partial | PR/branch oriented | Web/local |
| **Conductor / Crystal** | Good (macOS polish) | Repo → isolated worktrees | Diff/review cockpit, not full BRS→spec lifecycle | GUI mouse-native | Claude/Codex focus | None | Review/PR | Conductor: macOS; Crystal: CLI/desktop |
| **DevWeft today (2026-12-21)** | **Weak:** 22 sections, jargon, single-use `/ui?t=` URL, discovery bug showing 0 cores | **Weak:** text box requiring raw absolute path only; no TUI open flow | **Missing:** only worker steering notes (`sendNote`) | **Missing:** keyboard-only, zero SGR mouse | Strong backend policy (`free-only`, vault, overlay, architect tiers), **broken UI** (`providers-hub.tsx` crash) | Strong in DevWeft's own `AGENTS.md`, **not** auto-wired for user projects | Stops at `awaiting-review` / human git merge | Linux strong; Windows L0-only with live bugs |

## 3. What every competitor misses (DevWeft's genuine moat)

No single tool in this benchmark gives a user **one honest, local-first, free-or-paid workspace** that combines:
1. **Guided idea → BRS/PRD → validated OpenSpec change → dependency task graph** (Ordewell has chat→plan, OpenSpec has specs, neither merges both with BRS creation across *any* provider).
2. **Start-from-anywhere entry:** brand-new idea *or* open existing repo *or* import existing BRS/OpenSpec/issues seamlessly.
3. **Default quality stack without user setup tax:** automatically applying OpenSpec + Graphify + Ponytail + approved task-specific skills to *every* provider/worker without rewriting the user's global tool configs.
4. **Honest free-first safety + automatic architect failover:** zero surprise spend, disguised-limit detection, local/cloud fallback, single-source-of-truth durable store.
5. **True parity between a mouse-friendly Terminal UI and a bug-free Web UI**, both running on Windows, Linux, and macOS from one controller.
6. **Complete post-review lifecycle:** Run → Test → Preview → Human-approved Deploy guided right inside the workspace (still keeping human control of protected branches and production deploys).

## 4. Adopt vs Reuse vs Do Not Copy

- **Adopt as UX patterns:**
  - **From Magpie:** clear single-purpose status, one-click/guided endpoint import, surgical config handling, transparent routing groups (at the orchestration layer, *not* duplicating a proxy).
  - **From Ordewell:** opening any directory with automatic `.git`/OpenSpec detection, read-only planner chat producing an **editable** task graph.
  - **From OpenCode (OpenTUI):** SGR mouse tracking in TUI (click to focus/select/switch tabs, scroll wheel in active pane, clean exit cleanup) + Desktop/TUI state parity.
  - **From Vibe Kanban / Paradev:** unmistakable "what needs my attention right now" overview and visual stage progression (`Idea → Spec → Build → Test → Review → Deploy`).
- **Reuse directly (already approved/compatible):**
  - OpenSpec CLI (`openspec validate --strict`), local AST Graphify (`graphify query/update`), Ponytail/approved skills catalogue, existing DevWeft controller store/vault/architect/sandbox ports, `ink@8.0.0` (with layout math for mouse hit-testing), OmniRoute / Magpie / Ollama as **external** user-owned gateways.
- **Do NOT copy:**
  - Subscription pooling / credential scraping / MITM (violates `DW-006` and `ADR-015`).
  - Heavy bundled Electron IDE or built-in LSP/debugger (owner selected agent-first workspace with embedded terminal, file preview/diff, and external-editor escape hatch).
  - Duplicating Magpie/OmniRoute protocol-translation proxy code inside DevWeft.
  - Autonomous merges into `main` or unapproved production deploys (`DW-009`, `DW-023`).
