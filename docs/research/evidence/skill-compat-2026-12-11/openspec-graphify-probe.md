# OpenCode compatibility probe — OpenSpec + Graphify (2026-12-11)

- Probe session: `probe-openspec-graphify` (id `b9f8f0fe`, tool opencode, model omniroute/coding-free-fallback, zero-spend)
- Worktree: `/home/sadi/Projects/DevWeft-worktrees/probe-openspec-graphify` (branch `am/probe-openspec-graphify`, HEAD `7d4477c Initial commit`)
- Main checkout checked alongside: `/home/sadi/Projects/DevWeft` (branch `docs/foundation`, HEAD `94baa39`)
- Skills applied: none beyond shell. No skill tool invoked for this probe.
- Constraints honoured: no commit, no push, no product-code / ADR / OWNER-ACTIONS edits. Evidence only here.

## Why worktree != main checkout

This probe worktree was created from `origin/main`, which contains only `LICENSE` + `README.md`
(`git ls-tree -r origin/main` = 2 files, exit 0). All DevWeft content (OpenSpec root, skills,
AGENTS.md, graphify-out) lives on the local integration branch `docs/foundation` in the main
checkout and is tracked there. So several checks **FAIL in-worktree but PASS in main checkout**.
That is a worktree-base issue, not an OpenSpec/Graphify install failure — see verdicts below.

## 1. OpenSpec

| Check | Worktree (cwd) | Main checkout `/home/sadi/Projects/DevWeft` |
|---|---|---|
| `which openspec` | `/home/sadi/.local/bin/openspec` | same |
| `openspec --version` | `1.16.1`, exit 0 | `1.16.1`, exit 0 |
| `openspec list` | FAIL exit 1: `Error: No OpenSpec root found from the current directory.` | PASS exit 0: `No active changes found.` |
| `openspec list --json` | n/a (no root) | PASS exit 0: `{"changes":[],"root":{"path":"/home/sadi/Projects/DevWeft","source":"nearest"}}` |
| `openspec list --specs` | n/a | PASS exit 0: 41 specs listed (agent-plugins … worker-sandbox) |

OpenSpec root (main): `/home/sadi/Projects/DevWeft/openspec/` with `config.yaml` (`schema: spec-driven`),
`changes/archive/` (89 archived changes, 2026-12-09 … 2026-12-11), `specs/` (41 capabilities).

### Six skill dirs — presence by root (each contains `SKILL.md`)

Exact names found (no variants): `openspec-propose`, `openspec-apply-change`,
`openspec-archive-change`, `openspec-update-change`, `openspec-sync-specs`, `openspec-explore`.

| Skill | Main `.agents/skills/` | Main `.claude/skills/` | Main `.opencode/skills/` | This worktree (any) | Globals (`~/.claude`, `~/.agents`, `~/.config/opencode`) |
|---|---|---|---|---|---|
| openspec-propose | Y | Y | Y | - | - |
| openspec-apply-change | Y | Y | Y | - | - |
| openspec-archive-change | Y | Y | Y | - | - |
| openspec-update-change | Y | Y | Y | - | - |
| openspec-sync-specs | Y | Y | Y | - | - |
| openspec-explore | Y | Y | Y | - | - |

Paths (all `…/<skill>/SKILL.md` present):
- `/home/sadi/Projects/DevWeft/.agents/skills/<skill>/SKILL.md` (+ `.openspec-target` file containing `codex`)
- `/home/sadi/Projects/DevWeft/.claude/skills/<skill>/SKILL.md`
- `/home/sadi/Projects/DevWeft/.opencode/skills/<skill>/SKILL.md`

All 18 SKILL.md files are tracked in the main checkout (`git ls-files` confirms). Per-platform
copies have **different md5 hashes** (platform-adapted content) — expected generation behaviour,
not drift. Do not hand-edit; refresh via `openspec update` (per AGENTS.md).

