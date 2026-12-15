// Authored playground simulation + five-action loop
// (learning-playgrounds task 2.1, DW-026; EDU-03; AC-23; ADR-026/041;
// playgrounds design D2/D5): a playground is a deterministic simulation —
// domain profile, seeded initial state, an authored transition table and
// per-step text equivalents, all JSON data — and the learner drives it with
// exactly five actions: `step` (advance one authored transition), `predict`
// (record an expected outcome before the transition runs), `modify` (edit
// local state fields the simulation defines), `reset` (restore the seeded
// state, clearing only playground scope) and `observe` (read the current
// state and its text equivalent). Each action writes an evidence record
// `{ playgroundId, seed, action, before, after, textEquivalent }`.
//
// Determinism is a property of the authored body: the same seed and action
// sequence replay the same states (`replayPlaygroundSimulation`), which is
// what makes AC-23 and the offline fallback testable. An action the
// simulation does not define is refused fail-closed naming the action; the
// loop never invents a transition the pack did not author. Completion
// derives only from recorded evidence: `observe` never advances anything
// (viewing advances nothing), and `reset` discards only this session's
// playground copy and learner records — the learner's project, other
// instances' attempts and shared evidence are untouched (one
// verification row for the pinned playground primitive is withdrawn).
//
// When the playground is bound to a pinned learning instance (the settled
// R-Q04 `createLearningInstances` port, injected — never imported here
// beyond its type), completion is mirrored into that instance: progress
// actions record attempts, a complete run verifies the pinned playground
// primitive, and reset withdraws that verification without touching
// sibling instances. Unbound sessions (headless/replay use) keep evidence
// in memory only. The deterministic loop is pure authored data — no
// browser runtime, no fetch, no pack code executes (R-Q03); no network.
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { LearningAssistance, LearningInstances } from './instances.ts';

/** The closed five-action loop (design D2). */
export const PLAYGROUND_ACTIONS = ['step', 'predict', 'modify', 'reset', 'observe'] as const;

export type PlaygroundAction = (typeof PLAYGROUND_ACTIONS)[number];

const ACTION_SET: ReadonlySet<string> = new Set(PLAYGROUND_ACTIONS);

/** Why a playground operation refused — closed set, stable for callers. */
export type PlaygroundRefusalReason =
  | 'invalid-simulation'
  | 'invalid-input'
  | 'undefined-action'
  | 'undefined-field'
  | 'no-next-step'
  | 'empty-prediction';

export type PlaygroundActionOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: PlaygroundRefusalReason; detail: string };

/** One authored transition: the step id, the fields it sets, its text. */
export interface PlaygroundStep {
  id: string;
  /** Fields this transition sets (shallow patch over the current state). */
  patch: Record<string, unknown>;
  /** Authored screen-reader/offline text equivalent for the step (D5). */
  textEquivalent: string;
}

/**
 * The authored deterministic simulation (design D2/D9): domain profile,
 * seeded initial state, transition table and per-step text equivalents.
 * Data only — the host interprets it; no pack code runs.
 */
export interface PlaygroundSimulation {
  playgroundId: string;
  /** Domain profile, e.g. `api-request-flow`, `git-graph`, `sql-table`. */
  domainProfile: string;
  /** The seed every replay derives from. */
  seed: number;
  /** Seeded initial state (flat authored fields). */
  initialState: Record<string, unknown>;
  /** Text equivalent of the seeded state (the `initial` observation). */
  initialTextEquivalent: string;
  /** Authored transitions, in order. */
  steps: PlaygroundStep[];
}

/** One recorded action (design D2 evidence shape). */
export interface PlaygroundEvidenceRecord {
  playgroundId: string;
  seed: number;
  action: PlaygroundAction;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  /** The authored text equivalent for the resulting state. */
  textEquivalent: string;
  /** The learner prediction text, for `predict` records. */
  prediction?: string;
  /** Fields the learner changed, for `modify` records. */
  changedFields?: string[];
  recordedAt: number;
}

/** Evidence-derived completion over the recorded loop (never on viewing). */
export interface PlaygroundDerived {
  complete: boolean;
  /** Named evidence still missing; empty exactly when `complete`. */
  missingEvidence: string[];
  actionsSeen: PlaygroundAction[];
  stepCount: number;
}

