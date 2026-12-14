// Task state machine and scheduler (ADR-014 lifecycle, ADR-017 durable
// store, ADR-021 eligibility). One transition chokepoint owns `tasks.status`;
// the scheduler tick promotes drafts, leases only eligible candidates under
// global/per-project caps, and handles lease expiry. Worker calls are fenced
// through the store guard before any write. Reviews, attempts and lease
// liveness all read/write store rows (M1-04b) — a restarted controller ticks
// from the store alone. Node built-ins only; no network calls; no processes
// (worker spawning is M1-10, checkout is M1-09, restart reconciliation is
// M1-12).
import { eligible, recoveryCandidates } from '../models/index.ts';
import type { Candidate, EligibilityContext, SpendPolicy } from '../models/index.ts';
import type { Lease, Store, TaskRow } from '../store/index.ts';
import { classifyEmptyQueue, dependencyIdsOf, missingFieldsOf, ownerActionFor } from './classify.ts';
import { cleanNoteText } from './notes.ts';
import type { QueueClassification } from './types.ts';
import { reconcileLeadership } from '../leadership/index.ts';
import type { LeadershipDeps } from '../leadership/index.ts';
import { IllegalTransitionError, ValidationError } from './types.ts';
import type {
  CheckpointCallInput,
  Controller,
  ControllerOptions,
  ProjectSettings,
  SupervisionActivity,
  SupervisionRecentEvent,
  SupervisionRunningAttempt,
  SupervisionView,
  TaskInput,
  TaskStatus,
  TickResult,
  TransitionOptions,
} from './types.ts';

/** The declared edges (living `task-lifecycle` spec; archived design table). */
const ALLOWED: Readonly<Record<TaskStatus, readonly TaskStatus[]>> = {
  draft: ['ready', 'blocked', 'cancelled'],
  ready: ['leased', 'blocked', 'cancelled'],
  leased: ['running', 'ready', 'cancelled'],
  running: ['awaiting-review', 'blocked', 'checkpointed', 'retryable', 'ready', 'cancelled'],
  checkpointed: ['ready', 'cancelled'],
  blocked: ['ready', 'cancelled'],
  retryable: ['leased', 'failed', 'cancelled'],
  'awaiting-review': ['reviewed', 'rejected'],
  reviewed: ['integrated'],
  integrated: ['approved-merge'],
  'approved-merge': [],
  rejected: [],
  failed: [],
  cancelled: [],
};

/** Statuses in which a dependency counts as satisfied for promotion (D8). */
const SATISFIED: ReadonlySet<string> = new Set(['reviewed', 'integrated', 'approved-merge']);

/** Terminal statuses (mirrors classify.ts TERMINAL): never live again. */
const TERMINAL_STATUSES: ReadonlySet<string> = new Set(['approved-merge', 'failed', 'rejected', 'cancelled']);

const DEFAULT_TTL_MS = 60_000;
const DEFAULT_MAX_ATTEMPTS = 3;

