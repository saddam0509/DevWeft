# Proposal

## Why

The 2026-12-23 hostile review ([PARITY-REVIEW](../../../docs/research/evidence/critical-review-2026-12-23/PARITY-REVIEW.md), ORCHESTRATION-REVIEW ORC-01/02/07) found that DevWeft cannot replace Agent Manager:

- Discovered Claude, Codex and Cursor rows cannot launch: the command is stored as `~/...` and nothing expands it.
- Their argv is `<cli> <prompt>`: no headless mode, no model, no MCP server, so they cannot report `task_complete`.
- Dispatch never selects them, and a task cannot name its agent.
- Agent output is written to a log file but no API exposes it.
- There is no live session, terminal or input route.

[ADR-044](../../../docs/decisions/ADR-044-LIVE-AGENT-SESSIONS.md) (accepted) decides how to fix this: live sessions on a private tmux server, behind a `SessionHost` port, with real CLI adapters.

## What Changes

- **Real CLI adapters.** One table covers `claude`, `codex`, `cursor-agent`, `agy`, `opencode`, `gemini` and `grok`. Each entry has interactive, headless and resume argv, effort levels, a known-model list, sign-in home folders and command-line MCP injection (Claude `--mcp-config`, Codex `-c mcp_servers.*`).
- **The `~` fix.** Discovery still shows `~/...`; the registry stores absolute paths. Existing `~` rows migrate at serve start, and `~` is also expanded at spawn.
- **Per-task agent and model.** A task may carry `agentId` and `model` (create and edit). Dispatch launches that adapter with that model. An unknown agent refuses; it never swaps silently. When neither is set, the default OpenCode free route is unchanged.
- **Session core.** New module `src/sessions/` holds the `SessionHost` port and the tmux adapter on `tmux -L devweft-<home hash>`. It adds session records (store migration 31), worktrees at `<repo>-worktrees/<slug>` on `dw/<slug>`, and plumbing merge-back that refuses dirty, checked-out-target and conflicting merges.
- **API.** Routes under `/v1/sessions` for list, create, get, screen, input, resize, kill, revive, merge and an SSE screen stream. Also `GET /v1/agents/clis` and `GET /v1/tasks/:id/transcript` (bounded tail plus normalised turns). Session events go on the global event stream.
- **CLI.** `devweft session list|new|attach|send|kill|revive`, and the `sessions-tmux` doctor row.

## Capabilities

### New Capabilities

- `agent-sessions`: live interactive agent sessions on a private tmux server, their worktrees, merge-back and lifecycle.

### Modified Capabilities

- `worker-execution`: real headless adapters per CLI, per-task agent/model selection, `~` expansion.
- `client-api`: session routes, installed-CLI listing and the task transcript route.

## Out of scope

- The web terminal (`@xterm/xterm`) and the TUI preview/attach UI. Those are separate web and TUI changes built against this API.
- Agent "waiting for you" detection. The `waiting` status exists in the schema but nothing sets it yet.
- Quota recovery, 429 parsing, agy/cursor detection and account auto-creation (ORC-03..06, 08..22). They belong to the `orchestration-hardening` change.
- MCP injection for `cursor-agent`, `agy`, `gemini` and `grok`. None of these CLIs has a verified command-line MCP flag.

## Owner approval

None beyond ADR-044 (accepted 2026-12-23 under the owner's direction). No new dependency: tmux is an optional runtime prerequisite reported by `devweft doctor`.

## Traceability

- PRD: DW-003 (terminal-first, live progress), DW-005 (extensible harnesses), DW-010 (resume), DW-014 (worktrees, branches), DW-020 (replace management tools), DW-023 (no unexpected spend), DW-024 (observability and control).
- ADRs: ADR-044, ADR-018, ADR-017, ADR-021, ADR-022, ADR-023, ADR-036.
- GitHub issue: none yet.
- EXECUTION.md scenarios: worker launch and headless execution (agent selection), operator observes worker output.
