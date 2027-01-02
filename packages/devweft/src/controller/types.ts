// Controller types (ADR-014 lifecycle, ADR-017 store, ADR-021 eligibility):
// the task contract, the declared states, and the controller port shape.
// Other modules import only `index.ts`; this file holds the shared shapes.
import type { StoredCheckpoint, TaskRow } from '../store/index.ts';
import type { Candidate, SpendPolicy } from '../models/index.ts';

/**
 * Leadership wiring for the controller (M2-06): when present, construction and
 * every `tick()` reconcile per-project architect leadership, and review
 * recording is refused while a project is vacant. Candidates/eligibility are
 * re-read each pass via the accessors so tests (and later catalogue/account
 * wiring) can change inputs without recreating the controller.
 */
export interface ControllerLeadershipOptions {
  /** Injectable clock returning epoch milliseconds. Default `Date.now`. */
  now?: (() => number) | undefined;
  /** Current architect candidates evaluated by `eligible()`. */
  candidates?: (readonly Candidate[] | (() => readonly Candidate[])) | undefined;
  /** Per-project eligibility overrides (architect role context). */
  eligibilityFor?: ((projectId: string) => Partial<import('../models/index.ts').EligibilityContext>) | undefined;
  /** Default leadership lease TTL when a project configures none. Default 60000 ms. */
  leaseTtlMs?: number | undefined;
  /** Default anti-flap hold when a project configures none. Default 300000 ms. */
  minHoldMs?: number | undefined;
  /** Automatic-mode successor order over the eligible set (M2-04 ranking seam). */
  successorOrder?: ((eligibleCandidates: Candidate[]) => Candidate[]) | undefined;
}

/** Every task status in the lifecycle (living `task-lifecycle` spec). */
export type TaskStatus =
  | 'draft'
  | 'ready'
  | 'leased'
  | 'running'
  | 'checkpointed'
  | 'blocked'
  | 'retryable'
  | 'awaiting-review'
  | 'reviewed'
  | 'rejected'
  | 'integrated'
  | 'approved-merge'
  | 'failed'
  | 'cancelled';

/** The task contract submitted by the architect (DW-009). */
export interface TaskInput {
  id: string;
  projectId: string;
  title?: string | undefined;
  objective?: string | undefined;
  sourceRequirement?: string | undefined;
  scopeIn?: string | undefined;
  scopeOut?: string | undefined;
  acceptanceCriteria?: string | undefined;
  expectedTests?: string | undefined;
  /** Accepted for forward compatibility; the store has no evidence column yet (design D6 follow-up). */
  evidence?: string | undefined;
  /** Task ids this task depends on; written to `task_deps` and the task row. */
  dependencies?: string[] | undefined;
  selectedSkills?: string[] | undefined;
  /** Explicit branch; must match `task/<id>-<slug>`. Defaults to that pattern. */
  branch?: string | undefined;
  baseRef?: string | undefined;
  costCeiling?: unknown;
  /** Leasing role for eligibility; default `worker`. Persisted on the task row (migration 15). */
  role?: ('worker' | 'architect' | 'reviewer') | undefined;
  minContext?: number | undefined;
  requireReasoning?: boolean | undefined;
  /**
   * OpenSpec change link (R-U03b task-openspec-sync; DW-004/DW-009;
   * ADR-036): the change's folder name under `openspec/changes/`.
   * REQUIRED on every manual create at the API boundary (api.ts
   * handleCommand); the controller accepts absent for legacy/internal
   * paths. Validated `^[a-z0-9][a-z0-9-]*$` before any write.
   */
  changeName?: string | undefined;
  /** Stable id of this task's line in the change's `tasks.md` (`tasks.md#<id>`). */
  specItemId?: string | undefined;
  /** live-agent-sessions: agent CLI id (`claude-code`, `codex`, ...); unset = default selection. */
  agentId?: string | undefined;
  /** live-agent-sessions: model passed to that CLI's `--model`. */
  model?: string | undefined;
}

/** Per-project settings the scheduler builds eligibility contexts from. */
export interface ProjectSettings {
  id: string;
  trainingConsent: boolean;
  allow?: string[];
  deny?: string[];
  minContext?: number;
  requireReasoning?: boolean;
}

