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
import {
  appendTaskLineAndCommit,
  isArchivedChange,
  listChanges,
  SPEC_ITEM_ID_RE,
  syncAll,
  syncChange,
  validateChangeName,
} from '../specsync/index.ts';
import type { SpecsyncError } from '../specsync/index.ts';
import { classifyEmptyQueue, dependencyIdsOf, missingFieldsOf, ownerActionFor } from './classify.ts';
import { findScopeConflicts, parseFileScope } from '../workers/index.ts';
import { randomBytes } from 'node:crypto';
import { cleanNoteText, NOTE_MAX_CHARS } from './notes.ts';
import type { QueueClassification } from './types.ts';
import { reconcileLeadership } from '../leadership/index.ts';
import type { LeadershipDeps } from '../leadership/index.ts';
import { IntegrationRefusedError, IllegalTransitionError, ValidationError } from './types.ts';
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
  // integration-conflict-redo: reviewed/awaiting-review -> ready only with
  // reason 'redo-on-latest', reviewed -> rejected only with 'conflict-reject' (see transition()).
  'awaiting-review': ['reviewed', 'rejected', 'ready'],
  reviewed: ['integrated', 'ready', 'rejected'],
  integrated: ['approved-merge', 'rejected'],
  'approved-merge': [],
  rejected: [],
  failed: [],
  cancelled: [],
};