/** The session snapshot: state, step position, full evidence trail. */
export interface PlaygroundSnapshot {
  sessionId: string;
  playgroundId: string;
  seed: number;
  domainProfile: string;
  stepIndex: number;
  /** Next authored step id, or `null` at the end of the table. */
  nextStepId: string | null;
  currentState: Record<string, unknown>;
  textEquivalent: string;
  evidence: PlaygroundEvidenceRecord[];
  derived: PlaygroundDerived;
}

/** Observation result: current state plus its text equivalent. */
export interface PlaygroundObservation {
  state: Record<string, unknown>;
  stepIndex: number;
  textEquivalent: string;
}

/** Replay result: every state visited, in action order. */
export interface PlaygroundReplayResult {
  states: Record<string, unknown>[];
  finalState: Record<string, unknown>;
  evidence: PlaygroundEvidenceRecord[];
}

/** One replayed action: the action name and its optional payload. */
export interface PlaygroundReplayAction {
  action: string;
  prediction?: string;
  patch?: Record<string, unknown>;
}

/** Deps for `createPlayground`: copy root, optional instance binding, clock. */
export interface CreatePlaygroundOptions {
  /** Disposable root; each session copy lives at `<root>/<sessionId>/`. */
  playgroundRoot: string;
  /** Settled R-Q04 instance port; when given, completion mirrors into it. */
  instances?: LearningInstances | undefined;
  /** Pinned instance the session verifies on completion. With `instances`. */
  instanceId?: string | undefined;
  /** Pinned playground primitive inside that instance. With `instances`. */
  primitiveId?: string | undefined;
  /**
   * Resolver for the assistance level recorded on mirrored attempts
   * (tasks 5.1/5.2 composition): the host injects the settled assistance
   * seam's effective level, so an `independent` learner's playground
   * attempts are recorded `independent` with zero provider calls. A
   * resolver that throws (or no resolver) falls back to the instance
   * store's pin default — never to an invented level.
   */
  assistanceLevel?: (() => LearningAssistance) | undefined;
  /** Injectable clock (epoch ms); default `Date.now`. Stamps may repeat. */
  now?: (() => number) | undefined;
}

/** The playground session port (the five-action loop). */
export interface PlaygroundSession {
  step(): PlaygroundActionOutcome<PlaygroundEvidenceRecord>;
  predict(input: { prediction: string }): PlaygroundActionOutcome<PlaygroundEvidenceRecord>;
  modify(input: { patch: Record<string, unknown> }): PlaygroundActionOutcome<PlaygroundEvidenceRecord>;
  reset(): PlaygroundActionOutcome<PlaygroundSnapshot>;
  observe(): PlaygroundActionOutcome<PlaygroundObservation>;
  /** Dispatch by name; an undefined action refuses fail-closed (D2). */
  act(
    action: string,
    input: { prediction?: string; patch?: Record<string, unknown> },
  ): PlaygroundActionOutcome<PlaygroundEvidenceRecord | PlaygroundObservation | PlaygroundSnapshot>;
  snapshot(): PlaygroundSnapshot;
}

export type CreatePlaygroundOutcome =
  | { status: 'ready'; session: PlaygroundSession }
  | { status: 'refused'; reason: PlaygroundRefusalReason; detail: string };

const DETAIL_MAX = 2000;

