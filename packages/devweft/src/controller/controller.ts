// Task state machine and scheduler (ADR-014 lifecycle, ADR-017 durable
// store, ADR-021 eligibility). One transition chokepoint owns `tasks.status`;
// the scheduler tick promotes drafts, leases only eligible candidates under
// global/per-project caps, and handles lease expiry. Worker calls are fenced
// through the store guard before any write. Reviews, attempts and lease
// liveness all read/write store rows (M1-04b) — a restarted controller ticks
// from the store alone. Node built-ins only; no network calls; no processes
// (worker spawning is M1-10, checkout is M1-09, restart reconciliation is
// M1-12).
import { eligible } from '../models/index.ts';
import type { Candidate, SpendPolicy } from '../models/index.ts';
import type { Lease, Store, TaskRow } from '../store/index.ts';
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
  draft: ['ready'],
  ready: ['leased', 'blocked'],
  leased: ['running', 'ready'],
  running: ['awaiting-review', 'blocked', 'checkpointed', 'retryable', 'ready'],
  checkpointed: ['ready'],
  blocked: ['ready'],
  retryable: ['leased', 'failed'],
  'awaiting-review': ['reviewed', 'rejected'],
  reviewed: ['integrated'],
  integrated: ['approved-merge'],
  'approved-merge': [],
  rejected: [],
  failed: [],
};

/** Statuses in which a dependency counts as satisfied for promotion (D8). */
const SATISFIED: ReadonlySet<string> = new Set(['reviewed', 'integrated', 'approved-merge']);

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

  // Eligibility inputs held in memory (no store column yet — see types.ts).
  const taskCtx = new Map<string, { role: 'worker' | 'architect' | 'reviewer'; minContext?: number | undefined; requireReasoning?: boolean | undefined }>();

  // Blocked-state signatures (M8-05, #79): the last `no-eligible-candidate`
  // payload signature emitted per task. The scheduler emits the event when
  // the blocked state starts or its reasons change — never once per tick
  // with an identical payload (the ~1/s flood bloated the store, logs and
  // SSE). Cleared when the task leases or leaves the tick's leasing phase,
  // so blocking again later emits a fresh event. In-memory like `taskCtx`:
  // a restarted controller re-emits once per blocked task.
  const blockedSignatures = new Map<string, string>();

  // Exit-hold set (M8-05 correction 2, #79): tasks moved to a leasable
  // state (`retryable`/`ready`) by `applyAttemptExit` between ticks wait
  // out the current tick before phase 4 may re-lease them — the same
  // one-tick spacing the expiry sweep guarantees via `result.retried`.
  // Cleared at the end of every tick, so a re-lease lands on the *next*
  // tick (the existing backoff), never in the same pass that observed
  // the retryable state. In-memory like `taskCtx`.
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

  function leadershipDeps(): LeadershipDeps | null {
    if (!leadershipOpts) return null;
    const raw = leadershipOpts.candidates;
    const list = typeof raw === 'function' ? raw() : raw;
    return {
      now: leadershipOpts.now ?? now,
      candidates: list ?? [],
      eligibilityFor: leadershipOpts.eligibilityFor,
      leaseTtlMs: leadershipOpts.leaseTtlMs,
      minHoldMs: leadershipOpts.minHoldMs,
      successorOrder: leadershipOpts.successorOrder,
    };
  }

  function reconcileLeadershipPass(): void {
    const deps = leadershipDeps();
    if (!deps) return;
    for (const projectId of leadershipProjectIds()) {
      reconcileLeadership(store, projectId, deps);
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
    // Leak guard (M9-02, ADR-041 decision 2): scanned BEFORE the
    // transition transaction, following the append-then-throw refusal
    // pattern of `transition()` — an event appended inside a throwing
    // transaction would roll back with it. A hit refuses completion:
    // the task stays `running`, no review row is queued, and the refusal
    // event names file and line only — never the secret.
    if (options.leakGuard) {
      const before = store.getTask(taskId);
      if (!before) throw new ValidationError(`task ${taskId} not found`);
      const checkoutPath = options.checkoutPathFor?.(before.projectId, taskId) ?? null;
      const findings = options.leakGuard({
        taskId,
        projectId: before.projectId,
        branch: before.branch ?? null,
        baseRef: before.baseRef ?? null,
        checkoutPath,
      });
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
    stopReason?: 'lease-expired' | 'operator-stop' | 'limit-pause' | 'controller-shutdown' | undefined;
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

  function integrate(taskId: string, actor: string): TaskRow {
    return transition(taskId, 'integrated', { actor });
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

  function dependenciesSatisfied(row: TaskRow): boolean {
    const deps = Array.isArray(row.dependencies) ? (row.dependencies as string[]) : [];
    for (const dep of deps) {
      const depRow = store.getTask(dep);
      if (!depRow || !SATISFIED.has(depRow.status)) return false;
    }
    return true;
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

  function leaseTask(row: TaskRow): boolean {
    const settings = projectSettings(row.projectId);
    const tc = taskCtx.get(row.id);
    const role = tc?.role ?? 'worker';
    const minContext = tc?.minContext ?? settings.minContext ?? 0;
    const requireReasoning = tc?.requireReasoning ?? settings.requireReasoning ?? false;
    const ctx = {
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
    let firstReasons: string[] = [];
    let chosen: Candidate | null = null;
    for (const candidate of candidates) {
      const result = eligible(candidate, ctx);
      if (result.eligible) {
        chosen = candidate;
        break;
      }
      if (firstReasons.length === 0) firstReasons = result.reasons;
    }
    if (!chosen) {
      // M8-05 (#79): emit on blocked-state start or reason change only —
      // never once per tick with an identical payload.
      const signature = `${firstReasons.join(',')}#${candidates.length}`;
      if (blockedSignatures.get(row.id) !== signature) {
        blockedSignatures.set(row.id, signature);
        store.appendEvent({
          projectId: row.projectId,
          taskId: row.id,
          kind: 'no-eligible-candidate',
          actor: 'scheduler',
          payload: { reasons: firstReasons, candidateCount: candidates.length },
        });
      }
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

    // Phase 2: draft promotion.
    for (const row of allRows) {
      if (row.status !== 'draft') continue;
      if (!isComplete(row)) continue;
      if (!dependenciesSatisfied(row)) continue;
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

    // Correction 2: exit holds last exactly one tick — the next tick may
    // lease the task under a new token/attempt (the existing backoff).
    exitHold.clear();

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
