# Development skill inventory

Skills used to build DevWeft itself (not product features). Governed by [ADR-037](../decisions/ADR-037-GRAPHIFY-AND-SKILLS.md). Updated 2026-12-09.

Claude Code and OpenCode 2.4.4 both load skills from `~/.claude/skills/` and the project's `.claude/skills/`, so one copy serves both. Each OpenSpec task names the skills it needs. Workers load those skills and no others.

## In use

| Skill | Source and version | Purpose | Agents | Phases |
|---|---|---|---|---|
| openspec-propose, -apply-change, -archive-change, -update-change, -sync-specs, -explore | OpenSpec 1.16.1 (MIT), generated into `.claude/skills/`, `.opencode/skills/` and `.agents/skills/` | Mandatory change workflow (ADR-036) | Claude, OpenCode, Codex | All |
| graphify | graphifyy 0.9.120 (uv tool), installed distribution metadata and licence say Apache-2.0 | Knowledge-graph queries over the repository | Claude, OpenCode, Codex via `AGENTS.md` and the CLI | All |
| spec-driven-development | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) 0.6.16, `~/.agents/skills` (MIT) | Writing specifications and acceptance criteria | Claude, OpenCode | Point 3+, M1+ |
| api-and-interface-design | agent-skills 0.6.16 | Ports, HTTP/JSON, MCP and CLI contracts | Claude, OpenCode | Point 3+, M1+ |
| security-and-hardening | agent-skills 0.6.16 | Trust boundaries, admission, sandbox, secrets | Claude, OpenCode | Point 3+, M1+ |
| documentation-and-adrs | agent-skills 0.6.16 | ADRs and design documents | Claude, OpenCode | All |
| planning-and-task-breakdown | agent-skills 0.6.16 | Task decomposition for `tasks.md` | Claude, OpenCode | Point 3+, M1+ |
| code-review-and-quality | agent-skills 0.6.16 | Lead-architect review | Claude | M1+ |
| test-driven-development | agent-skills 0.6.16 | Tests first for each task | OpenCode | M1+ |
| incremental-implementation | agent-skills 0.6.16 | Small verified steps | OpenCode | M1+ |
| debugging-and-error-recovery | agent-skills 0.6.16 | Failure analysis | OpenCode | M1+ |
| git-workflow-and-versioning | agent-skills 0.6.16 | Branches, commits (ADR-028) | Claude, OpenCode | M1+ |
| ci-cd-and-automation | agent-skills 0.6.16 | Per-PR gates incl. `openspec validate` (ADR-028/036) | Claude, OpenCode | M1+ |
| performance-optimization | agent-skills 0.6.16 | Bounded views, store throughput | OpenCode | M1+ |
| frontend-ui-engineering | agent-skills 0.6.16 | Web UI (ADR-019) | OpenCode | M5 |
| playwright-best-practices | `~/.config/opencode/skills` (owner library) | Browser and E2E tests (ADR-026) | OpenCode | M4+ |

## Codex compatibility

- Codex CLI 0.174.0 already exposes the shared `~/.agents/skills` engineering skills, including API design, security, code review, Git, debugging, testing, context engineering, and frontend engineering. The Claude links for these skills point to the shared library. The official Codex 0.174.0 app-server `skills/list` call with `forceReload: true` also listed the shared skills as user-scoped and enabled.
- [OpenSpec 1.16.1](https://github.com/Fission-AI/OpenSpec/blob/v1.16.1/docs/supported-tools.md#how-to-invoke) generated the six core Codex workflows with `openspec init --tools codex --profile core --no-animation .` against the existing project. Use `$openspec-propose`, `$openspec-apply-change` and `$openspec-archive-change` in Codex. The generated Markdown and target marker need only the installed OpenSpec CLI. The living specs, archives, schema and existing integrations were preserved. The installer migrated the existing global profile representation and reported the same six selected workflows. The generated skills were checked on disk. After the execution environment changed, the official Codex 0.174.0 app-server `skills/list` call with `forceReload: true` returned all six OpenSpec core skills as repo-scoped and enabled in this worktree.
- [Graphify](https://github.com/Graphify-Labs/graphify) works in Codex through the project's existing `AGENTS.md` guidance and verified local `query`, `section` and `path` commands. The 0.9.120 Codex installer would also write a hook that its source identifies as a no-op in Codex Desktop. Keep the project-specific deterministic extraction rules in `AGENTS.md`.
- The inspected machine has Ponytail 5.3.3 and Caveman in Claude-managed caches, a Superpowers source checkout in the Codex plugin cache, and ECC 2.2.3 candidates for TypeScript, MCP, migrations, React, Vite and tests. Cache presence is insufficient evidence of enabled Codex skills. The shared engineering skills cover the current work. Review and pin the relevant candidates at intake if a later task requires them.
- ECC's GateGuard is a Claude PreToolUse integration. No equivalent installed Codex GateGuard was verified. Codex follows the existing approval and sandbox controls and records the pre-action facts: source references and callers, affected contracts, file or data scope, and the authorising instruction. Any executable Codex hook requires separate review under the project's skill and security policy.

## Gaps, reviewed at M1 start

Candidates come from the already-installed ECC plugin (`affaan-m/ecc`, commit 3f14a10, 2026-11-17). Each is read in full, checked for scripts and permissions, then copied into `.claude/skills/` with its commit recorded. Nothing is downloaded.

| Need | Candidate | Phase |
|---|---|---|
| TypeScript and Node.js 24 | `typescript-patterns` | M1 |
| MCP servers and tools | `mcp-server-patterns` | M1 |
| SQLite store and migrations | `database-migrations` (SQLite parts only) | M1 |
| React 19 and Vite | `react-patterns`, `vite-patterns`, `react-testing` | M5 |
| Ink TUI and CLI | none suitable found; rely on ADR-020 evidence in `docs/research/evidence/tui-gate/` | M1 |
| End-to-end tests | `e2e-testing` | M4 |
