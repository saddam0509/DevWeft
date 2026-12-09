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
- Integrated: M1-01, M1-03 to M1-10 and M1-04b (#17, #19–#26, #30). `docs/foundation` has 345 tests and 35 valid specs, pushed.
- In flight:
  - M1-11 (#27) CLI, worktree `../DevWeft-worktrees/m1-11-cli`, base 7ab3913.
  - The first session, impl-m1-11-cli 26abce4b, ran out of context and still holds IMPL 679edee1.
  - A continuation session, impl-m1-11-cli-2 11e479bf, is working without a claim.
  - REVIEW 4e5c0d65 waits on 679edee1.
- Open item for M1-12: the MCP server process is a second store writer. Route it through the controller, or move the fence check inside the store transaction (see the M1-10 design review).

- Integration helper: review the diff, then archive the change in the worktree, fix any `TBD` Purpose or requirement over 500 characters, commit, `git merge --no-ff` into `docs/foundation`, and rerun `npm run check` and `openspec validate --all --strict`. Only after that, finish the REVIEW task and close the issue.
- Next ready after review:
  - M1-12 restart reconciliation and wiring of `serve` to the `process` backend, after M1-10 and M1-11;
  - M1-13 release gate, which the owner runs.
