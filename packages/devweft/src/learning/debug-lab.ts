// Debug Lab seeded-defect lifecycle (learning-debug-and-failure-labs task
// 2.1, DW-026/DW-022; EDU-05; AC-24; ADR-013/017/022/026/041; design D2/D5):
// a seeded defect in a disposable copy, worked through the fixed evidence
// steps logs → reproduce → isolate → fix → regression, with the
// failed-before/passed-after ordering rule as the completion condition and
// a snapshot reset that restores only the lab copy.
//
// Composition over settled seams, extending none of them:
// - the instance store (`instances.ts`): attempt/evidence rows live there
//   (ADR-017); lab progress is derived only from those recorded rows plus
//   the runner outcomes recorded here — viewing advances nothing.
// - the exercise-workspace copy seam (`exercise-workspace.ts`): the defect
//   is authored fixture data copied into a disposable workspace; the
//   learner's real project is never a source or a target here, and reset
//   discards/re-seeds the workspace only (hash-asserted in tests).
// - the assistance walkthrough gate (`assistance.ts`): at `challenge` the
//   root cause is withheld until an attempt is recorded, exactly the
//   settled attempt-first rule; assistance never widens sandbox/spend.
//
// The regression test itself is a host seam: an injected runner over the
// lab copy (never pack code, never a shell string — the AC-24 regression
// is host-reviewed behaviour, like the registered checks). The seeded
// defect is authored data in the lab copy; hosts never mutate the real
// project. Outcomes are values, never throws, mirroring instances.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { canOfferWalkthrough, INDEPENDENT_ASSISTANCE_LABEL } from './assistance.ts';
import type { ExerciseWorkspaces } from './exercise-workspace.ts';
import {
  LEARNING_ASSISTANCE_MODES,
  type CreateInstancePin,
  type LearningAssistance,
  type LearningInstances,
} from './instances.ts';

/** The fixed Debug Lab evidence steps, in order (design D2). */
export const DEBUG_LAB_STEPS = [
  'seeded',
  'investigating',
  'reproduced',
  'isolated',
  'fixed',
  'regression-verified',
] as const;

export type DebugLabStep = (typeof DEBUG_LAB_STEPS)[number];

/** Standing honest label for every seeded-defect surface and evidence row. */
export const DEBUG_LAB_LABEL = 'seeded defect (simulated)' as const;

/** Why a debug-lab operation refused — closed set, stable for callers/tests. */
export type DebugLabRefusalReason =
  | 'invalid-input'
  | 'unknown-lab'
  | 'out-of-order'
  | 'empty-step'
  | 'root-cause-withheld'
  | 'workspace-refused'
  | 'instance-refused';

/** Outcome of a debug-lab operation: a value, or an honest refusal. */
export type DebugLabOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: DebugLabRefusalReason; detail: string };

/** Regression evidence: both runs are recorded artefacts (design D6). */
export interface DebugLabRegressionEvidence {
  /** Host regression test id the runner executed over the lab copy. */
  testId: string;
  /** A `failed` result recorded on the seeded code, before the fix. */
  failedBefore: boolean;
  /** A `passed` result recorded after the fix. */
  passedAfter: boolean;
  /** Monotonic evidence stamps (null until the run is recorded). */
  failedAt: number | null;
  passedAt: number | null;
}

/** The durable-ish lab record: seeded state, steps taken, regression evidence. */
export interface DebugLabRecord {
  instanceId: string;
  workspaceId: string;
  defectId: string;
  step: DebugLabStep;
  /** Always the seeded-defect label (design D6 honest labelling). */
  label: typeof DEBUG_LAB_LABEL;
  /** SHA-256 of the seeded defect bytes the snapshot pins. */
  snapshotSha256: string;
  /** True only on failed-before + passed-after ordering (AC-24). */
  verified: boolean;
  /** Assistance level pinned at seed time (guidance only, design D5). */
  assistanceMode: LearningAssistance;
  /** Learner's stated root cause once isolated; null until then. */
  isolatedRootCause: string | null;
  regression: DebugLabRegressionEvidence;
  /** Named evidence still missing; empty exactly when verified. */
  missingEvidence: string[];
}

/** The root-cause reveal: available only through the assistance gate. */
export interface DebugLabReveal {
  instanceId: string;
  rootCause: string;
  label: typeof DEBUG_LAB_LABEL;
}

