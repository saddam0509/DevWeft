# Architect failover evidence

Verified 2026-12-09 on Agent Manager 0.50.0 and Codex CLI 0.174.0. This covers the tools used to develop DevWeft. The product's leadership requirements remain in the `architect-leadership` specification.

| Capability | Observation |
|---|---|
| Agent Manager connectivity | The Codex session is registered. MCP listed sessions and queue tasks, read the Claude pane, and delivered messages to the original Claude and OpenCode sessions. |
| Quota detection | Claude reported a five-hour quota stop and a 20:20 Asia/Dhaka reset. The manager reported the generic `errored` state. Its documented hooks expose state transitions and reasons, with no quota-specific event or reset timer. The live configuration has no lifecycle hook file. |
| Persistent ownership | Verified on Agent Manager 0.50.0: architect session `92f67aac` is the sole holder of lease `d633bdc7`. Codex's holder-only release request was refused because Codex is not the holder. The original session received a lease-only recovery message and again reported the quota limit; Claude's delivered release request hit quota again. |
| Interrupted task recovery | The M1-11 implementation claim stayed with the exhausted worker. After the continuation saved its work, the original worker returned and finished its own claim: IMPL `679edee1` is done and REVIEW `4e5c0d65` is pending/unblocked. The two sessions and their files were preserved. |
| Independent activation | Agent Manager can start or revive a session independently of a quota-limited architect. A pending task does not dispatch a worker. No configured mechanism maps a provider quota event to a backup activation. |
| Leadership transfer and handback | The holder can release its claim and the successor can then claim it. Session messages support delivery and acknowledgement. Quota exhaustion supplies no native lease expiry, automatic transfer or stale-holder override. |

## Operating implications

Agent Manager's upstream [stale-claim issue](https://github.com/wainmann/agent-manager/issues/1128) explains that even stopping a session leaves its claims held. Deleting a session releases them as a side effect and would remove the session record. Do not use deletion as a handover substitute. An errored pane, dead pane or reset time alone does not authorize takeover.

The safe supported path is cooperative release by the holder followed by an atomic claim and queue readback. Until release, the deputy may collect evidence and prepare review material. Architectural approval, dispatch and integration remain behind the existing lease. If the holder recovers while it still owns the lease, verify a positive response and read back ownership before it resumes. Existing approved workers may complete implementation under their own claims.

File reservations expire, but their documented role is advisory edit coordination. They cannot fence architectural approvals or take ownership of the existing queue claim. If both architects are unavailable, preserve finished IMPL tasks for review and leave downstream dependencies gated. Bounded session waits and delivery status report communication progress. A delivered message still needs an explicit reply to establish readiness.

The existing optional owner action OA-6 covers a lifecycle observation hook. A generic status hook can expose that a session entered `errored`, but does not provide reliable quota classification, claim transfer, or handback. Native unattended failover needs a supported way to reclaim ownership without removing the preserved session, with separate checks for backup readiness and primary recovery.

## Watchdog validation, 2026-12-10

Agent Manager 0.50.0, Linux. Tool: `scripts/ops/devweft_watchdog.py`.

- **Unit and mutation tests:** 25 deterministic tests (`python3 -m unittest scripts/ops/test_devweft_watchdog.py`) cover:
  - hook append and duplicate suppression; intentional kill vs crash;
  - failed, waiting, idle-holding, stalled and blank-start workers;
  - architect identification and blockers;
  - the de-duplication and two-attempt recovery cap; pause; memory thresholds;
  - orphan verdicts, with real disposable processes for PID identity and SIGTERM→SIGKILL;
  - single instance, stop and restart.

  All 10 mutants of the safety checks were caught.
- **Live, disposable sessions only (no prompts, no tokens):**
  - Hooks loaded without restarting the manager. `session_start`, `session_state` (with `spawned_by`), `session_kill` (`reason: kill`) and `session_archive` were captured.
  - A native kill was recognised as intentional; nothing was sent.
  - SIGKILL of a pane shell gave `dead` without a kill request. The watchdog messaged the lease holder about 20 s later (message 59, sent from the managed terminal). It was delivered into the architect's conversation at the end of that turn. Its second line counted the earlier intentional kill as a startup failure and used up a recovery attempt; both were fixed before activation.
  - SIGKILL of the OpenCode agent left the pane at a shell, and the manager reported `finished`, not `dead`. The watchdog therefore also checks the pane's process tree for the agent.
  - A native `kill` stopped the whole process tree, including `serve --stdio` and `opencode-pty`. `archive` from the CLI left the pane running; the watchdog's native kill then stopped all 81 processes of that tree and kept the row.
  - A reparented, SIGTERM-ignoring fake stdio server attributed to a dead session was killed with its child. An unattributed one was left alone, and so were OpenCode's shared `serve --service`, both architects and the watchdog.
  - Running `task list` inside a managed terminal works. Terminals carry no `AGENT_MANAGER_SESSION_ID`; the manager identifies them by their tmux pane.
- **Not verified:** whether the 2026-12-09 orphans were attributed; behaviour after a reboot; real memory pressure (thresholds tested with injected values).

