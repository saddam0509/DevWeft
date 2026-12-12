# ADR-040: Architect lease file with deterministic failover and handback

Status: Accepted 2026-12-10 under the owner's core rule ("No need to wait for my (owner) approval. Keep developing continuously."), at the owner's request to fix automatic architect failover. Amends [ADR-039](ADR-039-DEVELOPMENT-OPERATIONS.md) §5. Development operations only, not a product feature; the product's leadership lives in the `architect-leadership` specification.

## Context

On 2026-12-10 the watchdog detected a dead worker and messaged the architect, but the Claude architect had exhausted its five-hour quota. Agent Manager reported it as `errored` from 08:30 to 09:11 UTC; a message at 08:59 woke it only to error again. The Codex backup stayed idle. Development stopped until the owner returned.

Verified facts ([failover evidence](../research/evidence/agent-manager-architect-failover.md)):

- ADR-039 §5 makes a queue task, `LEASE architect`, the leader lease. In Agent Manager 0.50.0 (the latest stable release, checked 2026-12-10) only the claiming session can release a claim. Stopping a session keeps its claims; deleting it releases them but destroys the session record. Upstream issue wainmann/agent-manager#1128 ("free claims of dead sessions") is open, and the nightly release notes mention no fix. An exhausted holder therefore blocks any takeover.
- Lifecycle hooks report `session_state` transitions (`working`, `idle`, `finished`, `errored`) with no quota reason. The pane text carries the limit message and the reset time.
- Sessions carry `AGENT_MANAGER_SESSION_ID`. Agent Manager can spawn and revive Claude, Codex, OpenCode and Cursor CLI (`cursor-agent`) sessions, and the watchdog can message sessions from its managed terminal.

## Decision

1. **One authority: a lease file.** `$DEVWEFT_WATCHDOG_HOME/architect-lease.json` (machine-local, mode 0600) is the only architect lease. It holds `{epoch, holder, holder_name, role, state, since, reason, history}`.
   - It is written atomically (temp file and rename) under an exclusive file lock, and only by:
     - the watchdog's failover and handback transitions;
     - the cooperative CLI run by the current holder (`lease handover --to`, `lease handback-ready`, `lease hold`).
   - The `LEASE architect` queue task is retired: the current holder finishes it during migration, and nothing reads it afterwards. There is never a second leadership record.
2. **Roster, resolved dynamically.** The watchdog config lists architects by session name, in order: `primary` (`architect`, Claude), then `backups` (`architect-backup` Codex, then `architect-backup-grok` native Grok). Each pass resolves names to live session ids, so a respawned session keeps its role. A backup is eligible only when its session exists or can be revived, its agent process is alive, and it is not itself errored or showing a limit message. The Cursor Unified CLI alias (`architect-backup-cursor`) was retired as tertiary after native Grok cutover (OpenSpec `ops-am-grok-status-delivery`, 2026-12-12); native Grok uses Agent Manager queued delivery, not the Cursor direct-type fallback.
3. **Unavailability, not inactivity.** For the lease holder only, the watchdog classifies each pass:
   - `dead`: the session is missing, archived or dead, or its agent process is gone;
   - `quota`: the pane shows a usage-limit or rate-limit message while the state is `errored` or `idle`;
   - `context`: the pane shows a context-exhaustion message;
   - `errored-sustained`: `errored` with no known cause;
   - otherwise `available`.

   Pane text counts only in the last 12 lines of an `errored` session; an idle session is `context` only on the agent's own "prompt/conversation is too long" error, because an idle architect's conversation routinely quotes limit phrases. `working` is available unless a confirmed quota episode for that roster name is still uncleared (future reset deadline, or passed deadline without correlated post-reset recovery evidence); a bare `working` report or worker message must never clear a confirmed quota on its own. Idleness is never unavailability. Failover requires the same unavailable class on consecutive passes for a confirmation window: 3 minutes for `dead`, `quota` and `context`, and 15 minutes for `errored-sustained`. Brief API errors therefore never trigger it. Nothing fails over while the watchdog is paused (an intentional development pause) or while the holder has declared a hold (`lease hold --reason --until`). (Narrowed 2026-12-12 under lease epoch 9 for `ops-watchdog-quota-hardening`; previously "`working` is always available".)