/** Options for `createController`. Every external input is injectable for tests. */
export interface ControllerOptions {
  /** Injectable clock returning epoch milliseconds. Default `Date.now`. */
  now?: (() => number) | undefined;
  /**
   * Injected candidate list evaluated by `eligible()`; order is the pick order.
   * An accessor is read on every lease attempt, so live account state (a
   * limit pause recorded while a task runs) reaches eligibility.
   */
  candidates?: (readonly Candidate[] | (() => readonly Candidate[])) | undefined;
  /** Known projects and their settings. Unlisted projects get default (no-consent) settings. */
  projects?: readonly ProjectSettings[] | undefined;
  /** Spend policy for eligibility. Default free-only with no unknown-price approvals. */
  policy?: SpendPolicy | undefined;
  /** Global live-lease cap across projects. Unset means unconstrained. */
  maxConcurrentGlobal?: number | undefined;
  /** Per-project live-lease cap. Unset means unconstrained. */
  maxConcurrentPerProject?: number | undefined;
  /** Retry bound: a `retryable` task at this many leases fails. Default 3 (DW-010 bounded retries). */
  maxAttempts?: number | undefined;
  /** Lease TTL applied on acquire. Default 60000 ms. */
  leaseTtlMs?: number | undefined;
  /**
   * ORC-03: base backoff before a failed task falls back to the same
   * candidate when no different-provider candidate exists. Doubles per
   * attempt, capped at `recoveryBackoffCapMs`. Default 60000 ms.
   */
  recoveryBackoffMs?: number | undefined;
  /** ORC-03: cap for the same-candidate recovery backoff. Default 15 min. */
  recoveryBackoffCapMs?: number | undefined;
  /** ORC-06: pause applied when a stop line names no reset time. Default 15 min, doubling per repeat, capped at 4 h. */
  defaultStopPauseMs?: number | undefined;
  /**
   * Live device capacity (M6-01, ADR-023; design decision 3): recomputed
   * on every tick; the tick leases only while live attempts are below
   * `workers`. Shrinking never stops a running worker. Serve passes a
   * function that probes the device live and calls `recommendWorkers`.
   * Absent: no device bound (existing caps only).
   */
  capacity?: () => { workers: number; reasons: string[] };
  /** Architect-leadership wiring (M2-06). Absent: no leadership reconciliation. */
  leadership?: ControllerLeadershipOptions;
  /**
   * Secret leak guard (M9-02, ADR-041 decision 2; R-M04 #115): scanned
   * before `running → awaiting-review`. The guard receives the task
   * branch's base ref and its checkout path and returns a discriminated
   * result: `scanned` with findings naming file and line only (a hit
   * refuses completion with reason `secret-detected`), or `unavailable`
   * when the diff could not be scanned at all (missing checkout, absent
   * base ref, git failure, invalid checkout pointer, ...) — which refuses
   * completion fail-closed with reason `leak-scan-unavailable` and the
   * concrete cause. Neither shape ever carries a secret value.
   * Absent: no scan (existing behaviour for direct controller use).
   */
  leakGuard?: ((input: {
    taskId: string;
    projectId: string;
    branch: string | null;
    baseRef: string | null;
    checkoutPath: string | null;
  }) => LeakGuardResult) | undefined;
  /** Task checkout locator for the leak guard (M9-02): `<data>/checkouts/<project>/<task>` by default in serve. */
  checkoutPathFor?: ((projectId: string, taskId: string) => string | null) | undefined;
  /**
   * Integration merge seam (R-N15, integrate-merges-ai-integration):
   * merges the task branch into `ai/integration` in the project's
   * source repository. Serve wires the checkout plumbing
   * (`integrateTaskBranch`); absent means the legacy bare transition
   * (direct controller use in state-machine tests). The result is a
   * discriminated union so refusals record honest audit events
   * instead of throwing past the transition chokepoint.
   */
  integration?: ((input: {
    taskId: string;
    projectId: string;
    branch: string | null;
    checkoutPath: string | null;
    expectedTaskSha?: string;
  }) => IntegrationMergeResult) | undefined;
  findRevert?: ((projectId: string, mergeSha: string) => string | null) | undefined;
  revert?: ((input: { taskId: string; projectId: string; branch: string | null; mergeSha: string; taskSha: string | null }) => { status: 'reverted'; revertSha: string } | { status: 'refused'; code: string; message: string }) | undefined;
  /**
   * Registered project roots for specsync (R-U03b): projectId → absolute
   * repository path. Serve passes its `repositories` map; the store's
   * project row is the fallback. Absent ⇒ specsync writes degrade to
   * audited refusals (no root to resolve against).
   */
  projectRoots?: ReadonlyArray<readonly [string, string]> | undefined;
}

