// Controller port (ADR-029): the task state machine and scheduler on top of
// the store (ADR-017) and models eligibility (ADR-021). Other modules import
// only this file. Node built-ins only; no network calls; no processes —
// worker spawning (M1-10), checkout (M1-09), HTTP API (M1-07), CLI (M1-11)
// and restart reconciliation (M1-12) consume this port later.
export { createController, buildSupervisionView } from './controller.ts';
export { NOTE_MAX_CHARS, cleanNoteText, countPendingNotes, listTaskNotes, markNotesDelivered, promptNotes, takePendingNotes } from './notes.ts';
export type { TaskNote } from './notes.ts';
export { integrationConflicts } from './integration-conflict.ts';
export type { IntegrationConflict } from './integration-conflict.ts';
export { classifyEmptyQueue } from './classify.ts';
export type { ClassifyInput } from './classify.ts';
export { reconcileStartup, createLinuxProcessIdentityProbe } from './reconcile.ts';
export { StaleTokenError } from '../store/index.ts';
export type { Store, TaskRow } from '../store/index.ts';
export type { Candidate, SpendPolicy } from '../models/index.ts';
export { IntegrationRefusedError, IllegalTransitionError, ValidationError } from './types.ts';
export type {
  AmbiguousAttempt,
  AttemptExitInput,
  CheckpointCallInput,
  Controller,
  ControllerLeadershipOptions,
  ControllerOptions,
  IntegrationMergeResult,
  LeakGuardResult,
  InterruptedAttempt,
  LeadershipReconcileEntry,
  QueueClassification,
  QueueClassificationKind,
  ProcessIdentityProbe,
  ProcessIdentityVerdict,
  ProjectSettings,
  ReconcileOptions,
  ReconcileOutcome,
  SupervisionActivity,
  SupervisionRecentEvent,
  SupervisionRunningAttempt,
  SupervisionView,
  TaskEditPatch,
  TaskInput,
  TaskStatus,
  TickResult,
  TransitionOptions,
} from './types.ts';