Related project wiring (main only): `.opencode/commands/opsx-{propose,apply,archive,update,sync,explore}.md`,
`.claude/commands/opsx/`, `.opencode/plugins/graphify.js`. No `.cursor/skills/` or `.codex/` in project.

OpenCode session visibility: project `.opencode/skills` (6/6) is the OpenCode path and is present
on disk in main checkout. Global `~/.config/opencode/skills/` contains **no** openspec-* skill
(0 dirs; 10 broken symlinks, see §4) — OpenSpec skills are project-scoped, not global. In this
probe worktree there is no `.opencode/` at all, so an OpenCode session launched here would not
see them until the worktree is based on `docs/foundation` (or skills are copied/generated).

## 2. Graphify

| Check | Result |
|---|---|
| `which graphify` | `/home/sadi/.local/bin/graphify` → `/home/sadi/.local/share/uv/tools/graphifyy/bin/graphify`, exit 0 |
| `which graphifyy` | not found, exit 1 (binary is named `graphify`; package is `graphifyy`) |
| `graphify --version` | `graphify 0.9.120`, exit 0 |
| `graphifyy --version` | `command not found`, exit 127 |
| `graphify --help` | exit 0; subcommands include `install` (claude\|codex\|opencode\|…\|cursor), `query`, `path`, `explain`, `section`, `update`, `cursor/codex/claude/opencode install` |
| Graph skill on disk | `~/.claude/skills/graphify/SKILL.md` (real dir) ONLY. Absent from `~/.agents/skills/`, `~/.config/opencode/skills/`, and all project skill roots. CLI itself is usable regardless. |

| Query | Result |
|---|---|
| `graphify query "OpenSpec"` in main checkout | PASS exit 0. Header: `Graph: graphify-out/graph.json (13655 nodes) \| Traversal: BFS depth=2 \| Start: ['OpenSpec Awareness', 'openspec-explore/SKILL.md', 'openspec-propose/SKILL.md'] \| 13 nodes found` (+ contained edges) |
| same, in this worktree | FAIL exit 1: `error: graph file not found: …/probe-openspec-graphify/graphify-out/graph.json` |
| same, worktree cwd + explicit `--graph /home/sadi/Projects/DevWeft/graphify-out/graph.json` | PASS exit 0 (same 13-node result) — proves CLI works from this session; only the default relative path fails |
| `graphify explain "OpenSpec"` (main) | exit 0, correctly reports ambiguity: `matches 484 nodes in different files` |

Graph artefacts (main): `graphify-out/graph.json` 13,976,224 bytes, **13,655 nodes / 25,112 links / 0 hyperedges**,
`GRAPH_REPORT.md` (261K), `graph.html` (803K, gitignored). `graph.json` + `GRAPH_REPORT.md` are
tracked/committed per ADR-037. `.graphifyignore` excludes `.claude/`, `.opencode/`, `graphify-out/`.

**Graphify usable from this OpenCode session: Y** (with `--graph` pointing at main checkout, or
from a worktree based on `docs/foundation`). Bare default-path query in an `origin/main` worktree: N.

## 3. AGENTS.md graphify section

Present in main checkout `/home/sadi/Projects/DevWeft/AGENTS.md` (head + §graphify, lines 65–82):

```
## graphify
This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.
When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.
Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep…
- … `graphify path` … `graphify explain` … `graphify section` …
- After modifying code, run `graphify update .` …
DevWeft rules for graphify (ADR-037): local/deterministic `graphify update .`, no LLM/backend;
workers never commit graphify-out/; lead architect refreshes/commits after integration.
```

Also: line 30 mandates `graphify query`/`section` before reading files; line 22 architect refreshes Graphify.
**Absent in this probe worktree** (no AGENTS.md — `origin/main` base). `CLAUDE.md` in main is a 5-line
pointer `@AGENTS.md` + opsx note.

## 4. Collisions (duplicate skill folder names across roots)