/**
 * Result of the integration merge seam (R-N15): `merged` carries the
 * merge commit SHA and whether `ai/integration` was created by this
 * call; `conflict` names the conflicting paths; `unavailable` means
 * the merge could not run at all (no repository, git failure, ...).
 * Mirrors the checkout module's `IntegrateBranchResult` so the
 * controller depends only on this shared shape.
 */
export type IntegrationMergeResult =
  | { status: 'merged'; mergeSha: string; created: boolean; taskSha?: string; baseSha?: string }
  | { status: 'conflict'; paths: string[] }
  | { status: 'unavailable'; message: string; code?: string };

/**
 * Result of the leak guard (R-M04, #115): `scanned` means the branch diff
 * was actually read (findings may be empty = clean); `unavailable` means it
 * could not be scanned, with a safe cause code and a secret-free detail.
 * Structural mirror of the vault module's `LeakScanResult` so the
 * controller depends only on this shared shape.
 */
export type LeakGuardResult =
  | { status: 'scanned'; findings: Array<{ file: string; line: number; kind: string }> }
  | { status: 'unavailable'; cause: string; detail: string };

/** Options for the transition chokepoint. */
export interface TransitionOptions {
  actor?: string;
  reason?: string;
}

/** Input for the fenced attempt-exit application (M8-05 correction 2). */
export interface AttemptExitInput {
  taskId: string;
  owner: string;
  token: number;
  /** The worker exit reason from the execution backend. */
  reason: 'completed' | 'crashed' | 'killed' | 'limit' | 'sandbox-unavailable';
  /**
   * ORC-15: the attempt left commits ahead of the task base. A clean exit
   * without `task_complete` that did commit goes to review (through the same
   * leak-guarded completion) instead of re-running from scratch.
   */
  commitsAhead?: boolean;
  /** Present when reason is `killed`: the reason passed to stop(handle, reason). */
  stopReason?: 'lease-expired' | 'operator-stop' | 'limit-pause' | 'controller-shutdown' | 'owner-pause' | undefined;
  /**
   * True when this attempt reported completion through MCP (`task_complete`
   * observed by the adapter AND the controller already applied it). The
   * dispatcher's exit handler passes what the handle observed; the
   * controller trusts the task state, not this flag alone (see below).
   */
  reported?: boolean;
}

/** Partial edit patch for `editTask` (R-N01). `priority` is accepted and ignored. */
export interface TaskEditPatch {
  title?: string | undefined;
  objective?: string | undefined;
  acceptance?: string | undefined;
  dependsOn?: string[] | undefined;
  role?: string | undefined;
  /** live-agent-sessions: '' clears back to the default selection. */
  agentId?: string | undefined;
  model?: string | undefined;
  priority?: unknown;
}

/** Input for a fenced `checkpoint` call. */
export interface CheckpointCallInput {
  state: unknown;
  progress?: string | null;
  evidenceRef?: string | null;
  /** True when the worker stops after saving: `running → checkpointed`. */
  stopWork?: boolean;
}

/**
 * Empty-runnable-queue classification (ops-continuous-scheduler-reliability):
 * why a tick leased nothing, per project. `complete` requires every task
 * terminal (or none); `inactivity` is expected while work is leased/running.
 */
export type QueueClassificationKind =
  | 'complete'
  | 'inactivity'
  | 'awaiting-review'
  | 'recoverable-failure'
  | 'quota'
  | 'missing-decomposition'
  | 'unresolved-dependencies'
  | 'owner-only';

