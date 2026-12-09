# ADR-037 — Graphify knowledge graph and a reviewed skill inventory for DevWeft development

Date: 2026-12-09 | Status: **Accepted** (owner instruction, 2026-12-09: "Install and establish Graphify" and "install the necessary skills", with "use local deterministic extraction wherever practical") | Decision owner: DevWeft product owner.

## Context

- Development of DevWeft itself uses the ADR-036 roles: Claude is the lead architect and OpenCode workers run in separate worktrees. Workers start cold, and repository-wide rereads waste free-model capacity (AGENTS.md, handover §4).
- Graphify ([Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify), MIT; register entry "Knowledge") is already installed as `graphifyy` 0.9.120 through `uv tool`.
- OpenCode 2.4.4 reads skills from `~/.claude/skills/` and `.claude/skills/`, as does Claude Code. The owner's machine already holds `addyosmani/agent-skills` 0.6.16, the ECC plugin and OpenSpec's generated skills.
- This decision covers development tooling only. The product's knowledge backend stays ADR-025: FTS5 by default, Graphify an optional adapter.

## Decision

- **Graphify, project-level.** `graphify opencode install` and `graphify claude install` were run in the repository.
  - The rules section lives in `AGENTS.md` only. `CLAUDE.md` imports it, so the duplicate the Claude installer wrote was removed.
  - The OpenCode plugin `.opencode/plugins/graphify.js` is committed.
  - The Claude Code hooks contain an absolute local path, so they live in the untracked `.claude/settings.local.json`.
  - No global hooks or settings were changed.
- **Extraction is local and deterministic.** `graphify update .` uses the AST for code and the heading structure for Markdown: 979 nodes on 2026-12-09, with no model calls, cloud, API keys or uploads.
  - `.graphifyignore` excludes generated agent files and the graph output.
  - `graph.json` and `GRAPH_REPORT.md` are committed so every worktree starts with the graph. The cache, HTML and state files are ignored.
  - Semantic (LLM) extraction is not used. If it ever becomes necessary, it needs an existing free route and owner approval.
- **Graph discipline.** Query the graph before reading files, and verify each finding against the source. Workers never commit `graphify-out/`. The lead architect refreshes and commits the graph after integration and at phase completion.
- **Skills.** The inventory is [docs/technology-register/SKILLS.md](../technology-register/SKILLS.md). Rules:
  - Reuse installed, reviewed skills before adding new ones.
  - Each OpenSpec task names the skills it needs, and workers load exactly those.
  - A new skill is read in full, checked for scripts, permissions and licence, and copied into `.claude/skills/` with its source commit. It is never installed by running a third-party script (SKILLS-AND-SECURITY.md).
  - Nothing was installed for Point 3. The M1 gaps (TypeScript, MCP, SQLite, React/Vite) have named candidates in the already-installed ECC plugin, to be reviewed at M1 start.

## Alternatives

- Committing the Claude hooks in `.claude/settings.json`. Rejected: it leaks a local absolute path into a public repository and breaks on other machines.
- Semantic extraction through a model backend now. Rejected: costs model calls, and the Markdown structure already gives section-level navigation.
- Installing one new skill per checklist category. Rejected: duplicates existing skills and inflates worker context.

## Consequences

- Workers get section-level navigation (`graphify query`, `section`, `explain`) in every worktree from the committed graph.
- The committed `graph.json` (about 0.8 MB) changes on every refresh. Only the architect commits it, so parallel branches do not conflict on it.

## Reversal

Run `graphify opencode uninstall` and `graphify claude uninstall`, delete `graphify-out/`, `.graphifyignore` and the AGENTS.md section, and remove the inventory file.
