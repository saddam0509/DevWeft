# Architect handover record

The single durable record an incoming architect (Claude Code primary, Codex standby) reads before acting. Rules: [ADR-039](../decisions/ADR-039-DEVELOPMENT-OPERATIONS.md) §5. Only the holder of the queue task `LEASE architect` writes here.

## Activation procedure (manual; automatic failover is not demonstrated)

1. `agent-manager task list --json`: find `LEASE architect`. If held by a live session, stop: there is already a leader.
2. If the holder is dead (`agent-manager sessions --json`, status `dead`), the owner confirms takeover. Then `agent-manager task release <lease-id>` from a shell, and `claim` it from the new architect session.
3. Read this file, then PROJECT-STATUS.md, SESSION-HANDOVER.md, AGENTS.md, [OWNER-ACTIONS](OWNER-ACTIONS.md).
4. `git status`, `git worktree list`, `openspec list`; review every IMPL task in state `done` whose REVIEW task is pending.
5. Continue the cycle in AGENTS.md.

## Current state (update at each checkpoint)

- Leader: Claude Code session `architect` (Agent Manager id 92f67aac).
- Integration branch: `docs/foundation` (local integration baseline; pushed non-force).
- Phase: M1 walking skeleton (issues #17–#29), integration-first per ADR-038.
- Queue: see `agent-manager task list`. In-flight worker sessions: see `agent-manager sessions`.
- Open owner actions: OA-1 to OA-6.
- Lease task: `d633bdc7` (held by 92f67aac).
- In flight since 2026-12-09, base de27931. Each task has a session, IMPL task, REVIEW task and worktree:

  | Task | Session | IMPL | REVIEW | Worktree |
  |---|---|---|---|---|
  | M1-03a | impl-m1-03a-platform 4cacbe34 | 5ee72be6 | f2fbc46c | `../DevWeft-worktrees/m1-03a-platform` |
  | M1-03b | impl-m1-03b-configuration ce796deb | 75adb879 | c35da364 | `../DevWeft-worktrees/m1-03b-configuration` |
  | M1-03c | impl-m1-03c-logging fd862126 | 10b628d8 | c68ab9fc | `../DevWeft-worktrees/m1-03c-logging` |
  | M1-05 | impl-m1-05-sandbox 4cc91a82 | ba27ad20 | f4895429 | `../DevWeft-worktrees/m1-05-sandbox-linux` |
  | M1-08 | impl-m1-08-eligible 65ddf044 | 53971d55 | 10a3a168 | `../DevWeft-worktrees/m1-08-eligible` |

- Next ready after review: M1-04 store, which needs M1-03.