/** One host regression run over the lab copy (host seam, never pack code). */
export interface DebugLabTestInput {
  testId: string;
  workspaceId: string;
  /** Absolute disposable lab-copy directory the test runs over. */
  workspaceDir: string;
  /** Lab-relative defect path inside the copy. */
  defectPath: string;
  phase: 'seeded' | 'after-fix';
}

export interface DebugLabTestResult {
  passed: boolean;
  detail: string;
}

/** Injected host test runner: proof runs over the copy, never the project. */
export type DebugLabTestRunner = (
  input: DebugLabTestInput,
) => DebugLabTestResult | Promise<DebugLabTestResult>;

/** One recorded call of the counting runner (tests assert the call trail). */
export interface DebugLabTestCall extends DebugLabTestInput {
  passed: boolean;
  detail: string;
}

/**
 * Counting host-test-runner fake: reads the defect bytes from the lab copy
 * and passes exactly when `check(content)` holds. Seeded buggy bytes fail;
 * the fixed bytes pass. Every call is recorded for order assertions.
 */
export function createCountingHostTestRunner(check: (content: string) => boolean): {
  runner: DebugLabTestRunner;
  calls: DebugLabTestCall[];
} {
  const calls: DebugLabTestCall[] = [];
  const runner: DebugLabTestRunner = (input) => {
    let content = '';
    try {
      content = readFileSync(join(input.workspaceDir, ...input.defectPath.split('/')), 'utf8');
    } catch {
      content = '';
    }
    const passed = check(content);
    const detail = passed
      ? `regression test "${input.testId}" passed over the lab copy (${input.phase})`
      : `regression test "${input.testId}" failed over the lab copy (${input.phase})`;
    calls.push({ ...input, passed, detail });
    return { passed, detail };
  };
  return { runner, calls };
}

export interface SeedDebugLabInput {
  instanceId: string;
  workspaceId: string;
  defectId: string;
  /** Fixture-relative defect file (authored data) seeded into the lab copy. */
  defectPath: string;
  /** Fixture-relative log file the investigate step examines (optional). */
  logsPath?: string | undefined;
  /** Host regression test id the runner executes over the lab copy. */
  regressionTestId: string;
  /** Authored root cause, revealed only through the assistance gate. */
  rootCause: string;
  /** Lab-relative path the fix is applied to (inside the copy only). */
  fixPath: string;
  /** Fixed bytes written into the lab copy at the fix step. */
  fixedContent: string;
  /** Assistance level pinned for the instance; default `practice-with-hints`. */
  assistanceMode?: LearningAssistance | undefined;
}

export interface DebugLabOptions {
  /** Settled instance store port (attempt/evidence rows). */
  instances: LearningInstances;
  /** Settled disposable-copy seam (seed, fix writes, reset). */
  workspaces: ExerciseWorkspaces;
  /** Authored fixture directory the defect/logs are seeded from (read-only). */
  fixtureDir: string;
  /** Host regression runner over the lab copy (never pack code). */
  testRunner: DebugLabTestRunner;
  /** Injectable clock (epoch ms); default `Date.now`. Stamps stay monotonic. */
  now?: (() => number) | undefined;
}

/** The debug-lab port the learning runtime consumes. Outcomes are values. */
export interface DebugLab {
  seedLab(input: SeedDebugLabInput): DebugLabOutcome<DebugLabRecord>;
  examineLogs(instanceId: string, input: { note: string }): DebugLabOutcome<DebugLabRecord>;
  reproduce(instanceId: string): Promise<DebugLabOutcome<DebugLabRecord>>;
  isolate(instanceId: string, input: { rootCause: string }): DebugLabOutcome<DebugLabRecord>;
  applyFix(instanceId: string): DebugLabOutcome<DebugLabRecord>;
  runRegression(instanceId: string): Promise<DebugLabOutcome<DebugLabRecord>>;
  revealRootCause(instanceId: string): DebugLabOutcome<DebugLabReveal>;
  resetLab(instanceId: string): DebugLabOutcome<DebugLabRecord>;
  /** Pure derivation from recorded evidence; reading advances nothing. */
  assess(instanceId: string): DebugLabOutcome<DebugLabRecord>;
  snapshot(instanceId: string): DebugLabOutcome<DebugLabRecord>;
}

