// Restart reconciliation (ADR-017, M1-12): before the first scheduler tick
// or dispatch after a controller restart, persisted leases/attempts are
// reconciled against the operating system. Confirmed-gone attempts are
// interrupted + released atomically (`ready`, checkpoint/checkout kept);
// verified-live trees are stopped first, then interrupted the same way;
// attempts whose identity cannot be proven (unreadable / legacy rows) are
// recorded `attempt-ambiguous` and left blocked — never a parallel worker.
// The pass is idempotent: a second restart records nothing new. Node
// built-ins only; the only process signals go through the injected stopper
// (default: whole process group of the recorded pid).
import { readFileSync } from 'node:fs';
import type { Controller, ProcessIdentityProbe, ReconcileOptions, ReconcileOutcome } from './types.ts';
import type { Store } from '../store/index.ts';
import { reconcileLeadership } from '../leadership/index.ts';

const BOOT_ID_PATH = '/proc/sys/kernel/random/boot_id';

/**
 * The default Linux identity probe. A match requires all three facts equal:
 * the pid exists, its start ticks (`/proc/<pid>/stat` field 22) match, and
 * the boot id matches. Missing pid or a different boot id proves the process
 * is gone; anything unreadable (no procfs, no boot id, pid alive but ticks
 * unreadable) is `ambiguous` — never a guess.
 */
export function createLinuxProcessIdentityProbe(): ProcessIdentityProbe {
  return {
    check(pid, startTicks, bootId) {
      let currentBootId: string;
      try {
        currentBootId = readFileSync(BOOT_ID_PATH, 'utf8').trim();
      } catch {
        return 'ambiguous';
      }
      if (currentBootId !== bootId) return 'gone';

      let stat: string;
      try {
        stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code === 'ENOENT') return 'gone';
        return 'ambiguous';
      }
      // Field 2 (comm) may contain spaces/parens; fields after the closing
      // paren are numbered from field 3, so field 22 is index 19 there.
      const close = stat.lastIndexOf(')');
      if (close < 0) return 'ambiguous';
      const fields = stat.slice(close + 2).split(/\s+/);
      const ticksRaw = fields[19];
      if (ticksRaw === undefined || !/^\d+$/.test(ticksRaw)) return 'ambiguous';
      let ticks: bigint;
      try {
        ticks = BigInt(ticksRaw);
      } catch {
        return 'ambiguous';
      }
      return ticks === startTicks ? 'live' : 'gone';
    },
  };
}

/** Default tree stop: SIGTERM the recorded pid's process group, then SIGKILL. */
async function defaultStopProcessTree(pid: number): Promise<void> {
  const killGroup = (signal: NodeJS.Signals): void => {
    try {
      process.kill(-pid, signal);
      return;
    } catch {
      // Not a group leader (or already gone): signal the pid itself.
    }
    try {
      process.kill(pid, signal);
    } catch {
      // Already gone — the tree is stopped either way.
    }
  };
  killGroup('SIGTERM');
  await new Promise((resolve) => setTimeout(resolve, 200));
  killGroup('SIGKILL');
}

/**
 * Reconcile every open attempt (tasks in `leased`/`running` with a lease
 * row) before dispatch. `store.listOpenAttempts()` surfaces legacy leases
 * with null identity; those never reach the probe (unprovable ⇒ ambiguous).
 * Ambiguous attempts record one `attempt-ambiguous` event per token (a
 * repeated restart records nothing new) and keep their lease and checkout.
 *
 * Returns the outcome directly when no verified-live tree needs stopping;
 * when a stopper must run it returns a promise for the outcome instead
 * (stop first, then interrupt that attempt).
 */
export function reconcileStartup(
  store: Store,
  controller: Controller,
  options: ReconcileOptions = {},
): ReconcileOutcome | Promise<ReconcileOutcome> {
  void controller; // reconciliation is a store-level pass over durable rows
  const probe = options.probe ?? createLinuxProcessIdentityProbe();
  const stopProcessTree = options.stopProcessTree ?? defaultStopProcessTree;
  const outcome: ReconcileOutcome = { interrupted: [], ambiguous: [] };

  // Leadership (M2-06): reconcile every configured/leased project from stored
  // rows — kept when unexpired and eligible, otherwise handed over or vacant.
  if (options.leadership) {
    const raw = options.leadership.candidates;
    const list = typeof raw === 'function' ? raw() : raw;
    const deps = {
      now: options.leadership.now,
      candidates: list ?? [],
      eligibilityFor: options.leadership.eligibilityFor,
      leaseTtlMs: options.leadership.leaseTtlMs,
      minHoldMs: options.leadership.minHoldMs,
      successorOrder: options.leadership.successorOrder,
    };
    const projectIds = new Set<string>();
    for (const cfg of store.listLeadershipConfigs()) projectIds.add(cfg.projectId);
    for (const lease of store.listLeadershipLeases()) projectIds.add(lease.projectId);
    const entries: NonNullable<ReconcileOutcome['leadership']> = [];
    for (const projectId of [...projectIds].sort()) {
      const result = reconcileLeadership(store, projectId, deps);
      entries.push({ projectId, action: result.action, holder: result.holder, token: result.token });
    }
    outcome.leadership = entries;
  }
  const liveStops: Array<{ taskId: string; owner: string; token: number; pid: number }> = [];

  for (const attempt of store.listOpenAttempts()) {
    const { taskId, owner, token } = attempt;
    const identityMissing =
      attempt.pid === null || attempt.startTicks === null || attempt.bootId === null || attempt.bootId === '';

    let verdict: 'gone' | 'live' | 'ambiguous';
    if (identityMissing) {
      verdict = 'ambiguous';
    } else {
      verdict = probe.check(attempt.pid as number, attempt.startTicks as bigint, attempt.bootId as string);
    }

    if (verdict === 'ambiguous') {
      const already = store
        .listEvents({ projectId: attempt.projectId })
        .some(
          (e) =>
            e.kind === 'attempt-ambiguous' &&
            e.taskId === taskId &&
            (e.payload as { token?: number } | null)?.token === token,
        );
      if (!already) {
        store.appendEvent({
          projectId: attempt.projectId,
          taskId,
          kind: 'attempt-ambiguous',
          actor: 'scheduler',
          payload: {
            token,
            owner,
            reason: identityMissing ? 'identity-unreadable' : 'identity-ambiguous',
            pid: attempt.pid,
          },
        });
      }
      outcome.ambiguous.push({ taskId, token, owner });
      continue;
    }

    if (verdict === 'live') {
      liveStops.push({ taskId, owner, token, pid: attempt.pid as number });
      continue;
    }

    const interrupted = store.interruptAttempt({
      taskId,
      owner,
      token,
      reason: 'worker-gone',
      outcome: 'gone',
    });
    if (interrupted) {
      outcome.interrupted.push({ taskId, token, owner, outcome: 'gone' });
    }
  }

  if (liveStops.length === 0) return outcome;

  return (async () => {
    for (const stop of liveStops) {
      await stopProcessTree(stop.pid);
      const interrupted = store.interruptAttempt({
        taskId: stop.taskId,
        owner: stop.owner,
        token: stop.token,
        reason: 'worker-live-stopped',
        outcome: 'live-stopped',
      });
      if (interrupted) {
        outcome.interrupted.push({ taskId: stop.taskId, token: stop.token, owner: stop.owner, outcome: 'live-stopped' });
      }
    }
    outcome.interrupted.sort((a, b) => (a.taskId < b.taskId ? -1 : a.taskId > b.taskId ? 1 : 0));
    return outcome;
  })();
}
