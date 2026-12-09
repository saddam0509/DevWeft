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
