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
- Integrated: M1-01, M1-03, M1-04, M1-05, M1-06, M1-07 and M1-08 (#17, #19–#24). `docs/foundation` has 286 tests and 35 valid specs, pushed.
- In flight, base 26e8281. Each task has a session, IMPL task, REVIEW task and worktree:

  | Task | Session | IMPL | REVIEW | Worktree |
  |---|---|---|---|---|
  | M1-04b (#30) | impl-m1-04b-store-writers 73b0aea6 | 1204a872 | b93888a3 | `../DevWeft-worktrees/m1-04b-store-writers` |
  | M1-09 (#25) | impl-m1-09-checkout e48ca74c | 820b72f1 | a65cef75 | `../DevWeft-worktrees/m1-09-checkout` |

- Integration helper: review the diff, then archive the change in the worktree, fix any `TBD` Purpose or requirement over 500 characters, commit, `git merge --no-ff` into `docs/foundation`, and rerun `npm run check` and `openspec validate --all --strict`. Only after that, finish the REVIEW task and close the issue.
- Next ready after review:
  - M1-11 CLI, after M1-04b;
  - M1-10 `process` ExecutionBackend, after M1-09;
  - M1-12 reconciliation, after M1-10;
  - M1-13 release gate, last.