function slugify(id: string): string {
  return id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function branchFor(task: TaskInput): string {
  if (task.branch !== undefined) {
    const re = new RegExp(`^task/${escapeRegExp(task.id)}-[a-z0-9][a-z0-9-]*$`);
    if (!re.test(task.branch)) {
      throw new ValidationError(
        `branch must match task/<id>-<slug> for task ${task.id}, got "${task.branch}"`,
      );
    }
    return task.branch;
  }
  return `task/${task.id}-${slugify(task.id)}`;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isComplete(row: TaskRow): boolean {
  return (row.objective?.trim().length ?? 0) > 0 && (row.acceptanceCriteria?.trim().length ?? 0) > 0;
}

function ownerFor(candidate: Candidate): string {
  return candidate.account?.id ? `${candidate.provider}/${candidate.model}/${candidate.account.id}` : `${candidate.provider}/${candidate.model}`;
}

/**
 * Create the controller over an open store. All environment inputs (clock,
 * candidates, projects, caps, TTL) are injectable; defaults lease nothing
 * silently (no candidates, no-consent projects, free-only spend).
 */
export function createController(store: Store, options: ControllerOptions = {}): Controller {
  const now = options.now ?? Date.now;
  const candidates: readonly Candidate[] = options.candidates ?? [];
  const projects = new Map<string, ProjectSettings>((options.projects ?? []).map((p) => [p.id, p]));
  const policy: SpendPolicy = options.policy ?? { spend: 'free-only', approvedUnknown: new Set<string>() };
  const leaseTtlMs = options.leaseTtlMs ?? DEFAULT_TTL_MS;
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  if (leaseTtlMs <= 0) throw new ValidationError('leaseTtlMs must be positive');
  if (maxAttempts < 1) throw new ValidationError('maxAttempts must be at least 1');
  if (options.maxConcurrentGlobal !== undefined && options.maxConcurrentGlobal < 0) {
    throw new ValidationError('maxConcurrentGlobal must not be negative');
  }
  if (options.maxConcurrentPerProject !== undefined && options.maxConcurrentPerProject < 0) {
    throw new ValidationError('maxConcurrentPerProject must not be negative');
  }

  // Eligibility context is persisted on the task row (migration 15, D3):
  // `createTask` writes role/minContext/requireReasoning and `leaseTask`
  // reads the row — a restarted controller leases with the stored context.
  const taskCtx = new Map<string, { role: 'worker' | 'architect' | 'reviewer'; minContext?: number | undefined; requireReasoning?: boolean | undefined }>();

  // Blocked-state signatures (M8-05, #79): the last `no-eligible-candidate`
  // payload signature emitted per task. The scheduler emits the event when
  // the blocked state starts or its reasons change — never once per tick
  // with an identical payload (the ~1/s flood bloated the store, logs and
  // SSE). Cleared when the task leases or leaves the tick's leasing phase,
  // so blocking again later emits a fresh event. The map is seeded lazily
  // from the store's latest `no-eligible-candidate` event on first use
  // after a restart, so unchanged blocked states stay silent (D3).
  const blockedSignatures = new Map<string, string>();
  const seededSignatures = new Set<string>();

  /** Latest stored `no-eligible-candidate` payload signature for a task (D3 re-derivation). */
  function storedBlockedSignature(taskId: string, projectId: string): string | undefined {
    let latest: { payload?: unknown } | undefined;
    for (const e of store.listEvents({ projectId })) {
      if (e.kind === 'no-eligible-candidate' && e.taskId === taskId) latest = e;
    }
    if (!latest) return undefined;
    const p = (latest.payload ?? {}) as { reasons?: unknown; candidateCount?: unknown; recoveryProvider?: unknown };
    const reasons = Array.isArray(p.reasons) ? (p.reasons as string[]) : [];
    const count = typeof p.candidateCount === 'number' ? p.candidateCount : 0;
    return `${reasons.join(',')}#${count}#${typeof p.recoveryProvider === 'string' ? p.recoveryProvider : ''}`;
  }

  function seedBlockedSignature(taskId: string, projectId: string): void {
    if (seededSignatures.has(taskId)) return;
    seededSignatures.add(taskId);
    if (blockedSignatures.has(taskId)) return;
    const sig = storedBlockedSignature(taskId, projectId);
    if (sig !== undefined) blockedSignatures.set(taskId, sig);
  }

  /**
   * This tick's reasons per task for the classification pass: the payload
   * reasons of the latest stored `no-eligible-candidate` event per task
   * (re-derived from the store, D3), updated by this tick's leasing.
   */
  function noEligibleReasonsFor(projectId: string, tickReasons: Record<string, string[]>): Record<string, string[]> {
    const out: Record<string, string[]> = { ...tickReasons };
    for (const e of store.listEvents({ projectId })) {
      if (e.kind !== 'no-eligible-candidate' || !e.taskId) continue;
      if (out[e.taskId] !== undefined) continue;
      const p = (e.payload ?? {}) as { reasons?: unknown };
      if (Array.isArray(p.reasons)) out[e.taskId] = p.reasons as string[];
    }
    return out;
  }

  /** Latest blocked-transition reasons per task (owner-only evidence), from the store. */
  function blockedReasonsFor(projectId: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const e of store.listEvents({ projectId })) {
      if (e.kind !== 'transition') continue;
      const p = (e.payload ?? {}) as { to?: unknown; reason?: unknown };
      if (p.to === 'blocked' && typeof p.reason === 'string' && p.reason !== '' && e.taskId) {
        out[e.taskId] = p.reason;
      } else if (p.to !== 'blocked' && e.taskId) {
        delete out[e.taskId];
      }
    }
    return out;
  }

  /** Latest `queue-blocker` signature per task for this tick's dedup (store-derived, D3/D4). */
  function latestBlockerSignature(taskId: string, projectId: string): string | undefined {
    let latest: { payload?: unknown } | undefined;
    for (const e of store.listEvents({ projectId })) {
      if (e.kind === 'queue-blocker' && e.taskId === taskId) latest = e;
    }
    if (!latest) return undefined;
    const p = (latest.payload ?? {}) as { classification?: unknown; reason?: unknown; dependencies?: unknown; missingFields?: unknown };
    return JSON.stringify({
      classification: p.classification,
      reason: p.reason,
      dependencies: p.dependencies,
      missingFields: p.missingFields,
    });
  }

  /**
   * Record a deduplicated blocker-reason event for a skipped task (D4):
   * dependency-blocked (naming dep ids + statuses), missing-decomposition
   * (naming absent fields), or owner-only (naming the human action). The
   * signature is re-derived from the store's latest `queue-blocker` event
   * for the task, so repeated ticks — and ticks after a restart — emit
   * nothing for an unchanged condition.
   */
  function recordBlocker(
    row: TaskRow,
    classification: 'unresolved-dependencies' | 'missing-decomposition' | 'owner-only',
    payload: Record<string, unknown>,
  ): void {
    const signature = JSON.stringify({
      classification,
      reason: payload.reason,
      dependencies: payload.dependencies,
      missingFields: payload.missingFields,
    });
    if (latestBlockerSignature(row.id, row.projectId) === signature) return;
    store.appendEvent({
      projectId: row.projectId,
      taskId: row.id,
      kind: 'queue-blocker',
      actor: 'scheduler',
      payload: { classification, ...payload },
    });
  }

  // Exit-hold set (M8-05 correction 2, #79): tasks moved to a leasable
  // state (`retryable`/`ready`) by `applyAttemptExit` between ticks wait
  // out the current tick before phase 4 may re-lease them — the same
  // one-tick spacing the expiry sweep guarantees via `result.retried`.
  // Cleared at the end of every tick, so a re-lease lands on the *next*
  // tick (the existing backoff), never in the same pass that observed
  // the retryable state. Kept in-memory by design (D3): losing it on
  // restart is harmless because the expiry sweep's spacing and restart
  // reconciliation already prevent same-tick re-lease.
  const exitHold = new Set<string>();

  const projectSettings = (projectId: string): ProjectSettings =>
    projects.get(projectId) ?? { id: projectId, trainingConsent: false };

  // --- Architect leadership wiring (M2-06) -----------------------------------
  // When leadership options are supplied, construction and every tick reconcile
  // each known project's leadership lease (restart behaviour). A project is
  // "known" when it is configured for leadership in the store, declared in
  // options, or already has a lease row.
  const leadershipOpts = options.leadership;

  function leadershipProjectIds(): string[] {
    // Leadership is opt-in per project: only projects with a stored
    // configuration (or a lease from one) are reconciled; others keep the
    // M1 behaviour with no architect gate.
    const ids = new Set<string>();
    for (const cfg of store.listLeadershipConfigs()) ids.add(cfg.projectId);
    for (const lease of store.listLeadershipLeases()) ids.add(lease.projectId);
    return [...ids].sort();
  }

  function reconcileLeadershipPass(): void {
    if (!leadershipOpts) return;
    // Failure isolation (D7): a throwing leadership reconcile — including
    // its candidates accessor — is recorded and the scheduling phases
    // still run this tick; a vacancy, transfer or seam error never stalls
    // expiry, promotion or leasing. Resolution is per project so one
    // project's throw cannot mask another project's reconcile.
    for (const projectId of leadershipProjectIds()) {
      try {
        const raw = leadershipOpts.candidates;
        const list = typeof raw === 'function' ? raw() : raw;
        const deps: LeadershipDeps = {
          now: leadershipOpts.now ?? now,
          candidates: list ?? [],
          eligibilityFor: leadershipOpts.eligibilityFor,
          leaseTtlMs: leadershipOpts.leaseTtlMs,
          minHoldMs: leadershipOpts.minHoldMs,
          successorOrder: leadershipOpts.successorOrder,
        };
        reconcileLeadership(store, projectId, deps);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        try {
          store.appendEvent({
            projectId,
            kind: 'leadership-reconcile-failed',
            actor: 'scheduler',
            payload: { error: message },
          });
        } catch { /* store closing: the tick still proceeds */ }
      }
    }
  }

  /** True when leadership is wired and the project currently has no leader. */
  function leadershipVacant(projectId: string): boolean {
    if (!leadershipOpts) return false;
    if (store.getLeadershipConfig(projectId) === null) return false;
    const lease = store.currentLeadershipLease(projectId);
    if (!lease || lease.holder === null) return true;
    return lease.expiry <= now();
  }

  // Restart reconciliation for leadership runs at construction (M2-06).
  reconcileLeadershipPass();

  // --- Adaptive concurrency (M6-01, ADR-023; design decision 3) ---------------
  // The last device capacity announced on a tick, for change detection.
  // `concurrency-changed {from,to,reasons}` is recorded only when the
  // value changes; the first tick with a capacity function establishes
  // the baseline silently. Shrinking never stops a running worker: the
  // capacity only gates new leases in phase 4.
  let lastCapacity: number | undefined;

  function announceCapacity(workers: number, reasons: string[]): void {
    if (lastCapacity === undefined) {
      lastCapacity = workers;
      return;
    }
    if (workers === lastCapacity) return;
    const from = lastCapacity;
    lastCapacity = workers;
    store.appendEvent({
      kind: 'concurrency-changed',
      actor: 'scheduler',
      payload: { from, to: workers, reasons },
    });
  }

  /**
   * Reasons of a task's last attempts, for the M3-09 escalation event: the
   * attempt-ending evidence (`attempt-exited`, `attempt-stalled`) plus the
   * retry/exhaust transitions, newest last, capped at the last 10. Read from
   * the task's own events only; no state is invented here.
   */
  function escalationReasons(taskId: string, projectId: string): Array<{ attempt: number | null; kind: string; reason: string }> {
    const reasons: Array<{ attempt: number | null; kind: string; reason: string }> = [];
    for (const event of store.listEvents({ projectId })) {
      if (event.taskId !== taskId) continue;
      const p = (event.payload ?? {}) as { attempt?: unknown; reason?: unknown; to?: unknown };
      const attempt = typeof p.attempt === 'number' ? p.attempt : null;
      if (event.kind === 'attempt-exited') {
        reasons.push({ attempt, kind: event.kind, reason: typeof p.reason === 'string' && p.reason !== '' ? p.reason : 'exited' });
      } else if (event.kind === 'attempt-stalled') {
        reasons.push({ attempt, kind: event.kind, reason: 'stalled' });
      } else if (event.kind === 'transition' && (p.to === 'retryable' || p.to === 'failed') && typeof p.reason === 'string' && p.reason !== '') {
        reasons.push({ attempt, kind: event.kind, reason: p.reason });
      }
    }
    return reasons.slice(-10);
  }

  /**
   * The transition write itself — status + `transition` event, no transaction
   * management. Callers that need extra writes in the same transaction
   * (review row, attempt bump) wrap this in `store.withTransaction`.
   *
   * M3-09 design 3: a transition to `failed` also appends exactly one
   * `supervision.escalated { reasons }` event (in the caller's transaction).
   * `failed` has no outgoing edges, so the transition happens once; the
   * existing-event guard keeps that true even if a caller retries a write.
   */
  function applyTransition(
    taskId: string,
    to: TaskStatus,
    actor: string,
    reason: string | undefined,
    from: string,
  ): TaskRow {
    store.updateTaskStatus(taskId, to);
    const row = store.getTask(taskId);
    if (!row) throw new ValidationError(`task ${taskId} not found`);
    const payload: Record<string, unknown> = { from, to };
    if (reason !== undefined) payload.reason = reason;
    if (to === 'leased') payload.attempt = row.attempt ?? 0;
    store.appendEvent({ projectId: row.projectId, taskId, kind: 'transition', actor, payload });
    if (to === 'failed') {
      const projectEvents = store.listEvents({ projectId: row.projectId });
      const already = projectEvents.some((e) => e.taskId === taskId && e.kind === 'supervision.escalated');
      if (!already) {
        const reasons = escalationReasons(taskId, row.projectId);
        if (reason !== undefined && !reasons.some((r) => r.reason === reason)) {
          reasons.push({ attempt: row.attempt ?? null, kind: 'transition', reason });
        }
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'supervision.escalated',
          actor,
          payload: { reasons, attempts: row.attempt ?? 0 },
        });
      }
    }
    return row;
  }

  function transition(taskId: string, to: TaskStatus, opts: TransitionOptions = {}): TaskRow {
    const row = store.getTask(taskId);
    if (!row) throw new ValidationError(`task ${taskId} not found`);
    const from = row.status as TaskStatus;
    const actor = opts.actor ?? 'scheduler';
    const edges = ALLOWED[from] ?? [];
    if (!edges.includes(to)) {
      store.appendEvent({
        projectId: row.projectId,
        taskId,
        kind: 'transition-refused',
        actor,
        payload: { from, to, reason: opts.reason ?? 'undeclared-transition' },
      });
      throw new IllegalTransitionError(`transition ${from} -> ${to} is not declared for task ${taskId}`);
    }
    return store.withTransaction(() => applyTransition(taskId, to, actor, opts.reason, from));
  }

  function createTask(input: TaskInput): TaskRow {
    if (!input.id?.trim()) throw new ValidationError('task id is required');
    if (!input.projectId?.trim()) throw new ValidationError('projectId is required');
    const branch = branchFor(input);
    const deps = [...new Set(input.dependencies ?? [])];
    if (deps.includes(input.id)) throw new ValidationError(`task ${input.id} cannot depend on itself`);
    for (const dep of deps) {
      if (!store.getTask(dep)) throw new ValidationError(`dependency ${dep} not found`);
    }
    store.withTransaction(() => {
      store.insertTask({
        id: input.id,
        projectId: input.projectId,
        title: input.title ?? null,
        objective: input.objective ?? null,
        sourceRequirement: input.sourceRequirement ?? null,
        scopeIn: input.scopeIn ?? null,
        scopeOut: input.scopeOut ?? null,
        acceptanceCriteria: input.acceptanceCriteria ?? null,
        expectedTests: input.expectedTests ?? null,
        dependencies: deps.length > 0 ? deps : null,
        selectedSkills: input.selectedSkills ?? null,
        status: 'draft',
        branch,
        baseRef: input.baseRef ?? null,
        costCeiling: input.costCeiling ?? null,
        attempt: 0,
        // Persisted eligibility context (D3, migration 15): written here so
        // a restarted controller leases with the stored role/context.
        role: input.role ?? 'worker',
        minContext: input.minContext ?? null,
        requireReasoning: input.requireReasoning ?? null,
      });
      for (const dep of deps) {
        store.addTaskDep({ projectId: input.projectId, taskId: input.id, dependsOnTaskId: dep });
      }
    });
    taskCtx.set(input.id, {
      role: input.role ?? 'worker',
      minContext: input.minContext,
      requireReasoning: input.requireReasoning,
    });
    const row = store.getTask(input.id);
    if (!row) throw new ValidationError(`task ${input.id} not found`);
    return row;
  }

  function markRunning(taskId: string, owner: string, token: number): TaskRow {
    store.assertFenced(taskId, owner, token);
    // M8-04: a re-dispatch of a task already running under this same fenced
    // lease (e.g. a start retried after a failure before launch) is a no-op,
    // not an undeclared running -> running transition. The fence above has
    // already proven the lease is current, so a stale token still refuses.
    const current = store.getTask(taskId);
    if (!current) throw new ValidationError(`task ${taskId} not found`);
    if (current.status === 'running') return current;
    return transition(taskId, 'running', { actor: owner });
  }

  function checkpoint(taskId: string, owner: string, token: number, input: CheckpointCallInput) {
    store.assertFenced(taskId, owner, token);
    const row = store.getTask(taskId);
    if (!row) throw new ValidationError(`task ${taskId} not found`);
    if (row.status !== 'running') {
      store.appendEvent({
        projectId: row.projectId,
        taskId,
        kind: 'transition-refused',
        actor: owner,
        payload: { from: row.status, to: 'checkpointed', reason: 'checkpoint-requires-running' },
      });
      throw new IllegalTransitionError(`checkpoint requires status running, task ${taskId} is ${row.status}`);
    }
    const saved = store.saveCheckpoint({
      taskId,
      owner,
      token,
      attempt: row.attempt ?? 0,
      state: input.state,
      progress: input.progress ?? null,
      evidenceRef: input.evidenceRef ?? null,
    });
    if (input.stopWork) {
      transition(taskId, 'checkpointed', { actor: owner, reason: 'worker-stopped-after-checkpoint' });
    }
    return saved;
  }

  function completeTask(taskId: string, owner: string, token: number): TaskRow {
    store.assertFenced(taskId, owner, token);
    // Leak guard (M9-02, ADR-041 decision 2; R-M04 #115): scanned BEFORE
    // the transition transaction, following the append-then-throw refusal
    // pattern of `transition()` — an event appended inside a throwing
    // transaction would roll back with it. A hit refuses completion:
    // the task stays `running`, no review row is queued, and the refusal
    // event names file and line only — never the secret. A scan that could
    // not run at all (`unavailable`) refuses fail-closed the same way,
    // recording the concrete cause — an unscanned diff is never clean.
    if (options.leakGuard) {
      const before = store.getTask(taskId);
      if (!before) throw new ValidationError(`task ${taskId} not found`);
      const checkoutPath = options.checkoutPathFor?.(before.projectId, taskId) ?? null;
      const scan = options.leakGuard({
        taskId,
        projectId: before.projectId,
        branch: before.branch ?? null,
        baseRef: before.baseRef ?? null,
        checkoutPath,
      });
      if (scan.status === 'unavailable') {
        store.appendEvent({
          projectId: before.projectId,
          taskId,
          kind: 'transition-refused',
          actor: owner,
          payload: {
            from: before.status,
            to: 'awaiting-review',
            reason: 'leak-scan-unavailable',
            cause: scan.cause,
            detail: scan.detail,
          },
        });
        throw new IllegalTransitionError(
          `leak-scan-unavailable (${scan.cause}): ${scan.detail}; task ${taskId} stays ${before.status} until the branch diff can be scanned`,
        );
      }
      const findings = scan.findings;
      if (findings.length > 0) {
        const first = findings[0] as { file: string; line: number; kind: string };
        store.appendEvent({
          projectId: before.projectId,
          taskId,
          kind: 'transition-refused',
          actor: owner,
          payload: {
            from: before.status,
            to: 'awaiting-review',
            reason: 'secret-detected',
            file: first.file,
            line: first.line,
            kind: first.kind,
          },
        });
        throw new IllegalTransitionError(
          `secret-detected: ${first.file}:${first.line} (${first.kind}) in task ${taskId} branch diff; remove the secret and try again`,
        );
      }
    }
    // Queue the review in the store in the same transaction as the status
    // change, so `awaiting-review` never exists without its reviews row.
    return store.withTransaction(() => {
      const before = store.getTask(taskId);
      if (!before) throw new ValidationError(`task ${taskId} not found`);
      const from = before.status as TaskStatus;
      if (!(ALLOWED[from] ?? []).includes('awaiting-review')) {
        store.appendEvent({
          projectId: before.projectId,
          taskId,
          kind: 'transition-refused',
          actor: owner,
          payload: { from, to: 'awaiting-review', reason: 'undeclared-transition' },
        });
        throw new IllegalTransitionError(`transition ${from} -> awaiting-review is not declared for task ${taskId}`);
      }
      const moved = applyTransition(taskId, 'awaiting-review', owner, undefined, from);
      store.insertReview({ taskId, projectId: moved.projectId });
      store.appendEvent({
        projectId: moved.projectId,
        taskId,
        kind: 'review-queued',
        actor: owner,
        payload: { branch: moved.branch ?? null },
      });
      return moved;
    });
  }

  function blockTask(taskId: string, owner: string, token: number, reason: string): TaskRow {
    store.assertFenced(taskId, owner, token);
    return transition(taskId, 'blocked', { actor: owner, reason });
  }

  function limitPause(taskId: string, owner: string, token: number): TaskRow {
    store.assertFenced(taskId, owner, token);
    store.releaseLease(taskId, owner, token);
    // running→ready (limit pause, no retry consumed) is a declared edge.
    return transition(taskId, 'ready', { actor: 'scheduler', reason: 'limit-pause' });
  }

  /**
   * The dispatcher's exit -> lifecycle mapping (M8-05 correction 2,
   * worker-execution "Exit reasons map to task-lifecycle events"): exactly
   * one fenced transition per worker exit. The MCP path may already have
   * applied the outcome at call time (`task_complete` -> awaiting-review,
   * checkpoint+stop -> checkpointed); when the task has left `running` for
   * this token the exit handler is a no-op and that state stands. A stale
   * token never transitions anything (the store fence would refuse, but the
   * check here keeps a late exit silent rather than an exception in the
   * dispatcher's promise chain).
   *
   * A `completed` exit whose completion the controller never applied is
   * worker loss (the process died without reporting): running→retryable
   * with reason `exited-without-report`, the checkout kept, counted against
   * the retry budget — repeated silent exits end in `failed` (phase 3),
   * never in a relaunch loop under one lease. A `crashed` exit is worker
   * loss likewise (`worker-loss`). `killed` maps by stop reason (limit-pause
   * frees the lease without consuming a retry; controller-shutdown leaves
   * crash reconciliation to restart). `limit` frees the lease without
   * consuming a retry. `sandbox-unavailable` releases leased→ready.
   */
  function applyAttemptExit(input: {
    taskId: string;
    owner: string;
    token: number;
    reason: 'completed' | 'crashed' | 'killed' | 'limit' | 'sandbox-unavailable';
    stopReason?: 'lease-expired' | 'operator-stop' | 'limit-pause' | 'controller-shutdown' | 'owner-pause' | undefined;
    reported?: boolean;
  }): TaskRow {
    const row = store.getTask(input.taskId);
    if (!row) throw new ValidationError(`task ${input.taskId} not found`);
    // Fence: only the attempt's own current lease may end it. A superseded
    // token's late exit must never move a task that a newer attempt owns.
    const live = store.currentLease(input.taskId);
    if (!live || live.owner !== input.owner || live.token !== input.token) return row;
    if (row.status !== 'running' && row.status !== 'leased') {
      // Already moved for this token (MCP applied the outcome, or the
      // dispatcher's stall path transitioned first): the state stands, but
      // release our lease if it is still held so it never leaks to expiry.
      if (row.status === 'retryable' || row.status === 'ready') {
        store.releaseLease(input.taskId, input.owner, input.token);
        exitHold.add(input.taskId);
      }
      return row;
    }

    if (row.status === 'leased') {
      // No process ever started (e.g. sandbox-unavailable): release back.
      if (input.reason === 'sandbox-unavailable') {
        store.releaseLease(input.taskId, input.owner, input.token);
        return transition(input.taskId, 'ready', { actor: 'scheduler', reason: 'sandbox-unavailable' });
      }
      return row;
    }

    // status === 'running': every leasable outcome below holds the task out
    // of the current tick's leasing phase (exitHold), as the sweep does.
    if (input.reason === 'completed') {
      // The MCP path applies the transition at call time; if the task is
      // still `running` here, no report was ever applied for this token —
      // clean exit without completion is worker loss, not completion.
      store.releaseLease(input.taskId, input.owner, input.token);
      exitHold.add(input.taskId);
      return transition(input.taskId, 'retryable', { actor: 'scheduler', reason: 'exited-without-report' });
    }
    if (input.reason === 'crashed') {
      store.releaseLease(input.taskId, input.owner, input.token);
      exitHold.add(input.taskId);
      return transition(input.taskId, 'retryable', { actor: 'scheduler', reason: 'worker-loss' });
    }
    if (input.reason === 'limit') {
      store.releaseLease(input.taskId, input.owner, input.token);
      exitHold.add(input.taskId);
      return transition(input.taskId, 'ready', { actor: 'scheduler', reason: 'limit-pause' });
    }
    if (input.reason === 'killed') {
      if (input.stopReason === 'owner-pause') {
        store.releaseLease(input.taskId, input.owner, input.token);
        exitHold.add(input.taskId);
        return transition(input.taskId, 'checkpointed', { actor: 'scheduler', reason: 'owner-pause' });
      }
      if (input.stopReason === 'limit-pause') {
        store.releaseLease(input.taskId, input.owner, input.token);
        exitHold.add(input.taskId);
        return transition(input.taskId, 'ready', { actor: 'scheduler', reason: 'limit-pause' });
      }
      if (input.stopReason === 'controller-shutdown') {
        // No transition now: restart reconciliation applies
        // leased/running→ready (controller-recovery).
        return row;
      }
      store.releaseLease(input.taskId, input.owner, input.token);
      exitHold.add(input.taskId);
      return transition(input.taskId, 'retryable', { actor: 'scheduler', reason: 'worker-loss' });
    }
    // sandbox-unavailable while running: no process started; release back.
    store.releaseLease(input.taskId, input.owner, input.token);
    exitHold.add(input.taskId);
    return transition(input.taskId, 'ready', { actor: 'scheduler', reason: 'sandbox-unavailable' });
  }

  function blockReady(taskId: string, reason: string): TaskRow {
    return transition(taskId, 'blocked', { actor: 'scheduler', reason });
  }

  function recordReview(taskId: string, verdict: 'pass' | 'fail', reviewer: string, notes?: string): TaskRow {
    // No leader, no new architectural decision (architect-leadership): while
    // the project's leadership is vacant the review stays queued.
    const currentRow = store.getTask(taskId);
    if (currentRow && leadershipVacant(currentRow.projectId)) {
      store.appendEvent({
        projectId: currentRow.projectId,
        taskId,
        kind: 'transition-refused',
        actor: reviewer,
        payload: { from: currentRow.status, to: verdict === 'pass' ? 'reviewed' : 'rejected', reason: 'no-leader' },
      });
      throw new IllegalTransitionError(
        `recordReview refused: no architect leader for project ${currentRow.projectId} (task ${taskId} stays queued)`,
      );
    }
    const to: TaskStatus = verdict === 'pass' ? 'reviewed' : 'rejected';
    // Stamp the queued reviews row in the same transaction as the verdict
    // transition, so the row and the status can never disagree.
    return store.withTransaction(() => {
      const before = store.getTask(taskId);
      if (!before) throw new ValidationError(`task ${taskId} not found`);
      const from = before.status as TaskStatus;
      if (!(ALLOWED[from] ?? []).includes(to)) {
        store.appendEvent({
          projectId: before.projectId,
          taskId,
          kind: 'transition-refused',
          actor: reviewer,
          payload: { from, to, reason: 'undeclared-transition' },
        });
        throw new IllegalTransitionError(`transition ${from} -> ${to} is not declared for task ${taskId}`);
      }
      const moved = applyTransition(taskId, to, reviewer, undefined, from);
      const queued = store.latestReviewForTask(taskId);
      if (queued && queued.verdict === null) {
        store.setReviewVerdict(queued.id, verdict, reviewer, notes ?? null);
      } else {
        // No queued row (legacy task): insert the verdict row so traceability holds.
        store.insertReview({ taskId, projectId: moved.projectId, reviewer, verdict, notes: notes ?? null });
      }
      store.appendEvent({
        projectId: moved.projectId,
        taskId,
        kind: 'review-recorded',
        actor: reviewer,
        payload: { verdict, reviewer, notes: notes ?? null },
      });
      return moved;
    });
  }

  function integrate(taskId: string, actor: string): { task: TaskRow; mergeSha: string | null } {
    // R-N15 (integrate-merges-ai-integration): with an integration seam
    // wired (serve), the merge runs FIRST and only a clean merge may
    // move reviewed -> integrated, in the same transaction as the
    // `integration-recorded` audit event naming the merge SHA.
    // Conflict/unavailable refuse before any status write, recording
    // a `transition-refused` event like the other chokepoint refusals.
    // Without a seam (direct controller use) this stays the legacy
    // bare transition. R-N20: the merge SHA rides along so the command
    // response (and the Web UI notices) can show it without re-reading
    // the audit event; null when no merge ran (legacy path).
    if (!options.integration) {
      return { task: transition(taskId, 'integrated', { actor }), mergeSha: null };
    }
    const before = store.getTask(taskId);
    if (!before) throw new ValidationError(`task ${taskId} not found`);
    const from = before.status as TaskStatus;
    if (!(ALLOWED[from] ?? []).includes('integrated')) {
      return { task: transition(taskId, 'integrated', { actor }), mergeSha: null }; // records the refusal + throws
    }
    const branch = before.branch ?? null;
    let result: ReturnType<NonNullable<ControllerOptions['integration']>>;
    try {
      result = options.integration({
        taskId,
        projectId: before.projectId,
        branch,
        checkoutPath: options.checkoutPathFor?.(before.projectId, taskId) ?? null,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      result = { status: 'unavailable', message: detail };
    }
    if (result.status === 'conflict') {
      const paths = Array.isArray(result.paths) ? result.paths : [];
      store.appendEvent({
        projectId: before.projectId,
        taskId,
        kind: 'transition-refused',
        actor,
        payload: {
          from,
          to: 'integrated',
          reason: 'integration-conflict',
          paths,
          detail: `merge conflict integrating ${branch ?? taskId} into ai/integration: ${paths.join(', ')}`,
        },
      });
      throw new IllegalTransitionError(
        `integration conflict: ${branch ?? taskId} conflicts with ai/integration at ${paths.join(', ')}; task ${taskId} stays reviewed`,
      );
    }
    if (result.status !== 'merged' || typeof result.mergeSha !== 'string' || result.mergeSha === '') {
      const message =
        result.status === 'unavailable' && typeof result.message === 'string' && result.message !== ''
          ? result.message
          : 'integration merge unavailable';
      store.appendEvent({
        projectId: before.projectId,
        taskId,
        kind: 'transition-refused',
        actor,
        payload: { from, to: 'integrated', reason: 'integration-unavailable', detail: message },
      });
      throw new IllegalTransitionError(
        `integration unavailable: ${message}; task ${taskId} stays reviewed`,
      );
    }
    return store.withTransaction(() => {
      const moved = applyTransition(taskId, 'integrated', actor, undefined, from);
      store.appendEvent({
        projectId: moved.projectId,
        taskId,
        kind: 'integration-recorded',
        actor,
        payload: {
          mergeSha: result.mergeSha,
          targetBranch: 'ai/integration',
          taskBranch: branch,
          created: result.created === true,
        },
      });
      return { task: moved, mergeSha: result.mergeSha };
    });
  }

  function approveMerge(taskId: string, actor: string, isHuman: boolean): TaskRow {
    if (!isHuman) {
      // Refused before the chokepoint: no status write. Record the refusal honestly.
      const row = store.getTask(taskId);
      if (row) {
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'transition-refused',
          actor,
          payload: { from: row.status, to: 'approved-merge', reason: 'human-approval-required' },
        });
      }
      throw new IllegalTransitionError(`approveMerge requires a human actor, task ${taskId} unchanged`);
    }
    return transition(taskId, 'approved-merge', { actor });
  }

  // --- R-N01 owner lifecycle commands (f7d3b67e; design.md §3) -----------
  // Each command appends exactly one `task-command` audit event in the same
  // transaction as its state change (delete: after removal, events survive).
  // Refusals append `transition-refused` and throw IllegalTransitionError
  // (409, message names the current state) or ValidationError (400).

  function requireTask(taskId: string): TaskRow {
    const row = store.getTask(taskId);
    if (!row) throw new ValidationError(`task ${taskId} not found`);
    return row;
  }

  function refuse(taskId: string, from: string, to: string, actor: string, message: string): never {
    const row = store.getTask(taskId);
    store.appendEvent({
      projectId: row?.projectId ?? null,
      taskId,
      kind: 'transition-refused',
      actor,
      payload: { from, to, reason: message },
    });
    throw new IllegalTransitionError(message);
  }

  function appendTaskCommand(
    row: TaskRow,
    actor: string,
    payload: Record<string, unknown>,
  ): void {
    store.appendEvent({ projectId: row.projectId, taskId: row.id, kind: 'task-command', actor, payload });
  }

  /** Dependents in the same project whose dependency set includes `id`. */
  function dependentsOf(projectId: string, id: string): TaskRow[] {
    return store
      .listTasks(projectId)
      .filter((r) => r.id !== id && dependencyIdsOf(r).includes(id));
  }

  function cancelTask(taskId: string, actor: string, reason?: string): TaskRow {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    const allowedFrom: TaskStatus[] = ['draft', 'ready', 'blocked', 'checkpointed', 'retryable', 'leased', 'running'];
    if (!allowedFrom.includes(from)) {
      refuse(taskId, from, 'cancelled', actor, `cancel refused: task ${taskId} is ${from}; only draft, ready, blocked, checkpointed, retryable, leased or running tasks can be cancelled`);
    }
    const cleanReason = reason !== undefined ? cleanNoteText(reason).slice(0, 200) : undefined;
    const finalReason = cleanReason !== '' && cleanReason !== undefined ? cleanReason : undefined;
    return store.withTransaction(() => {
      const current = requireTask(taskId);
      const live = store.currentLease(taskId);
      if (live) store.releaseLease(taskId, live.owner, live.token);
      const moved = applyTransition(taskId, 'cancelled', actor, finalReason ?? 'owner-cancel', from);
      appendTaskCommand(moved, actor, {
        command: 'cancel',
        from,
        to: 'cancelled',
        ...(finalReason !== undefined ? { reason: finalReason } : {}),
      });
      // Dependents cascade (D-dependents): draft/ready -> blocked with the
      // exact reason; already-blocked and other statuses are left alone.
      for (const dep of dependentsOf(current.projectId, taskId)) {
        if (dep.status === 'draft' || dep.status === 'ready') {
          applyTransition(dep.id, 'blocked', actor, `dependency cancelled: ${taskId}`, dep.status);
        }
      }
      return moved;
    });
  }

  function holdTask(taskId: string, actor: string, reason?: string): TaskRow {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    if (from !== 'ready') {
      refuse(taskId, from, 'blocked', actor, `hold refused: task ${taskId} is ${from}; only a ready task can be held`);
    }
    const cleaned = cleanNoteText(reason ?? '').slice(0, 200);
    const reasonText = cleaned === '' ? 'owner-hold' : `owner-hold: ${cleaned}`;
    return store.withTransaction(() => {
      const moved = applyTransition(taskId, 'blocked', actor, reasonText, from);
      appendTaskCommand(moved, actor, { command: 'hold', from, to: 'blocked', reason: reasonText });
      return moved;
    });
  }

  function releaseHold(taskId: string, actor: string): TaskRow {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    if (from !== 'blocked') {
      refuse(taskId, from, 'ready', actor, `release-hold refused: task ${taskId} is ${from}; only a blocked task can be released`);
    }
    const latestReason = blockedReasonsFor(row.projectId)[taskId];
    if (!latestReason || !latestReason.startsWith('owner-hold')) {
      refuse(
        taskId,
        from,
        'ready',
        actor,
        `release-hold refused: task ${taskId} is blocked (${latestReason ?? 'no recorded reason'}), not on owner hold`,
      );
    }
    return store.withTransaction(() => {
      const moved = applyTransition(taskId, 'ready', actor, undefined, from);
      appendTaskCommand(moved, actor, { command: 'release-hold', from, to: 'ready' });
      return moved;
    });
  }

  /**
   * Draft-held marker (R-K20 F6, design D3): derive held-ness from the
   * task's latest hold-draft/mark-ready `task-command` events — the same
   * store-derived pattern as `blockedReasonsFor`. A held draft is never
   * promoted while the marker stands; no status change, no new edges.
   */
  function draftHeldFor(projectId: string): Record<string, boolean> {
    const out: Record<string, boolean> = {};
    for (const e of store.listEvents({ projectId })) {
      if (e.kind !== 'task-command' || !e.taskId) continue;
      const p = (e.payload ?? {}) as { command?: unknown; reason?: unknown };
      if (p.command === 'hold-draft' && p.reason === 'draft-held') out[e.taskId] = true;
      else if (p.command === 'mark-ready') delete out[e.taskId];
    }
    return out;
  }

  function holdDraft(taskId: string, actor: string): TaskRow {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    if (from !== 'draft') {
      refuse(taskId, from, 'draft', actor, `hold-draft refused: task ${taskId} is ${from}; only a draft task can be held`);
    }
    return store.withTransaction(() => {
      const current = requireTask(taskId);
      appendTaskCommand(current, actor, { command: 'hold-draft', reason: 'draft-held', from: 'draft', to: 'draft' });
      return current;
    });
  }

  /**
   * Held-draft map across the projects in this tick's rows that have at
   * least one `draft` row. Gating on the draft hint keeps the per-tick
   * event-log walk off projects with nothing to promote (R-K20 review);
   * phase 2 only consults held-ness for draft rows, so results match.
   */
  function draftHeldForAllProjects(allRows: readonly TaskRow[]): Record<string, boolean> {
    const out: Record<string, boolean> = {};
    const withDrafts = new Set(allRows.filter((r) => r.status === 'draft').map((r) => r.projectId));
    for (const pid of withDrafts) {
      Object.assign(out, draftHeldFor(pid));
    }
    return out;
  }

  function markReady(taskId: string, actor: string): TaskRow {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    if (from !== 'draft') {
      refuse(taskId, from, 'draft', actor, `mark-ready refused: task ${taskId} is ${from}; only a draft task can be marked ready`);
    }
    return store.withTransaction(() => {
      const current = requireTask(taskId);
      appendTaskCommand(current, actor, { command: 'mark-ready', from: 'draft', to: 'draft' });
      return current;
    });
  }

  function pauseTask(taskId: string, actor: string, lease?: { owner: string; token: number }): TaskRow {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    if (from !== 'running') {
      refuse(taskId, from, 'checkpointed', actor, `pause refused: task ${taskId} is ${from}; only a running task can be paused`);
    }
    return store.withTransaction(() => {
      const live = store.currentLease(taskId);
      const use = lease ?? (live ? { owner: live.owner, token: live.token } : undefined);
      if (use) store.releaseLease(taskId, use.owner, use.token);
      exitHold.add(taskId);
      const moved = applyTransition(taskId, 'checkpointed', actor, 'owner-pause', from);
      appendTaskCommand(moved, actor, { command: 'pause', from, to: 'checkpointed', reason: 'owner-pause' });
      return moved;
    });
  }

  /** Smallest free `<old>-r<N>` id (N positive) in the store. */
  function nextFollowUpId(oldId: string): string {
    for (let n = 1; ; n++) {
      const candidate = `${oldId}-r${n}`;
      if (!store.getTask(candidate)) return candidate;
    }
  }

  /** Insert the follow-up task row + deps; returns the stored row in-tx. */
  function insertFollowUp(orig: TaskRow, newId: string, acceptance: string | null): TaskRow {
    const deps = dependencyIdsOf(orig);
    store.insertTask({
      id: newId,
      projectId: orig.projectId,
      title: orig.title ?? null,
      objective: orig.objective ?? null,
      sourceRequirement: orig.sourceRequirement ?? null,
      scopeIn: orig.scopeIn ?? null,
      scopeOut: orig.scopeOut ?? null,
      acceptanceCriteria: acceptance,
      expectedTests: orig.expectedTests ?? null,
      dependencies: deps.length > 0 ? deps : null,
      selectedSkills: orig.selectedSkills ?? null,
      status: 'draft',
      branch: `task/${newId}-${slugify(newId)}`,
      baseRef: orig.baseRef ?? null,
      costCeiling: orig.costCeiling ?? null,
      attempt: 0,
      role: orig.role ?? 'worker',
      minContext: orig.minContext ?? null,
      requireReasoning: orig.requireReasoning ?? null,
      retryOf: orig.id,
    });
    for (const dep of deps) {
      store.addTaskDep({ projectId: orig.projectId, taskId: newId, dependsOnTaskId: dep });
    }
    taskCtx.set(newId, {
      role: (orig.role as 'worker' | 'architect' | 'reviewer' | undefined) ?? 'worker',
      minContext: orig.minContext ?? undefined,
      requireReasoning: orig.requireReasoning ?? undefined,
    });
    let created = requireTask(newId);
    // Same draft-promotion rule as the tick: complete + deps satisfied.
    if (isComplete(created) && unsatisfiedDependencies(created).length === 0) {
      created = applyTransition(newId, 'ready', 'scheduler', 'retry-follow-up', 'draft');
    }
    return created;
  }

  function retryTask(taskId: string, actor: string): { task: TaskRow } {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    if (from !== 'failed' && from !== 'rejected' && from !== 'cancelled') {
      refuse(taskId, from, 'draft', actor, `retry refused: task ${taskId} is ${from}; only failed, rejected or cancelled tasks can be retried`);
    }
    return store.withTransaction(() => {
      const current = requireTask(taskId);
      const newId = nextFollowUpId(taskId);
      const created = insertFollowUp(current, newId, current.acceptanceCriteria ?? null);
      appendTaskCommand(current, actor, { command: 'retry', from, to: created.status, followUpId: newId });
      return { task: created };
    });
  }

  function requestChanges(taskId: string, actor: string, note: string): { task: TaskRow; followUp: TaskRow } {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    if (from !== 'awaiting-review') {
      refuse(taskId, from, 'rejected', actor, `request-changes refused: task ${taskId} is ${from}; only awaiting-review tasks can receive change requests`);
    }
    const cleaned = cleanNoteText(note);
    if (cleaned === '') {
      store.appendEvent({
        projectId: row.projectId,
        taskId,
        kind: 'transition-refused',
        actor,
        payload: { from, to: 'rejected', reason: 'request-changes requires a note' },
      });
      throw new ValidationError('request-changes requires a note');
    }
    return store.withTransaction(() => {
      const current = requireTask(taskId);
      const base = (current.acceptanceCriteria ?? '').trim();
      const line = `Reviewer requested: ${cleaned}`;
      const acceptance = base === '' ? line : `${base}\n${line}`;
      const newId = nextFollowUpId(taskId);
      const followUp = insertFollowUp(current, newId, acceptance);
      const rejectedRow = applyTransition(taskId, 'rejected', actor, 'request-changes', from);
      appendTaskCommand(rejectedRow, actor, {
        command: 'request-changes',
        from,
        to: 'rejected',
        reason: cleaned,
        followUpId: newId,
      });
      return { task: rejectedRow, followUp };
    });
  }

  /**
   * Cycle check for an edit: DFS from each proposed dependency following
   * current edges (this task's edges replaced by the proposal). Returns the
   * cycle path `a -> b -> c -> a` when the task is reachable, else null.
   */
  function findDependencyCycle(taskId: string, proposed: readonly string[]): string | null {
    const edgesOf = (id: string): string[] => {
      if (id === taskId) return [...proposed];
      const r = store.getTask(id);
      return r ? dependencyIdsOf(r) : [];
    };
    const visit = (id: string, path: string[]): string | null => {
      for (const next of edgesOf(id)) {
        if (next === taskId) return [...path, taskId].join(' -> ');
        if (path.includes(next)) continue;
        const found = visit(next, [...path, next]);
        if (found) return found;
      }
      return null;
    };
    for (const dep of proposed) {
      if (dep === taskId) return `${taskId} -> ${taskId}`;
      const found = visit(dep, [taskId, dep]);
      if (found) return found;
    }
    return null;
  }

  function editTask(taskId: string, actor: string, patch: import('./types.ts').TaskEditPatch): TaskRow {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    if (from !== 'draft' && from !== 'ready' && from !== 'blocked') {
      refuse(taskId, from, from, actor, `edit refused: task ${taskId} is ${from}; only draft, ready or blocked tasks can be edited`);
    }
    const fields: import('../store/index.ts').TaskFieldUpdate = {};
    if (patch.title !== undefined) fields.title = patch.title.trim();
    if (patch.objective !== undefined) fields.objective = patch.objective.trim();
    if (patch.acceptance !== undefined) fields.acceptanceCriteria = patch.acceptance.trim();
    if (patch.role !== undefined) {
      if (patch.role !== 'worker' && patch.role !== 'architect' && patch.role !== 'reviewer') {
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'transition-refused',
          actor,
          payload: { from, to: from, reason: `invalid role "${patch.role}"; must be worker, architect or reviewer` },
        });
        throw new ValidationError(`invalid role "${patch.role}"; must be worker, architect or reviewer`);
      }
      fields.role = patch.role;
    }
    let newDeps: string[] | undefined;
    if (patch.dependsOn !== undefined) {
      if (!Array.isArray(patch.dependsOn)) {
        throw new ValidationError('dependsOn must be an array of task ids');
      }
      newDeps = [...new Set(patch.dependsOn)];
      for (const dep of newDeps) {
        if (dep === taskId) {
          store.appendEvent({
            projectId: row.projectId,
            taskId,
            kind: 'transition-refused',
            actor,
            payload: { from, to: from, reason: `task ${taskId} cannot depend on itself` },
          });
          throw new ValidationError(`task ${taskId} cannot depend on itself`);
        }
        const depRow = store.getTask(dep);
        if (!depRow) {
          store.appendEvent({
            projectId: row.projectId,
            taskId,
            kind: 'transition-refused',
            actor,
            payload: { from, to: from, reason: `dependency ${dep} not found` },
          });
          throw new ValidationError(`dependency ${dep} not found`);
        }
        if (depRow.projectId !== row.projectId) {
          store.appendEvent({
            projectId: row.projectId,
            taskId,
            kind: 'transition-refused',
            actor,
            payload: { from, to: from, reason: `dependency ${dep} belongs to project ${depRow.projectId}, not ${row.projectId}` },
          });
          throw new ValidationError(`dependency ${dep} belongs to project ${depRow.projectId}, not ${row.projectId}`);
        }
      }
      const cycle = findDependencyCycle(taskId, newDeps);
      if (cycle) {
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'transition-refused',
          actor,
          payload: { from, to: from, reason: `dependency cycle: ${cycle}` },
        });
        throw new ValidationError(`dependency cycle: ${cycle}`);
      }
    }
    return store.withTransaction(() => {
      if (Object.keys(fields).length > 0) store.updateTaskFields(taskId, fields);
      if (newDeps !== undefined) store.replaceTaskDeps(row.projectId, taskId, newDeps);
      const updated = requireTask(taskId);
      appendTaskCommand(updated, actor, { command: 'edit', from, to: from });
      return updated;
    });
  }

  function deleteTask(taskId: string, actor: string): { deleted: true } {
    const row = requireTask(taskId);
    const from = row.status as TaskStatus;
    if (from !== 'draft' && from !== 'cancelled') {
      refuse(taskId, from, 'deleted', actor, `delete refused: task ${taskId} is ${from}; only draft or cancelled tasks can be deleted`);
    }
    const attempts = store.taskAttempts(taskId);
    if ((row.attempt ?? 0) > 0 || attempts > 0) {
      refuse(
        taskId,
        from,
        'deleted',
        actor,
        `delete refused: task ${taskId} has ${attempts} attempt(s) recorded; only tasks with no attempts can be deleted`,
      );
    }
    // Safety (architect review R-N01): dependency edges are never silently
    // dropped. While any non-terminal task still depends on this one, the
    // delete is refused so a dependent can never run without its
    // prerequisite. The target's own outgoing edges are removed with it.
    const liveDependents = dependentsOf(row.projectId, taskId)
      .filter((d) => !TERMINAL_STATUSES.has(d.status))
      .map((d) => d.id)
      .sort();
    if (liveDependents.length > 0) {
      refuse(
        taskId,
        from,
        'deleted',
        actor,
        `delete refused: tasks ${liveDependents.join(', ')} depend on ${taskId}; edit or cancel them first`,
      );
    }
    const projectId = row.projectId;
    store.withTransaction(() => {
      store.deleteTask(taskId);
    });
    // Events have no FK and survive; the audit event lands after removal.
    store.appendEvent({
      projectId,
      taskId,
      kind: 'task-command',
      actor,
      payload: { command: 'delete', from, to: 'deleted', deleted: true },
    });
    return { deleted: true };
  }

  /** Unsatisfied dependencies of a row, each with its current status (D4 blocker naming). */
  function unsatisfiedDependencies(row: TaskRow): Array<{ id: string; status: string }> {
    return dependencyIdsOf(row)
      .map((id) => ({ id, status: store.getTask(id)?.status ?? 'missing' }))
      .filter((d) => !SATISFIED.has(d.status));
  }

  /**
   * The provider that failed/limited this task's last attempt, derived from
   * store evidence (D5). Evidence, newest first:
   *  1. the latest crash/limit/sandbox exit transition (`worker-loss`,
   *     `limit-pause`, `sandbox-unavailable`) — clean-exit-without-report
   *     and lease-expiry/checkpoint transitions never engage the filter;
   *  2. the dispatcher `attempt-exited {owner}` record (same outcomes);
   *  3. the `eligible:<owner>` reason on the latest `leased` transition —
   *     the durable record of which candidate held the last lease.
   * The terminal transition itself carries no owner (`applyTransition`
   * records only `{from, to, reason}`), so the provider is read from the
   * leasing evidence that precedes it. Absent on a first attempt (no
   * attempt-exit evidence) or checkpointed resume, where the full
   * eligible pass applies unchanged.
   */
  function failedProviderFor(row: TaskRow): string | null {
    if ((row.attempt ?? 0) <= 0) return null;
    const events = store.listEvents({ projectId: row.projectId });
    const providerOf = (owner: string): string | null => owner.split('/')[0] ?? null;

    // 1 + 2: track the latest exit evidence and the latest lease grant.
    let lastExitProvider: string | null = null;
    let lastLeaseOwner: string | null = null;
    let lastExitAt = -1;
    let lastLeaseAt = -1;
    const FAILED_TO = new Set(['retryable', 'ready', 'failed', 'blocked']);
    for (const e of events) {
      if (e.taskId !== row.id) continue;
      const p = (e.payload ?? {}) as { to?: unknown; reason?: unknown; owner?: unknown };
      if (e.kind === 'transition' && p.to === 'leased' && typeof p.reason === 'string' && p.reason.startsWith('eligible:')) {
        lastLeaseOwner = p.reason.slice('eligible:'.length);
        lastLeaseAt = e.id;
      } else if (e.kind === 'transition' && FAILED_TO.has(String(p.to)) && typeof p.reason === 'string' &&
        // Only crash/limit/sandbox exits engage different-provider recovery
        // (delta "Bounded worker recovery"): clean-exit-without-report is
        // worker loss that MUST exhaust its retry budget into `failed`
        // (living worker-execution scenario) — filtering it would strand
        // the task in `retryable` forever with a single provider. Lease-
        // expiry / checkpoint-release transitions are not attempt failures
        // either (no worker ever reported an outcome).
        (p.reason === 'worker-loss' || p.reason === 'limit-pause' || p.reason === 'sandbox-unavailable')) {
        lastExitProvider = lastLeaseOwner ? providerOf(lastLeaseOwner) : null;
        lastExitAt = e.id;
      } else if (e.kind === 'attempt-exited') {
        // Dispatcher-recorded exits: only crash/limit/sandbox outcomes
        // engage different-provider recovery. A clean exit
        // (`completed` without a report) is worker loss bounded by the
        // retry budget (living worker-execution spec) — never filtered.
        const exitReason = typeof p.reason === 'string' ? p.reason : '';
        if (typeof p.owner === 'string' && p.owner !== '' &&
          (exitReason === 'crashed' || exitReason === 'limit' || exitReason === 'sandbox-unavailable' || exitReason === 'worker-loss')) {
          lastExitProvider = providerOf(p.owner);
          lastExitAt = e.id;
        }
      }
    }
    if (lastExitProvider !== null && lastExitAt > 0) return lastExitProvider;
    // Fallback: the latest lease grant counts only when an exit transition
    // follows it without a newer lease — i.e. the last attempt's provider.
    // A bare lease grant with no exit evidence (first attempt, expiry
    // sweep, checkpoint resume) keeps today's full eligible pass (D5).
    if (lastLeaseOwner && lastExitAt > lastLeaseAt) return providerOf(lastLeaseOwner);
    return null;
  }

  /**
   * Live leases judged from store rows (M1-04b D4): a lease counts when the
   * store reports it current and its task is `leased`/`running`. Works after
   * a controller restart — no in-memory tracking.
   */
  function liveLeaseCount(projectId?: string): number {
    const projectIds = projectId !== undefined ? [projectId] : [...projects.keys()];
    let count = 0;
    for (const pid of projectIds) {
      for (const row of store.listTasks(pid)) {
        if (row.status !== 'leased' && row.status !== 'running') continue;
        if (store.currentLease(row.id)) count += 1;
      }
    }
    return count;
  }

  /** This tick's no-eligible reasons per task id, for the classification pass. */
  const tickNoEligibleReasons: Record<string, string[]> = {};

  function leaseTask(row: TaskRow): boolean {
    const settings = projectSettings(row.projectId);
    // Stored context wins (D3): the row carries the persisted role/context;
    // the in-memory map only mirrors freshly created tasks.
    const tc = taskCtx.get(row.id);
    const role = (row.role as 'worker' | 'architect' | 'reviewer' | undefined) ?? tc?.role ?? 'worker';
    const minContext = row.minContext ?? tc?.minContext ?? settings.minContext ?? 0;
    const requireReasoning = row.requireReasoning ?? tc?.requireReasoning ?? settings.requireReasoning ?? false;
    const ctx: EligibilityContext = {
      role,
      minContext,
      requireReasoning,
      now: now(),
      policy,
      project: {
        trainingConsent: settings.trainingConsent,
        allow: settings.allow,
        deny: settings.deny,
      },
    };
    // Recovery leasing (D5): after a failed/limited attempt, only eligible
    // different-provider candidates apply (ADR-021). First attempts and
    // checkpointed resumes keep today's full eligible pass.
    const failedProvider = failedProviderFor(row);
    const pool: readonly Candidate[] = failedProvider
      ? recoveryCandidates({ provider: failedProvider }, candidates, ctx)
      : candidates;
    let firstReasons: string[] = [];
    let chosen: Candidate | null = null;
    for (const candidate of pool) {
      const result = eligible(candidate, ctx);
      if (result.eligible) {
        chosen = candidate;
        break;
      }
      if (firstReasons.length === 0) firstReasons = result.reasons;
    }
    if (failedProvider && pool.length === 0) {
      firstReasons = [`same-provider-recovery-only:${failedProvider}`];
    }
    if (!chosen) {
      // M8-05 (#79): emit on blocked-state start or reason change only —
      // never once per tick with an identical payload. The signature is
      // re-derived from the store after a restart (D3).
      seedBlockedSignature(row.id, row.projectId);
      const signature = `${firstReasons.join(',')}#${candidates.length}#${failedProvider ?? ''}`;
      if (blockedSignatures.get(row.id) !== signature) {
        blockedSignatures.set(row.id, signature);
        const payload: Record<string, unknown> = { reasons: firstReasons, candidateCount: candidates.length };
        if (failedProvider) payload.recoveryProvider = failedProvider;
        store.appendEvent({
          projectId: row.projectId,
          taskId: row.id,
          kind: 'no-eligible-candidate',
          actor: 'scheduler',
          payload,
        });
      }
      tickNoEligibleReasons[row.id] = firstReasons;
      return false;
    }
    // Leased: the blocked state is over; a later block emits afresh.
    blockedSignatures.delete(row.id);
    const owner = ownerFor(chosen);
    const lease: Lease | null = store.acquireLease({ taskId: row.id, owner, ttlMs: leaseTtlMs });
    if (!lease) return false;
    // Persist the attempt with the lease transition (M1-04b D3): the counter
    // advances only on acquisition, and the two writes commit together.
    store.withTransaction(() => {
      const before = store.getTask(row.id);
      if (!before) throw new ValidationError(`task ${row.id} not found`);
      const from = before.status as TaskStatus;
      if (!(ALLOWED[from] ?? []).includes('leased')) {
        // Phase 4 only leases ready/retryable tasks, so this is an internal
        // invariant breach; throwing rolls back the attempt bump with it.
        throw new IllegalTransitionError(`transition ${from} -> leased is not declared for task ${row.id}`);
      }
      store.incrementAttempt(row.id);
      applyTransition(row.id, 'leased', 'scheduler', `eligible:${owner}`, from);
    });
    return true;
  }

  function tick(): TickResult {
    const result: TickResult = {
      promoted: [],
      leased: [],
      failed: [],
      noEligible: [],
      returnedToReady: [],
      retried: [],
      checkpointReleased: [],
    };
    const ts = now();

    // Leadership first (M2-06): hand over, acquire, or record the vacancy
    // before scheduling. A vacancy never blocks ready work below.
    reconcileLeadershipPass();

    // Collect every task across known projects. (No list-all read exists on
    // the port; tests inject every project they create. M1-04b D5.)
    const projectIds = new Set<string>(projects.keys());
    const allRows: TaskRow[] = [];
    for (const pid of projectIds) allRows.push(...store.listTasks(pid));
    allRows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    // Phase 1: expiry sweep + checkpointed release, judged from store rows
    // (M1-04b D4/D5) — a restarted controller sweeps identically.
    const seen = new Set<string>();
    for (const row of allRows) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      const taskId = row.id;
      const current = store.getTask(taskId);
      if (!current) continue;
      if (current.status === 'checkpointed') {
        const live = store.currentLease(taskId);
        if (live) store.releaseLease(taskId, live.owner, live.token);
        transition(taskId, 'ready', { actor: 'scheduler', reason: 'checkpointed-release' });
        result.checkpointReleased.push(taskId);
        result.returnedToReady.push(taskId);
        continue; // re-leased on a later tick, not this one
      }
      if (current.status !== 'leased' && current.status !== 'running') continue;
      const expired = store.listExpiredLeases({ projectId: current.projectId, now: ts }).filter((l) => l.taskId === taskId);
      if (expired.length === 0) continue;
      if (current.status === 'leased') {
        transition(taskId, 'ready', { actor: 'scheduler', reason: 'lease-expiry-before-start' });
        result.returnedToReady.push(taskId);
      } else {
        transition(taskId, 'retryable', { actor: 'scheduler', reason: 'lease-expiry' });
        result.retried.push(taskId);
      }
    }

    // Phase 2: draft promotion. A skipped draft records a deduplicated
    // blocker reason (D4) so the wait is visible even while siblings lease.
    // R-K20 F6: a draft-held task (owner saved it as a draft) is never
    // promoted until `mark-ready` clears the marker.
    const heldDrafts = draftHeldForAllProjects(allRows);
    for (const row of allRows) {
      if (row.status !== 'draft') continue;
      const current = store.getTask(row.id);
      if (!current || current.status !== 'draft') continue;
      if (heldDrafts[row.id]) {
        recordBlocker(current, 'owner-only', { reason: 'draft-held', action: ownerActionFor('draft-held') });
        continue;
      }
      if (!isComplete(current)) {
        recordBlocker(current, 'missing-decomposition', { missingFields: missingFieldsOf(current) });
        continue;
      }
      const blockers = unsatisfiedDependencies(current);
      if (blockers.length > 0) {
        recordBlocker(current, 'unresolved-dependencies', { dependencies: blockers });
        continue;
      }
      transition(row.id, 'ready', { actor: 'scheduler', reason: 'draft-complete' });
      result.promoted.push(row.id);
    }

    // Phase 3: retry exhaustion. Only tasks that were already `retryable`
    // before this tick are failed here (phase 1 may have just moved a task
    // running→retryable; it fails on a later tick once retries are spent).
    for (const row of allRows) {
      const current = store.getTask(row.id);
      if (!current || current.status !== 'retryable') continue;
      if (result.retried.includes(row.id)) continue;
      if ((current.attempt ?? 0) >= maxAttempts) {
        transition(row.id, 'failed', { actor: 'scheduler', reason: 'retries-exhausted' });
        result.failed.push(row.id);
      }
    }

    // Phase 4: leasing (ready and retryable), id order, caps checked first.
    // Adaptive capacity (M6-01): recomputed from the live probe; leases
    // proceed only while live attempts are below it. A shrink stops no
    // running worker — it only withholds new leases.
    let deviceCapacity: number | undefined;
    if (options.capacity) {
      const cap = options.capacity();
      deviceCapacity = Math.max(0, Math.floor(cap.workers));
      announceCapacity(deviceCapacity, cap.reasons ?? []);
    }
    for (const row of allRows) {
      const current = store.getTask(row.id);
      if (!current) continue;
      if (current.status !== 'ready' && current.status !== 'retryable') continue;
      // Tasks that became retryable or were checkpoint-released in phase 1
      // wait for the next tick before re-leasing. Tasks an attempt exit
      // moved here between ticks (exitHold, correction 2) wait likewise.
      if (result.retried.includes(row.id) || result.checkpointReleased.includes(row.id) || exitHold.has(row.id)) continue;
      if (options.maxConcurrentGlobal !== undefined && liveLeaseCount() >= options.maxConcurrentGlobal) continue;
      if (
        options.maxConcurrentPerProject !== undefined &&
        liveLeaseCount(current.projectId) >= options.maxConcurrentPerProject
      ) {
        continue;
      }
      if (deviceCapacity !== undefined && liveLeaseCount() >= deviceCapacity) continue;
      if (leaseTask(current)) result.leased.push(current.id);
      else result.noEligible.push(current.id);
    }

    // M8-05 (#79): a task no longer evaluated for leasing (left
    // ready/retryable, or a cap withheld evaluation this tick) has its
    // blocked signature cleared, so blocking again later — for the same
    // reasons — still emits a fresh `no-eligible-candidate` event.
    for (const row of allRows) {
      if (!result.noEligible.includes(row.id)) blockedSignatures.delete(row.id);
    }

    // Phase 4 blocker visibility (D4): a `blocked` task whose dependency
    // never arrived names it; an owner-only block names the human action. A
    // task already recorded this tick (phase 2) dedupes by signature.
    for (const row of allRows) {
      const current = store.getTask(row.id);
      if (!current || current.status !== 'blocked') continue;
      const deps = unsatisfiedDependencies(current);
      if (deps.length > 0) {
        recordBlocker(current, 'unresolved-dependencies', { dependencies: deps });
      } else {
        const reason = blockedReasonsFor(current.projectId)[current.id];
        recordBlocker(current, 'owner-only', { reason: reason ?? 'blocked', action: ownerActionFor(reason) });
      }
    }

    // Empty-queue reconciliation (D1/D2): classify each project's post-tick
    // rows when nothing leased there and nothing is leased/running — or
    // report inactivity while work runs. The event is deduplicated per
    // project by a signature re-derived from the store's latest
    // `queue-reconciled` event, so restarts stay silent.
    const queueState: QueueClassification[] = [];
    const projectIdsOrdered = [...new Set(allRows.map((r) => r.projectId))].sort();
    // A project with no rows at all (empty store) classifies `complete` on
    // every tick — including the very first — via its configured id (D1).
    if (projectIdsOrdered.length === 0) {
      for (const pid of [...projects.keys()].sort()) projectIdsOrdered.push(pid);
    }
    for (const pid of projectIdsOrdered) {
      const postRows = store.listTasks(pid);
      const leasedHere = result.leased.some((id) => postRows.some((r) => r.id === id));
      const expiredPending = store
        .listExpiredLeases({ projectId: pid, now: ts })
        .some((l) => postRows.some((r) => r.id === l.taskId && (r.status === 'leased' || r.status === 'running')));
      const verdict = classifyEmptyQueue(postRows, {
        noEligibleReasons: noEligibleReasonsFor(pid, tickNoEligibleReasons),
        leasedThisTick: leasedHere,
        expiredPending,
        maxAttempts,
        blockedReasons: blockedReasonsFor(pid),
      });
      if (!verdict) continue;
      queueState.push({ projectId: pid, ...verdict });
      const signature = JSON.stringify({
        classification: verdict.classification,
        taskIds: verdict.taskIds,
        reasons: verdict.reasons,
        groups: verdict.groups,
      });
      const latest = [...store.listEvents({ projectId: pid })].reverse().find((e) => e.kind === 'queue-reconciled');
      const latestSig = latest
        ? JSON.stringify({
            classification: (latest.payload as { classification?: unknown } | null)?.classification,
            taskIds: (latest.payload as { taskIds?: unknown } | null)?.taskIds,
            reasons: (latest.payload as { reasons?: unknown } | null)?.reasons,
            groups: (latest.payload as { groups?: unknown } | null)?.groups,
          })
        : undefined;
      if (latestSig !== signature) {
        store.appendEvent({
          projectId: pid,
          kind: 'queue-reconciled',
          actor: 'scheduler',
          payload: {
            classification: verdict.classification,
            taskIds: verdict.taskIds,
            reasons: verdict.reasons,
            groups: verdict.groups,
          },
        });
      }
    }
    if (queueState.length > 0) result.queueState = queueState;

    // Correction 2: exit holds last exactly one tick — the next tick may
    // lease the task under a new token/attempt (the existing backoff).
    exitHold.clear();
    for (const key of Object.keys(tickNoEligibleReasons)) delete tickNoEligibleReasons[key];

    return result;
  }

  return {
    createTask,
    transition,
    markRunning,
    checkpoint,
    completeTask,
    applyAttemptExit,
    blockTask,
    limitPause,
    blockReady,
    cancelTask,
    holdTask,
    releaseHold,
    holdDraft,
    markReady,
    pauseTask,
    retryTask,
    requestChanges,
    editTask,
    deleteTask,
    recordReview,
    integrate,
    approveMerge,
    tick,
    getTask: (taskId: string) => store.getTask(taskId),
    listTasks: (projectId: string) => store.listTasks(projectId),
  };
}