function refused<T>(reason: PlaygroundRefusalReason, detail: string): PlaygroundActionOutcome<T> {
  return { status: 'refused', reason, detail };
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function isRecordValue(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function copyState(state: Record<string, unknown>): Record<string, unknown> {
  return structuredClone(state);
}

/** Session ids are single path segments — never traversal. */
function validSessionId(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(v) && !v.includes('..');
}

/**
 * Validate an authored simulation fail-closed (design D9): a non-empty
 * playground id and domain profile, a safe-integer seed, an object initial
 * state, an initial text equivalent, and a non-empty transition table whose
 * every step carries a non-empty text equivalent and a plain-object patch,
 * with unique step ids. Refusals name the field path.
 */
export function validatePlaygroundSimulation(
  sim: unknown,
): { status: 'ok'; value: PlaygroundSimulation } | { status: 'refused'; reason: PlaygroundRefusalReason; detail: string } {
  const bad = (detail: string) => ({ status: 'refused' as const, reason: 'invalid-simulation' as const, detail });
  if (!isRecordValue(sim)) return bad('playground simulation must be a JSON object');
  if (!nonEmpty(sim['playgroundId'])) return bad('playgroundId must be a non-empty string');
  if (!nonEmpty(sim['domainProfile'])) return bad('domainProfile must be a non-empty string');
  if (typeof sim['seed'] !== 'number' || !Number.isSafeInteger(sim['seed'])) {
    return bad('seed must be a safe integer');
  }
  if (!isRecordValue(sim['initialState'])) return bad('initialState must be an object of seeded fields');
  if (!nonEmpty(sim['initialTextEquivalent'])) return bad('initialTextEquivalent must be a non-empty string');
  const steps = sim['steps'];
  if (!Array.isArray(steps) || steps.length === 0) {
    return bad('steps must be a non-empty authored transition table');
  }
  const seen = new Set<string>();
  for (let i = 0; i < steps.length; i += 1) {
    const step: unknown = steps[i];
    if (!isRecordValue(step)) return bad(`steps[${i}] must be an object`);
    if (!nonEmpty(step['id'])) return bad(`steps[${i}].id must be a non-empty string`);
    if (seen.has(step['id'] as string)) return bad(`duplicate step id "${String(step['id'])}"`);
    seen.add(step['id'] as string);
    if (!isRecordValue(step['patch'])) return bad(`steps[${i}].patch must be a plain object of fields to set`);
    if (!nonEmpty(step['textEquivalent'])) {
      return bad(`steps[${i}].textEquivalent must be a non-empty authored text equivalent (D5)`);
    }
  }
  return { status: 'ok', value: sim as unknown as PlaygroundSimulation };
}

/** Fields a simulation defines: seeded fields plus every step's patch keys. */
function definedFields(sim: PlaygroundSimulation): Set<string> {
  const fields = new Set(Object.keys(sim.initialState));
  for (const step of sim.steps) for (const key of Object.keys(step.patch)) fields.add(key);
  return fields;
}

/**
 * Replay an action sequence against an authored simulation purely (no
 * Store, no copy): the same seed and actions yield the same states and
 * observations — the determinism AC-23 and the offline fallback rely on.
 * An undefined action refuses, naming it; nothing is invented.
 */
export function replayPlaygroundSimulation(
  sim: PlaygroundSimulation,
  actions: readonly PlaygroundReplayAction[],
): PlaygroundActionOutcome<PlaygroundReplayResult> {
  const validated = validatePlaygroundSimulation(sim);
  if (validated.status === 'refused') return refused(validated.reason, validated.detail);
  const authored = validated.value;
  const fields = definedFields(authored);
  let state = copyState(authored.initialState);
  let stepIndex = 0;
  const states: Record<string, unknown>[] = [copyState(state)];
  const evidence: PlaygroundEvidenceRecord[] = [];
  const textFor = (index: number): string =>
    index === 0 ? authored.initialTextEquivalent : authored.steps[index - 1]!.textEquivalent;

  for (const entry of actions) {
    if (!isRecordValue(entry) || typeof entry.action !== 'string' || !ACTION_SET.has(entry.action)) {
      return refused(
        'undefined-action',
        `undefined playground action "${String((entry as { action?: unknown })?.action)}" (closed set: ${PLAYGROUND_ACTIONS.join(', ')}); the loop never invents an action the simulation does not define`,
      );
    }
    const before = copyState(state);
    if (entry.action === 'predict') {
      if (typeof entry.prediction !== 'string' || entry.prediction.trim() === '') {
        return refused('empty-prediction', 'a predict action needs a non-empty learner prediction recorded before the transition reveals its outcome');
      }
      evidence.push({ playgroundId: authored.playgroundId, seed: authored.seed, action: 'predict', before, after: copyState(state), textEquivalent: textFor(stepIndex), prediction: entry.prediction, recordedAt: 0 });
    } else if (entry.action === 'modify') {
      if (!isRecordValue(entry.patch) || Object.keys(entry.patch).length === 0) {
        return refused('invalid-input', 'a modify action needs a non-empty patch object');
      }
      for (const key of Object.keys(entry.patch)) {
        if (!fields.has(key)) {
          return refused('undefined-field', `modify names field "${key}" which the simulation "${authored.playgroundId}" does not define; refusing fail-closed`);
        }
      }
      state = { ...state, ...copyState(entry.patch) };
      evidence.push({ playgroundId: authored.playgroundId, seed: authored.seed, action: 'modify', before, after: copyState(state), textEquivalent: textFor(stepIndex), changedFields: Object.keys(entry.patch), recordedAt: 0 });
    } else if (entry.action === 'step') {
      if (stepIndex >= authored.steps.length) {
        return refused('no-next-step', `the authored transition table for "${authored.playgroundId}" is exhausted at step ${stepIndex}; the loop never invents a transition`);
      }
      state = { ...state, ...copyState(authored.steps[stepIndex]!.patch) };
      stepIndex += 1;
      evidence.push({ playgroundId: authored.playgroundId, seed: authored.seed, action: 'step', before, after: copyState(state), textEquivalent: textFor(stepIndex), recordedAt: 0 });
    } else if (entry.action === 'reset') {
      state = copyState(authored.initialState);
      stepIndex = 0;
      evidence.push({ playgroundId: authored.playgroundId, seed: authored.seed, action: 'reset', before, after: copyState(state), textEquivalent: textFor(stepIndex), recordedAt: 0 });
    } else {
      // observe: reads only — no state, no step, no new evidence-bearing progress.
      evidence.push({ playgroundId: authored.playgroundId, seed: authored.seed, action: 'observe', before, after: copyState(state), textEquivalent: textFor(stepIndex), recordedAt: 0 });
    }
    states.push(copyState(state));
  }
  return { status: 'ok', value: { states, finalState: copyState(state), evidence } };
}

/**
 * Create one playground session over an authored simulation: a disposable
 * copy at `<playgroundRoot>/<sessionId>/playground.json` mirrors the live
 * state, and (when bound) progress mirrors into the pinned instance.
 * Fail-closed on an invalid simulation or an unsafe session id.
 */
export function createPlayground(
  input: { sessionId: string; simulation: PlaygroundSimulation },
  options: CreatePlaygroundOptions,
): CreatePlaygroundOutcome {
  if (!validSessionId(input?.sessionId)) {
    return { status: 'refused', reason: 'invalid-input', detail: `createPlayground: unsafe session id "${String(input?.sessionId)}"` };
  }
  if (!options?.playgroundRoot) {
    return { status: 'refused', reason: 'invalid-input', detail: 'createPlayground needs a playgroundRoot' };
  }
  const validated = validatePlaygroundSimulation(input.simulation);
  if (validated.status === 'refused') return { status: 'refused', reason: validated.reason, detail: validated.detail };
  const sim = validated.value;
  const root = resolve(options.playgroundRoot);
  const sessionDir = join(root, input.sessionId);
  const copyPath = join(sessionDir, 'playground.json');
  const now = options.now ?? Date.now;
  const fields = definedFields(sim);

  let state = copyState(sim.initialState);
  let stepIndex = 0;
  const evidence: PlaygroundEvidenceRecord[] = [];
  let predicted = false;
  let modified = false;
  let stepsDone = 0;
  let complete = false;

  const textFor = (index: number): string =>
    index === 0 ? sim.initialTextEquivalent : sim.steps[index - 1]!.textEquivalent;

  function persistCopy(): void {
    try {
      mkdirSync(sessionDir, { recursive: true, mode: 0o700 });
      const payload = {
        sessionId: input.sessionId,
        playgroundId: sim.playgroundId,
        domainProfile: sim.domainProfile,
        seed: sim.seed,
        stepIndex,
        currentState: state,
        textEquivalent: textFor(stepIndex),
      };
      writeFileSync(copyPath, `${JSON.stringify(payload, null, 2)}\n`, { mode: 0o600 });
    } catch {
      // The in-memory session is the authority; a copy-write failure must
      // not mask an otherwise valid action (mirrors instances.ts checkpoint).
    }
  }

  function derive(): PlaygroundDerived {
    const missingEvidence: string[] = [];
    if (!predicted) missingEvidence.push('predict: record a prediction before stepping');
    if (!modified) missingEvidence.push('modify: change a defined playground field');
    if (stepsDone === 0) missingEvidence.push(`step: advance at least one authored transition (next: ${sim.steps[0]!.id})`);
    return {
      complete: missingEvidence.length === 0,
      missingEvidence,
      actionsSeen: [...new Set(evidence.map((e) => e.action))],
      stepCount: stepsDone,
    };
  }

  function snapshot(): PlaygroundSnapshot {
    return {
      sessionId: input.sessionId,
      playgroundId: sim.playgroundId,
      seed: sim.seed,
      domainProfile: sim.domainProfile,
      stepIndex,
      nextStepId: stepIndex < sim.steps.length ? sim.steps[stepIndex]!.id : null,
      currentState: copyState(state),
      textEquivalent: textFor(stepIndex),
      evidence: evidence.map((e) => ({ ...e, before: copyState(e.before), after: copyState(e.after) })),
      derived: derive(),
    };
  }

  const bound = (): boolean => options.instances !== undefined && options.instanceId !== undefined && options.primitiveId !== undefined;

  function mirrorAttempt(detail: string): void {
    if (!bound()) return;
    try {
      // The recorded level is the effective assistance level (5.2): the
      // injected resolver wins; an absent/throwing resolver leaves the
      // field unset so the store records its own pin default.
      let assistanceMode: LearningAssistance | undefined;
      if (options.assistanceLevel !== undefined) {
        try {
          assistanceMode = options.assistanceLevel();
        } catch {
          assistanceMode = undefined;
        }
      }
      options.instances!.recordAttempt({
        instanceId: options.instanceId!,
        primitiveId: options.primitiveId!,
        ...(assistanceMode !== undefined ? { assistanceMode } : {}),
        outcome: 'attempted',
        detail: truncate(detail),
      });
    } catch {
      // Instance mirroring is derived progress, not the loop's authority.
    }
  }

  function mirrorVerification(): void {
    if (!bound() || complete) return;
    complete = true;
    try {
      options.instances!.recordPrimitiveVerification({
        instanceId: options.instanceId!,
        primitiveId: options.primitiveId!,
        verified: true,
        evidenceRefs: evidence.map((_, i) => `${input.sessionId}:evidence-${i}`),
        detail: truncate(`playground "${sim.playgroundId}" completed: ${evidence.length} recorded actions (seed ${sim.seed})`),
      });
    } catch {
      // See mirrorAttempt: derivation above is the authority.
    }
  }

  function record(rec: Omit<PlaygroundEvidenceRecord, 'playgroundId' | 'seed' | 'recordedAt'>): PlaygroundEvidenceRecord {
    const full: PlaygroundEvidenceRecord = { playgroundId: sim.playgroundId, seed: sim.seed, ...rec, recordedAt: now() };
    evidence.push(full);
    return { ...full, before: copyState(full.before), after: copyState(full.after) };
  }

  function maybeComplete(): void {
    if (derive().complete) mirrorVerification();
  }

  function step(): PlaygroundActionOutcome<PlaygroundEvidenceRecord> {
    if (stepIndex >= sim.steps.length) {
      return refused('no-next-step', `the authored transition table for "${sim.playgroundId}" is exhausted at step ${stepIndex} ("${sim.steps[sim.steps.length - 1]!.id}" was the last); the loop never invents a transition`);
    }
    const before = copyState(state);
    state = { ...state, ...copyState(sim.steps[stepIndex]!.patch) };
    stepIndex += 1;
    stepsDone += 1;
    const rec = record({ action: 'step', before, after: copyState(state), textEquivalent: textFor(stepIndex) });
    persistCopy();
    mirrorAttempt(`playground "${sim.playgroundId}" stepped to "${sim.steps[stepIndex - 1]!.id}"`);
    maybeComplete();
    return { status: 'ok', value: rec };
  }

  function predict(input: { prediction: string }): PlaygroundActionOutcome<PlaygroundEvidenceRecord> {
    if (typeof input?.prediction !== 'string') {
      return refused('invalid-input', 'predict needs the learner prediction as a string');
    }
    if (input.prediction.trim() === '') {
      return refused('empty-prediction', 'an empty prediction records nothing; record what you think this transition will do before it runs');
    }
    const rec = record({ action: 'predict', before: copyState(state), after: copyState(state), textEquivalent: textFor(stepIndex), prediction: input.prediction });
    predicted = true;
    mirrorAttempt(`playground "${sim.playgroundId}" prediction recorded`);
    maybeComplete();
    return { status: 'ok', value: rec };
  }

  function modify(input: { patch: Record<string, unknown> }): PlaygroundActionOutcome<PlaygroundEvidenceRecord> {
    if (!isRecordValue(input?.patch) || Object.keys(input.patch).length === 0) {
      return refused('invalid-input', 'modify needs a non-empty patch object of fields to change');
    }
    for (const key of Object.keys(input.patch)) {
      if (!fields.has(key)) {
        return refused('undefined-field', `modify names field "${key}" which simulation "${sim.playgroundId}" does not define (defined: ${[...fields].sort().join(', ')}); refusing fail-closed, no evidence recorded`);
      }
    }
    const before = copyState(state);
    state = { ...state, ...copyState(input.patch) };
    const rec = record({ action: 'modify', before, after: copyState(state), textEquivalent: textFor(stepIndex), changedFields: Object.keys(input.patch) });
    modified = true;
    persistCopy();
    mirrorAttempt(`playground "${sim.playgroundId}" modified fields: ${Object.keys(input.patch).join(', ')}`);
    maybeComplete();
    return { status: 'ok', value: rec };
  }

  function observe(): PlaygroundActionOutcome<PlaygroundObservation> {
    // Viewing advances nothing: an observe record is written for the trail,
    // but it sets no progress flag, writes no attempt, and moves no state.
    record({ action: 'observe', before: copyState(state), after: copyState(state), textEquivalent: textFor(stepIndex) });
    return { status: 'ok', value: { state: copyState(state), stepIndex, textEquivalent: textFor(stepIndex) } };
  }

  function reset(): PlaygroundActionOutcome<PlaygroundSnapshot> {
    state = copyState(sim.initialState);
    stepIndex = 0;
    predicted = false;
    modified = false;
    stepsDone = 0;
    evidence.length = 0;
    // Playground scope only: this session's copy and learner records go;
    // the seeded state is restored. Sibling instances and the learner
    // project are never touched (their rows stand).
    try {
      if (existsSync(sessionDir)) rmSync(sessionDir, { recursive: true, force: true });
    } catch {
      // Copy cleanup is best-effort; the in-memory reset above has landed.
    }
    persistCopy();
    const wasComplete = complete;
    complete = false;
    if (bound() && wasComplete) {
      try {
        options.instances!.recordPrimitiveVerification({
          instanceId: options.instanceId!,
          primitiveId: options.primitiveId!,
          verified: false,
          awaitingEvidence: true,
          evidenceRefs: [],
          detail: truncate(`playground "${sim.playgroundId}" reset: seeded state restored, playground verification withdrawn (playground scope only)`),
        });
      } catch {
        // Withdrawal failure must not mask the reset itself.
      }
    }
    return { status: 'ok', value: snapshot() };
  }

  function act(
    action: string,
    input: { prediction?: string; patch?: Record<string, unknown> },
  ): PlaygroundActionOutcome<PlaygroundEvidenceRecord | PlaygroundObservation | PlaygroundSnapshot> {
    if (typeof action !== 'string' || !ACTION_SET.has(action)) {
      return refused(
        'undefined-action',
        `undefined playground action "${String(action)}" (closed set: ${PLAYGROUND_ACTIONS.join(', ')}); the loop never invents an action the simulation does not define, and nothing was recorded`,
      );
    }
    switch (action as PlaygroundAction) {
      case 'step': return step();
      case 'predict': return predict({ prediction: input?.prediction as string });
      case 'modify': return modify({ patch: input?.patch as Record<string, unknown> });
      case 'reset': return reset();
      case 'observe': return observe();
    }
  }

  persistCopy();
  const session: PlaygroundSession = { step, predict, modify, reset, observe, act, snapshot };
  return { status: 'ready', session };
}
