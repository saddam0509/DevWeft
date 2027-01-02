// Pure empty-queue classifier (ops-continuous-scheduler-reliability D1):
// a deterministic function of task rows plus the tick's no-eligible reasons
// and blocked-transition reasons. No store or model calls — the same inputs
// always give the same classification, so restart ticks are identical.
//
// Precedence (design D1): complete > inactivity > awaiting-review > quota >
// recoverable-failure > unresolved-dependencies > missing-decomposition >
// owner-only. The payload groups every outstanding id by class so the
// headline class never hides the rest.
import type { TaskRow } from '../store/index.ts';
import type { QueueClassification, QueueClassificationKind } from './types.ts';

const TERMINAL: ReadonlySet<string> = new Set(['approved-merge', 'failed', 'rejected', 'cancelled']);

const OWNER_ACTIONS: Record<string, string> = {
  // R-K20 F6: a draft saved-as-draft waits for the owner's Mark ready.
  'draft-held': 'Mark the task ready when it is finished being edited',
  'secret-detected': 'Remove the secret from the branch diff and re-complete the task',
  'human-approval-required': 'A human must approve the protected-branch merge',
  'skill-refused': 'Approve the selected skill (or remove it) so the task can be unblocked',
  'egm-review-blockers': 'Resolve the review blockers recorded for this task',
  'checks-failed': 'Read the failing check output, fix the cause, then resume the task',
  'unmet-decision': 'Record the outstanding human decision',
  // ORC-11: a fresh install has no runner; the one fix is the free gateway recipe.
  'no-runner-configured': 'Configure a runner: let workers use the free router (Setup › Free models), or devweft recipe apply omniroute-gateway --confirm-overlay',
};

/** Human action needed for an owner-only blocked reason (D4 wording). */
export function ownerActionFor(reason: string | undefined): string {
  if (!reason) return 'Supply the missing human decision or approval';
  return OWNER_ACTIONS[reason] ?? `Clear the recorded blocker (${reason})`;
}

/**
 * True when a no-eligible reason set contains a quota signal
 * (limit-paused / signed-out / denied / same-provider recovery wait). A
 * mixed set (e.g. the first candidate is also over a spend cap) still
 * names the wait: with no different candidate available the task waits
 * on quota, whatever else the first candidate also lacks (D1 step 3).
 */
export function isQuotaReasons(reasons: string[] | undefined): boolean {
  if (!reasons || reasons.length === 0) return false;
  return reasons.some((r) => r === 'limit-paused' || r === 'signed-out' || r === 'denied' || r.startsWith('same-provider') || r.startsWith('candidate-paused'));
}

/** Fields missing from a task row's decomposition (objective/acceptance criteria). */
export function missingFieldsOf(row: TaskRow): string[] {
  const missing: string[] = [];
  if ((row.objective?.trim().length ?? 0) === 0) missing.push('objective');
  if ((row.acceptanceCriteria?.trim().length ?? 0) === 0) missing.push('acceptanceCriteria');
  return missing;
}

/** Dependency ids of a row (from the row JSON, the promotion-time source). */
export function dependencyIdsOf(row: TaskRow): string[] {
  return Array.isArray(row.dependencies) ? (row.dependencies as string[]) : [];
}

export interface ClassifyInput {
  /** This tick's `no-eligible-candidate` reasons per task id. */
  noEligibleReasons: Record<string, string[]>;
  /** True when this tick leased the project (no empty-queue verdict). */
  leasedThisTick: boolean;
  /** An expired lease pending sweep exists in the project. */
  expiredPending: boolean;
  /** Retry bound for the recoverable-failure check. */
  maxAttempts: number;
  /** Latest blocked-transition reason per task id (owner-only evidence). */
  blockedReasons?: Record<string, string>;
  /** Human action per owner-only reason (defaults via `ownerActionFor`). */
  blockedActions?: Record<string, string>;
}

/**
 * Classify one project's post-tick rows. Returns `null` when work was leased
 * this tick (no empty-queue verdict — design D1 post-state rule). Rows are
 * the project's current store rows in id order.
 */