const DETAIL_MAX = 2000;
const LAB_PRIMITIVE_ID = 'debug-lab.exercise';
const ASSISTANCE_SET: ReadonlySet<string> = new Set<string>(LEARNING_ASSISTANCE_MODES);
const WORKSPACE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function ok<T>(value: T): DebugLabOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: DebugLabRefusalReason, detail: string): DebugLabOutcome<T> {
  return { status: 'refused', reason, detail };
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/** Lab-relative path: same confinement grammar as the workspace seam. */
function safeRelPath(v: unknown): string | null {
  if (typeof v !== 'string' || v.length === 0) return null;
  if (v.includes('\\') || v.includes('\0')) return null;
  const parts = v.split('/');
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') return null;
  }
  return parts.join('/');
}

function validWorkspaceId(v: unknown): v is string {
  return typeof v === 'string' && WORKSPACE_ID_RE.test(v) && !v.includes('..');
}

function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

interface LabInternal {
  record: DebugLabRecord;
  pin: CreateInstancePin;
  defectPath: string;
  logsPath: string | null;
  fixPath: string;
  fixedContent: string;
  rootCause: string;
  logsNote: string | null;
}

/** Create the debug-lab port over the settled instance + workspace seams. */
export function createDebugLab(options: DebugLabOptions): DebugLab {
  if (!options?.instances || !options?.workspaces || !nonEmpty(options.fixtureDir) || !options.testRunner) {
    throw new Error('createDebugLab: instances, workspaces, fixtureDir and testRunner are required');
  }
  const now = options.now ?? Date.now;
  let lastStamp = 0;
  const stamp = (): number => {
    const t = now();
    const base = typeof t === 'number' && Number.isFinite(t) ? t : 0;
    const issued = Math.max(base, lastStamp);
    lastStamp = issued + 1;
    return issued;
  };

  const labs = new Map<string, LabInternal>();

  function missingEvidenceOf(lab: LabInternal): string[] {
    const missing: string[] = [];
    const stepIdx = DEBUG_LAB_STEPS.indexOf(lab.record.step);
    if (stepIdx < DEBUG_LAB_STEPS.indexOf('investigating')) missing.push('logs-examined');
    if (!lab.record.regression.failedBefore) {
      missing.push(`regression-failed-before (no failed regression run recorded on the seeded code — AC-24)`);
    }
    if (stepIdx < DEBUG_LAB_STEPS.indexOf('reproduced')) missing.push('failure-reproduced');
    if (lab.record.isolatedRootCause === null) missing.push('root-cause-isolated');
    if (stepIdx < DEBUG_LAB_STEPS.indexOf('fixed')) missing.push('fix-applied');
    if (!lab.record.regression.passedAfter) missing.push('regression-passed-after');
    return missing;
  }

  function refresh(lab: LabInternal): DebugLabRecord {
    lab.record.missingEvidence = missingEvidenceOf(lab);
    lab.record.verified =
      lab.record.step === 'regression-verified' &&
      lab.record.regression.failedBefore &&
      lab.record.regression.passedAfter;
    return structuredClone(lab.record);
  }

  function lookup(instanceId: string): LabInternal | null {
    return labs.get(instanceId) ?? null;
  }

  function effectiveLevel(lab: LabInternal): LearningAssistance {
    const snap = options.instances.getInstance(lab.record.instanceId);
    if (snap.status !== 'ok') return lab.record.assistanceMode;
    const switched = snap.value.instance.recoveryCheckpoint?.['assistanceLevel'];
    if (typeof switched === 'string' && ASSISTANCE_SET.has(switched)) {
      return switched as LearningAssistance;
    }
    return snap.value.instance.assistanceMode as LearningAssistance;
  }

  function attemptRecorded(lab: LabInternal): boolean {
    const snap = options.instances.getInstance(lab.record.instanceId);
    if (snap.status !== 'ok') return false;
    return snap.value.attempts.some((a) => a.primitiveId === LAB_PRIMITIVE_ID);
  }

  function recordAttempt(
    lab: LabInternal,
    outcome: 'attempted' | 'passed' | 'failed',
    detail: string,
  ): DebugLabOutcome<boolean> {
    const recorded = options.instances.recordAttempt({
      instanceId: lab.record.instanceId,
      primitiveId: LAB_PRIMITIVE_ID,
      assistanceMode: effectiveLevel(lab),
      outcome,
      evidenceRefs: [`debug-lab:${lab.record.step}`],
      detail: truncate(detail),
    });
    if (recorded.status !== 'ok') {
      return refused('instance-refused', `recording the attempt refused (${recorded.reason}: ${recorded.detail})`);
    }
    return ok(true);
  }

  function orderRefusal(lab: LabInternal, verb: string, allowedFrom: DebugLabStep[]): DebugLabOutcome<DebugLabRecord> {
    return refused(
      'out-of-order',
      `${verb} cannot run at step "${lab.record.step}": it requires ${allowedFrom.join(' or ')} first; the evidence order is logs → reproduce → isolate → fix → regression, and no evidence was recorded`,
    );
  }

  function seedWorkspace(lab: LabInternal): DebugLabOutcome<boolean> {
    const paths = [lab.defectPath];
    if (lab.logsPath !== null && lab.logsPath !== lab.defectPath) paths.push(lab.logsPath);
    const created = options.workspaces.createWorkspace({
      workspaceId: lab.record.workspaceId,
      sourceDir: options.fixtureDir,
      paths,
    });
    if (created.status !== 'ok') {
      return refused('workspace-refused', `seeding the lab copy refused (${created.reason}: ${created.detail}); the real project was never touched`);
    }
    return ok(true);
  }

  function seedLab(input: SeedDebugLabInput): DebugLabOutcome<DebugLabRecord> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'seedLab needs a seed input');
    if (!nonEmpty(input.instanceId)) return refused('invalid-input', 'seedLab needs a non-empty instanceId');
    if (!validWorkspaceId(input.workspaceId)) {
      return refused('invalid-input', `seedLab: unsafe workspace id "${String(input.workspaceId)}"`);
    }
    if (!nonEmpty(input.defectId)) return refused('invalid-input', 'seedLab needs a non-empty defectId');
    const defectPath = safeRelPath(input.defectPath);
    if (defectPath === null) return refused('invalid-input', `seedLab: unsafe defect path "${String(input.defectPath)}"`);
    const logsPath = input.logsPath === undefined ? null : safeRelPath(input.logsPath);
    if (input.logsPath !== undefined && logsPath === null) {
      return refused('invalid-input', `seedLab: unsafe logs path "${String(input.logsPath)}"`);
    }
    const fixPath = safeRelPath(input.fixPath);
    if (fixPath === null) return refused('invalid-input', `seedLab: unsafe fix path "${String(input.fixPath)}"`);
    if (!nonEmpty(input.regressionTestId)) return refused('invalid-input', 'seedLab needs a regressionTestId');
    if (!nonEmpty(input.rootCause)) return refused('invalid-input', 'seedLab needs the authored rootCause');
    if (!nonEmpty(input.fixedContent)) return refused('invalid-input', 'seedLab needs the fixedContent bytes');
    const assistanceMode: LearningAssistance = input.assistanceMode ?? 'practice-with-hints';
    if (!ASSISTANCE_SET.has(assistanceMode as string)) {
      return refused('invalid-input', `seedLab: unknown assistance mode "${String(assistanceMode)}"`);
    }

    const pin: CreateInstancePin = {
      instanceId: input.instanceId,
      packId: 'debug-lab',
      packVersion: '1.0.0',
      packDigest: 'sha256:debug-lab-seeded-defect',
      lockRef: 'debug-lab-lock-1',
      locale: 'en',
      goals: [input.defectId],
      assistanceMode,
      projectRef: input.workspaceId,
      branchRef: null,
      rubricVersion: 'rubric-1',
      requiredPrimitives: [{ id: LAB_PRIMITIVE_ID, kind: 'lab' }],
      checkpointPrimitiveIds: [LAB_PRIMITIVE_ID],
    };
    const created = options.instances.createInstance(pin);
    if (created.status !== 'ok') {
      return refused('instance-refused', `creating the lab instance refused (${created.reason}: ${created.detail})`);
    }

    const lab: LabInternal = {
      record: {
        instanceId: input.instanceId,
        workspaceId: input.workspaceId,
        defectId: input.defectId,
        step: 'seeded',
        label: DEBUG_LAB_LABEL,
        snapshotSha256: '',
        verified: false,
        assistanceMode,
        isolatedRootCause: null,
        regression: {
          testId: input.regressionTestId,
          failedBefore: false,
          passedAfter: false,
          failedAt: null,
          passedAt: null,
        },
        missingEvidence: [],
      },
      pin,
      defectPath,
      logsPath,
      fixPath,
      fixedContent: input.fixedContent,
      rootCause: input.rootCause,
      logsNote: null,
    };

    const seeded = seedWorkspace(lab);
    if (seeded.status !== 'ok') return seeded as DebugLabOutcome<DebugLabRecord>;

    // Pin the snapshot hash to the seeded bytes actually copied.
    const copied = options.workspaces.readWorkspaceFile(lab.record.workspaceId, defectPath);
    lab.record.snapshotSha256 = copied.status === 'ok' ? sha256Hex(copied.value.content) : sha256Hex('');
    labs.set(lab.record.instanceId, lab);
    return ok(refresh(lab));
  }

  function examineLogs(instanceId: string, input: { note: string }): DebugLabOutcome<DebugLabRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no debug lab is seeded for instance "${String(instanceId)}"`);
    if (typeof input?.note !== 'string') return refused('invalid-input', 'examineLogs needs a note string');
    if (input.note.trim() === '') {
      return refused('empty-step', 'an empty note cannot examine the logs; say what you found in them (the attempt is evidence)');
    }
    if (lab.record.step !== 'seeded') return orderRefusal(lab, 'examining the logs', ['seeded']);
    const recorded = recordAttempt(lab, 'attempted', `logs examined: ${input.note}`);
    if (recorded.status !== 'ok') return recorded as DebugLabOutcome<DebugLabRecord>;
    lab.logsNote = input.note;
    lab.record.step = 'investigating';
    return ok(refresh(lab));
  }

  async function runHostTest(lab: LabInternal, phase: 'seeded' | 'after-fix'): Promise<DebugLabTestResult> {
    const ws = options.workspaces.getWorkspace(lab.record.workspaceId);
    const workspaceDir =
      ws.status === 'ok' && ws.value ? ws.value.workspaceDir : join(options.fixtureDir, lab.record.workspaceId);
    return options.testRunner({
      testId: lab.record.regression.testId,
      workspaceId: lab.record.workspaceId,
      workspaceDir,
      defectPath: lab.defectPath,
      phase,
    });
  }

  async function reproduce(instanceId: string): Promise<DebugLabOutcome<DebugLabRecord>> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no debug lab is seeded for instance "${String(instanceId)}"`);
    if (lab.record.step !== 'investigating') return orderRefusal(lab, 'reproducing the failure', ['investigating']);
    const result = await runHostTest(lab, 'seeded');
    const at = stamp();
    const outcome = result.passed ? 'passed' : 'failed';
    const recorded = recordAttempt(lab, outcome, result.detail);
    if (recorded.status !== 'ok') return recorded as DebugLabOutcome<DebugLabRecord>;
    if (!result.passed) {
      lab.record.regression.failedBefore = true;
      lab.record.regression.failedAt = at;
    }
    lab.record.step = 'reproduced';
    return ok(refresh(lab));
  }

  function isolate(instanceId: string, input: { rootCause: string }): DebugLabOutcome<DebugLabRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no debug lab is seeded for instance "${String(instanceId)}"`);
    if (typeof input?.rootCause !== 'string') return refused('invalid-input', 'isolate needs the learner root cause as a string');
    if (input.rootCause.trim() === '') {
      return refused('empty-step', 'an empty root cause cannot isolate the defect; state the cause you isolated in the lab copy');
    }
    if (lab.record.step !== 'investigating' && lab.record.step !== 'reproduced') {
      return orderRefusal(lab, 'isolating the root cause', ['investigating', 'reproduced']);
    }
    const recorded = recordAttempt(lab, 'attempted', `root cause isolated: ${input.rootCause}`);
    if (recorded.status !== 'ok') return recorded as DebugLabOutcome<DebugLabRecord>;
    lab.record.isolatedRootCause = input.rootCause;
    lab.record.step = 'isolated';
    return ok(refresh(lab));
  }

  function applyFix(instanceId: string): DebugLabOutcome<DebugLabRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no debug lab is seeded for instance "${String(instanceId)}"`);
    if (lab.record.step !== 'isolated') return orderRefusal(lab, 'applying the fix', ['isolated']);
    const written = options.workspaces.writeWorkspaceFile(lab.record.workspaceId, lab.fixPath, lab.fixedContent);
    if (written.status !== 'ok') {
      return refused('workspace-refused', `applying the fix in the lab copy refused (${written.reason}: ${written.detail})`);
    }
    const recorded = recordAttempt(lab, 'attempted', 'fix applied in the lab copy');
    if (recorded.status !== 'ok') return recorded as DebugLabOutcome<DebugLabRecord>;
    lab.record.step = 'fixed';
    return ok(refresh(lab));
  }

  async function runRegression(instanceId: string): Promise<DebugLabOutcome<DebugLabRecord>> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no debug lab is seeded for instance "${String(instanceId)}"`);
    if (lab.record.step !== 'fixed') return orderRefusal(lab, 'running the regression test', ['fixed']);
    const result = await runHostTest(lab, 'after-fix');
    const at = stamp();
    const outcome = result.passed ? 'passed' : 'failed';
    const recorded = recordAttempt(lab, outcome, result.detail);
    if (recorded.status !== 'ok') return recorded as DebugLabOutcome<DebugLabRecord>;
    if (result.passed) {
      lab.record.regression.passedAfter = true;
      lab.record.regression.passedAt = at;
    }
    // AC-24 ordering rule: verification requires the recorded failed run
    // on the seeded code. A pass first seen after the fix proves the fix
    // but never completes the lab on its own.
    if (lab.record.regression.failedBefore && lab.record.regression.passedAfter) {
      lab.record.step = 'regression-verified';
    }
    return ok(refresh(lab));
  }

  function revealRootCause(instanceId: string): DebugLabOutcome<DebugLabReveal> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no debug lab is seeded for instance "${String(instanceId)}"`);
    const level = effectiveLevel(lab);
    if (!canOfferWalkthrough(level, attemptRecorded(lab))) {
      const detail =
        level === 'independent'
          ? `${INDEPENDENT_ASSISTANCE_LABEL}: the root cause is never revealed at this level; deterministic checks still run`
          : 'challenge level withholds the root cause until an attempt is recorded; record an attempt first (e.g. examine the logs), then the reveal is available — the attempt-first rule is shown, and no sandbox or spend setting changes';
      return refused('root-cause-withheld', detail);
    }
    return ok({ instanceId: lab.record.instanceId, rootCause: lab.rootCause, label: DEBUG_LAB_LABEL });
  }

  function resetLab(instanceId: string): DebugLabOutcome<DebugLabRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no debug lab is seeded for instance "${String(instanceId)}"`);
    // Lab scope only: drop the instance rows and re-seed instance +
    // workspace from the authored fixture. The real project, sibling
    // instances and shared evidence are untouched by construction.
    options.instances.resetInstance(lab.record.instanceId);
    const discarded = options.workspaces.resetWorkspace(lab.record.workspaceId);
    if (discarded.status !== 'ok') {
      return refused('workspace-refused', `resetting the lab copy refused (${discarded.reason}: ${discarded.detail})`);
    }
    const created = options.instances.createInstance(lab.pin);
    if (created.status !== 'ok') {
      return refused('instance-refused', `re-creating the lab instance on reset refused (${created.reason}: ${created.detail})`);
    }
    const fresh: LabInternal = {
      ...lab,
      record: {
        ...lab.record,
        step: 'seeded',
        snapshotSha256: lab.record.snapshotSha256,
        verified: false,
        isolatedRootCause: null,
        regression: {
          testId: lab.record.regression.testId,
          failedBefore: false,
          passedAfter: false,
          failedAt: null,
          passedAt: null,
        },
        missingEvidence: [],
      },
      logsNote: null,
    };
    const seeded = seedWorkspace(fresh);
    if (seeded.status !== 'ok') return seeded as DebugLabOutcome<DebugLabRecord>;
    const copied = options.workspaces.readWorkspaceFile(fresh.record.workspaceId, fresh.defectPath);
    if (copied.status === 'ok') fresh.record.snapshotSha256 = sha256Hex(copied.value.content);
    labs.set(fresh.record.instanceId, fresh);
    return ok(refresh(fresh));
  }

  function assess(instanceId: string): DebugLabOutcome<DebugLabRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no debug lab is seeded for instance "${String(instanceId)}"`);
    return ok(refresh(lab));
  }

  function snapshot(instanceId: string): DebugLabOutcome<DebugLabRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no debug lab is seeded for instance "${String(instanceId)}"`);
    return ok(refresh(lab));
  }

  return {
    seedLab,
    examineLogs,
    reproduce,
    isolate,
    applyFix,
    runRegression,
    revealRootCause,
    resetLab,
    assess,
    snapshot,
  };
}
