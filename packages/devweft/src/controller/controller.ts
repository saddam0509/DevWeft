// Task state machine and scheduler (ADR-014 lifecycle, ADR-017 durable
// store, ADR-021 eligibility). One transition chokepoint owns `tasks.status`;
// the scheduler tick promotes drafts, leases only eligible candidates under
// global/per-project caps, and handles lease expiry. Worker calls are fenced
// through the store guard before any write. Node built-ins only; no network
// calls; no processes (worker spawning is M1-10, checkout is M1-09).
import { eligible } from '../models/index.ts';
import type { Candidate, SpendPolicy } from '../models/index.ts';
import type { Lease, Store, TaskRow } from '../store/index.ts';
import { IllegalTransitionError, ValidationError } from './types.ts';
import type {
  CheckpointCallInput,
  Controller,
  ControllerOptions,
  ProjectSettings,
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

interface IssuedLease {
  owner: string;
  token: number;
  expiry: number;
}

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

  // Leases this controller issued, by task id (for the expiry sweep — D4 note).
  const issued = new Map<string, IssuedLease>();
  // Eligibility inputs held in memory (no store column yet — see types.ts).
  const taskCtx = new Map<string, { role: 'worker' | 'architect' | 'reviewer'; minContext?: number; requireReasoning?: boolean }>();

  const projectSettings = (projectId: string): ProjectSettings =>
    projects.get(projectId) ?? { id: projectId, trainingConsent: false };

  function attemptsFor(taskId: string): number {
    let count = 0;
    for (const e of store.listEvents({})) {
      if (e.taskId !== taskId || e.kind !== 'transition') continue;
      const payload = e.payload as { to?: string } | null;
      if (payload?.to === 'leased') count += 1;
    }
    return count;
  }

  function writeTransition(taskId: string, to: TaskStatus, actor: string, reason: string | undefined, from: string): TaskRow {
    return store.withTransaction(() => {
      store.updateTaskStatus(taskId, to);
      const row = store.getTask(taskId);
      if (!row) throw new ValidationError(`task ${taskId} not found`);
      const payload: Record<string, unknown> = { from, to };
      if (reason !== undefined) payload.reason = reason;
      if (to === 'leased') payload.attempt = attemptsFor(taskId) + 1;
      store.appendEvent({ projectId: row.projectId, taskId, kind: 'transition', actor, payload });
      return row;
    });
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
    return writeTransition(taskId, to, actor, opts.reason, from);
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
      attempt: attemptsFor(taskId),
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
    const row = transition(taskId, 'awaiting-review', { actor: owner });
    store.appendEvent({
      projectId: row.projectId,
      taskId,
      kind: 'review-queued',
      actor: owner,
      payload: { branch: row.branch ?? null },
    });
    return row;
  }

  function blockTask(taskId: string, owner: string, token: number, reason: string): TaskRow {
    store.assertFenced(taskId, owner, token);
    return transition(taskId, 'blocked', { actor: owner, reason });
  }

  function limitPause(taskId: string, owner: string, token: number): TaskRow {
    store.assertFenced(taskId, owner, token);
    store.releaseLease(taskId, owner, token);
    issued.delete(taskId);
    // running→ready (limit pause, no retry consumed) is a declared edge.
    return transition(taskId, 'ready', { actor: 'scheduler', reason: 'limit-pause' });
  }

  function blockReady(taskId: string, reason: string): TaskRow {
    return transition(taskId, 'blocked', { actor: 'scheduler', reason });
  }

  function recordReview(taskId: string, verdict: 'pass' | 'fail', reviewer: string, notes?: string): TaskRow {
    const to: TaskStatus = verdict === 'pass' ? 'reviewed' : 'rejected';
    const row = transition(taskId, to, { actor: reviewer });
    store.appendEvent({
      projectId: row.projectId,
      taskId,
      kind: 'review-recorded',
      actor: reviewer,
      payload: { verdict, reviewer, notes: notes ?? null },
    });
    return row;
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

  function liveLeaseCount(projectId?: string): number {
    let count = 0;
    for (const [taskId, rec] of issued) {
      if (rec.expiry <= now()) continue;
      const row = store.getTask(taskId);
      if (!row) continue;
      if (row.status !== 'leased' && row.status !== 'running') continue;
      if (projectId !== undefined && row.projectId !== projectId) continue;
      if (store.currentLease(taskId)) count += 1;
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
      store.appendEvent({
        projectId: row.projectId,
        taskId: row.id,
        kind: 'no-eligible-candidate',
        actor: 'scheduler',
        payload: { reasons: firstReasons, candidateCount: candidates.length },
      });
      return false;
    }
    const owner = ownerFor(chosen);
    const lease: Lease | null = store.acquireLease({ taskId: row.id, owner, ttlMs: leaseTtlMs });
    if (!lease) return false;
    issued.set(row.id, { owner: lease.owner, token: lease.token, expiry: lease.expiry });
    transition(row.id, 'leased', { actor: 'scheduler', reason: `eligible:${owner}` });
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

    // Phase 1: expiry sweep + checkpointed release.
    for (const [taskId, rec] of [...issued.entries()]) {
      const row = store.getTask(taskId);
      if (!row) continue;
      if (row.status === 'checkpointed') {
        if (store.currentLease(taskId)) store.releaseLease(taskId, rec.owner, rec.token);
        issued.delete(taskId);
        transition(taskId, 'ready', { actor: 'scheduler', reason: 'checkpointed-release' });
        result.checkpointReleased.push(taskId);
        result.returnedToReady.push(taskId);
        continue; // re-leased on a later tick, not this one
      }
      if (rec.expiry > ts) continue;
      if (row.status === 'leased') {
        transition(taskId, 'ready', { actor: 'scheduler', reason: 'lease-expiry-before-start' });
        issued.delete(taskId);
        result.returnedToReady.push(taskId);
      } else if (row.status === 'running') {
        transition(taskId, 'retryable', { actor: 'scheduler', reason: 'lease-expiry' });
        issued.delete(taskId);
        result.retried.push(taskId);
      }
    }

    // Collect every task across known projects plus any project rows present.
    const projectIds = new Set<string>([...projects.keys()]);
    // Discover projects from the store via a scan of issued/known ids is not
    // possible (no list-all read); tests inject every project they create.
    const allRows: TaskRow[] = [];
    for (const pid of projectIds) allRows.push(...store.listTasks(pid));
    allRows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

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
      if (attemptsFor(row.id) >= maxAttempts) {
        transition(row.id, 'failed', { actor: 'scheduler', reason: 'retries-exhausted' });
        result.failed.push(row.id);
      }
    }

    // Phase 4: leasing (ready and retryable), id order, caps checked first.
    for (const row of allRows) {
      const current = store.getTask(row.id);
      if (!current) continue;
      if (current.status !== 'ready' && current.status !== 'retryable') continue;
      // Tasks that became retryable or were checkpoint-released in phase 1
      // wait for the next tick before re-leasing.
      if (result.retried.includes(row.id) || result.checkpointReleased.includes(row.id)) continue;
      if (options.maxConcurrentGlobal !== undefined && liveLeaseCount() >= options.maxConcurrentGlobal) continue;
      if (
        options.maxConcurrentPerProject !== undefined &&
        liveLeaseCount(current.projectId) >= options.maxConcurrentPerProject
      ) {
        continue;
      }
      if (leaseTask(current)) result.leased.push(current.id);
      else result.noEligible.push(current.id);
    }

    return result;
  }

  return {
    createTask,
    transition,
    markRunning,
    checkpoint,
    completeTask,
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