export function classifyEmptyQueue(
  rows: TaskRow[],
  input: ClassifyInput,
): Omit<QueueClassification, 'projectId'> | null {
  if (input.leasedThisTick) return null;
  const sorted = [...rows].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const outstanding = sorted.filter((r) => !TERMINAL.has(r.status));
  const taskIds = outstanding.map((r) => r.id);
  const groups: Record<string, { taskIds: string[]; reasons: string[] }> = {};
  const add = (kind: QueueClassificationKind, id: string, reason: string): void => {
    const group = groups[kind] ?? (groups[kind] = { taskIds: [], reasons: [] });
    if (!group.taskIds.includes(id)) group.taskIds.push(id);
    if (!group.reasons.includes(reason)) group.reasons.push(reason);
  };

  const byId = new Map(sorted.map((r) => [r.id, r]));
  const depStatus = (depId: string): string => byId.get(depId)?.status ?? 'missing';

  // Group every outstanding task by the class that names its wait.
  for (const row of outstanding) {
    const reasons = input.noEligibleReasons[row.id];
    switch (row.status) {
      case 'leased':
      case 'running':
        add('inactivity', row.id, `task ${row.id} is ${row.status}`);
        break;
      case 'awaiting-review':
      case 'reviewed':
        add('awaiting-review', row.id, `task ${row.id} awaits review`);
        break;
      case 'retryable':
        if ((row.attempt ?? 0) < input.maxAttempts) {
          add('recoverable-failure', row.id, `task ${row.id} is retryable with attempts remaining`);
        }
        break;
      case 'ready': {
        const rs = reasons ?? [];
        if (isQuotaReasons(rs)) {
          for (const r of rs) add('quota', row.id, `${row.id}: ${r}`);
        } else {
          // Config waits (not-listed / no-tool-calls) are configuration
          // issues, not quota — classify as owner-only so the headline is
          // honest about what the operator must fix (allowedRunners, tool
          // call support), not a provider quota (D4).
          for (const r of rs) add('owner-only', row.id, `${row.id}: ${r}`);
        }
        break;
      }
      case 'draft': {
        const deps = dependencyIdsOf(row);
        const unsatisfied = deps.filter((d) => byId.get(d) === undefined || !['reviewed', 'integrated', 'approved-merge'].includes(depStatus(d)));
        if (unsatisfied.length > 0) {
          for (const d of unsatisfied) add('unresolved-dependencies', row.id, `${row.id} depends on ${d} (${depStatus(d)})`);
        } else if (missingFieldsOf(row).length > 0) {
          add('missing-decomposition', row.id, `${row.id} is missing ${missingFieldsOf(row).join(', ')}`);
        }
        break;
      }
      case 'blocked': {
        const deps = dependencyIdsOf(row);
        const unsatisfied = deps.filter((d) => byId.get(d) === undefined || !['reviewed', 'integrated', 'approved-merge'].includes(depStatus(d)));
        if (unsatisfied.length > 0) {
          for (const d of unsatisfied) add('unresolved-dependencies', row.id, `${row.id} depends on ${d} (${depStatus(d)})`);
        } else {
          const reason = input.blockedReasons?.[row.id];
          const action = input.blockedActions?.[row.id] ?? ownerActionFor(reason);
          add('owner-only', row.id, reason ? `${row.id}: ${reason} — ${action}` : `${row.id}: ${action}`);
        }
        break;
      }
      case 'checkpointed':
        add('recoverable-failure', row.id, `task ${row.id} is checkpointed and returns to ready next tick`);
        break;
      default:
        break;
    }
  }
  if (input.expiredPending) {
    for (const row of outstanding) {
      if (row.status === 'ready' || row.status === 'retryable' || row.status === 'draft') {
        add('recoverable-failure', row.id, `task ${row.id} has an expired lease pending sweep`);
      }
    }
  }

  // Terminal rows never join a group; complete requires all-terminal (or none).
  if (outstanding.length === 0) {
    return {
      classification: 'complete',
      taskIds: sorted.map((r) => r.id),
      reasons: [],
      groups: {},
    };
  }

  const precedence: QueueClassificationKind[] = [
    'inactivity',
    'awaiting-review',
    'quota',
    'recoverable-failure',
    'unresolved-dependencies',
    'missing-decomposition',
    'owner-only',
  ];
  for (const kind of precedence) {
    const group = groups[kind];
    if (group && group.taskIds.length > 0) {
      return { classification: kind, taskIds, reasons: [...group.reasons], groups };
    }
  }
  // Outstanding rows with no named wait (e.g. ready with non-quota reasons):
  // `quota` only when a reason is actually a quota signal; config waits
  // (`not-listed`, `no-tool-calls`) classify as `owner-only` so the
  // headline is honest about what the operator must fix (allowedRunners,
  // tool call support), not a provider quota (D4).
  const anyReasons = Object.values(input.noEligibleReasons).flat();
  if (anyReasons.length > 0) {
    let hasQuota = false;
    for (const [id, rs] of Object.entries(input.noEligibleReasons)) {
      for (const r of rs) {
        if (isQuotaReasons([r])) {
          hasQuota = true;
          add('quota', id, `${id}: ${r}`);
        } else {
          add('owner-only', id, `${id}: ${r}`);
        }
      }
    }
    return hasQuota
      ? { classification: 'quota', taskIds, reasons: [...(groups['quota']?.reasons ?? [])], groups }
      : { classification: 'owner-only', taskIds, reasons: [...(groups['owner-only']?.reasons ?? [])], groups };
  }
  return { classification: 'inactivity', taskIds, reasons: ['awaiting the next tick'], groups };
}
