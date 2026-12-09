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
- Lease: `LEASE architect` d633bdc7 is held by the Claude Code session 92f67aac.
  - It was kept through the five-hour quota stop on 2026-12-09.
  - Codex (architect-backup 4a0d0f77) gathered evidence and reviewed while it was paused, then handed back at 20:21. Codex is on standby.
- Integrated:
  - M1-01, M1-03 to M1-11 and M1-04b (#17, #19–#27, #30).
  - docs/codex-continuity: Codex OpenSpec skills, failover evidence and OA-11.
  - `docs/foundation` has 368 tests (+1 opt-in skip) and 36 valid specs, pushed.
- M1-11 decision: protected-merge approval is disabled in M1 (501 `protected-approval-unavailable`).
  - No trustworthy human authentication exists, and ADR-028 keeps protected merges with the owner.
  - A later milestone needs an authentication-bound approval before re-enabling it.
- M1-12 (#28) and M1-13 (#29, code) are integrated. Baseline 7cef225: 409 tests, release check ok, 35 specs.
  - #29 stays open, labelled awaiting-owner, until the owner runs scenarios 8, 9 and 10 (OA-11) and tags the release.
- Paused on OA-12: worker sessions cannot start. The orphaned `opencode serve --stdio` processes are recorded in OWNER-ACTIONS. After the owner clears them, start one worker on IMPL b647a0d0 with the standard prompt.
- In flight: M1-14 (#31), a reviewed local overlay file.
  - Without it no runner can be eligible, so `serve` cannot launch any worker.
  - Worktree `../DevWeft-worktrees/m1-14-reviewed-overlay`, base be84b28.
  - Worker impl-m1-14-reviewed-overlay cc27220b, IMPL b647a0d0, REVIEW ba0fd0d5.
- Drafted, not queued: the M2 priced-candidate resolution spec, on branch `docs/spec-m2-priced-candidate-resolution` (4efcddd). It is acceptable as written and is queued with M2.
- Next: after M1-14, the owner runs the release 0.1 scenarios. Then M2 starts, with the priced-candidate resolution draft and the agent-manager adapter (OA-3).

- Integration helper: review the diff, then archive the change in the worktree, fix any `TBD` Purpose or requirement over 500 characters, commit, `git merge --no-ff` into `docs/foundation`, and rerun `npm run check` and `openspec validate --all --strict`. Only after that, finish the REVIEW task and close the issue.
- Next ready after review:
  - M1-12 restart reconciliation and wiring of `serve` to the `process` backend, after M1-10 and M1-11;
  - M1-13 release gate, which the owner runs.