/** integration-conflict-redo: edges that only the conflict recovery commands may take. */
function reasonGated(from: string, to: string, reason: string | undefined): boolean {
  if (to === 'ready' && (from === 'reviewed' || from === 'awaiting-review')) return reason !== 'redo-on-latest';
  // Only undoIntegration takes this edge, after the revert is written.
  if (to === 'rejected' && from === 'integrated') return true;
  if (to === 'rejected' && from === 'reviewed') return reason !== 'conflict-reject';
  return false;
}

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
  const candidatesOption = options.candidates ?? [];
  const currentCandidates = (): readonly Candidate[] =>
    typeof candidatesOption === 'function' ? candidatesOption() : candidatesOption;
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

  // ORC-03/04/06: pauses keyed by the lease owner (`provider/model[/account]`),
  // so an accountless route (the default free gateway) can be paused and,
  // crucially, re-admitted when the pause expires. Seeded once from the
  // durable `candidate-paused` events so a restart keeps them.
  const recoveryBackoffMs = options.recoveryBackoffMs ?? 60_000;
  const recoveryBackoffCapMs = options.recoveryBackoffCapMs ?? 15 * 60_000;
  const defaultStopPauseMs = options.defaultStopPauseMs ?? 15 * 60_000;
  const STOP_PAUSE_CAP_MS = 4 * 60 * 60_000;
  const candidatePauseMap = new Map<string, { pausedUntil: number; reason: string; streak: number }>();
  for (const e of store.listEvents({ newestFirst: true, limit: 2000 })) {
    if (e.kind !== 'candidate-paused') continue;
    const p = (e.payload ?? {}) as { key?: unknown; pausedUntil?: unknown; reason?: unknown; streak?: unknown };
    if (typeof p.key !== 'string' || typeof p.pausedUntil !== 'number' || candidatePauseMap.has(p.key)) continue;
    candidatePauseMap.set(p.key, {
      pausedUntil: p.pausedUntil,
      reason: typeof p.reason === 'string' ? p.reason : 'stop',
      streak: typeof p.streak === 'number' ? p.streak : 1,
    });
  }

  function candidatePausedUntil(c: Candidate): number | null {
    const p = candidatePauseMap.get(ownerFor(c));
    return p !== undefined && p.pausedUntil > now() ? p.pausedUntil : null;
  }

  function pauseCandidate(input: { owner: string; pausedUntil?: number | null; reason: string; taskId?: string; projectId?: string }): number {
    const key = input.owner;
    const ts = now();
    const prev = candidatePauseMap.get(key);
    // A repeat within 6 h of an expired pause doubles the default pause; a hit
    // while still paused is the same stop and never shortens the pause.
    const active = prev !== undefined && prev.pausedUntil > ts;
    const streak = prev === undefined ? 1 : active ? prev.streak : ts - prev.pausedUntil < 6 * 60 * 60_000 ? prev.streak + 1 : 1;
    const named = typeof input.pausedUntil === 'number' && input.pausedUntil > ts ? input.pausedUntil : null;
    const next = named ?? ts + Math.min(defaultStopPauseMs * 2 ** (streak - 1), STOP_PAUSE_CAP_MS);
    const pausedUntil = active ? Math.max(prev.pausedUntil, next) : next;
    candidatePauseMap.set(key, { pausedUntil, reason: input.reason, streak });
    store.appendEvent({
      projectId: input.projectId ?? null,
      taskId: input.taskId ?? null,
      kind: 'candidate-paused',
      actor: 'scheduler',
      payload: { key, pausedUntil, reason: input.reason, streak, defaulted: named === null },
    });
    return pausedUntil;
  }

  function candidatePauses(): Array<{ key: string; pausedUntil: number; reason: string }> {
    const ts = now();
    return [...candidatePauseMap.entries()]
      .filter(([, v]) => v.pausedUntil > ts)
      .map(([key, v]) => ({ key, pausedUntil: v.pausedUntil, reason: v.reason }));
  }

  /** Latest stored `no-eligible-candidate` payload signature for a task (D3 re-derivation). */
  function storedBlockedSignature(taskId: string, projectId: string): string | undefined {
    let latest: { payload?: unknown } | undefined;
    for (const e of store.listEvents({ projectId, taskId })) {
      if (e.kind === 'no-eligible-candidate') latest = e;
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
    // Archived-linked advance refusal (R-U03b; design "Advancing an
    // archived-linked task"): a task linked to an archived change keeps
    // its link and one-line record, but no transition may move it while
    // the change is archived. Checked here — the single status
    // chokepoint — so every caller (tick, owner commands, review
    // recording) is gated identically. The store is the record of truth:
    // refused before any write, noted for audit.
    const beforeRow = store.getTask(taskId);
    if (beforeRow && beforeRow.changeName) {
      const root = resolveProjectRoot(beforeRow.projectId);
      if (root && isArchivedChange(root, beforeRow.changeName)) {
        // Refusal audit: appended by the caller AFTER this throw unwinds
        // its transaction (an in-transaction append would roll back with
        // it) — see the queued-refusal drain in `transition()`.
        throw new IllegalTransitionError(
          `task ${taskId} is linked to archived change "${beforeRow.changeName}"; un-archive the change (git move) to advance it`,
        );
      }
    }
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
    if (!edges.includes(to) || reasonGated(from, to, opts.reason)) {
      store.appendEvent({
        projectId: row.projectId,
        taskId,
        kind: 'transition-refused',
        actor,
        payload: { from, to, reason: opts.reason ?? 'undeclared-transition' },
      });
      throw new IllegalTransitionError(`transition ${from} -> ${to} is not declared for task ${taskId}`);
    }
    try {
      return store.withTransaction(() => applyTransition(taskId, to, actor, opts.reason, from));
    } catch (err) {
      // `applyTransition` refusals (e.g. archived-linked) throw inside the
      // transaction; their audit event must land AFTER the rollback,
      // matching this method's own refusal pattern.
      if (err instanceof IllegalTransitionError && row.changeName && isArchivedRefusal(err)) {
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'transition-refused',
          actor,
          payload: { from, to, reason: 'archived-change', detail: err.message },
        });
      }
      throw err;
    }
  }

  /** True when an IllegalTransitionError came from the archived-link guard. */
  function isArchivedRefusal(err: unknown): boolean {
    return err instanceof Error && /linked to archived change/.test(err.message);
  }

  /**
   * Project root resolver (R-U03b): the registered git tree the specsync
   * module reads/writes. `options.projectRoots` wins; else the store's
   * project row. Unwired/absent ⇒ link persistence degrades to the same
   * posture as the leak guard's: validated, recorded, and surfaced via
   * audit events — never a silent partial write.
   */
  const projectRoots: Map<string, string> = new Map(options.projectRoots ?? []);
  function resolveProjectRoot(projectId: string): string | undefined {
    const direct = projectRoots.get(projectId);
    if (direct) return direct;
    const stored = store.getProject(projectId)?.repositoryPath;
    if (stored) return stored;
    return undefined;
  }

  // live-agent-sessions: both values become argv elements; refuse flags and whitespace.
  function checkAgentChoice(agentId: string | undefined, model: string | undefined): void {
    if (agentId !== undefined && agentId !== '' && !/^[a-z0-9][a-z0-9-]{0,63}$/.test(agentId)) {
      throw new ValidationError('agentId must match ^[a-z0-9][a-z0-9-]{0,63}$');
    }
    if (model !== undefined && model !== '' && !/^[A-Za-z0-9][A-Za-z0-9._:/#@+-]{0,127}$/.test(model)) {
      throw new ValidationError('model must match ^[A-Za-z0-9][A-Za-z0-9._:/#@+-]{0,127}$');
    }
  }

  function createTask(input: TaskInput): TaskRow {
    if (!input.id?.trim()) throw new ValidationError('task id is required');
    checkAgentChoice(input.agentId, input.model);
    if (!input.projectId?.trim()) throw new ValidationError('projectId is required');
    const branch = branchFor(input);
    const deps = [...new Set(input.dependencies ?? [])];
    if (deps.includes(input.id)) throw new ValidationError(`task ${input.id} cannot depend on itself`);
    for (const dep of deps) {
      if (!store.getTask(dep)) throw new ValidationError(`dependency ${dep} not found`);
    }
    // Link validation (R-U03b): the name shape is checked before any
    // store write; the folder confinement (realpath inside the project
    // root) is enforced by specsync itself. A bad name refuses the
    // whole create — no row, no file.
    const changeName = input.changeName?.trim() ?? undefined;
    if (changeName) {
      try {
        validateChangeName(changeName);
      } catch (err) {
        throw new ValidationError((err as Error).message);
      }
    }
    const specItemId = input.specItemId?.trim() ?? undefined;
    if (specItemId !== undefined && specItemId === '') {
      throw new ValidationError('specItemId must not be empty when provided');
    }
    // No line injection through the id (R-U03b review #5): a user-supplied
    // id must be a dotted decimal (`1`, `1.2`, `2.10.3`) so a newline can
    // never smuggle a second, pre-ticked line into tasks.md. Specsync's
    // own allocation (`M<N>` for the Manual section) bypasses this check
    // by design — allocation never passes through the input boundary.
    if (specItemId !== undefined && !SPEC_ITEM_ID_RE.test(specItemId)) {
      throw new ValidationError(`specItemId ${JSON.stringify(specItemId)} must match ^[0-9]+(\\.[0-9]+)*$`);
    }
    // Linked creates are atomic from the caller's side (R-U03b review
    // #4): the specsync line lands (or refuses) BEFORE the row exists,
    // and a create with no resolvable project root is a refusal — never
    // a silently unlinked row. A refused create leaves no row behind.
    let linkedSpecItemId: string | null = specItemId ?? null;
    let appended: { specItemId: string; appended: boolean; tasksPath: string } | null = null;
    if (changeName) {
      const root = resolveProjectRoot(input.projectId);
      if (!root) {
        throw new ValidationError(`cannot link task ${input.id} to change "${changeName}": no repository path registered for project ${input.projectId}`);
      }
      try {
        appended = appendTaskLineAndCommit(root, {
          changeName,
          specItemId,
          title: input.title ?? input.id,
          objective: input.objective ?? '',
          taskId: input.id,
          status: 'draft',
        });
      } catch (err) {
        const e = err as SpecsyncError & Error;
        if (e.code === 'bad-request') throw err;
        throw new ValidationError(err instanceof Error ? err.message : String(err));
      }
      linkedSpecItemId = appended.specItemId;
    }
    try {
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
          // OpenSpec link (R-U03b, migration 17): nullable — absent means a
          // legacy/standalone row (warning shown in every view; `devweft
          // spec link` migrates them).
          changeName: changeName ?? null,
          specItemId: linkedSpecItemId,
          agentId: input.agentId || null,
          model: input.model || null,
        });
        for (const dep of deps) {
          store.addTaskDep({ projectId: input.projectId, taskId: input.id, dependsOnTaskId: dep });
        }
        // Clients (web, TUI) refresh their task lists on this event.
        store.appendEvent({ projectId: input.projectId, taskId: input.id, kind: 'task-created', actor: 'controller', payload: { title: input.title ?? null } });
      });
    } catch (err) {
    // The specsync line already committed but the row did not land
    // (R-U03b re-review #4): the line is an orphan on ai/integration —
    // never invisible. Audit it AFTER the rolled-back transaction
    // (an in-transaction append would roll back with the throw), then
    // rethrow so the caller still sees the refusal.
    if (appended !== null && changeName) {
      store.appendEvent({
        projectId: input.projectId,
        taskId: input.id,
        kind: 'spec-link-orphan',
        actor: 'controller',
        payload: {
          changeName,
          specItemId: appended.specItemId,
          tasksPath: appended.tasksPath,
          detail: err instanceof Error ? err.message : String(err),
        },
      });
    }
    throw err;
  }
  taskCtx.set(input.id, {
      role: input.role ?? 'worker',
      minContext: input.minContext,
      requireReasoning: input.requireReasoning,
    });
    const row = store.getTask(input.id);
    if (!row) throw new ValidationError(`task ${input.id} not found`);
    // Unified link write (R-U03b / UF-14): the line landed above, before
    // the row (the same path every surface uses); record the audit here.
    if (appended !== null && changeName) {
      store.appendEvent({
        projectId: input.projectId,
        taskId: input.id,
        kind: 'spec-linked',
        actor: 'controller',
        payload: { changeName, specItemId: appended.specItemId, appended: appended.appended, tasksPath: appended.tasksPath },
      });
    }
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
    commitsAhead?: boolean;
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
      // ORC-15: unless the attempt committed work — then keep it and send it
      // to review (leak guard still applies) rather than re-run from scratch.
      if (input.commitsAhead === true) {
        try {
          const done = completeTask(input.taskId, input.owner, input.token);
          store.releaseLease(input.taskId, input.owner, input.token);
          store.appendEvent({
            projectId: row.projectId,
            taskId: input.taskId,
            kind: 'completed-without-report',
            actor: 'scheduler',
            payload: { owner: input.owner, token: input.token, note: 'worker exited cleanly with commits but no task_complete; review the diff' },
          });
          return done;
        } catch { /* leak guard refused or fence moved: worker loss below */ }
        if (store.getTask(input.taskId)?.status !== 'running') return store.getTask(input.taskId) ?? row;
      }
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

  function recordReview(taskId: string, verdict: 'pass' | 'fail', reviewer: string, notes?: string, headSha?: string): TaskRow {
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
      if (!(ALLOWED[from] ?? []).includes(to) || reasonGated(from, to, undefined)) {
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
      if (headSha !== undefined) store.setReviewHeadSha((store.latestReviewForTask(taskId) as { id: number }).id, headSha);
      store.appendEvent({
        projectId: moved.projectId,
        taskId,
        kind: 'review-recorded',
        actor: reviewer,
        payload: { verdict, reviewer, notes: notes ?? null, ...(headSha !== undefined ? { headSha } : {}) },
      });
      return moved;
    });
  }

  function integrate(taskId: string, actor: string, auto?: { trigger: 'auto'; reviewer: string }): { task: TaskRow; mergeSha: string | null } {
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
      if (auto) throw new IllegalTransitionError(`integration unavailable: no integration path; task ${taskId} stays reviewed`);
      const task = transition(taskId, 'integrated', { actor });
      tickSpecLineIfLinked(task, actor);
      return { task, mergeSha: null };
    }
    const before = store.getTask(taskId);
    if (!before) throw new ValidationError(`task ${taskId} not found`);
    const from = before.status as TaskStatus;
    if (!(ALLOWED[from] ?? []).includes('integrated')) {
      const task = transition(taskId, 'integrated', { actor }); // records the refusal + throws — never returns here
      return { task, mergeSha: null };
    }
    const branch = before.branch ?? null;
    let result: ReturnType<NonNullable<ControllerOptions['integration']>>;
    const pinned = store.latestReviewForTask(taskId)?.headSha;
    try {
      result = options.integration({
        taskId,
        projectId: before.projectId,
        branch,
        checkoutPath: options.checkoutPathFor?.(before.projectId, taskId) ?? null,
        ...(pinned !== undefined ? { expectedTaskSha: pinned } : {}),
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
        payload: { from, to: 'integrated', reason: result.status === 'unavailable' && result.code ? result.code : 'integration-unavailable', detail: message },
      });
      if (result.status === 'unavailable' && result.code) throw new IntegrationRefusedError(result.code, `integration unavailable: ${message}; task ${taskId} stays reviewed`);
      throw new IllegalTransitionError(
        `integration unavailable: ${message}; task ${taskId} stays reviewed`,
      );
    }
    const moved = store.withTransaction(() => {
      const row = applyTransition(taskId, 'integrated', actor, undefined, from);
      store.appendEvent({
        projectId: row.projectId,
        taskId,
        kind: 'integration-recorded',
        actor,
        payload: {
          mergeSha: result.mergeSha,
          targetBranch: 'ai/integration',
          taskBranch: branch,
          created: result.created === true,
          ...(result.taskSha ? { taskSha: result.taskSha, baseSha: result.baseSha } : {}),
          ...(auto ?? {}),
        },
      });
      return row;
    });
    tickSpecLineIfLinked(moved, actor);
    return { task: moved, mergeSha: result.mergeSha };
  }

  function undoIntegration(taskId: string, actor: string, reason: string): { task: TaskRow; revertSha: string } {
    const row = requireTask(taskId);
    const cleaned = cleanNoteText(reason);
    if (cleaned === '' || reason.trim().length > 1000) throw new ValidationError('undo needs a reason of 1 to 1000 characters');
    const no = (code: string, message: string): never => {
      store.appendEvent({ projectId: row.projectId, taskId, kind: 'transition-refused', actor, payload: { from: row.status, to: 'rejected', reason: code, detail: message } });
      throw new IntegrationRefusedError(code, message);
    };
    if (row.status !== 'integrated') no('not-integrated', `task ${taskId} is ${row.status}; only an integrated task can be undone`);
    let rec: { mergeSha?: unknown; taskSha?: unknown } = {};
    for (const e of store.listEvents({ taskId })) if (e.kind === 'integration-recorded') rec = (e.payload ?? {}) as typeof rec;
    // A revert already written before a crash only needs its status change.
    const written = typeof rec.mergeSha === 'string' ? options.findRevert?.(row.projectId, rec.mergeSha) ?? null : null;
    if (written === null) {
      const root = resolveProjectRoot(row.projectId);
      if (row.changeName && root && isArchivedChange(root, row.changeName)) no('undo-unavailable', `task ${taskId} is linked to archived change "${row.changeName}"`);
      const started = store.listTasks(row.projectId).filter((t) => t.status !== 'draft' && dependencyIdsOf(t).includes(taskId)).map((t) => t.id);
      if (started.length > 0) no('dependents-started', `tasks that depend on ${taskId} have started: ${started.join(', ')}`);
    }
    if (!options.revert || typeof rec.mergeSha !== 'string') return no('undo-unavailable', `no merge commit is recorded for task ${taskId}`);
    const mergeSha = rec.mergeSha;
    store.appendEvent({ projectId: row.projectId, taskId, kind: 'undo-requested', actor, payload: { mergeSha, reason: cleaned } });
    const r = written !== null ? { status: 'reverted' as const, revertSha: written }
      : options.revert({ taskId, projectId: row.projectId, branch: row.branch ?? null, mergeSha, taskSha: typeof rec.taskSha === 'string' ? rec.taskSha : null });
    if (r.status !== 'reverted') return no(r.code, r.message);
    const task = store.withTransaction(() => {
      const moved = applyTransition(taskId, 'rejected', actor, 'integration-undone', 'integrated');
      store.appendEvent({ projectId: row.projectId, taskId, kind: 'integration-undone', actor, payload: { mergeSha, revertSha: r.revertSha, reason: cleaned } });
      return moved;
    });
    if (!lineDone(task)) tickSpecLineIfLinked(task, actor, true);
    return { task, revertSha: r.revertSha };
  }

  /** Finish undos whose revert was written just before a crash. */
  function recoverUndos(projectId: string): void {
    if (!options.findRevert) return;
    const asked = new Map<string, { actor: string; mergeSha: string; reason: string }>();
    for (const e of store.listEvents({ projectId })) {
      if (e.kind === 'undo-requested' && e.taskId) asked.set(e.taskId, { actor: e.actor ?? 'controller', ...(e.payload as { mergeSha: string; reason: string }) });
    }
    for (const [taskId, a] of asked) {
      if (store.getTask(taskId)?.status !== 'integrated' || !options.findRevert(projectId, a.mergeSha)) continue;
      try { undoIntegration(taskId, a.actor, a.reason); } catch { /* stays integrated; approveMerge refuses it */ }
    }
  }

  const isDone = (status: string): boolean => status === 'integrated' || status === 'approved-merge';
  const lineDone = (t: TaskRow): boolean => !!t.changeName && store.listTasks(t.projectId).some((o) => o.id !== t.id && o.changeName === t.changeName && o.specItemId === t.specItemId && isDone(o.status));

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
    if (options.findRevert) {
      const row = store.getTask(taskId);
      const sha = (store.listEvents({ taskId }).filter((e) => e.kind === 'integration-recorded').at(-1)?.payload as { mergeSha?: unknown } | undefined)?.mergeSha;
      if (row?.status === 'integrated' && typeof sha === 'string' && options.findRevert(row.projectId, sha)) throw new IllegalTransitionError(`the integration of ${taskId} was undone`);
    }
    const moved = transition(taskId, 'approved-merge', { actor });
    tickSpecLineIfLinked(moved, actor);
    return moved;
  }

  /**
   * Tick the linked `tasks.md` line after a completion transition
   * (R-U03b §3.1 "transitions that complete a task tick its line").
   * Best-effort leaf: specsync refusals (dirty tree, conflict) land as
   * `spec-sync-conflict` audit events and never roll back the completed
   * transition — explicit `syncSpecs`/`spec sync` reconciles later.
   *
   * Lock contention OUTSIDE a hand-tick sync lands as
   * `spec-tick-deferred` so the tick can never vanish silently
   * (R-U03b re-review #2). Inside a hand-tick sync the outer sync ticks
   * the line in its own commit under the lock it already holds
   * (`handTickSyncDepth > 0`), so the nested refusal stays silent.
   */
  let handTickSyncDepth = 0;
  function tickSpecLineIfLinked(row: TaskRow, actor: string, untick = false): void {
    if (!row.changeName || !row.specItemId) return;
    const root = resolveProjectRoot(row.projectId);
    if (!root) return;
    try {
      const result = syncChange(root, row.changeName, [
        { taskId: row.id, changeName: row.changeName, specItemId: row.specItemId, status: row.status, ...(untick ? { untick } : {}) },
      ]);
      if (untick && result.status !== 'refused') store.appendEvent({ projectId: row.projectId, taskId: row.id, kind: 'spec-unticked', actor, payload: {} });
      if (result.status === 'refused') {
        const reason = result.message ?? 'refused';
        const contention = reason.includes('lock contention');
        if (contention && handTickSyncDepth > 0) return; // outer sync ticks it
        store.appendEvent({
          projectId: row.projectId,
          taskId: row.id,
          kind: contention ? 'spec-tick-deferred' : 'spec-sync-conflict',
          actor,
          payload: { changeName: row.changeName, specItemId: row.specItemId, reason },
        });
      } else if (result.status === 'committed') {
        store.appendEvent({
          projectId: row.projectId,
          taskId: row.id,
          kind: 'spec-synced',
          actor,
          payload: { changeName: row.changeName, specItemId: row.specItemId, status: 'committed' },
        });
      }
    } catch (err) {
      store.appendEvent({
        projectId: row.projectId,
        taskId: row.id,
        kind: 'spec-sync-conflict',
        actor,
        payload: { changeName: row.changeName, specItemId: row.specItemId, reason: err instanceof Error ? err.message : String(err) },
      });
    }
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

  function blockedReason(taskId: string): string | null {
    const row = store.getTask(taskId);
    if (!row || row.status !== 'blocked') return null;
    return blockedReasonsFor(row.projectId)[taskId] ?? null;
  }

  /** resume-after-checks-failed: same task back to ready; the `checks-resumed` reason resets the failure count. */
  function resumeAfterChecks(taskId: string, actor: string, note?: string): TaskRow {
    const row = requireTask(taskId);
    const reason = blockedReason(taskId);
    if (reason !== 'checks-failed') {
      const state = row.status === 'blocked' ? `blocked (${reason ?? 'no recorded reason'})` : row.status;
      refuse(taskId, row.status, 'ready', actor, `resume refused: task ${taskId} is ${state}; only a task blocked by failed checks can be resumed this way`);
    }
    const ownerNote = cleanNoteText(note ?? '');
    if (ownerNote.length > 1000) throw new ValidationError('note must be at most 1000 characters');
    return store.withTransaction(() => {
      if (blockedReason(taskId) !== 'checks-failed') {
        throw new IllegalTransitionError(`resume refused: task ${taskId} is ${requireTask(taskId).status}`);
      }
      const failed = (store.listTaskRuns(taskId).at(-1)?.results ?? []).filter((r) => r.outcome !== 'passed');
      const summary = failed.map((r) => `${r.name} (${r.outcome}${r.exitCode === null ? '' : `, exit ${r.exitCode}`})`).join(', ');
      let text = 'Resumed after failed checks.';
      if (summary !== '') text += ` Failed: ${cleanNoteText(summary).slice(0, 600)}.`;
      if (ownerNote !== '') text += `\nOwner note: ${ownerNote}`;
      const output = cleanNoteText(failed.filter((r) => r.tail !== '').map((r) => `[${r.name}]\n${r.tail}`).join('\n'));
      const label = '\nOutput:\n';
      const room = NOTE_MAX_CHARS - text.length - label.length;
      if (output !== '' && room > 0) text += label + output.slice(-room);
      const live = store.currentLease(taskId);
      if (live) store.releaseLease(taskId, live.owner, live.token);
      const moved = applyTransition(taskId, 'ready', actor, 'checks-resumed', 'blocked');
      appendTaskCommand(moved, actor, { command: 'resume', from: 'blocked', to: 'ready', reason: 'checks-resumed' });
      store.appendEvent({
        projectId: row.projectId, taskId, kind: 'operator-note', actor,
        payload: { noteId: randomBytes(8).toString('hex'), text },
      });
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
      // A follow-up starts from the latest ai/integration (its checkout picks it), not the original's older base: an old base re-adds integrated files and conflicts.
      baseRef: null,
      costCeiling: orig.costCeiling ?? null,
      attempt: 0,
      role: orig.role ?? 'worker',
      minContext: orig.minContext ?? null,
      requireReasoning: orig.requireReasoning ?? null,
      retryOf: orig.id,
      // Same work item: keep the spec link (no new tasks.md line) so completion ticks it.
      changeName: orig.changeName ?? null,
      specItemId: orig.specItemId ?? null,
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
    checkAgentChoice(patch.agentId, patch.model);
    if (patch.agentId !== undefined) fields.agentId = patch.agentId === '' ? null : patch.agentId;
    if (patch.model !== undefined) fields.model = patch.model === '' ? null : patch.model;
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
   * The candidate owner (provider/model/account) that failed/limited this task's last attempt, derived from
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
  function failedOwnerFor(row: TaskRow): { owner: string; exitAt: number } | null {
    if ((row.attempt ?? 0) <= 0) return null;
    // ORC-18: read this task's events only, not the whole project history.
    const events = store.listEvents({ projectId: row.projectId, taskId: row.id });

    // 1 + 2: track the latest exit evidence and the latest lease grant.
    let lastExitOwner: string | null = null;
    let lastLeaseOwner: string | null = null;
    let lastExitAt = -1;
    let lastLeaseAt = -1;
    let lastExitTime = 0;
    const FAILED_TO = new Set(['retryable', 'ready', 'failed', 'blocked']);
    for (const e of events) {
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
        lastExitOwner = lastLeaseOwner;
        lastExitAt = e.id;
        lastExitTime = e.createdAt;
      } else if (e.kind === 'attempt-exited') {
        // Dispatcher-recorded exits: only crash/limit/sandbox outcomes
        // engage different-provider recovery. A clean exit
        // (`completed` without a report) is worker loss bounded by the
        // retry budget (living worker-execution spec) — never filtered.
        const exitReason = typeof p.reason === 'string' ? p.reason : '';
        if (typeof p.owner === 'string' && p.owner !== '' &&
          (exitReason === 'crashed' || exitReason === 'limit' || exitReason === 'sandbox-unavailable' || exitReason === 'worker-loss')) {
          lastExitOwner = p.owner;
          lastExitAt = e.id;
          lastExitTime = e.createdAt;
        }
      }
    }
    if (lastExitOwner !== null && lastExitAt > 0) return { owner: lastExitOwner, exitAt: lastExitTime };
    // Fallback: the latest lease grant counts only when an exit transition
    // follows it without a newer lease — i.e. the last attempt's provider.
    // A bare lease grant with no exit evidence (first attempt, expiry
    // sweep, checkpoint resume) keeps today's full eligible pass (D5).
    if (lastLeaseOwner && lastExitAt > lastLeaseAt) return { owner: lastLeaseOwner, exitAt: lastExitTime };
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

  /**
   * Declared file-scope guard for parallel workers: a ready task waits while a
   * task in the same project that is already leased or running claims an
   * overlapping file. Signatures dedupe the `scope-conflict` event across
   * ticks; a task with no declared scope never blocks and is never blocked.
   */
  const scopeConflictSignatures = new Map<string, string>();

  function scopeConflictFor(
    row: TaskRow,
    rows: readonly TaskRow[],
  ): { holderTaskId: string; path: string; holderPath: string } | null {
    const own = parseFileScope(typeof row.scopeIn === 'string' ? row.scopeIn : null);
    if (own.length === 0) return null;
    for (const other of rows) {
      if (other.id === row.id || other.projectId !== row.projectId) continue;
      // Read the live row: a task leased earlier in this same tick must guard
      // too, and the tick's snapshot still shows it ready.
      const live = store.getTask(other.id);
      if (!live || (live.status !== 'leased' && live.status !== 'running')) continue;
      const theirs = parseFileScope(typeof live.scopeIn === 'string' ? live.scopeIn : null);
      if (theirs.length === 0) continue;
      const conflicts = findScopeConflicts(
        { taskId: row.id, paths: own },
        [{ taskId: other.id, paths: theirs }],
      );
      const first = conflicts[0];
      if (first !== undefined) {
        return { holderTaskId: first.holderTaskId, path: first.path, holderPath: first.holderPath };
      }
    }
    return null;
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
    const candidates = currentCandidates();
    // ORC-03: a candidate paused by a stop it hit is skipped until expiry.
    const pausedReasons: string[] = [];
    const available = candidates.filter((c) => {
      const until = candidatePausedUntil(c);
      if (until === null) return true;
      pausedReasons.push(`candidate-paused:${ownerFor(c)}`);
      return false;
    });
    const failed = failedOwnerFor(row);
    const failedOwner = failed?.owner ?? null;
    const failedProvider = failedOwner === null ? null : (failedOwner.split('/')[0] ?? null);
    let pool: readonly Candidate[] = failedProvider
      ? recoveryCandidates({ provider: failedProvider }, available, ctx)
      : available;
    // Same-candidate recovery (controller-recovery, ORC-03): with no
    // different-provider candidate, the failed candidate itself — never
    // another account — is eligible again once its account pause or
    // candidate pause has expired AND a bounded backoff has passed since the
    // exit. Never a permanent block, even for an accountless route.
    if (failedProvider && pool.length === 0 && failed !== null) {
      const backoff = Math.min(recoveryBackoffMs * 2 ** Math.max(0, (row.attempt ?? 1) - 1), recoveryBackoffCapMs);
      const ts = now();
      // A future exit stamp (clock skew) counts as "just now", never as a skipped backoff.
      if (ts - Math.min(failed.exitAt, ts) >= backoff) {
        pool = available.filter((c) => ownerFor(c) === failedOwner);
      }
    }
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
    if (!chosen && pausedReasons.length > 0) firstReasons = [...firstReasons, ...pausedReasons];
    // ORC-11: name the first-run dead end instead of an empty reason list
    // (which classified as "awaiting the next tick").
    if (!chosen && candidates.length === 0) firstReasons = ['no-runner-configured'];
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
        // A start that never happens (e.g. socket bind or sandbox refusal) must not loop forever:
        // after the attempt budget, block it so the owner sees it and can release the hold.
        if ((current.attempt ?? 0) >= maxAttempts) {
          transition(taskId, 'blocked', { actor: 'scheduler', reason: 'start-refused-repeatedly' });
          continue;
        }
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
      // Parallel-worker guard: two workers must not edit the same declared
      // files at the same time. The waiting task stays ready and names the
      // holder once, so the architect can re-sequence or split the work.
      const scopeConflict = scopeConflictFor(current, allRows);
      if (scopeConflict !== null) {
        const signature = `${scopeConflict.holderTaskId}:${scopeConflict.path}:${scopeConflict.holderPath}`;
        if (scopeConflictSignatures.get(current.id) !== signature) {
          scopeConflictSignatures.set(current.id, signature);
          store.appendEvent({
            projectId: current.projectId,
            taskId: current.id,
            kind: 'scope-conflict',
            actor: 'scheduler',
            payload: {
              holderTaskId: scopeConflict.holderTaskId,
              path: scopeConflict.path,
              holderPath: scopeConflict.holderPath,
            },
          });
        }
        continue;
      }
      scopeConflictSignatures.delete(current.id);
      if (leaseTask(current)) result.leased.push(current.id);
      else result.noEligible.push(current.id);
    }
    // Drop signatures for tasks that are no longer waiting, so the map stays
    // as small as the current waits.
    for (const id of scopeConflictSignatures.keys()) {
      const row = allRows.find((candidate) => candidate.id === id);
      if (row === undefined || (row.status !== 'ready' && row.status !== 'retryable')) {
        scopeConflictSignatures.delete(id);
      }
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

  // --- OpenSpec sync (R-U03b task-openspec-sync; DW-004) ------------------
  // Thin controller seams over the shared specsync module (UF-14): the
  // API/CLI/Web surfaces call these; the store remains the status record
  // and the project tree the text record. Explicit only — no watcher.

  function listChangesFor(projectId: string): Array<{ name: string; archived: boolean; ticked: number; total: number }> {
    const root = resolveProjectRoot(projectId);
    if (!root) return [];
    return listChanges(root);
  }

  function completeFromHandTick(taskId: string, actor: string): TaskRow {
    // Owner-confirmed completion (R-U03b review #1): a hand tick is only
    // ever accepted from `reviewed`, through the real `integrate()`
    // seam (the same gate the API/CLI integrate command runs — with a
    // wiring to `ai/integration` the merge itself must pass) or, when no
    // seam is wired, the bare `reviewed -> integrated` transition. A
    // tick on a `running`/`awaiting-review`/any-early-state task is NOT
    // completion: the status does not move, the owner's line stays, and
    // sync surfaces it as a conflict. Already-ticking statuses
    // (`integrated`, `approved-merge`) only audit the confirmation.
    const before = requireTask(taskId);
    const beforeStatus = before.status as TaskStatus;
    if (beforeStatus === 'integrated' || beforeStatus === 'approved-merge') {
      store.appendEvent({
        projectId: before.projectId,
        taskId,
        kind: 'task-complete',
        actor,
        payload: { from: beforeStatus, to: beforeStatus, reason: 'hand-tick-confirmed', changeName: before.changeName ?? null, specItemId: before.specItemId ?? null },
      });
      return before;
    }
    if (beforeStatus !== 'reviewed') {
      // Refusal audit lands AFTER (not inside) the would-be transaction:
      // an in-transaction append rolls back with the throw.
      store.appendEvent({
        projectId: before.projectId,
        taskId,
        kind: 'transition-refused',
        actor,
        payload: { from: beforeStatus, to: 'integrated', reason: 'hand-tick-unacceptable', detail: `hand tick for task ${taskId} cannot be accepted while its status is ${beforeStatus}` },
      });
      throw new IllegalTransitionError(
        `owner-confirmed completion refused: task ${taskId} is ${beforeStatus}; hand tick cannot be accepted`,
      );
    }
    // Reviewed: complete through the real integrate path. `integrate()`
    // moves the task (merge seam first when wired) and ticks the line
    // via `tickSpecLineIfLinked`; a nested sync inside that tick cannot
    // re-enter the outer sync's lock, so the depth flag marks this
    // integrate as nested — `tickSpecLineIfLinked` stays silent only
    // because the outer sync ticks the line in its own commit
    // (R-U03b re-review #2). Audit the confirmation afterwards.
    handTickSyncDepth += 1;
    let integrated: ReturnType<typeof integrate>;
    try {
      integrated = integrate(taskId, actor);
    } finally {
      handTickSyncDepth -= 1;
    }
    const { task } = integrated;
    store.appendEvent({
      projectId: task.projectId,
      taskId,
      kind: 'task-complete',
      actor,
      payload: { from: beforeStatus, to: 'integrated', reason: 'hand-tick-confirmed', changeName: task.changeName ?? null, specItemId: task.specItemId ?? null },
    });
    return task;
  }

  function applySpecSync(
    result: import('../specsync/index.ts').SyncResult,
    projectId: string,
    actor: string,
  ): void {
    // Audit record of the sync itself (counts + refusals). Hand-tick
    // completions are applied by `completeFromHandTick` inside the
    // sync's onHandTick callback; conflicts land here as
    // `spec-sync-conflict` events so nothing disagrees silently.
    for (const change of result.changes) {
      store.appendEvent({
        projectId,
        kind: 'spec-synced',
        actor,
        payload: { change: change.name, archived: change.archived, ticked: change.ticked, total: change.total, status: result.status },
      });
    }
    for (const conflict of result.conflicts) {
      store.appendEvent({
        projectId,
        taskId: conflict.taskId,
        kind: 'spec-sync-conflict',
        actor,
        payload: { changeName: conflict.changeName, specItemId: conflict.specItemId, reason: conflict.reason },
      });
    }
  }

  function syncSpecs(projectId: string, changeName?: string, actor = 'controller'): import('../specsync/index.ts').SyncResult {
    const root = resolveProjectRoot(projectId);
    if (!root) {
      const result: import('../specsync/index.ts').SyncResult = {
        status: 'refused',
        message: `no repository path registered for project ${projectId}`,
        changes: [],
        conflicts: [],
        orphaned: [],
      };
      applySpecSync(result, projectId, actor);
      return result;
    }
    const linkedRows = store.listTasks(projectId).filter((t) => t.changeName && t.specItemId);
    // A tick left from an undone integration is stale for that line, follow-ups included.
    const key = (t: TaskRow): string => `${t.changeName}\0${t.specItemId}`;
    const undone = new Map<string, string[]>();
    if (linkedRows.length > 0) {
      const ids = new Set<string>();
      for (const e of store.listEvents({ projectId })) {
        if (!e.taskId) continue;
        if (e.kind === 'integration-undone') ids.add(e.taskId);
        else if (e.kind === 'spec-unticked') ids.delete(e.taskId);
      }
      for (const t of linkedRows) if (ids.has(t.id)) undone.set(key(t), [...(undone.get(key(t)) ?? []), t.id]);
    }
    const doneLines = new Set(linkedRows.filter((t) => isDone(t.status)).map(key));
    const linked = linkedRows
      .filter((t) => !undone.has(key(t)) || !doneLines.has(key(t)) || isDone(t.status))
      .map((t) => ({ taskId: t.id, changeName: t.changeName as string, specItemId: t.specItemId as string, status: t.status, ...(undone.has(key(t)) ? { untick: true } : {}) }));
    const onHandTick = (ref: { taskId: string }): boolean => {
      try {
        completeFromHandTick(ref.taskId, actor);
        return true;
      } catch {
        return false;
      }
    };
    const result = changeName
      ? syncChange(root, changeName, linked, { onHandTick })
      : syncAll(root, linked, { onHandTick });
    applySpecSync(result, projectId, actor);
    if (result.status !== 'refused') {
      for (const t of linkedRows) {
        if ((changeName && t.changeName !== changeName) || !undone.get(key(t))?.includes(t.id)) continue;
        store.appendEvent({ projectId, taskId: t.id, kind: 'spec-unticked', actor, payload: {} });
      }
    }
    return result;
  }

  function linkStandaloneTasks(projectId: string, changeName: string): { linked: string[]; legacy: string[] } {
    const root = resolveProjectRoot(projectId);
    // Empty/blank routes to the generated `legacy-tasks` change (design:
    // either assigns the change the owner picks OR the generated legacy
    // change until zero standalone remain). Validation runs on the
    // RESOLVED target, after routing — validating an empty string first
    // would throw before the legacy route ever fires.
    const ownerTarget = changeName && changeName.trim() !== '' ? changeName.trim() : undefined;
    const targetFor = (primary: string | undefined): string => primary ?? 'legacy-tasks';
    const primary = targetFor(ownerTarget);
    try {
      validateChangeName(primary);
    } catch (err) {
      throw new ValidationError((err as Error).message);
    }
    const standalone = store.listTasks(projectId).filter((t) => !t.changeName || !t.specItemId);
    const legacy: string[] = [];
    const linked: string[] = [];
    for (const task of standalone) {
      if (!root) {
        legacy.push(task.id);
        continue;
      }
      // Try the owner's change first; on failure fall back to the
      // generated `legacy-tasks` change so a refused primary never
      // strands rows standalone while a fallback exists. Only when
      // both refuse (or no root) does the row stay in `legacy` (and
      // the `spec link` CLI reports it as unmigrated).
      const attempts = ownerTarget && ownerTarget !== 'legacy-tasks' ? [ownerTarget, 'legacy-tasks'] : [primary];
      let done = false;
      for (const target of attempts) {
        try {
          const appended = appendTaskLineAndCommit(root, {
            changeName: target,
            specItemId: task.specItemId ?? undefined,
            title: task.title ?? task.id,
            objective: task.objective ?? '',
            taskId: task.id,
            status: task.status,
          });
          store.updateTaskFields(task.id, { changeName: target, specItemId: appended.specItemId });
          store.appendEvent({
            projectId,
            taskId: task.id,
            kind: 'spec-linked',
            actor: 'controller',
            payload: {
              changeName: target,
              specItemId: appended.specItemId,
              migrated: true,
              ...(target === 'legacy-tasks' && ownerTarget !== undefined && ownerTarget !== 'legacy-tasks'
                ? { fallbackToLegacy: true }
                : {}),
            },
          });
          linked.push(task.id);
          done = true;
          break;
        } catch (err) {
          const e = err as SpecsyncError & Error;
          store.appendEvent({
            projectId,
            taskId: task.id,
            kind: 'spec-link-failed',
            actor: 'controller',
            payload: { changeName: target, code: e.code ?? 'specsync-error', detail: err instanceof Error ? err.message : String(err) },
          });
        }
      }
      if (!done) legacy.push(task.id);
    }
    return { linked, legacy };
  }

  return {
    pauseCandidate,
    candidatePauses,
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
    blockedReason,
    resumeAfterChecks,
    holdDraft,
    markReady,
    pauseTask,
    retryTask,
    requestChanges,
    editTask,
    deleteTask,
    recordReview,
    integrate,
    undoIntegration,
    recoverUndos,
    approveMerge,
    tick,
    listChanges: listChangesFor,
    completeFromHandTick,
    syncSpecs,
    linkStandaloneTasks,
    applySpecSync,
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
