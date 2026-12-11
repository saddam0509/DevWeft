# Development skill inventory

Skills used to build DevWeft itself (not product features). Governed by [ADR-037](../decisions/ADR-037-GRAPHIFY-AND-SKILLS.md) and [ADR-042](../decisions/ADR-042-TOKENECONOMIZER-AND-EGM.md). Updated 2026-12-11.

Claude Code and OpenCode both load skills from `~/.claude/skills/` and the project's `.claude/skills/` / `.opencode/skills/`. Codex loads the shared `~/.agents/skills` library plus project OpenSpec skills. Cursor/Grok discover a large host catalogue (808 skills via Unified CLI 2.0.15); **do not load that catalogue into context**. Each task names only the skills it needs. Workers load those skills and no others.

Evidence for this revision: [skill-compat-2026-12-11](../research/evidence/skill-compat-2026-12-11/).

## Status taxonomy

Every inventory row uses exactly one status. Distinguishes discovery from use.

| Status | Meaning |
|---|---|
| **discovered** | Present on disk or in Unified CLI inspect output; not yet reviewed for DevWeft use |
| **enabled** | Active for at least one harness that DevWeft uses (project or user plugin enablement, or a reachable skill path) |
| **compatible** | Reviewed for the named harnesses; safe to invoke by source-qualified path; no unreviewed executable hooks required |
| **tested** | Compatibility probe or headless session produced evidence in `docs/research/evidence/` |
| **applied** | Named in a task and actually loaded/followed in that session (reported in the worker skills-applied line) |
| **needs-review** | Candidate of interest; version skew, blast radius or policy questions remain |
| **hook-blocked** | Has executable hooks that must not be auto-enabled; skill text may still be read as documentation after architect approval |
| **rejected-duplicate** | Same basename as another source; do not invoke under the bare name |

A skill may progress discovered → enabled → compatible → tested → applied. `hook-blocked` and `rejected-duplicate` stop progression until an architect reclassifies them.

## Mandatory selection and reporting

1. **Architect (every delegated task):** the task body must list `skills:` with source-qualified approved names from the **Approved for use** table (or `skills: none` with a one-line reason). Include OpenSpec workflow skills when the task creates or applies a change, and `graphify` whenever the worker will explore code.
2. **Worker:** load only the named skills. Before finishing, report what was applied (see [WORKER-PROCEDURE](../operations/WORKER-PROCEDURE.md)).
3. **Never** dump the host catalogue into context. Select per task from this inventory.
4. **Collisions:** invoke by source-qualified path (table column), never by ambiguous basename alone.

## Approved for use

Status here means the skill is **compatible** (and usually **enabled** + **tested**). Mark **applied** only in a task report.

