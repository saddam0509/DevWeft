## 1. Dispatch list (tests first)

- [ ] 1.1 `dispatch.json` load/save (0600, atomic write) and the `dispatch add|list|remove|pause|resume` subcommands with validation (task exists and not done; worktree under root; slug/branch regex). Tests: valid add, each refusal, remove, pause flag.

## 2. Decision (pure, tests first)

- [ ] 2.1 `dispatch_decision(snapshot, tasks, entries, state, cfg, now, avail_gib, load1, ncpu)` returns launch/relaunch/revive/escalate/idle-release actions plus deferral reasons. Fixture tests cover every gate (memory, load, max_workers, spacing, paused, lease invalid), oldest-first, one launch per check, dependency gating, continuation rows, recovery limits, idle-release inclusions and exclusions (architects, terminals, claim holders).

## 3. Actions

- [ ] 3.1 Execute actions in active mode only: worktree add (never force), spawn with the constant tool/model, revive plus continue message, am_kill for idle release. Log `dispatch-launch`, `dispatch-relaunch`, `dispatch-revive`, `dispatch-escalate`, `idle-release`. `check --dry-run` prints actions without performing them.
- [ ] 3.2 `status` includes `dispatch`: entries, the last decision and reasons, live worker count, `max_workers`.
- [ ] 3.3 Config defaults: `max_workers` 4, `worker_reserve_gib` 2.0, `dispatch_spacing_s` 180, `stall_grace_s` 600, `idle_release_s` 300, `worktrees_root` = sibling `DevWeft-worktrees`.

## 4. Docs

- [ ] 4.1 ARCHITECT-HANDOVER: dispatch commands. WORKER-PROCEDURE: the continuation prompt and the 75% release rule. ADR-039 consequence note (owner instruction 2026-12-14).

## 5. Verify

- [ ] 5.1 `python3 -m unittest` for the watchdog tests; `check --dry-run` against the live snapshot shows the expected decisions; `openspec validate watchdog-auto-dispatch --strict`.