Sources: [Agent Manager 0.50.0 queues and sessions](https://github.com/wainmann/agent-manager/blob/v0.50.0/docs/usage.md#waiting-and-the-shared-task-list), [lifecycle hook payload](https://github.com/wainmann/agent-manager/blob/v0.50.0/docs/configuration.md#lifecycle-hooks), [ADR-039](../../decisions/ADR-039-DEVELOPMENT-OPERATIONS.md).

## Automatic failover drill, 2026-12-10 (ADR-040)

Agent Manager 0.50.0 (latest stable; upstream stale-claim issue wainmann/agent-manager#1128 still open, no supported claim recovery), Linux, `scripts/ops/devweft_watchdog.py` at merge 79d3ecd. Disposable sessions `drill-primary` (0a61a912) and `drill-backup` (6d289b21), both OpenCode on the free route, in a throwaway git repo, with a separate watchdog home and a copy of the script whose default home pointed at it. The live watchdog home, real sessions and real queue were never touched.

| Step | Observation |
|---|---|
| Intentional pause | `drill-primary`'s agent was SIGKILLed while the drill watchdog was paused. Four passes over about 105 s (window 60 s): every pass `nothing/paused`; lease stayed epoch 1. |
| Detection and transfer | After `resume`, the first pass classified the primary `dead` (confirmed since the kill) and transferred: epoch 2, holder `drill-backup`. Exactly one activation and one standby message; later passes sent nothing. |
| Backup active without owner | `drill-backup` ran `lease check` (exit 0, epoch 2) and `lease ack` itself; the lease recorded `acked_epoch` 2. Success was judged by the ack, not by delivery. |
| One authority | Git guard: commit as `drill-primary` refused ("not the lease holder; the holder is drill-backup at epoch 2"), as `drill-backup` allowed; `lease check` exit 3 vs 0. |
| Workers unaffected | The nine real `impl-*` worker sessions had the same states before and after (one moved finished→idle by its own activity). |
| Primary returns | The first `agent-manager revive` typed its restart into the bare shell left by the SIGKILL and failed (`command not found`); the watchdog correctly kept the primary `dead` and did not hand back. A second revive started the agent. |
| Controlled handback | About 75 s after the agent was alive (window 60 s): `handback-pending`, request sent to the backup, which verified a clean tree, no merge and no task claims and ran `lease handback-ready` (09:40:05Z); next pass `handback`: epoch 3, holder `drill-primary`, which ran `lease ack` (acked 3). |
| Backup to standby | `drill-backup` reported standby; its `lease check` exits 3 and its commit is refused; the primary's commit is allowed. |

Defects found by the architect's review and the drill, fixed with tests before merge:
- Limit phrases were matched anywhere in an idle pane, so an architect discussing quotas would be failed over. Now only an `errored` session's last 12 lines count; an idle session counts only Claude's own "prompt/conversation is too long" error.
- A quota-stopped Claude stays `errored` until a message wakes it (08:59 and 09:11 events on 2026-12-10), so handback could never start. The watchdog now sends the unavailable primary a bounded probe (every 30 min, at most 12 per epoch) telling it that it is not the architect.
- `lease init` stored the session id as the holder name, so class history never matched and failover never fired (found live; the unit fixture had masked it). Init now records the name and role; the planner keys history by the roster name.

Not demonstrated live: a real quota exhaustion (covered by deterministic tests on the exact 2026-12-10 Claude text), Codex or Cursor as the activated backup (Cursor waits on OA-18), and a reboot.

Live state after the drill: the lease file holds `architect` (92f67aac) at epoch 1, acked; git guard installed in the DevWeft repository; queue task `LEASE architect` (d633bdc7) finished and retired; Cursor backup session `architect-backup-cursor` (0c809460) waiting on OA-18.

**Drill side effect (found after the drill).** The drill sessions share the real Agent Manager queue. After the handback, `drill-primary` followed its activation text ("continue the queue") and claimed the real `REVIEW M6-01` task (656fc743) before it was stopped; it made no commits (git history since the drill holds only the architect's commits). The archived session could not release, so the completed REVIEW task was deleted per ADR-039 §2 and recorded on #50. Fixes: the watchdog now reports a REVIEW claim held by *any* session other than the lease holder (before, only roster architects), and the end-to-end tests no longer read the real repository's git state (handback had passed only while that tree was clean). A future drill must tell its sessions not to claim queue tasks.

## Native Grok tertiary cutover, 2026-12-12

OpenSpec change `ops-am-grok-status-delivery` tasks 1.2–1.4 closed by lease holder `f1c1843a` (epoch 9).

| Check | Result |
|---|---|
| OA-22 CLI visibility | Resolved 2026-12-12; native Grok enabled in Agent Manager |
| Account entitlement | Live session `architect-backup-grok` / `f1c1843a` holds lease epoch 9 (acked) |
| Local conversation resume | **Unsupported:** Agent Manager has no attach/history-import for the prior Cursor Unified CLI conversation id into native Grok. Limitation recorded; cutover did not depend on resume |
| Replacement verification | Identity, `working` status, queued activation delivery, `lease check`/`lease ack` on epoch 9 |
| Roster cutover | Machine-local `config.json`: `backups=["architect-backup","architect-backup-grok"]`, `backup_tools.architect-backup-grok=grok` |
| Preserve Cursor | Session `2cdb5708` (`architect-backup-cursor`) killed then archived; inbox retained; superseded leadership commands not replayed |
| Tests | `python3 -m unittest scripts.ops.test_devweft_watchdog` — 169 OK (incl. Correction4EndToEnd + DirectTypeDelivery Grok cases) |
| OpenSpec | `openspec validate ops-am-grok-status-delivery --strict` pass; `--all --strict` 45/45 before archive |

**Rollback:** set tertiary back to `architect-backup-cursor` / tool `cursor`, revive or recreate that archived session, remove `architect-backup-grok` from `backups` until re-verified.