/** One project's empty-queue classification on a tick result (additive, D2). */
export interface QueueClassification {
  projectId: string;
  classification: QueueClassificationKind;
  /** All outstanding (non-terminal) task ids in the project, id order. */
  taskIds: string[];
  /** Reasons for the headline class, e.g. quota reasons or blocker texts. */
  reasons: string[];
  /** Every outstanding id grouped by class (D1 payload parity). */
  groups: Record<string, { taskIds: string[]; reasons: string[] }>;
}

/** Outcome of one scheduler tick, by task id. */
export interface TickResult {
  promoted: string[];
  leased: string[];
  failed: string[];
  noEligible: string[];
  returnedToReady: string[];
  retried: string[];
  checkpointReleased: string[];
  /**
   * Additive empty-queue reconciliation outcome (ops-continuous-scheduler
   * D2): one entry per project with nothing leased this tick and nothing
   * `leased`/`running` after the tick — or `inactivity` entries while work
   * runs. Absent when every project leased work this tick. Existing fields
   * keep their meaning; no consumer needs to change.
   */
  queueState?: QueueClassification[] | undefined;
}

// ---------------------------------------------------------------------------
// Supervision view (M3-09, DW-005): read-only operator summary. The running
// list comes from the dispatcher's in-memory activity map (design 1); the
// recent list is the last attempt-stalled / crash attempt-exit /
// supervision.escalated events from the store (design 4).
// ---------------------------------------------------------------------------

/** One currently running attempt as the supervision view lists it. */
export interface SupervisionRunningAttempt {
  taskId: string;
  attempt: number;
  owner: string;
  projectId: string | null;
  lastActivityAt: number;
  /** Milliseconds since the attempt's last activity, at view time. */
  idleMs: number;
}

/** One recent stall/crash/escalation event in the supervision view. */
export interface SupervisionRecentEvent {
  /** Store event id (SSE id, ADR-018). */
  id: number;
  kind: 'attempt-stalled' | 'attempt-exit' | 'supervision.escalated';
  taskId: string | null;
  projectId: string | null;
  /** Epoch-ms when the event was recorded. */
  at: number;
  attempt: number | null;
  /** Crash/stalled reason, or the escalation reasons flattened to text. */
  reason: string;
  /** Idle milliseconds for a stall event; null otherwise. */
  idleMs: number | null;
}

/** The read-only supervision view (M3-09 design 4). */
export interface SupervisionView {
  generatedAt: number;
  running: SupervisionRunningAttempt[];
  recent: SupervisionRecentEvent[];
}

/** In-memory last-activity facts the view needs (design 1 activity map). */
export interface SupervisionActivity {
  taskId: string;
  attempt: number;
  owner: string;
  projectId: string | null;
  lastActivityAt: number;
}