| Skill | Source-qualified invocation | Version | Purpose | Agents | Status |
|---|---|---|---|---|---|
| openspec-propose, openspec-apply-change, openspec-archive-change, openspec-update-change, openspec-sync-specs, openspec-explore | Project: `.agents/skills/<name>/`, `.claude/skills/<name>/`, `.opencode/skills/<name>/` (OpenSpec 1.16.1 generated; do not hand-edit — `openspec update`) | OpenSpec 1.16.1 (MIT) | Mandatory change workflow (ADR-036) | Claude, OpenCode, Codex (`$openspec-*`) | compatible, enabled, tested (18/18 SKILL.md; probe 2026-12-11) |
| graphify | CLI `graphify` 0.9.120; skill `~/.claude/skills/graphify/SKILL.md`; AGENTS.md rules | graphifyy 0.9.120 (Apache-2.0) | Knowledge-graph queries before codebase reads | Claude, OpenCode, Codex, Cursor via AGENTS.md + CLI | compatible, enabled, tested |
| spec-driven-development | `~/.agents/skills/spec-driven-development` (Claude symlink → same) | agent-skills 0.6.16 (MIT) | Specs and acceptance criteria | Claude, OpenCode, Codex | compatible, enabled |
| api-and-interface-design | `~/.agents/skills/api-and-interface-design` | agent-skills 0.6.16 | Ports, HTTP/JSON, MCP, CLI contracts | Claude, OpenCode, Codex | compatible, enabled |
| security-and-hardening | `~/.agents/skills/security-and-hardening` | agent-skills 0.6.16 | Trust boundaries, sandbox, secrets | Claude, OpenCode, Codex | compatible, enabled |
| documentation-and-adrs | `~/.agents/skills/documentation-and-adrs` | agent-skills 0.6.16 | ADRs and design documents | Claude, OpenCode, Codex | compatible, enabled |
| planning-and-task-breakdown | `~/.agents/skills/planning-and-task-breakdown` | agent-skills 0.6.16 | Task decomposition for `tasks.md` | Claude, OpenCode, Codex | compatible, enabled |
| code-review-and-quality | `~/.agents/skills/code-review-and-quality` | agent-skills 0.6.16 | Lead-architect review | Claude, Codex | compatible, enabled |
| test-driven-development | `~/.agents/skills/test-driven-development` | agent-skills 0.6.16 | Tests first | OpenCode, Claude, Codex | compatible, enabled |
| incremental-implementation | `~/.agents/skills/incremental-implementation` | agent-skills 0.6.16 | Small verified steps | OpenCode | compatible, enabled |
| debugging-and-error-recovery | `~/.agents/skills/debugging-and-error-recovery` | agent-skills 0.6.16 | Failure analysis | OpenCode | compatible, enabled |
| git-workflow-and-versioning | `~/.agents/skills/git-workflow-and-versioning` | agent-skills 0.6.16 | Branches, commits (ADR-028) | Claude, OpenCode, Codex | compatible, enabled |
| ci-cd-and-automation | `~/.agents/skills/ci-cd-and-automation` | agent-skills 0.6.16 | Per-PR gates incl. `openspec validate` | Claude, OpenCode | compatible, enabled |
| performance-optimization | `~/.agents/skills/performance-optimization` | agent-skills 0.6.16 | Bounded views, store throughput | OpenCode | compatible, enabled |
| frontend-ui-engineering | `~/.agents/skills/frontend-ui-engineering` | agent-skills 0.6.16 | Web UI (ADR-019) | OpenCode | compatible, enabled |
| TokenEconomizer (plugin) | Project `.claude/settings.json` `tokeneconomizer@tokeneconomizer`; OpenCode symlink `~/.config/opencode/plugins/tokeneconomizer.ts` (owner exception ADR-042). Config `toolprune=propose`. Opt out: `TE_DISABLE=1` | 0.1.0 @ TokenEconomizer `7993da5` | Session learning / propose-only tool prune | Claude (project), OpenCode | enabled, compatible, tested (ADR-042 headless; probe 2026-12-11). **Not** enabled in Unified CLI user scope — see Plugins |
| Elephant-Goldfish Model (plugin) | Project `.claude/settings.json` `egm@egm`; invoke `/egm:egm-review` (complements OpenSpec, never replaces) | 0.2.0 | Fresh-context design review | Claude (project) | enabled, compatible, tested. Zero hooks. Unified CLI user-scope: owner-only |

## Plugins: TokenEconomizer and EGM (why Unified CLI shows disabled)

| Fact | Evidence |
|---|---|
| Both are **project-scope** enabled in DevWeft | `.claude/settings.json` `enabledPlugins` |
| Neither appears in **user** `~/.claude/settings.json` `enabledPlugins` | Probe 2026-12-11 |
| Unified CLI / `grok inspect` reads **user-level** enablement | Both show `enabled: false` while 25 user plugins show true |
| Claude Code inside DevWeft | Unaffected — project enablement works |
| Hook overlap | TE hooks are complementary to Fact-Forcing Gate (PreToolUse) and graphify guards; `te-hook` is not registered twice today. **Do not** also enable TE at user scope for Claude while project scope stays on — that double-registers hooks |
| EGM | Skills/agents only; enabling adds **zero** hooks |
| Verdict | Keep ADR-042 project enablement. Do **not** auto-enable for Unified CLI. Owner-only if Grok visibility is required ([OA-21](../operations/OWNER-ACTIONS.md)) |

## Named candidates (not approved for routine task use)

