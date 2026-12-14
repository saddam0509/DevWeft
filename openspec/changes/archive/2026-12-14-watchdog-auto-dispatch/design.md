## Context

The watchdog (`scripts/ops/devweft_watchdog.py`) already does the following each check (every 120s):
- reads the `agent-manager snapshot` and the task list;
- computes `memory_level` (normal ≥ 6 GiB; reduced; no-launch < 3; critical < 1.5);
- can `am_kill` and revive sessions;
- holds per-task recovery counters.

It runs in its own managed terminal, independent of the architect's session. On the owner's laptop (8 CPUs, 30 GiB), an OpenCode worker uses about 0.6–0.7 GB at rest and 1.5–2 GB during builds and browser checks.

## Decisions

### 1. Dispatch list

`$STATE/dispatch.json` (mode 0600), not in Git. Each entry:
```json
{"impl": "<task-id>", "review": "<task-id>", "slug": "<kebab>", "branch": "task/<id>-<slug>",
 "worktree": "<abs path under DevWeft-worktrees>", "added_at": "...", "launches": 0, "revives": 0,
 "sessions": ["<session-id>"], "state": "queued|launched|done|escalated|paused"}
```

**Commands:**
- `dispatch add <impl> --review <id> --slug <s> [--branch] [--worktree]` validates that the IMPL task exists and is not done. The worktree must sit under the configured worktrees root, and the slug and branch must match `^[a-z0-9][a-z0-9-]{1,60}$` and `^task/[a-z0-9-]+$`.
- `dispatch list` prints JSON.
- `dispatch remove <impl>`.
- `dispatch pause|resume` gates only auto-launch.

### 2. Launch gate

`dispatch_decision()` is pure, so unit tests run it on fixtures. A launch happens only when every gate below holds; otherwise the decision records the reason.
- mode is `active`, the watchdog is not paused, the lease file is valid (any holder), and dispatch is not paused;
- memory level is `normal` and `avail_gib - worker_reserve_gib ≥ mem_reduce_gib`;
- `os.getloadavg()[0] < os.cpu_count()`;
- live workers (unarchived OpenCode sessions, status working, idle or waiting) < `max_workers`;
- no launch in the last `dispatch_spacing_s` (180s), so build spikes settle before the next decision.

**Candidate:** the oldest `queued` entry whose IMPL task is `pending` with every dependency done. At most one launch per check.

**Defaults** (config, overridable in `$STATE/config.json`): `max_workers` 4, `worker_reserve_gib` 2.0, `dispatch_spacing_s` 180.

### 3. Launch action

1. If the worktree is missing: `git -C <repo> worktree add -b <branch> <worktree> docs/foundation`, or without `-b` when the branch exists. Never `--force`.
2. `agent-manager spawn --name impl-<slug>[-N] --tool opencode --model omniroute/coding-free-fallback --group "" --directory <worktree> --prompt <WORKER_PROMPT>`.
3. Record the session and the launch count; log `dispatch-launch`.

The tool and model are constants, never read from config or from task text.

`WORKER_PROMPT` is the template already used by the architect: read the body, claim, follow AGENTS.md and WORKER-PROCEDURE, release at 75% context with a progress note, finish, and report to the lease holder via `agent-manager send <holder>`. The holder ID is resolved from the lease at launch time.

### 4. Continuation

| Observed | Action |
|---|---|
| Task `pending`, entry `launched`, previous session ended or archived, launches < 3 | Launch again with `CONTINUE_PROMPT`: reuse the saved OpenSpec change and progress note; do not repeat analysis. |
| Task `in_progress`, the claiming session ended (finished/exited) for more than `stall_grace_s` (600s), revives < 2 | `agent-manager revive <session>` plus a send of "continue from your progress note; if near context exhaustion write the note, release and stop". The claim holder is unchanged. |
| Limits reached | Entry becomes `escalated`, and the lease holder is notified once (existing durable notification). |

### 5. Idle release

A session is stopped with `am_kill` (never archived) when either:
- its dispatched IMPL task is `done` and the session is not working for `idle_release_s` (300s); or
- it is an OpenCode worker session with no claim, not working, and idle for `idle_release_s`, and its name starts with `impl-`.

Sessions that are never stopped: architect sessions (Claude, Codex, Grok), terminals, and any session holding an unfinished claim. The existing "archived but still running" cleanup is unchanged. The log records `idle-release`.

### 6. Architect absence

Dispatch, continuation and idle release do not depend on the holder being available. Messages to an unavailable holder follow the existing durable-notification rules. The watchdog never finishes REVIEW tasks.

## Risks / Trade-offs

- **Too-eager launches during builds:** mitigated by the spacing, the load gate and the reserve.
- **A revived exhausted session may fail again:** capped at 2 revives, then escalation.
- **Killing a finished worker loses its in-memory context:** the conversation is preserved and revivable. Corrections usually get a fresh continuation anyway.