/** The controller port (ADR-014, ADR-017, ADR-021). Open with `createController`. */
export interface Controller {
  createTask(input: TaskInput): TaskRow;
  transition(taskId: string, to: TaskStatus, opts?: TransitionOptions): TaskRow;
  markRunning(taskId: string, owner: string, token: number): TaskRow;
  checkpoint(
    taskId: string,
    owner: string,
    token: number,
    input: CheckpointCallInput,
  ): StoredCheckpoint;
  completeTask(taskId: string, owner: string, token: number): TaskRow;
  /**
   * Apply exactly one lifecycle transition for a worker exit, fenced by the
   * attempt's lease token (M8-05 correction 2). No-op when the task already
   * left `running` for this token (MCP already applied the outcome) or the
   * token is stale. A `completed` exit with no MCP report is worker loss
   * (`running→retryable`, reason `exited-without-report`); a `crashed` exit
   * is worker loss (`running→retryable`, reason `worker-loss`).
   */
  applyAttemptExit(input: AttemptExitInput): TaskRow;
  blockTask(taskId: string, owner: string, token: number, reason: string): TaskRow;
  limitPause(taskId: string, owner: string, token: number): TaskRow;
  blockReady(taskId: string, reason: string): TaskRow;
  // --- R-N01 owner lifecycle commands (f7d3b67e; local-scope only at the API) ---
  /** Cancel from draft/ready/blocked/checkpointed/retryable/leased/running; dependents cascade to blocked. */
  cancelTask(taskId: string, actor: string, reason?: string): TaskRow;
  /** ready -> blocked with reason `owner-hold: <cleaned reason>` (capped 200). */
  holdTask(taskId: string, actor: string, reason?: string): TaskRow;
  /** blocked -> ready only when the latest blocked reason starts with `owner-hold`. */
  releaseHold(taskId: string, actor: string): TaskRow;
  /** Latest recorded block reason; null unless the task is blocked with one. */
  blockedReason(taskId: string): string | null;
  /** resume-after-checks-failed: blocked (`checks-failed`) -> ready, lease released and a note for the next worker. */
  resumeAfterChecks(taskId: string, actor: string, note?: string): TaskRow;
  /**
   * rk20 F6: draft only. Appends a `task-command` `{command:'hold-draft',
   * reason:'draft-held'}` marker (no status change) that withholds tick
   * phase-2 promotion until `markReady` clears it.
   */
  holdDraft(taskId: string, actor: string): TaskRow;
  /**
   * rk20 F6: draft only. Appends `{command:'mark-ready'}` clearing the
   * held marker; the next tick promotes via the unchanged draft->ready
   * edge when complete (incomplete drafts stay draft).
   */
  markReady(taskId: string, actor: string): TaskRow;
  /**
   * running -> checkpointed (owner pause). Serve stops the live attempt
   * first (dispatch seam); `lease` fenceds when a live lease is passed.
   * Without a running state this refuses 409.
   */
  pauseTask(taskId: string, actor: string, lease?: { owner: string; token: number }): TaskRow;
  /** failed/rejected/cancelled -> fresh follow-up `<id>-r<N>`; returns the new task. */
  retryTask(taskId: string, actor: string): { task: TaskRow };
  /** awaiting-review -> rejected + follow-up with the reviewer note appended. */
  requestChanges(taskId: string, actor: string, note: string): { task: TaskRow; followUp: TaskRow };
  /** draft/ready/blocked field+deps edit; cycle/self/cross-project deps refuse 400. */
  editTask(taskId: string, actor: string, patch: TaskEditPatch): TaskRow;
  /** draft/cancelled with attempt 0 and no attempts rows; audit event survives. */
  deleteTask(taskId: string, actor: string): { deleted: true };
  recordReview(taskId: string, verdict: 'pass' | 'fail', reviewer: string, notes?: string, headSha?: string): TaskRow;
  recoverUndos(projectId: string): void;
  undoIntegration(taskId: string, actor: string, reason: string): { task: TaskRow; revertSha: string };
  integrate(taskId: string, actor: string, auto?: { trigger: 'auto'; reviewer: string }): { task: TaskRow; mergeSha: string | null };
  approveMerge(taskId: string, actor: string, isHuman: boolean): TaskRow;
  /**
   * Change metadata (R-U03b; design "Change metadata" row): the project's
   * OpenSpec changes with per-change checkbox counts read from the tree.
   * Empty when no repository is registered for the project.
   */
  listChanges(projectId: string): Array<{ name: string; archived: boolean; ticked: number; total: number }>;
  /**
   * Owner-confirmed hand-tick completion (R-U03b; design "Hand ticks"):
   * records an audited `task-complete` for a task the owner ticked in
   * `tasks.md`. Moves terminal-eligible review-flow tasks
   * (`reviewed`/`integrated`/`awaiting-review`/`running`) through
   * legal edges; refuses with IllegalTransitionError otherwise (the
   * sync surfaces a conflict — no forced transition, no untick).
   */
  completeFromHandTick(taskId: string, actor: string): TaskRow;
  /**
   * Explicit spec sync (R-U03b): reconcile checkboxes from the store
   * (optionally for one change), returning per-change counts and any
   * conflicts (merge conflicts, hand ticks the store cannot accept).
   */
  syncSpecs(projectId: string, changeName?: string, actor?: string): import('../specsync/index.ts').SyncResult;
  /**
   * One-time legacy link migration (R-U03b; scenario "devweft spec link
   * migrates legacy tasks"): assigns every standalone task its chosen
   * change — or the generated `legacy-tasks` change for the rest —
   * leaving zero standalone tasks.
   */
  linkStandaloneTasks(projectId: string, changeName: string): { linked: string[]; legacy: string[] };
  /**
   * Apply one sync result back into the store record (R-U03b): appends
   * `spec-synced` audit events per moved task; hand ticks accepted by
   * the owner path are completed here. Internal — `syncSpecs` calls it.
   */
  applySpecSync(result: import('../specsync/index.ts').SyncResult, projectId: string, actor: string): void;
  tick(): TickResult;
  /**
   * ORC-03/04/06: pause the candidate that actually ran (provider/model key,
   * account suffix ignored) until `pausedUntil`, or for the default stop
   * pause with exponential backoff when the stop named no reset. Returns the
   * applied epoch-ms expiry. Durable via a `candidate-paused` event.
   */
  pauseCandidate(input: { owner: string; pausedUntil?: number | null; reason: string; taskId?: string; projectId?: string }): number;
  /** Active candidate pauses (expired ones omitted). */
  candidatePauses(): Array<{ key: string; pausedUntil: number; reason: string }>;
  getTask(taskId: string): TaskRow | null;
  listTasks(projectId: string): TaskRow[];
}