Roots scanned (dir entries, symlink-following; broken symlinks listed separately):
`~/.claude/skills` (84 dirs + 10 broken), `~/.agents/skills` (27 dirs),
`~/.config/opencode/skills` (0 dirs + 10 broken), project main `.claude/.agents/.opencode/skills`
(6 each), project `.cursor/skills` (absent), probe-worktree roots (all absent).
Distinct names: 92. Duplicate names (≥2 roots): **31**.

### Class A — intentional per-platform OpenSpec copies (6 names × 3 project roots)
`openspec-{propose,apply-change,archive-change,update-change,sync-specs,explore}` exist in
main `.agents`, `.claude`, `.opencode` skills simultaneously. This is by design (one generated
copy per harness; different hashes). Risk is stale-copy drift if hand-edited — AGENTS.md forbids that.
No global-vs-project openspec collision (globals have none).

### Class B — global symlink mirrors (25 names: `~/.claude/skills` → `~/.agents/skills`)
`api-and-interface-design, browser-testing-with-devtools, ci-cd-and-automation,
code-review-and-quality, code-simplification, constraint-driven-development, context-engineering,
debugging-and-error-recovery, deprecation-and-migration, documentation-and-adrs,
doubt-driven-development, frontend-ui-engineering, git-workflow-and-versioning, idea-refine,
incremental-implementation, interview-me, observability-and-instrumentation,
performance-optimization, planning-and-task-breakdown, security-and-hardening, shipping-and-launch,
source-driven-development, spec-driven-development, test-driven-development, using-agent-skills`.
Verified: every one is a **symlink** in `~/.claude/skills` → `../../.agents/skills/<name>` (real dir
in `~/.agents`), `diff` identical. Not true collisions — single source of truth, two lookup paths.
An agent scanning both roots will see each twice; dedupe by resolved path.

### Class C — broken symlinks (10 names, both global roots)
`accessibility, impeccable, playwright-best-practices, ponytail, ponytail-audit, ponytail-debt,
ponytail-gain, ponytail-help, ponytail-review, verification-before-completion` →
`~/.config/magpie/library/skills/<name>` — **target missing** (exists=N for all 10), present identically
(broken) in `~/.claude/skills` and `~/.config/opencode/skills`. `~/.config/opencode/skills` therefore
has 0 usable skills. Not a DevWeft defect; global config hygiene item.

### No collision
No project skill name collides with a global skill name (openspec-* are project-only; globals have
no openspec-*). `graphify` skill exists only in `~/.claude/skills` (no duplicate). No `.cursor/skills`
anywhere in project; Cursor/Codex global dirs exist (`~/.cursor`, `~/.codex`) but hold no DevWeft skills.

## Verdict

| Surface | Verdict |
|---|---|
| OpenSpec CLI + root + 41 specs (main checkout) | **PASS** (1.16.1, exit 0) |
| OpenSpec 6 skills × Claude/Codex-agents/OpenCode project paths (main) | **PASS 18/18** |
| OpenSpec from this probe worktree | **FAIL (expected)** — worktree based on `origin/main` (2 files); no root/skills. Fix: base worktrees on `docs/foundation`. |
| Graphify CLI 0.9.120 + query (main / explicit --graph) | **PASS** (13,655 nodes; query exit 0) |
| Graphify default-path query in bare worktree | **FAIL exit 1** (no graphify-out/) — same base-branch cause |
| AGENTS.md graphify section | **PASS** in main (lines 65–82); absent in bare worktree |
| Collisions | Class A by-design (6), Class B symlink mirrors (25, benign), Class C broken global symlinks (10, unrelated hygiene). No harmful openspec/graphify shadowing found. |

**Overall: PASS with worktree-base caveat.** OpenSpec and Graphify are installed, versioned, and
usable from this OpenCode session today — provided the session runs in the main checkout (or a
`docs/foundation`-based worktree), or passes `--graph` explicitly. A fresh `origin/main` worktree
sees neither until rebased onto the integration branch.

Skills applied: none beyond shell.