4. **Failover.** The watchdog:
   - increments the epoch and makes the first eligible backup the holder;
   - revives it if it is stopped;
   - sends it one activation message: it is now the architect at that epoch, must run `lease check`, read ARCHITECT-HANDOVER and continue the queue;
   - queues a standby notice for the previous holder.

   Success means the backup runs `lease ack` within 10 minutes. It is not success merely because the message was delivered. Without an ack, the watchdog tries the next backup once. If none acks, it records `no-architect` and stops trying. Workers are never touched and keep running under their own claims.
5. **Fencing.**
   - `lease check` exits 0 only for the holder, and prints the epoch. Every architect runs it before assigning tasks, claiming REVIEW tasks, approving, or integrating, and again after any interruption.
   - Machine-local git hooks (`pre-commit`, `pre-merge-commit`, `pre-push`), installed by `lease install-git-hooks`, refuse commits, merges and pushes from any roster architect that is not the holder. Workers and the owner's own shell are unaffected.
   - The watchdog reports a REVIEW claim taken by a non-holder architect.
6. **Handback.**
   - A quota-stopped Claude stays `errored` until a message wakes it. While a backup holds the lease, the watchdog sends the unavailable primary a probe (every 30 minutes, at most 12 per epoch) stating that it is not the architect and must only run `lease check`.
   - When the primary has been classified available for 10 consecutive minutes (and past any reset time it showed), the lease enters `handback-pending` and the backup is asked to reach a safe checkpoint: no merge in progress, a clean integration worktree, and its own REVIEW claims finished or released. It then runs `lease handback-ready`.
   - If the backup holds no REVIEW claims and is idle with a clean tree on two passes, the watchdog treats that as the checkpoint.
   - The watchdog then increments the epoch, makes the primary the holder, sends it an activation message (it must run `lease check` before resuming), and tells the backup to return to standby.
7. **Loop limits.**
   - Messages are de-duplicated per epoch.
   - Each backup is tried at most once per epoch.
   - There are at most three transfers in any two hours; beyond that the watchdog freezes failover and records it, until a human or the holder resets it.
   - Every transition is appended to `history` and the watchdog log.
8. **Zero routine tokens.** Detection, classification, transfers and hooks are deterministic Python and shell. Tokens are spent only by the architect that is activated to work.

## Consequences

- Unattended failover and handback work despite the Agent Manager stale-claim limitation, without touching its database, deleting sessions or impersonating anyone.
- An architect returning from a quota stop cannot integrate while it is not the holder: the git hooks refuse, and `lease check` tells it so. Queue claims already held by the old holder stay with it; workers' IMPL claims are unaffected.
- If the machine reboots, the lease file persists. The watchdog re-reads it, and the holder must still `lease check` before acting.
- Cursor's first launch registers the Agent Manager MCP server in `~/.cursor/mcp.json`; this is Agent Manager's documented behaviour.

Demonstrated 2026-12-10 with disposable sessions: [failover evidence](../research/evidence/agent-manager-architect-failover.md#automatic-failover-drill-2026-12-10-adr-040).

## Reversal

Stop the watchdog's failover (`config failover: false`), remove the git hooks with `lease uninstall-git-hooks`, and recreate a `LEASE architect` queue task claimed by the active architect. ADR-039 §5 then applies again.

## Ordered recovery amendment

Automatic recovery considers Claude, Codex, then native Grok (`architect-backup-grok`). A voluntary handback requires explicit readiness for the current epoch and exact target session, with fresh availability and a safe Git and review checkpoint. Recovery probes are bounded and activation remains subject to acknowledgement. Queued and answered messages do not replace lease acknowledgement.

## Native Grok tertiary cutover (2026-12-12)

Live machine-local config: `backups: ["architect-backup", "architect-backup-grok"]` with `backup_tools.architect-backup-grok = grok`. OA-22 authorised native Grok visibility. Agent Manager cannot resume an existing Cursor Unified CLI conversation into a native Grok session — that continuity gap is recorded; cutover proceeded on verified identity, entitlement, queued delivery and lease fencing instead. Epoch 9 failover activated `f1c1843a` (`architect-backup-grok`) after Codex quota; Cursor `2cdb5708` was stopped then archived with its inbox preserved (no replay). Rollback: restore `architect-backup-cursor` as the sole tertiary in config, revive or recreate that session, and leave Grok off-roster. Evidence: [failover evidence — native Grok cutover](../research/evidence/agent-manager-architect-failover.md#native-grok-tertiary-cutover-2026-12-12).
