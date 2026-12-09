# Development skill inventory

Skills used to build DevWeft itself (not product features). Governed by [ADR-037](../decisions/ADR-037-GRAPHIFY-AND-SKILLS.md). Updated 2026-12-09.

Claude Code and OpenCode 2.4.4 both load skills from `~/.claude/skills/` and the project's `.claude/skills/`, so one copy serves both. Each OpenSpec task names the skills it needs. Workers load those skills and no others.

## In use

| Skill | Source and version | Purpose | Agents | Phases |
|---|---|---|---|---|
| openspec-propose, -apply-change, -archive-change, -update-change, -sync-specs, -explore | OpenSpec 1.16.1, generated into `.claude/skills/`, `.opencode/skills/` (MIT) | Mandatory change workflow (ADR-036) | Claude, OpenCode | All |
| graphify | graphifyy 0.9.120 (uv tool), `~/.claude/skills/graphify` (MIT) | Knowledge-graph queries over the repository | Claude, OpenCode | All |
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
