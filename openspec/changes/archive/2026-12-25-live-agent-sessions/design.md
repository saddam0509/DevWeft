# Design

Relies on [ADR-044](../../../docs/decisions/ADR-044-LIVE-AGENT-SESSIONS.md) (sessions on tmux, `SessionHost` port), ADR-018 (loopback API, scopes, SSE), ADR-017 (store port, forward-only migrations), ADR-021 (paid CLIs only when picked), ADR-022 (sandbox levels; sessions are L0) and ADR-023 (platforms). No ADR conflict.

## 1. Modules

| Module | Role |
|---|---|
| `execution/cli-adapters.ts` | `CLI_ADAPTERS` table, `cliAdapter`, `expandHome`, `adapterDefinition` (headless `AgentCliDefinition`) |
| `sessions/host.ts` | `SessionHost` port, `createTmuxSessionHost`, id/key validation, `sessions-tmux` doctor row |
| `sessions/worktree.ts` | `<repo>-worktrees/<slug>` on `dw/<slug>`, plumbing merge-back |
| `sessions/index.ts` | `createSessionService` (records, events, status reconcile, streams), `createSessionsSeam` |
| `sessions/transcript.ts` | bounded tail and normalisation of `<logs>/tasks/<task>/<attempt>.log` |
| `sessions/clis.ts` | installed-CLI probe (path, version, models) |
| `cli/session.ts` | `devweft session ...` |

## 2. Adapters (flags verified with each CLI's `--help`, 2026-12-23)

| id | binary | interactive | headless | resume | MCP |
|---|---|---|---|---|---|
| claude-code | claude | `--model M --effort E [prompt]` | `-p --output-format stream-json --verbose --permission-mode acceptEdits [--model M] [--effort E] prompt` | `--continue` | `--mcp-config <json>` (last; variadic) |
| codex | codex | `--model M -c model_reasoning_effort=E [prompt]` | `exec --json [--model M] [-c …] prompt` | `resume --last` | `-c mcp_servers.devweft.{command,args,env}=…` |
| cursor-agent | cursor-agent | `--model M [prompt]` | `-p prompt --output-format stream-json [--model M]` | `--resume` | none verified |
| agy | agy | `--model M --effort E --prompt-interactive P` | `-p prompt --output-format stream-json --mode accept-edits` | `--continue` | none verified |
| opencode | opencode | `--prompt P` (TUI has no model flag) | `run --standalone --format json [--model M] prompt` | `--continue` | per-checkout opencode.json (unchanged) |
| gemini-cli | gemini | `--model M --prompt-interactive P` | `-p prompt --output-format stream-json` | `--resume latest` | none (not installed here; unverified) |
| grok | grok | `--model M [prompt]` | `-p prompt --output-format stream-json` | `--continue` | none verified |

Headless definitions set `candidateModel: false`: the candidate's `provider/model` is an OpenCode route, so only the task's `model` reaches `--model`. They bind sign-in folders at L1 through a new `home` base (`~/.claude`, `~/.claude.json`, `~/.codex`, `~/.cursor`, `~/.grok`, `~/.gemini`, `~/.antigravity`); only folders that exist are bound.

Finding: on the owner's machine `~/.local/bin/cursor-agent` is a symlink to Grok's `agent-host`. The argv was chosen to work with both. Detection is ORC-09 (orchestration-hardening).

## 3. Dispatch

`serveDispatch` reads `row.agentId` and `row.model`. A set `agentId` becomes the `definitionId` (skill activation uses it too), and `model` goes to `StartInput.model`. Unknown ids refuse through the existing `recordRefusalOnce` path. Unset keeps the existing chain (injected default → single enabled custom-cli → opencode). The custom-cli selection rule stays; no test proves an equivalent replacement. Registry rows for adapter ids with a single-element command build `adapterDefinition`; other rows keep `customCliDefinition`.

## 4. Store (migration 31)

- `tasks.agent_id`, `tasks.model`: nullable; create/edit validated in the controller (`^[a-z0-9][a-z0-9-]{0,63}$`; model `^[A-Za-z0-9][A-Za-z0-9._:/#@+-]{0,127}$`).
- `agent_sessions(id, project_id, task_id, agent_id, model, name, cwd, branch, worktree, argv_json, status ∈ running|waiting|exited|killed, exit_code, sandbox='L0', created_at, updated_at)`.

## 5. tmux adapter