| Candidate | Canonical source | Status | Notes |
|---|---|---|---|
| Superpowers | Prefer synced Claude plugin **7.0.2** (`~/.claude/plugins/synced/…`); ignore Cursor cache 6.1.1 and Codex tmp 5.0.7 until one version is pinned | needs-review | Version skew; basename collisions with `test-driven-development`; SessionStart hooks — do not auto-enable |
| Caveman (Julius Brussee) | Marketplace `~/.claude/plugins/marketplaces/caveman/` **4.1.0** | hook-blocked | Large hook suite; not installed as plugin |
| Caveman (Ali Akram) | Synced single skill **1.1.2** | rejected-duplicate | Same `name: caveman` as Julius; do not invoke bare `caveman` |
| Ponytail | Installed plugin cache `~/.claude/plugins/cache/ponytail/ponytail/5.3.3/` | compatible (skills); hooks pre-existing on machine — do not add more | Broken magpie symlinks in global skill roots; invoke via plugin-cache path, not `~/.config/opencode/skills/ponytail*` |
| ECC | Installed `ecc@ecc` **2.2.3** (`3f14a103`) | needs-review | ~327 skills — select named ECC skills only when a task lists them; never load the whole plugin into context |
| GateGuard | ECC `skills/gateguard` + `gateguard-fact-force` | hook-blocked | Claude PreToolUse only; not wired for OpenCode/Codex/Cursor/Grok |
| Headroom | Installed form = agent-hooks **0.44.0** | hook-blocked | Skill text lives in marketplace only; do not enable further hooks |
| Playwright Best Practices | Real content: autoskills cache / mindCurve copy (identical); global symlinks **broken** (`~/.config/magpie` missing) | discovered | Unreachable via normal skill roots until re-pointed; not auto-installed |

## Collision rules

1. **OpenSpec (Class A):** six names × three project roots (`.agents`, `.claude`, `.opencode`) — intentional per-harness copies. Refresh with `openspec update`; never hand-edit.
2. **Shared engineering (Class B):** `~/.claude/skills/<name>` → `~/.agents/skills/<name>` symlinks. One source; dedupe by realpath.
3. **Broken magpie (Class C):** ten dangling symlinks (ponytail*, playwright-best-practices, accessibility, verification-before-completion). Treat as missing, not as installed skills. Owner hygiene; do not “fix” by installing duplicates.
4. **Ambiguous basenames:** `caveman`, Superpowers’ `test-driven-development` — always use the source-qualified path from the Approved or Candidates table.

## Codex / Cursor notes

- Codex 0.174.0: shared `~/.agents/skills` + project OpenSpec skills (`$openspec-*`) verified enabled. Graphify via AGENTS.md + CLI. No Codex GateGuard equivalent — use existing approval/sandbox and record pre-action facts.
- Cursor / Unified CLI: large discovery catalogue is **not** the DevWeft approved set. Follow this inventory and AGENTS.md. Project OpenSpec skills are not under `.cursor/skills/`; use OpenSpec CLI and shared library paths.

## Gaps (M1+ candidates from ECC — still intake-gated)

Candidates come from the installed ECC plugin (`affaan-m/ecc`, commit `3f14a103`). Each is read in full, checked for scripts and permissions, then copied into `.claude/skills/` with its commit recorded. Nothing is downloaded. Until intake, they remain **discovered** / **needs-review**, not approved.

| Need | Candidate | Phase |
|---|---|---|
| TypeScript and Node.js 24 | `typescript-patterns` | M1 |
| MCP servers and tools | `mcp-server-patterns` | M1 |
| SQLite store and migrations | `database-migrations` (SQLite parts only) | M1 |
| React 19 and Vite | `react-patterns`, `vite-patterns`, `react-testing` | M5 |
| Ink TUI and CLI | none suitable found; rely on ADR-020 evidence in `docs/research/evidence/tui-gate/` | M1 |
| End-to-end tests | `e2e-testing` (prefer over broken playwright-best-practices symlink until that skill is re-homed) | M4 |

## Worktree baseline reminder

Agent Manager default worktrees based on `origin/main` lack OpenSpec, skills and `graphify-out/`. Architects create workers from the verified `docs/foundation` baseline (or pass `graphify --graph <main>/graphify-out/graph.json`). See probe evidence.

## Codex native specialists

Use the five DevWeft roles in `.codex/agents/` for distinct, bounded read-only tasks. Name only the applicable skills and verify them from this register. Native roles inherit existing MCP and parent permissions. Their read-only instructions guide behaviour and do not change the sandbox. TokenEconomizer, EGM and Headroom remain under the reviewed scopes above. No hooks are enabled for model allocation.