/**
 * Build the read-only supervision view (M3-09 design 4): the running
 * attempts (from the dispatcher's in-memory activity map) with idle time,
 * plus the last 50 `attempt-stalled`, crash `attempt-exit` and
 * `supervision.escalated` events. Pure read — no writes, no state change.
 * `attempt-exited` events are the dispatcher record (M1-12); an exited
 * event whose payload reason marks the stop (`killed`/`stalled`) is listed
 * as `attempt-exit`, as is a plain crash.
 */
export function buildSupervisionView(
  store: Store,
  activity: readonly SupervisionActivity[],
  nowMs: number,
): SupervisionView {
  const running: SupervisionRunningAttempt[] = activity.map((a) => ({
    taskId: a.taskId,
    attempt: a.attempt,
    owner: a.owner,
    projectId: a.projectId,
    lastActivityAt: a.lastActivityAt,
    idleMs: Math.max(0, nowMs - a.lastActivityAt),
  }));
  running.sort((x, y) => (x.taskId < y.taskId ? -1 : x.taskId > y.taskId ? 1 : x.attempt - y.attempt));

  const recent: SupervisionRecentEvent[] = [];
  for (const event of store.listEvents()) {
    const p = (event.payload ?? {}) as {
      attempt?: unknown; reason?: unknown; exitCode?: unknown; idleMs?: unknown;
      reasons?: unknown; code?: unknown;
    };
    const attempt = typeof p.attempt === 'number' ? p.attempt : null;
    let kind: SupervisionRecentEvent['kind'] | null = null;
    let reason = '';
    let idleMs: number | null = null;
    if (event.kind === 'attempt-stalled') {
      kind = 'attempt-stalled';
      reason = typeof p.reason === 'string' && p.reason !== '' ? p.reason : 'stalled';
      idleMs = typeof p.idleMs === 'number' ? Math.floor(p.idleMs) : null;
    } else if (event.kind === 'attempt-exited') {
      kind = 'attempt-exit';
      const code = typeof p.exitCode === 'number' ? p.exitCode : typeof p.code === 'number' ? p.code : null;
      reason = typeof p.reason === 'string' && p.reason !== ''
        ? p.reason
        : code !== null && code !== 0 ? `exit-code-${code}` : 'exited';
    } else if (event.kind === 'supervision.escalated') {
      kind = 'supervision.escalated';
      const rs = Array.isArray(p.reasons) ? p.reasons : [];
      const texts = rs
        .map((r) => (r !== null && typeof r === 'object' ? (r as { reason?: unknown }).reason : r))
        .filter((v): v is string => typeof v === 'string' && v !== '');
      reason = texts.length > 0 ? texts.join(', ') : 'attempts-exhausted';
    }
    if (kind === null) continue;
    recent.push({
      id: event.id,
      kind,
      taskId: event.taskId,
      projectId: event.projectId,
      at: event.createdAt,
      attempt,
      reason,
      idleMs,
    });
  }
  recent.sort((x, y) => y.id - x.id);
  return { generatedAt: nowMs, running, recent: recent.slice(0, 50) };
}