/**
 * Restart reconciliation verdict for one persisted attempt (M1-12):
 * `gone` — the owner process is confirmed dead (interrupt + release);
 * `live` — verified the same process still runs (stop its tree, then
 * interrupt); `ambiguous` — identity cannot be proven (leave blocked).
 */
export type ProcessIdentityVerdict = 'gone' | 'live' | 'ambiguous';

/**
 * Probes a recorded process identity (pid + start ticks + boot id) against
 * the operating system. The default probe reads Linux `/proc`; tests inject
 * a fake. A probe must never guess: anything it cannot prove is `ambiguous`.
 */
export interface ProcessIdentityProbe {
  check(pid: number, startTicks: bigint, bootId: string): ProcessIdentityVerdict;
}

/** Options for `reconcileStartup` (M1-12). Async stoppers make the call return a promise. */
export interface ReconcileOptions {
  /** Identity probe; defaults to the Linux `/proc` probe. */
  probe?: ProcessIdentityProbe;
  /** Stops a verified-live process tree by pid; default: SIGTERM group then SIGKILL. */
  stopProcessTree?: (pid: number) => Promise<void> | void;
  /**
   * Architect-leadership wiring (M2-06): when supplied, startup also reconciles
   * every configured/leased project's leadership lease from stored rows.
   */
  leadership?: ControllerLeadershipOptions;
}

/** One interrupted attempt in a reconciliation outcome. */
export interface InterruptedAttempt {
  taskId: string;
  token: number;
  owner: string;
  /** `gone` or `live-stopped` (also recorded in the interruption event). */
  outcome: string;
}

/** One attempt left blocked by ambiguous identity. */
export interface AmbiguousAttempt {
  taskId: string;
  token: number;
  owner: string;
}

/** Outcome of one `reconcileStartup` pass, in task-id order. */
export interface ReconcileOutcome {
  interrupted: InterruptedAttempt[];
  ambiguous: AmbiguousAttempt[];
  /** Leadership outcomes when leadership wiring was supplied (M2-06). */
  leadership?: LeadershipReconcileEntry[];
}

/** One project's leadership outcome inside a `reconcileStartup` pass (M2-06). */
export interface LeadershipReconcileEntry {
  projectId: string;
  action: 'acquired' | 'kept' | 'transferred' | 'vacant';
  holder: string | null;
  token: number | null;
}

/** A status change not declared by the transition requirements was refused. */
export class IllegalTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IllegalTransitionError';
  }
}

/** A task contract or controller option failed validation. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** A refused integration or undo with a stable code. */
export class IntegrationRefusedError extends IllegalTransitionError {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = 'IntegrationRefusedError';
  }
}