- Socket `-L devweft-<sha256(home)[0:10]>`, config `<home>/tmux.conf` (`remain-on-exit on`, `history-limit 20000`, `status off`). `window-size manual` crashes the tmux 3.6 server when it comes from a config file, so it is left out; `resize-window` switches the window to manual itself.
- Targets use `=<id>:` (exact match; tmux otherwise prefix-matches). `TMUX` is unset for every call.
- create `new-session -d -s id -x -y -c cwd -e DEVWEFT_SESSION_ID=id -- argv…`; capture `capture-pane -p -e`; text `send-keys -l -- part` with `Enter` for each newline; keys `send-keys` after the allowlist `NAMED_KEY_RE`; revive `new-window -P -F #{window_id} … -- argv` then `kill-window -a`; status `list-panes -a -F session\tpane_dead\tpane_dead_status`.

Platforms: Linux and macOS use tmux. Native Windows returns `sessions-unavailable` (WSL takes the Linux path). macOS is not verified in this change.

## 6. Public API (for web/TUI)

Session object:

```json
{ "id": "dw-1a2b3c4d5e", "projectId": "p", "taskId": null, "agentId": "claude-code", "model": "opus",
  "name": "feat-x", "cwd": "/repo-worktrees/feat-x", "branch": "dw/feat-x", "worktree": "/repo-worktrees/feat-x",
  "status": "running|waiting|exited|killed", "exitCode": null, "sandbox": "L0", "unsandboxed": true,
  "command": "/home/u/.local/bin/claude", "createdAt": 0, "updatedAt": 0 }
```

| Route | Scope | Body / query | 2xx |
|---|---|---|---|
| `GET /v1/sessions?project=p` | read | | `{sessions:[Session], available: true \| "<reason>"}` |
| `POST /v1/sessions` | local | `{projectId, agentId, model?, effort?, prompt?, taskId?, name?, worktree?, cwd?, cols?, rows?}` | 201 `{session}` |
| `GET /v1/sessions/:id` | read | | `{session}` |
| `GET /v1/sessions/:id/screen?ansi=0` | local | | `{session, screen}` (ANSI unless `ansi=0`) |
| `GET /v1/sessions/:id/stream` | local | | SSE `event: frame` `data: {screen, status}`; `: keep-alive` every 15 s |
| `POST /v1/sessions/:id/input` | local | `{text?, keys?: ["Enter","C-c","Up",…]}` | `{ok:true}` (text first, then keys) |
| `POST /v1/sessions/:id/resize` | local | `{cols: 20..500, rows: 5..200}` | `{ok:true}` |
| `POST /v1/sessions/:id/kill` | local | | `{session}` |
| `POST /v1/sessions/:id/revive` | local | | `{session}` |
| `POST /v1/sessions/:id/merge` | local | `{target}` | `{status:"merged", mergeSha, target, branch}` or `{status:"up-to-date", …}` |
| `GET /v1/agents/clis` | read | | `{clis:[{id,label,binary,installed,path,version,models,modelsSource,efforts,paid,supportsResume}]}` |
| `GET /v1/tasks/:id/transcript?attempt=n&maxBytes=b` | read | | `{attempt, attempts, lines:[{ts,stream,text}], turns:[{ts,role,text?,tool?,args?,result?}], truncated}` |
| `POST /v1/tasks`, task `edit` command | local | adds `agentId?`, `model?` (`''` clears on edit) | task JSON carries `agentId`, `model` |

Error codes: `bad-request` 400, `not-found` 404, `session-gone` 410, `agent-not-installed`, `session-not-running`, `session-running`, `no-worktree`, `dirty`, `target-checked-out`, `conflict` (409, with `paths`), `sessions-unavailable` 503, `not-implemented` 501.

Global `/v1/events` kinds: `session-created`, `session-exited`, `session-killed`, `session-revived`, `session-merged`. The payload is `{session}`; it never holds input text or the prompt.

## 7. Security

- argv arrays only (`execFile`); ids, key names, model, agent id, worktree slug and branch names are validated before tmux or git.
- cwd must be inside the project root or `<repo>-worktrees`.
- Input and the prompt are never logged or put in events. The prompt is in the stored `argv_json` (local DB) and the tmux process list; it is not serialized.
- Screen, stream and input routes need the local scope (a remote phone principal cannot type into an agent).
- Git uses the hardened argv and env (`checkout/hardenedGitArgs`).

## 8. Open questions

- Claude at L1 rewrites `~/.claude.json` by rename. A bind-mounted file may refuse that, so paid CLIs at L1 need a live check.
- MCP injection for cursor-agent, agy, gemini and grok.
- Detecting the `waiting` status from the screen.
